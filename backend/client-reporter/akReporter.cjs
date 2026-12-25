'use strict';
/**
 * AK Webflair error reporter for Express backends (Node 18+, no dependencies).
 * Sends real server errors to the central backend, which alerts Telegram.
 * Setup: see README.md in this folder.
 */
const { AsyncLocalStorage } = require('node:async_hooks');
const { spawnSync } = require('node:child_process');
const util = require('node:util');

const MAX_REPORTS_PER_MINUTE = 60;

function redact(text) {
  return String(text)
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1***@')
    .replace(/\bbot\d+:[\w-]+/g, 'bot***')
    .replace(/\bBearer\s+[\w.~+/=-]+/gi, 'Bearer ***')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, '***')
    .replace(/\b(xkeysib|xsmtpsib|rzp_live|rzp_test|sk|pk)[-_][\w-]{8,}/g, '$1-***')
    .replace(/((?:password|passwd|secret|token|api[-_]?key|otp)["']?\s*[:=]\s*["']?)[^\s"',}&]+/gi, '$1***')
    .replace(/[\w.+-]+@([\w-]+\.[\w.-]+)/g, '***@$1');
}

function describeError(args) {
  const error = args.find((arg) => arg instanceof Error);
  const message = args
    .map((arg) => (arg instanceof Error ? arg.message : typeof arg === 'string' ? arg : util.inspect(arg, { depth: 2 })))
    .join(' ')
    // Drop logger prefixes such as "[ERROR] 2026-01-01T10:00:00.000Z: ".
    .replace(/^\[ERROR\]\s*(\d{4}-\d\d-\d\dT[\d:.]+Z)?:?\s*/i, '')
    .trim();
  return {
    message: redact(message).slice(0, 1000) || 'Unknown error',
    stack: error && error.stack ? redact(error.stack).slice(0, 1500) : '',
  };
}

/** First stack line that is the app's own code, e.g. "src/orders.js:42". */
function sourceLine(stack) {
  const line = String(stack || '')
    .split('\n')
    .find((entry) => /^\s*at /.test(entry) && !/node_modules|node:|<anonymous>/.test(entry));
  if (!line) return '';
  const location = line.replace(/^\s*at\s+/, '').replace(/^.*\((.*)\)$/, '$1').replace(/^file:\/+/, '').replace(/\\/g, '/');
  const cwd = process.cwd().replace(/\\/g, '/');
  return location.replace(`${cwd}/`, '').replace(cwd.replace(/^\//, '') + '/', '');
}

/**
 * @param {object} options
 * @param {string} options.projectName Name shown in Telegram
 * @param {string} [options.url] Central backend URL (default: AK_MONITOR_URL)
 * @param {(payload: object) => Promise<any>} [options.transport] Replaces the HTTP call
 */
function createReporter({
  projectName,
  url = process.env.AK_MONITOR_URL,
  environment = process.env.NODE_ENV || 'production',
  ignorePaths = ['/health', '/api/health'],
  transport,
}) {
  const context = new AsyncLocalStorage();
  const originalConsoleError = console.error.bind(console);
  const endpoint = url ? `${url.replace(/\/$/, '')}/api/logs/ingest` : '';
  const pending = new Set();
  let recent = [];

  if (!transport && !endpoint) {
    console.warn('[ak-reporter] AK_MONITOR_URL is not set: errors will NOT reach central monitoring.');
  }

  async function post(payload) {
    // The central server can take ~30s to wake up, so allow time and retry.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(45000),
        });
        if (response.ok) return;
        if (response.status < 500 && response.status !== 429) break;
      } catch { /* retry below */ }
      await new Promise((resolve) => setTimeout(resolve, 5000 * (attempt + 1)).unref());
    }
    console.warn('[ak-reporter] Could not deliver an error report to central monitoring.');
  }

  function report({ message, level = 'error', type = 'APP_ERROR', statusCode, details = {} }) {
    if (!transport && !endpoint) return;
    const now = Date.now();
    recent = recent.filter((time) => now - time < 60000);
    if (recent.length >= MAX_REPORTS_PER_MINUTE) return;
    recent.push(now);

    const payload = { projectName, environment, level, type, message: redact(message).slice(0, 1000), statusCode, details };
    pending.add(payload);
    // "muted" stops an error raised while reporting from being reported again.
    context.run({ muted: true }, () => {
      Promise.resolve()
        .then(() => (transport ? transport(payload) : post(payload)))
        .catch(() => {})
        .finally(() => pending.delete(payload));
    });
  }

  console.error = (...args) => {
    originalConsoleError(...args);
    const store = context.getStore();
    if (store && store.muted) return;
    const error = describeError(args);
    if (store && store.errors) {
      if (store.finished) reportLogged(error, store);
      else if (store.errors.length < 5) store.errors.push(error);
      return;
    }
    reportLogged(error);
  };

  function reportLogged(error, request) {
    report({
      message: error.message,
      type: 'APP_ERROR',
      details: {
        ...(request ? { method: request.method, endpoint: request.path } : {}),
        source: sourceLine(error.stack),
        stack: error.stack,
      },
    });
  }

  function middleware(req, res, next) {
    const path = String(req.originalUrl || req.url).split('?')[0];
    if (ignorePaths.includes(path)) return next();

    const store = { errors: [], method: req.method, path, finished: false };
    const startedAt = Date.now();
    let responseMessage = '';

    const originalJson = res.json;
    res.json = function json(body) {
      if (res.statusCode >= 500 && body && typeof body === 'object') {
        const text = body.message || body.error;
        if (text) responseMessage = typeof text === 'string' ? text : util.inspect(text, { depth: 1 });
      }
      return originalJson.call(this, body);
    };

    res.on('finish', () => {
      store.finished = true;
      if (res.statusCode < 500) {
        store.errors.forEach((error) => reportLogged(error, store));
        return;
      }
      const logged = store.errors[0];
      report({
        message: (logged && logged.message) || responseMessage || `HTTP ${res.statusCode} returned without an error message`,
        level: 'critical',
        type: 'STATUS_ERROR',
        statusCode: res.statusCode,
        details: {
          method: req.method,
          endpoint: path,
          source: sourceLine(logged && logged.stack),
          stack: (logged && logged.stack) || '',
          durationMs: Date.now() - startedAt,
        },
      });
    });

    return context.run(store, next);
  }

  // Observes crashes without changing how the app handles them.
  process.on('uncaughtExceptionMonitor', (error) => {
    const described = describeError([error instanceof Error ? error : String(error)]);
    report({
      message: described.message,
      level: 'critical',
      type: 'SERVER_CRASH',
      details: { source: sourceLine(described.stack), stack: described.stack },
    });
  });

  // Async requests die with the process, so deliver what is left synchronously.
  process.on('exit', () => {
    if (transport || !endpoint || pending.size === 0) return;
    const script = `let s='';process.stdin.on('data',d=>s+=d).on('end',()=>Promise.all(JSON.parse(s).map(p=>fetch(process.argv[1],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)}).catch(()=>{}))))`;
    spawnSync(process.execPath, ['-e', script, endpoint], {
      input: JSON.stringify([...pending].slice(0, 10)),
      timeout: 8000,
      windowsHide: true,
    });
  });

  return { middleware, report };
}

module.exports = { createReporter, redact, sourceLine };
