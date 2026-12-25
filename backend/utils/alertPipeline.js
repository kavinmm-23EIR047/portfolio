import SystemLog from '../models/SystemLog.js';
import { sendTelegramAlert, formatIstTime } from './telegramAlert.js';
import akReporter from '../client-reporter/akReporter.cjs';
import { diagnoseError, getHttpErrorInfo } from './httpErrorGuide.js';

const ALERT_TYPES = new Set(['EMAIL_QUOTA_EXCEEDED', 'EMAIL_FAILURE', 'STATUS_ERROR', 'SERVER_CRASH']);
const LEVEL_ALIASES = { fatal: 'critical', emergency: 'critical', warning: 'warn', debug: 'info', log: 'info' };
const VALID_LEVELS = new Set(['info', 'warn', 'error', 'critical']);
const TYPE_TITLES = {
  STATUS_ERROR: 'A request failed on the server',
  SERVER_CRASH: 'The server crashed',
  APP_ERROR: 'The app logged an error',
  EMAIL_FAILURE: 'An email could not be sent',
  EMAIL_QUOTA_EXCEEDED: 'The email sending limit is used up',
  DATABASE_DOWN: 'The database is not reachable',
};

const text = (value, max, fallback) => (
  value === undefined || value === null || value === '' ? fallback
    : (typeof value === 'string' ? value : JSON.stringify(value) ?? String(value)).slice(0, max)
);

/** Turns anything a project sends into a safe, consistent event. */
export function normalizeEvent(input = {}) {
  const parsedStatus = Number.parseInt(input.statusCode, 10);
  const statusCode = parsedStatus >= 100 && parsedStatus <= 599 ? parsedStatus : null;
  const rawLevel = String(input.level || '').toLowerCase();
  let level = LEVEL_ALIASES[rawLevel] || rawLevel;
  if (!VALID_LEVELS.has(level)) level = statusCode >= 500 ? 'critical' : statusCode >= 400 ? 'warn' : 'info';
  let type = text(input.type, 60, 'GENERAL_LOG');
  if (type === 'GENERAL_LOG' && statusCode >= 400) type = 'STATUS_ERROR';
  const latencyMs = Number(input.latencyMs);
  return {
    projectName: text(input.projectName, 100, 'Unknown Project'),
    environment: text(input.environment, 40, 'production'),
    level,
    type,
    message: akReporter.redact(text(input.message, 1000, 'No message provided')),
    details: input.details && typeof input.details === 'object' && !Array.isArray(input.details) ? input.details : {},
    statusCode,
    latencyMs: Number.isFinite(latencyMs) && input.latencyMs != null ? latencyMs : undefined,
  };
}

const isClientError = (event) => event.statusCode >= 400 && event.statusCode < 500;

/** Errors alert at once. Ordinary 4xx (wrong password, bad link) only alert when they pile up. */
export function shouldAlertNow(event) {
  if (event.level === 'critical' || event.level === 'error') return true;
  if (isClientError(event)) return false;
  return event.statusCode >= 500 || ALERT_TYPES.has(event.type);
}

/** The same fault with a different id, number or time gets the same key. */
export function fingerprint(event) {
  const normalize = (value) => String(value || '')
    .toLowerCase()
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}|[0-9a-f]{24}/g, '#')
    .replace(/\d+/g, '#');
  return [
    event.projectName, event.type, event.statusCode || '',
    normalize(event.details.method), normalize(event.details.endpoint), normalize(event.message).slice(0, 200),
  ].join('|');
}

export function buildAlert(event, { repeats = 0, since = null } = {}) {
  const { details } = event;
  const guide = event.statusCode ? getHttpErrorInfo(event.statusCode, event.message) : null;
  const diagnosis = diagnoseError(event.message);
  const where = [details.method, details.endpoint].filter(Boolean).join(' ');
  const base = TYPE_TITLES[event.type] || event.type.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

  return {
    title: repeats ? `Still happening: ${base.charAt(0).toLowerCase()}${base.slice(1)}` : base,
    level: event.level === 'info' ? 'warn' : event.level,
    details: {
      Project: event.projectName,
      Issue: details.issue || diagnosis?.issue || guide?.issue,
      Error: event.message,
      'What Happened': details.whatHappened || diagnosis?.whatHappened || guide?.whatHappened,
      Where: where || undefined,
      'How to Resolve': details.resolution || diagnosis?.resolution || guide?.resolution || 'Open the project logs on Render at the time below.',
      Status: event.statusCode ? `${event.statusCode} ${guide.name}` : undefined,
      'Code line': details.source,
      Repeated: repeats ? `${repeats} more times since ${formatIstTime(since)}` : undefined,
      Environment: event.environment !== 'production' ? event.environment : undefined,
    },
  };
}

/**
 * Creates the pipeline: group identical errors, send one alert, then one summary
 * per window while the fault continues. Undelivered alerts are retried.
 */
export function createAlertPipeline({
  send = sendTelegramAlert,
  saveLog = (doc) => SystemLog.create(doc),
  addRepeat = (id) => SystemLog.updateOne({ _id: id }, { $inc: { repeatCount: 1 }, $set: { lastSeenAt: new Date() } }),
  markSent = (id) => SystemLog.updateOne({ _id: id }, { $set: { telegramSent: true } }),
  windowMs = 15 * 60 * 1000,
  clientErrorThreshold = 10,
  maxAlertsPerMinute = 15, // Telegram allows about 20 messages a minute per group
  maxGroups = 500,
} = {}) {
  const groups = new Map();
  let sentTimes = [];

  async function deliver(alert) {
    const now = Date.now();
    sentTimes = sentTimes.filter((time) => now - time < 60000);
    if (sentTimes.length >= maxAlertsPerMinute) return false;
    sentTimes.push(now);
    return send(alert).catch(() => false);
  }

  const store = async (event, telegramSent) => {
    try {
      return await saveLog({ ...event, telegramSent });
    } catch (error) {
      console.warn('⚠️ Could not save log:', error.message);
      return null;
    }
  };

  const updateStored = (group, update) => group.log
    .then((doc) => doc && update(doc._id))
    .catch((error) => console.warn('⚠️ Could not update log:', error.message));

  function scheduleWindow(key, group) {
    setTimeout(async () => {
      const unsent = group.wantsAlert && !group.alerted;
      if (!unsent && group.repeats === 0) {
        groups.delete(key);
        return;
      }
      const { repeats, since } = group;
      group.repeats = 0;
      group.since = new Date();
      const sent = await deliver(buildAlert(group.event, { repeats, since }));
      if (sent) {
        if (unsent) updateStored(group, markSent);
        group.alerted = true;
      } else {
        group.repeats += repeats;
        group.since = since;
        group.failures += 1;
      }
      if (group.failures >= 8) groups.delete(key);
      else scheduleWindow(key, group);
    }, windowMs).unref();
  }

  async function notify(input) {
    const event = normalizeEvent(input);
    if (event.level === 'info' && !shouldAlertNow(event)) {
      const doc = await store(event, false);
      return { logId: doc?._id, telegramSent: false, duplicate: false };
    }

    let key = fingerprint(event);
    if (!groups.has(key) && groups.size >= maxGroups) key = `overflow|${event.projectName.slice(0, 20)}`;
    let group = groups.get(key);
    const isNew = !group;
    if (isNew) {
      if (groups.size >= maxGroups * 2) return { logId: undefined, telegramSent: false, duplicate: false };
      group = { event, count: 0, repeats: 0, since: new Date(), alerted: false, wantsAlert: false, failures: 0, log: null };
      groups.set(key, group);
      scheduleWindow(key, group);
    }

    group.count += 1;
    const wantsAlert = shouldAlertNow(event) || (isClientError(event) && group.count >= clientErrorThreshold);
    let sending = null;
    if (group.alerted) {
      group.repeats += 1;
    } else if (wantsAlert) {
      group.wantsAlert = true;
      group.alerted = true; // reserve now so parallel copies do not alert too
      const priorCount = isNew ? 0 : group.count - 1;
      sending = deliver(buildAlert(event, { repeats: priorCount, since: group.since })).then((sent) => {
        group.alerted = sent;
        return sent;
      });
    }

    if (isNew) {
      group.log = Promise.resolve(sending).then((sent) => store(event, Boolean(sent)));
    } else {
      updateStored(group, addRepeat);
      sending?.then((sent) => sent && updateStored(group, markSent));
    }
    const telegramSent = Boolean(await sending);
    const doc = await group.log;
    return { logId: doc?._id, telegramSent, duplicate: !isNew };
  }

  return { notify };
}

export const { notify } = createAlertPipeline();
