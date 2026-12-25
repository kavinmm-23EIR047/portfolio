import { diagnoseError, getHttpErrorInfo } from './httpErrorGuide.js';

const REMINDER_MS = 60 * 60 * 1000;
const BAD_STATUS = /^(unhealthy|error|down|fail|failed|degraded|starting)\b/i;
const BAD_DATABASE = /^(disconnected|disconnecting|connecting|error|down|unhealthy)\b/i;

// What Render answers while a sleeping server starts.
const WAKING_STATUS = new Set([502, 503, 504]);

/** Decides if a health response is really healthy, and explains it when it is not. */
export function evaluateProbe({ status, body = '', routing = '', networkError = '' }) {
  const fail = (issue, error, whatHappened, resolution) => ({ healthy: false, issue, error, whatHappened, resolution });

  if (networkError) {
    const known = diagnoseError(networkError);
    return {
      ...fail('Server is not answering', networkError,
        known?.whatHappened || 'The server is stopped, overloaded or stuck while starting.',
        'Open the service on Render and check Events and Logs.'),
      waking: true,
    };
  }
  if (routing === 'no-server') {
    return fail('No service exists at this URL', `HTTP ${status} from Render (no-server)`,
      'The Render service was deleted, or its URL changed.',
      'Copy the current URL from Render and update it in the monitor settings.');
  }
  if (/service has been suspended/i.test(body)) {
    return fail('Service is suspended on Render', `HTTP ${status}: service suspended`,
      'The service was suspended in Render, so the site is offline.',
      'Open Render, check billing and free hours, then resume the service.');
  }

  let json = null;
  try { json = JSON.parse(body); } catch { /* plain text health pages are fine */ }
  const database = typeof json?.database === 'string' ? json.database : json?.database?.status || json?.db;
  if (typeof database === 'string' && BAD_DATABASE.test(database)) {
    return fail('Database is not connected', `Health check says database: ${database}`,
      'The server is running but cannot use its database.',
      'Check the MongoDB Atlas cluster, Network Access and the connection URI.');
  }

  const alive = (status >= 200 && status < 400) || status === 401;
  if (!alive) {
    const guide = getHttpErrorInfo(status);
    const message = typeof json?.message === 'string' ? `: ${json.message.slice(0, 200)}` : '';
    return {
      ...fail(guide.issue, `HTTP ${status} ${guide.name}${message}`, guide.whatHappened, guide.resolution),
      waking: WAKING_STATUS.has(status),
    };
  }
  if (json && (json.success === false || json.ok === false || BAD_STATUS.test(String(json.status || '')))) {
    return fail('Server reports it is unhealthy', String(json.message || json.status || 'success: false').slice(0, 200),
      'The server answered, but its own health check failed.', 'Open the project logs on Render.');
  }
  return { healthy: true, issue: '', error: '', whatHappened: '', resolution: '' };
}

/** A failing service is checked every cycle, so its recovery is noticed quickly. */
export function isDue(service, now = new Date()) {
  if (!service.lastChecked || service.consecutiveFailures > 0) return true;
  const toleranceMs = 60 * 1000; // checks never start at exactly the same second
  return now - service.lastChecked >= (service.checkIntervalMinutes || 10) * 60 * 1000 - toleranceMs;
}

/** Returns 'down', 'reminder', 'recovered' or null. */
export function planAlert(service, healthy, now = new Date()) {
  if (healthy) return service.lastAlertAt ? 'recovered' : null;
  if (!service.lastAlertAt) return 'down';
  return now - service.lastAlertAt >= REMINDER_MS ? 'reminder' : null;
}

export function formatDuration(ms) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
}
