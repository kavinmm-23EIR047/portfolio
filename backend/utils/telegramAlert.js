import dotenv from 'dotenv';
dotenv.config();

const TELEGRAM_LIMIT = 4096;
const LEVELS = {
  critical: '🔴 CRITICAL',
  error: '🟠 ERROR',
  warn: '🟡 WARNING',
  info: 'ℹ️ INFO',
  success: '🟢 OK',
};

// Order and labels of the main lines. Any other detail is listed after these.
const MAIN_FIELDS = [
  ['issue', '❗', 'Problem'],
  ['error', '🧾', 'Error'],
  ['what happened', '📝', 'Reason'],
  ['where', '📍', 'Where'],
  ['how to resolve', '🛠', 'Fix'],
];

const escapeHtml = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clip = (value, max) => {
  const text = String(value).trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

export function formatIstTime(date = new Date()) {
  return `${new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`;
}

/** Builds the one message template used by every alert. */
export function formatTelegramAlert({ title, level = 'info', details = {}, footer = '' }, now = new Date()) {
  const fields = new Map();
  for (const [key, value] of Object.entries(details)) {
    if (value !== undefined && value !== null && value !== '') fields.set(key.toLowerCase(), { key, value });
  }
  const project = fields.get('project')?.value;
  fields.delete('project');

  const build = (max) => {
    const remaining = new Map(fields);
    const lines = [`<b>${LEVELS[level] || LEVELS.info}${project ? ` · ${escapeHtml(clip(project, 80))}` : ''}</b>`];
    lines.push(escapeHtml(clip(title, 150)), '');
    for (const [name, icon, label] of MAIN_FIELDS) {
      const field = remaining.get(name);
      if (!field) continue;
      lines.push(`${icon} <b>${label}:</b> ${escapeHtml(clip(field.value, max))}`);
      remaining.delete(name);
    }
    if (remaining.size > 0 && lines.at(-1) !== '') lines.push('');
    for (const { key, value } of remaining.values()) {
      lines.push(`• <b>${escapeHtml(clip(key, 60))}:</b> ${escapeHtml(clip(value, max))}`);
    }
    if (lines.at(-1) !== '') lines.push('');
    lines.push(`🕒 ${formatIstTime(now)}`);
    if (footer) lines.push(`<i>${escapeHtml(clip(footer, 200))}</i>`);
    return lines.join('\n');
  };

  // Shorten values until the message fits; Telegram rejects longer ones outright.
  for (const max of [500, 250, 100, 40]) {
    const message = build(max);
    if (message.length <= TELEGRAM_LIMIT) return message;
  }
  return escapeHtml(clip(`${project || ''} ${title}`, 500));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends an alert. Returns true only when Telegram confirms delivery.
 * Failures are logged with console.warn: console.error would trigger another alert.
 */
export async function sendTelegramAlert(alert) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.warn('⚠️ Telegram alert skipped: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is missing');
    return false;
  }

  let text = formatTelegramAlert(alert);
  let parseMode = 'HTML';

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    let waitMs = attempt * 1000;
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: parseMode, disable_web_page_preview: true }),
        signal: AbortSignal.timeout(10000),
      });
      const result = await response.json();
      if (result.ok) return true;

      console.warn(`⚠️ Telegram rejected alert "${alert.title}": ${result.description}`);
      if (response.status === 429) {
        waitMs = Math.min(result.parameters?.retry_after || 5, 30) * 1000;
      } else if (response.status === 400 && parseMode && /parse/i.test(result.description || '')) {
        text = text.replace(/<\/?(b|i)>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
        parseMode = undefined;
        waitMs = 0;
      } else if (response.status < 500) {
        return false;
      }
    } catch (error) {
      console.warn(`⚠️ Telegram attempt ${attempt} failed: ${error.message}`);
    }
    if (attempt < 3) await sleep(waitMs);
  }
  return false;
}

/** Sends a test message to verify the Telegram bot configuration. */
export async function testTelegramConnection() {
  return sendTelegramAlert({
    title: 'Test message: Telegram alerts are working',
    level: 'success',
    details: { Project: 'AK Webflair Central Monitor' },
  });
}
