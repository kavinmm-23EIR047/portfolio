import RenderUsage from '../models/RenderUsage.js';
import MonitoredService from '../models/MonitoredService.js';
import { reportState } from './clientServicesMonitor.js';

const API = 'https://api.render.com/v1';
const HOUR_MS = 60 * 60 * 1000;
const STEP_MS = 5 * 60 * 1000;
export const FREE_HOURS = 750; // per workspace and month: https://render.com/docs/free

let lastRun = 0;
let lastErrors = [];

// One key per Render account, separated by commas. Keys are secrets, so they are never stored in the database.
const apiKeys = () => (process.env.RENDER_API_KEYS || '').split(',').map((key) => key.trim()).filter(Boolean);
const monthOf = (date) => date.toISOString().slice(0, 7);
const monthStart = (date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
const monthEnd = (date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
const hostOf = (url) => { try { return new URL(url).host; } catch { return ''; } };

async function renderGet(path, key) {
  const response = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${key}`, accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(response.status === 401 ? 'API key was rejected' : `Render API returned HTTP ${response.status}`);
  return response.json();
}

/**
 * Running time between two moments, from a memory series. A server has a memory reading only
 * while it runs. (Render's instance-count metric is empty for free services.)
 */
export function runningSeconds(series, from, to) {
  // A set, because two instances overlap for a moment during a deploy.
  const seen = new Set((series || []).flatMap(({ values }) => (values || []).map(({ timestamp }) => Date.parse(timestamp))));
  const times = [...seen].filter((time) => time >= from && time < to).sort((a, b) => a - b);
  // Render may answer with a coarser step than requested, so measure it.
  let step = STEP_MS;
  if (times.length > 1) step = times.slice(1).reduce((least, time, index) => Math.min(least, time - times[index]), Infinity);
  return Math.min(times.length * step, to - from) / 1000;
}

/** Counts one month up to a moment. The first count covers the month from its start, later ones add the new time. */
async function countMonth(service, workspaceName, key, monthDate, to) {
  const month = monthOf(monthDate);
  const start = Math.max(monthStart(monthDate), Math.floor((Date.parse(service.createdAt) || 0) / STEP_MS) * STEP_MS);
  const row = await RenderUsage.findOne({ serviceId: service.id, month });
  const recount = !row || row.countedFrom - start > STEP_MS;
  const from = recount ? start : row.countedUntil.getTime();
  if (to <= from) return;

  const params = new URLSearchParams({
    resource: service.id, startTime: new Date(from).toISOString(), endTime: new Date(to).toISOString(), resolutionSeconds: STEP_MS / 1000,
  });
  const seconds = runningSeconds(await renderGet(`/metrics/memory?${params}`, key), from, to);
  const details = {
    name: service.name,
    url: service.serviceDetails?.url || '',
    workspaceId: service.ownerId,
    workspaceName,
    suspended: service.suspended === 'suspended',
    countedUntil: new Date(to),
  };
  await RenderUsage.updateOne({ serviceId: service.id, month }, recount
    ? { $set: { ...details, seconds, countedFrom: new Date(start) } }
    : { $set: details, $inc: { seconds } }, { upsert: true });
}

async function countService(service, workspaceName, key, current) {
  // Whole steps only, and one step late, so no reading is missed or counted twice.
  const now = new Date(Math.floor(current / STEP_MS) * STEP_MS - STEP_MS);
  // Render resets the hours on the 1st (UTC). Finish the old month to its last minute, then start the new one.
  const previous = new Date(monthStart(now) - 1);
  if (await RenderUsage.exists({ serviceId: service.id, month: monthOf(previous), countedUntil: { $lt: new Date(monthStart(now)) } })) {
    await countMonth(service, workspaceName, key, previous, monthStart(now));
  }
  await countMonth(service, workspaceName, key, now, now.getTime());
}

/** Totals per workspace, and where the month will end if the services keep running as they do now. */
export function summarizeWorkspaces(rows, now = new Date()) {
  const monthHours = (monthEnd(now) - monthStart(now)) / HOUR_MS;
  const workspaces = new Map();
  for (const row of rows) {
    const workspace = workspaces.get(row.workspaceId)
      || { id: row.workspaceId, name: row.workspaceName || row.workspaceId, limit: FREE_HOURS, hours: 0, projectedHours: 0, services: [] };
    workspaces.set(row.workspaceId, workspace);
    const hours = row.seconds / 3600;
    const observedHours = (new Date(row.countedUntil) - new Date(row.countedFrom)) / HOUR_MS;
    workspace.hours += hours;
    workspace.projectedHours += observedHours > 0 ? (hours / observedHours) * monthHours : 0;
    workspace.services.push({
      id: row.serviceId, name: row.name, url: row.url, suspended: row.suspended, hours, countedFrom: row.countedFrom, countedUntil: row.countedUntil,
    });
  }
  return [...workspaces.values()].map((workspace) => ({
    ...workspace,
    state: workspace.hours >= FREE_HOURS * 0.9 ? 'nearly_used' : workspace.projectedHours > FREE_HOURS ? 'will_exceed' : 'healthy',
  }));
}

async function alertWorkspace(workspace) {
  const used = `${Math.round(workspace.hours)} of ${FREE_HOURS} hours counted this month`;
  await reportState(`renderHours:${workspace.id}`, workspace.state, {
    projectName: `Render: ${workspace.name}`,
    title: { nearly_used: 'Free hours are almost used up', will_exceed: 'Free hours will run out this month', healthy: 'Free hours are within the limit again' }[workspace.state],
    level: { nearly_used: 'critical', will_exceed: 'warn', healthy: 'success' }[workspace.state],
    type: 'RENDER_FREE_HOURS',
    message: used,
    details: workspace.state === 'healthy' ? { Used: used } : {
      Issue: used,
      'What Happened': `At this rate the month ends at about ${Math.round(workspace.projectedHours)} hours. At ${FREE_HOURS}, Render suspends every free service in this workspace.`,
      'How to Resolve': 'Move a service to a paid plan, or suspend one that is not needed.',
      Services: workspace.services.map((service) => service.name).join(', '),
    },
  });
}

/** Counts the running hours of every free web service, once an hour. */
export async function checkRenderUsage({ force = false } = {}) {
  const keys = apiKeys();
  if (!keys.length || (!force && Date.now() - lastRun < HOUR_MS)) return;
  lastRun = Date.now();

  const now = new Date();
  const errors = [];
  const seen = new Set();
  for (const [index, key] of keys.entries()) {
    try {
      const services = (await renderGet('/services?type=web_service&limit=100', key)).map((item) => item.service);
      const names = new Map((await renderGet('/owners?limit=100', key)).map(({ owner }) => [owner.id, owner.name]));
      for (const service of services) {
        if (service.serviceDetails?.plan !== 'free' || seen.has(service.id)) continue;
        seen.add(service.id);
        try {
          await countService(service, names.get(service.ownerId) || '', key, now);
        } catch (error) {
          errors.push(`${service.name}: ${error.message}`);
        }
      }
    } catch (error) {
      errors.push(`Render account ${index + 1}: ${error.message}`);
    }
  }
  lastErrors = errors;
  if (errors.length) console.warn(`⚠️ Render hours could not be fully counted: ${errors.join('; ')}`);

  for (const workspace of summarizeWorkspaces(await RenderUsage.find({ month: monthOf(now) }), now)) await alertWorkspace(workspace);
}

export async function getRenderUsage() {
  const now = new Date();
  const lastMonth = monthOf(new Date(monthStart(now) - 1));
  const [rows, lastRows, monitored] = await Promise.all([
    RenderUsage.find({ month: monthOf(now) }).sort({ name: 1 }).lean(),
    RenderUsage.find({ month: lastMonth }).lean(),
    MonitoredService.find().lean(),
  ]);
  const lastHours = new Map(lastRows.map((row) => [row.serviceId, row.seconds / 3600]));
  const projectNames = new Map(monitored.map((service) => [hostOf(service.url), service.name]));
  const workspaces = summarizeWorkspaces(rows, now).map((workspace) => ({
    ...workspace,
    services: workspace.services.map((service) => ({ ...service, project: projectNames.get(hostOf(service.url)) || '', lastMonthHours: lastHours.get(service.id) ?? null })),
  }));
  return { configured: apiKeys().length > 0, errors: lastErrors, resetsAt: new Date(monthEnd(now)), workspaces };
}
