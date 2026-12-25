import MonitoredService from '../models/MonitoredService.js';
import SystemLog from '../models/SystemLog.js';
import { sendTelegramAlert } from './telegramAlert.js';
import { checkAllClientServices } from './clientServicesMonitor.js';
import { checkOllaibooksTenants } from './ollaibooksMonitor.js';
import { checkRenderUsage } from './renderUsage.js';
import { resolveLogs } from './logQueries.js';
import { evaluateProbe, planAlert, formatDuration, isDue } from './healthRules.js';

// The projects to check are stored only in the monitoredservices collection.
const REQUEST_TIMEOUT_MS = 35000; // Render free tier can need about 30s to wake up
const CONFIRM_DELAY_MS = 20000;
const COLD_START_MS = 12000;
const MAX_WAKE_ATTEMPTS = 6; // about 2 to 5 minutes, enough for a slow Render start

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function probe(targetUrl) {
  const startTime = Date.now();
  try {
    const response = await fetch(targetUrl, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { 'User-Agent': 'AKWebflair-Uptime-Bot/1.0' },
    });
    const body = (await response.text()).slice(0, 5000);
    return {
      ...evaluateProbe({ status: response.status, body, routing: response.headers.get('x-render-routing') }),
      statusCode: response.status,
      latencyMs: Date.now() - startTime,
    };
  } catch (error) {
    const timedOut = error.name === 'TimeoutError' || error.name === 'AbortError';
    const message = timedOut ? 'No answer within 35 seconds' : error.cause?.message || error.message;
    return { ...evaluateProbe({ status: 0, networkError: message }), statusCode: 0, latencyMs: Date.now() - startTime };
  }
}

async function saveLog(entry) {
  try {
    await SystemLog.create(entry);
  } catch (error) {
    console.warn('⚠️ Could not save health log:', error.message);
  }
}

/**
 * Checks one service. The request itself starts a sleeping Render server, so keep
 * trying until it is up. Any other failure is confirmed by a second check. Only then
 * there is one DOWN alert, an hourly reminder and one recovery alert.
 */
export async function pingService(service) {
  const targetUrl = service.url.replace(/\/$/, '') + (service.healthPath.startsWith('/') ? service.healthPath : `/${service.healthPath}`);

  const startedAt = Date.now();
  const first = await probe(targetUrl);
  let result = first;
  // Already known to be down: one retry is enough, the next cycle tries again.
  const maxAttempts = service.consecutiveFailures > 0 ? 2 : MAX_WAKE_ATTEMPTS;
  for (let attempt = 2; !result.healthy && attempt <= (result.waking ? maxAttempts : 2); attempt += 1) {
    await wait(CONFIRM_DELAY_MS);
    result = await probe(targetUrl);
  }

  const now = new Date();
  const wasAsleep = result.healthy && (first.waking || first.latencyMs > COLD_START_MS);
  const wakeUpMs = wasAsleep ? Math.max(1000, now - startedAt) : 0;
  const status = !result.healthy ? 'offline' : wakeUpMs ? 'cold_boot' : 'online';
  const action = planAlert(service, result.healthy, now);
  const downFor = service.downSince ? formatDuration(now - service.downSince) : '';
  const base = { Project: service.name };

  if (!result.healthy) {
    service.consecutiveFailures = (service.consecutiveFailures || 0) + 1;
    service.lastError = result.error;
    service.downSince = service.downSince || now;

    if (action) {
      const sent = await sendTelegramAlert({
        title: action === 'reminder' ? `Still down after ${downFor}` : 'Website/API is down',
        level: 'critical',
        details: {
          ...base,
          Issue: result.issue,
          Error: result.error,
          'What Happened': result.whatHappened,
          'How to Resolve': result.resolution,
          URL: targetUrl,
        },
        footer: 'Checked more than once before alerting.',
      });
      // Left unset when delivery fails, so the next check tries again.
      if (sent) service.lastAlertAt = now;
      await saveLog({
        projectName: service.name,
        level: 'critical',
        type: 'SERVER_DOWN',
        message: `${result.issue}: ${result.error}`,
        statusCode: result.statusCode,
        latencyMs: result.latencyMs,
        details: { url: targetUrl, issue: result.issue, whatHappened: result.whatHappened, resolution: result.resolution, downSince: service.downSince },
        telegramSent: sent,
      });
    }
  } else {
    let recoverySent = true;
    if (service.downSince || service.lastAlertAt) await resolveLogs(service.name, ['SERVER_DOWN'], now);
    if (action === 'recovered') {
      recoverySent = await sendTelegramAlert({
        title: 'Back online',
        level: 'success',
        details: { ...base, 'Was down for': downFor || undefined, 'Response time': `${result.latencyMs} ms`, URL: targetUrl },
      });
      await saveLog({
        projectName: service.name,
        level: 'info',
        type: 'SERVER_RECOVERED',
        message: `Service is back online${downFor ? ` after ${downFor}` : ''}`,
        statusCode: result.statusCode,
        latencyMs: result.latencyMs,
        details: { url: targetUrl },
        telegramSent: recoverySent,
      });
    } else if (wakeUpMs) {
      const seconds = (wakeUpMs / 1000).toFixed(0);
      const sent = await sendTelegramAlert({
        title: `Server was asleep and was started automatically in ${seconds} seconds`,
        level: 'warn',
        details: {
          ...base,
          'What Happened': 'Render free plan puts a server to sleep when it gets no traffic. It is working now.',
          'How to Resolve': 'Nothing urgent. If it repeats often, upgrade the Render plan.',
        },
      });
      await saveLog({
        projectName: service.name,
        level: 'warn',
        type: 'COLD_START',
        message: `Server took ${seconds}s to wake up`,
        statusCode: result.statusCode,
        latencyMs: wakeUpMs,
        details: { url: targetUrl },
        telegramSent: sent,
      });
    }
    service.consecutiveFailures = 0;
    service.lastError = '';
    if (recoverySent) {
      service.downSince = null;
      service.lastAlertAt = null;
    }
  }

  service.lastStatus = status;
  service.lastStatusCode = result.statusCode;
  service.lastLatencyMs = result.latencyMs;
  service.lastChecked = now;
  await service.save();

  return {
    name: service.name,
    status,
    statusCode: result.statusCode,
    latencyMs: result.latencyMs,
    errorMessage: result.error || '',
    lastChecked: service.lastChecked,
  };
}

/**
 * Pings the active services that are due, or all of them with force.
 */
export async function checkAllServices({ force = false } = {}) {
  try {
    const services = await MonitoredService.find({ isActive: true });
    if (!services || services.length === 0) {
      console.warn('⚠️ No projects to monitor. Add them in the admin dashboard or the monitoredservices collection.');
      return;
    }

    const due = services.filter((service) => force || isDue(service));
    console.log(`🔍 [HEALTH MONITOR] Checking ${due.length} of ${services.length} services...`);
    // In parallel, so one slow or sleeping service does not delay the others.
    const checks = await Promise.allSettled(due
      .filter((service) => !(service.url.includes('localhost') && process.env.NODE_ENV === 'production'))
      .map((service) => pingService(service)));
    checks.filter((check) => check.status === 'rejected')
      .forEach((check) => console.error('Health check could not finish:', check.reason));

    // Also run proactive checks for client Email & Telegram services
    try {
      await checkAllClientServices(false);
    } catch (clientErr) {
      console.error('⚠️ Error checking client services:', clientErr.message);
    }

    // After the pings, so the Ollaibooks server is already awake.
    try {
      await checkOllaibooksTenants({ force });
    } catch (tenantErr) {
      console.error('⚠️ Error checking Ollaibooks tenants:', tenantErr.message);
    }

    try {
      await checkRenderUsage();
    } catch (usageErr) {
      console.error('⚠️ Error counting Render hours:', usageErr.message);
    }
  } catch (error) {
    console.error('❌ Error during health check cycle:', error.message);
  }
}

/**
 * Starts the recurring health check, which also keeps Render free services awake.
 * Runs only on Render (or with ENABLE_HEALTH_MONITOR=true): a second copy on a laptop
 * would send duplicate alerts and write local URLs into the live database.
 */
export function startHealthMonitor(intervalMinutes = 5) {
  if (!process.env.RENDER && process.env.ENABLE_HEALTH_MONITOR !== 'true') {
    console.log('⏸️ Health monitor is off on this computer. Set ENABLE_HEALTH_MONITOR=true to run it here.');
    return;
  }
  console.log(`⏰ Health monitor started (every ${intervalMinutes} minutes)`);

  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await checkAllServices();
    } finally {
      running = false;
    }
  };

  // Wait a minute so a new deployment is live before it checks itself.
  setTimeout(run, 60000);
  setInterval(run, intervalMinutes * 60 * 1000);
}
