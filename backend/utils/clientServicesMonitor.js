import SystemLog from '../models/SystemLog.js';
import { resolveLogs } from './logQueries.js';
import { sendTelegramAlert } from './telegramAlert.js';

// Previous status tracking for alert deduplication
const statusHistory = {
  sakthiBrevo: 'unknown',
  sakthiTelegram: 'unknown',
  chocolateMineBrevo: 'unknown',
  chocolateMineTelegram: 'unknown',
  ollaibooksTenants: 'unknown',
};

const failureCounts = {};

/**
 * Alerts once when a service changes state. The new state is remembered only after
 * Telegram accepts the alert, so an undelivered alert is retried on the next check.
 */
export async function reportState(statusKey, state, { projectName, title, level, type, message, details, statusCode, latencyMs, transient = false, resolves }) {
  const previous = statusHistory[statusKey] || 'unknown';
  failureCounts[statusKey] = state === 'error' ? (failureCounts[statusKey] || 0) + 1 : 0;
  if (previous === state) return;
  // A single timeout is common; wait for a second failure before alerting.
  if (transient && failureCounts[statusKey] < 2) return;

  const isRecovery = state === 'healthy';
  // After a restart the earlier state is unknown, so the recovery time is too.
  if (isRecovery && resolves) await resolveLogs(projectName, resolves, previous === 'unknown' ? null : new Date());
  if (isRecovery && previous === 'unknown') {
    statusHistory[statusKey] = state;
    return;
  }

  const sent = await sendTelegramAlert({ title, level, details: { Project: projectName, ...details } });
  if (sent) statusHistory[statusKey] = state;
  if (isRecovery || (!sent && failureCounts[statusKey] > 2)) return;
  try {
    await SystemLog.create({ projectName, level, type, message, statusCode, latencyMs, details, telegramSent: sent });
  } catch (error) {
    console.warn('⚠️ Could not save client service log:', error.message);
  }
}

// In-memory cache for ultra-fast dashboard queries
let cachedClientServices = null;
let lastCheckedTimestamp = null;

const RETRY_DELAY_MS = 1500;

/** Fetches with a time limit. A dropped connection is tried once more, so one network blip is not shown as an error. */
async function fetchWithRetry(url, { timeoutMs, ...options }, service) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      if (error.name === 'TimeoutError') throw new Error(`${service} did not answer within ${timeoutMs / 1000} seconds`);
      if (attempt === 2) throw new Error(`Could not connect to ${service} (tried twice)`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}

/**
 * Generic Brevo Account API and Daily Quota Health Check
 */
async function checkBrevoAccount({
  id,
  projectName,
  serviceType = 'Email (Brevo API)',
  apiKey,
  envKeyName,
  statusKey,
}) {
  const startTime = Date.now();

  if (!apiKey) {
    return {
      id,
      projectName,
      serviceType,
      status: 'error',
      statusCode: null,
      latencyMs: 0,
      details: { error: `${envKeyName} is not configured in backend .env` },
      lastChecked: new Date(),
    };
  }

  try {
    const response = await fetchWithRetry('https://api.brevo.com/v3/account', {
      timeoutMs: 12000,
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
      },
    }, 'Brevo');

    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const errorMsg = errData.message || `HTTP ${response.status} ${response.statusText}`;

      await reportState(statusKey, 'error', {
        projectName,
        title: 'Email service is not working',
        level: 'critical',
        type: 'EMAIL_FAILURE',
        message: `Brevo Email API failed: ${errorMsg}`,
        statusCode: response.status,
        latencyMs,
        transient: response.status >= 500 || response.status === 429,
        details: {
          Issue: 'Brevo refused the connection',
          Error: errorMsg,
          'What Happened': 'Customers will not receive order or enquiry emails.',
          'How to Resolve': 'In Brevo, check the API key, the authorised IP list and the account status.',
          Status: response.status,
        },
      });

      return {
        id,
        projectName,
        serviceType,
        status: 'error',
        statusCode: response.status,
        latencyMs,
        details: { error: errorMsg },
        lastChecked: new Date(),
      };
    }

    const data = await response.json();
    const plan = data.plan?.[0] || {};
    const remainingCredits = plan.credits ?? 'Unknown';
    const planType = plan.type || 'Free';
    const relayEnabled = data.relay?.enabled ?? false;

    // Check if credits are low / depleted (< 15 emails remaining)
    const isQuotaExceeded = typeof remainingCredits === 'number' && remainingCredits <= 0;
    const isQuotaWarning = typeof remainingCredits === 'number' && remainingCredits <= 15 && remainingCredits > 0;

    let currentStatus = 'healthy';
    if (isQuotaExceeded) currentStatus = 'quota_exceeded';
    else if (isQuotaWarning) currentStatus = 'quota_warning';

    const quotaAlert = {
      healthy: {
        title: 'Email service is working again',
        resolves: ['EMAIL_FAILURE', 'EMAIL_QUOTA_WARNING', 'EMAIL_QUOTA_EXCEEDED'],
        level: 'success',
        details: { 'Credits left': remainingCredits },
      },
      quota_warning: {
        title: 'Email limit is almost used up',
        level: 'warn',
        type: 'EMAIL_QUOTA_WARNING',
        message: `Only ${remainingCredits} Brevo emails left`,
        details: { Issue: `Only ${remainingCredits} emails left`, 'How to Resolve': 'Wait for the daily reset or add Brevo credits.' },
      },
      quota_exceeded: {
        title: 'Email limit is used up',
        level: 'critical',
        type: 'EMAIL_QUOTA_EXCEEDED',
        message: 'Brevo email limit reached: 0 credits left',
        details: {
          Issue: 'No email credits left in Brevo',
          'What Happened': 'Customers will not receive emails until the limit resets.',
          'How to Resolve': 'Wait for the daily reset or upgrade the Brevo plan.',
        },
      },
    }[currentStatus];
    await reportState(statusKey, currentStatus, { projectName, statusCode: 200, latencyMs, ...quotaAlert });

    return {
      id,
      projectName,
      serviceType,
      status: currentStatus,
      statusCode: 200,
      latencyMs,
      details: {
        plan: planType,
        credits: remainingCredits,
        creditsType: plan.creditsType || 'daily send limit',
        relayActive: relayEnabled,
        accountEmail: data.email,
        companyName: data.companyName,
      },
      lastChecked: new Date(),
    };
  } catch (error) {
    const latencyMs = Date.now() - startTime;
    const errorMsg = error.message;

    await reportState(statusKey, 'error', {
      projectName,
      title: 'Email service is not reachable',
      level: 'critical',
      type: 'EMAIL_FAILURE',
      message: errorMsg,
      statusCode: 0,
      latencyMs,
      transient: true,
      details: {
        Issue: 'Brevo did not answer two checks in a row',
        Error: errorMsg,
        'How to Resolve': 'Check status.brevo.com. No change is needed in the project if Brevo is down.',
      },
    });

    return {
      id,
      projectName,
      serviceType,
      status: 'error',
      statusCode: 0,
      latencyMs,
      details: { error: errorMsg },
      lastChecked: new Date(),
    };
  }
}

/**
 * Generic Telegram Bot Health Check
 */
async function checkTelegramBot({
  id,
  projectName,
  serviceType = 'Telegram Notification Bot',
  token,
  chatId,
  envTokenName,
  statusKey,
}) {
  const startTime = Date.now();

  if (!token) {
    return {
      id,
      projectName,
      serviceType,
      status: 'error',
      statusCode: null,
      latencyMs: 0,
      details: { error: `${envTokenName} not configured in backend .env` },
      lastChecked: new Date(),
    };
  }

  try {
    const response = await fetchWithRetry(`https://api.telegram.org/bot${token}/getMe`, {
      timeoutMs: 10000,
      method: 'GET',
    }, 'Telegram');

    const latencyMs = Date.now() - startTime;
    const data = await response.json();

    if (!response.ok || !data.ok) {
      const errorMsg = data.description || `HTTP ${response.status} ${response.statusText}`;

      await reportState(statusKey, 'error', {
        projectName,
        title: 'Client Telegram bot is not working',
        level: 'critical',
        type: 'TELEGRAM_FAILURE',
        message: `Telegram bot check failed: ${errorMsg}`,
        statusCode: response.status,
        latencyMs,
        transient: response.status >= 500 || response.status === 429,
        details: {
          Issue: 'Telegram rejected the bot token',
          Error: errorMsg,
          'What Happened': 'The client will not receive order notifications.',
          'How to Resolve': 'Check the bot token with @BotFather and update it in Render.',
          Status: response.status,
        },
      });

      return {
        id,
        projectName,
        serviceType,
        status: 'error',
        statusCode: response.status,
        latencyMs,
        details: { error: errorMsg },
        lastChecked: new Date(),
      };
    }

    const bot = data.result;

    await reportState(statusKey, 'healthy', {
      projectName,
      title: 'Client Telegram bot is working again',
      resolves: ['TELEGRAM_FAILURE'],
      level: 'success',
      details: { Bot: `@${bot.username}` },
    });

    return {
      id,
      projectName,
      serviceType,
      status: 'healthy',
      statusCode: 200,
      latencyMs,
      details: {
        botName: bot.first_name,
        botUsername: `@${bot.username}`,
        botId: bot.id,
        connectedGroup: chatId || 'Configured in client .env',
        canJoinGroups: bot.can_join_groups,
      },
      lastChecked: new Date(),
    };
  } catch (error) {
    const latencyMs = Date.now() - startTime;
    const errorMsg = error.message;

    await reportState(statusKey, 'error', {
      projectName,
      title: 'Client Telegram bot is not reachable',
      level: 'critical',
      type: 'TELEGRAM_FAILURE',
      message: errorMsg,
      statusCode: 0,
      latencyMs,
      transient: true,
      details: {
        Issue: 'Telegram did not answer two checks in a row',
        Error: errorMsg,
        'How to Resolve': 'Usually a short Telegram outage. Check again in a few minutes.',
      },
    });

    return {
      id,
      projectName,
      serviceType,
      status: 'error',
      statusCode: 0,
      latencyMs,
      details: { error: errorMsg },
      lastChecked: new Date(),
    };
  }
}

/**
 * 1. Check Sakthi Frozen Foods Brevo Email API & Quota
 */
export async function checkSakthiBrevoEmail() {
  return checkBrevoAccount({
    id: 'sakthi-brevo',
    projectName: 'Sakthi Frozen Foods',
    serviceType: 'Email (Brevo API)',
    apiKey: process.env.SAKTHI_BREVO_API_KEY,
    envKeyName: 'SAKTHI_BREVO_API_KEY',
    statusKey: 'sakthiBrevo',
  });
}

/**
 * 2. Check Sakthi Frozen Foods Telegram Order Bot
 */
export async function checkSakthiTelegram() {
  return checkTelegramBot({
    id: 'sakthi-telegram',
    projectName: 'Sakthi Frozen Foods',
    serviceType: 'Telegram Notification Bot',
    token: process.env.SAKTHI_TELEGRAM_BOT_TOKEN,
    chatId: process.env.SAKTHI_TELEGRAM_CHAT_ID,
    envTokenName: 'SAKTHI_TELEGRAM_BOT_TOKEN',
    statusKey: 'sakthiTelegram',
  });
}

/**
 * 3. Check The Chocolate Mine Brevo Email API & Quota
 */
export async function checkChocolateMineBrevoEmail() {
  return checkBrevoAccount({
    id: 'chocolate-mine-brevo',
    projectName: 'The Chocolate Mine',
    serviceType: 'Email (Brevo API)',
    apiKey: process.env.CHOCOLATE_MINE_BREVO_API_KEY || process.env.BREVO_API_KEY,
    envKeyName: 'CHOCOLATE_MINE_BREVO_API_KEY',
    statusKey: 'chocolateMineBrevo',
  });
}

/**
 * Backward compatibility alias for Chocolate Mine email check
 */
export const checkChocolateMineSmtp = checkChocolateMineBrevoEmail;

/**
 * 4. Check The Chocolate Mine Telegram Alert Bot
 */
export async function checkChocolateMineTelegram() {
  return checkTelegramBot({
    id: 'chocolate-mine-telegram',
    projectName: 'The Chocolate Mine',
    serviceType: 'Telegram Notification Bot',
    token: process.env.CHOCOLATE_MINE_TELEGRAM_BOT_TOKEN,
    chatId: process.env.CHOCOLATE_MINE_TELEGRAM_CHAT_ID,
    envTokenName: 'CHOCOLATE_MINE_TELEGRAM_BOT_TOKEN',
    statusKey: 'chocolateMineTelegram',
  });
}

/**
 * 5. Check HM Brand Brevo Email API & Quota
 */
export async function checkHmBrandBrevoEmail() {
  return checkBrevoAccount({
    id: 'hm-brand-brevo',
    projectName: 'HM Brand',
    apiKey: process.env.HM_BRAND_BREVO_API_KEY,
    envKeyName: 'HM_BRAND_BREVO_API_KEY',
    statusKey: 'hmBrandBrevo',
  });
}

/**
 * 6. Check HM Brand Telegram Order Bot
 */
export async function checkHmBrandTelegram() {
  return checkTelegramBot({
    id: 'hm-brand-telegram',
    projectName: 'HM Brand',
    token: process.env.HM_BRAND_TELEGRAM_BOT_TOKEN,
    chatId: process.env.HM_BRAND_TELEGRAM_CHAT_ID,
    envTokenName: 'HM_BRAND_TELEGRAM_BOT_TOKEN',
    statusKey: 'hmBrandTelegram',
  });
}

const CLIENT_CHECKS = [
  ['sakthi-brevo', 'Sakthi Frozen Foods', 'Email', checkSakthiBrevoEmail],
  ['sakthi-telegram', 'Sakthi Frozen Foods', 'Telegram', checkSakthiTelegram],
  ['chocolate-mine-brevo', 'The Chocolate Mine', 'Email', checkChocolateMineBrevoEmail],
  ['chocolate-mine-telegram', 'The Chocolate Mine', 'Telegram', checkChocolateMineTelegram],
  ['hm-brand-brevo', 'HM Brand', 'Email', checkHmBrandBrevoEmail],
  ['hm-brand-telegram', 'HM Brand', 'Telegram', checkHmBrandTelegram],
];

/**
 * 7. Run All Client Service Checks
 * @param {boolean} [forceTelegramSummary=false]
 */
export async function checkAllClientServices(forceTelegramSummary = false) {
  console.log(`🔍 [CLIENT SERVICES MONITOR] Checking ${CLIENT_CHECKS.length} email and Telegram services...`);

  const results = await Promise.allSettled(CLIENT_CHECKS.map(([, , , check]) => check()));
  const services = results.map((result, index) => {
    if (result.status === 'fulfilled') return result.value;
    const [id, projectName, serviceType] = CLIENT_CHECKS[index];
    return { id, projectName, serviceType, status: 'error', details: { error: result.reason?.message || 'Check failed' }, lastChecked: new Date() };
  });

  cachedClientServices = services;
  lastCheckedTimestamp = new Date();

  // If user requested manual test from admin dashboard, send summary to Telegram
  if (forceTelegramSummary) {
    const describe = ({ status, details }) => {
      if (status !== 'healthy') return `❌ ${details?.error || status}`;
      return details?.botUsername ? `✅ Active (${details.botUsername})` : `✅ Healthy (${details?.credits ?? 0} Brevo credits)`;
    };
    await sendTelegramAlert({
      title: 'Manual Client Services Audit',
      level: services.some((service) => service.status !== 'healthy') ? 'warn' : 'success',
      details: {
        ...Object.fromEntries(services.map((service, index) => [`${CLIENT_CHECKS[index][1]} ${CLIENT_CHECKS[index][2]}`, describe(service)])),
        'Audited By': 'AK Webflair Admin Control Center',
      },
      footer: 'Client project monitoring is operating strictly from central admin.',
    });
  }

  return {
    success: true,
    lastChecked: lastCheckedTimestamp,
    services,
  };
}

/**
 * Returns latest cached results or checks fresh if never run
 */
export async function getClientServicesStatus() {
  if (!cachedClientServices) {
    return await checkAllClientServices(false);
  }
  return {
    success: true,
    lastChecked: lastCheckedTimestamp,
    services: cachedClientServices,
  };
}
