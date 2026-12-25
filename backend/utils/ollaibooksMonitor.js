import TenantStatus from '../models/TenantStatus.js';
import SystemLog from '../models/SystemLog.js';
import { sendTelegramAlert, formatIstTime } from './telegramAlert.js';
import { reportState } from './clientServicesMonitor.js';

const PROJECT_NAME = 'Ollaibooks';
const CHECK_EVERY_MS = 15 * 60 * 1000;
const EXPIRY_WARNING_MS = 3 * 24 * 60 * 60 * 1000;
const PAGE_LIMIT = 100; // the bridge returns at most this many tenants
const MAX_LINES = 12; // keeps the message inside Telegram's limit

let lastRun = 0;
let lastResult = { configured: false, error: '', total: 0, truncated: false };

/** Uses the same access rules as Ollaibooks: a tenant without a valid subscription loses access. */
export function evaluateTenant(tenant, now = new Date()) {
  const subscription = tenant.subscriptions?.[0];
  const periodEnd = subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd) : null;

  if (tenant.isSuspended) return { state: 'suspended', issue: 'Workspace is suspended' };
  if (!tenant.isActive) return { state: 'inactive', issue: 'Workspace is switched off' };
  if (!subscription) return { state: 'no_subscription', issue: 'No subscription' };
  if (!['ACTIVE', 'TRIALING'].includes(subscription.status)) {
    return { state: 'payment_problem', issue: `Subscription is ${subscription.status.toLowerCase().replace('_', ' ')}` };
  }
  const label = subscription.status === 'TRIALING' ? 'Trial' : 'Subscription';
  if (periodEnd && periodEnd <= now) return { state: 'expired', issue: `${label} ended ${formatIstTime(periodEnd)}` };
  if (periodEnd && periodEnd - now <= EXPIRY_WARNING_MS) {
    return { state: 'expiring', issue: `${label} ends ${formatIstTime(periodEnd)}` };
  }
  return { state: 'healthy', issue: '' };
}

/** One message for all changes, so many tenants changing together cannot flood the group. */
export function buildTenantDigest(changes) {
  const recovered = changes.filter((change) => change.state === 'healthy');
  const problems = changes.filter((change) => change.state !== 'healthy');
  const shown = [...problems, ...recovered].slice(0, MAX_LINES);
  const details = { Project: PROJECT_NAME };
  shown.forEach(({ name, issue }, index) => { details[`${index + 1}. ${name}`] = issue || 'Working normally again'; });
  if (changes.length > shown.length) details['Not shown'] = `${changes.length - shown.length} more, see the admin dashboard`;
  if (problems.length) details['How to Resolve'] = 'Open the tenant in the Ollaibooks admin and renew, contact or reactivate it.';

  const blocked = problems.some((change) => change.state !== 'expiring');
  const count = (list) => `${list.length} tenant${list.length === 1 ? '' : 's'}`;
  return {
    title: problems.length ? `${count(problems)} need${problems.length === 1 ? 's' : ''} attention` : `${count(recovered)} back to normal`,
    level: blocked ? 'error' : problems.length ? 'warn' : 'success',
    details,
  };
}

async function fetchTenants() {
  const baseUrl = process.env.BILLDESK_API_URL.trim().replace(/\/$/, '');
  const response = await fetch(`${baseUrl}/api/v1/admin-bridge/overview`, {
    headers: { 'x-ak-admin-key': process.env.BILLDESK_AK_ADMIN_KEY, accept: 'application/json' },
    signal: AbortSignal.timeout(35000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof payload.message === 'string' ? payload.message.slice(0, 200) : 'request failed';
    throw Object.assign(new Error(`HTTP ${response.status}: ${message}`), { status: response.status });
  }
  if (!Array.isArray(payload.tenants)) throw new Error('Ollaibooks returned no tenant list');
  return { tenants: payload.tenants, total: payload.totals?.tenants ?? payload.tenants.length };
}

/** Checks every tenant and alerts once each time a tenant's state changes. */
export async function checkOllaibooksTenants({ force = false } = {}) {
  // The address stays in Render's settings, not the database: the admin key is sent to it.
  const missing = ['BILLDESK_API_URL', 'BILLDESK_AK_ADMIN_KEY'].filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    const error = `${missing.join(' and ')} not set on the central backend`;
    console.warn(`⚠️ Ollaibooks tenants are NOT monitored: ${error}`);
    lastResult = { ...lastResult, configured: false, error };
    return lastResult;
  }
  // A failed check does not set lastRun, so it is tried again on the next cycle.
  if (!force && Date.now() - lastRun < CHECK_EVERY_MS) return lastResult;

  let data;
  try {
    data = await fetchTenants();
  } catch (error) {
    lastResult = { ...lastResult, configured: true, error: error.message };
    const rejected = error.status === 401 || error.status === 403;
    await reportState('ollaibooksTenants', 'error', {
      projectName: PROJECT_NAME,
      title: 'Tenants cannot be checked',
      level: 'error',
      type: 'TENANT_CHECK_FAILED',
      message: error.message,
      statusCode: error.status,
      transient: !rejected,
      details: {
        Issue: 'The central monitor could not read the tenant list',
        Error: error.message,
        'How to Resolve': rejected
          ? 'Set BILLDESK_AK_ADMIN_KEY to the same value as AK_ADMIN_SERVICE_KEY in Ollaibooks (32 characters or more).'
          : 'Open the Ollaibooks service on Render and check its logs.',
      },
    });
    return lastResult;
  }

  const now = new Date();
  const truncated = data.total > data.tenants.length || data.tenants.length >= PAGE_LIMIT;
  const known = new Map((await TenantStatus.find()).map((record) => [record.tenantId, record]));
  const changes = [];

  for (const tenant of data.tenants) {
    const { state, issue } = evaluateTenant(tenant, now);
    const subscription = tenant.subscriptions?.[0];
    const alertedState = known.get(tenant.id)?.alertedState || 'healthy';
    known.delete(tenant.id);
    await TenantStatus.updateOne({ tenantId: tenant.id }, {
      $set: {
        name: tenant.name,
        state,
        issue,
        plan: subscription?.plan?.name || '',
        periodEnd: subscription?.currentPeriodEnd || null,
        websites: tenant._count?.connectedWebsites || 0,
        lastChecked: now,
      },
      $setOnInsert: { alertedState: 'healthy' },
    }, { upsert: true });
    if (state !== alertedState) changes.push({ tenantId: tenant.id, name: tenant.name, state, issue });
  }

  // Missing from a complete list means the workspace was deleted.
  if (!truncated) {
    for (const record of known.values()) {
      changes.push({ tenantId: record.tenantId, name: record.name, state: 'deleted', issue: 'Workspace was deleted' });
    }
  }

  if (changes.length) {
    const digest = buildTenantDigest(changes);
    const sent = await sendTelegramAlert(digest);
    if (sent) {
      for (const { tenantId, state } of changes) {
        if (state === 'deleted') await TenantStatus.deleteOne({ tenantId });
        else await TenantStatus.updateOne({ tenantId }, { $set: { alertedState: state } });
      }
      await SystemLog.create({
        projectName: PROJECT_NAME,
        level: digest.level === 'success' ? 'info' : digest.level,
        type: 'TENANT_STATUS',
        message: changes.map(({ name, issue }) => `${name}: ${issue || 'normal again'}`).join('; ').slice(0, 1000),
        telegramSent: true,
      });
    }
  }

  if (truncated) console.warn(`⚠️ Ollaibooks has ${data.total} tenants but only ${data.tenants.length} could be checked`);
  lastRun = Date.now();
  lastResult = { configured: true, error: '', total: data.total, truncated };
  await reportState('ollaibooksTenants', 'healthy', {
    projectName: PROJECT_NAME, title: 'Tenants can be checked again', level: 'success', details: {},
  });
  return lastResult;
}

export async function getTenantStatus() {
  const tenants = await TenantStatus.find().sort({ name: 1 }).lean();
  return { ...lastResult, tenants };
}
