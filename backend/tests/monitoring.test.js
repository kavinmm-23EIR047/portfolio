import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAlertPipeline, normalizeEvent, buildAlert } from '../utils/alertPipeline.js';
import { formatTelegramAlert } from '../utils/telegramAlert.js';
import { evaluateProbe, planAlert, formatDuration } from '../utils/healthRules.js';
import akReporter from '../client-reporter/akReporter.cjs';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fakePipeline(options = {}) {
  const alerts = [];
  const logs = [];
  let repeats = 0;
  const state = { online: true };
  const pipeline = createAlertPipeline({
    send: async (alert) => { if (state.online) alerts.push(alert); return state.online; },
    saveLog: async (doc) => { logs.push(doc); return { _id: logs.length }; },
    addRepeat: async () => { repeats += 1; },
    markSent: async (id) => { logs[id - 1].telegramSent = true; },
    ...options,
  });
  return { ...pipeline, alerts, logs, state, repeatCount: () => repeats };
}

const orderError = (id) => ({
  projectName: 'Shop', type: 'STATUS_ERROR', statusCode: 500, level: 'critical',
  message: `Cannot read properties of undefined (order ${id})`, details: { method: 'POST', endpoint: `/api/orders/${id}` },
});

test('identical errors give one alert, then one summary', async () => {
  const p = fakePipeline({ windowMs: 150 });
  await Promise.all([1, 2, 3, 4].map((id) => p.notify(orderError(id))));
  assert.equal(p.alerts.length, 1);
  assert.equal(p.logs.length, 1);
  assert.equal(p.logs[0].telegramSent, true);
  assert.equal(p.repeatCount(), 3);
  await wait(250);
  assert.equal(p.alerts.length, 2);
  assert.match(p.alerts[1].details.Repeated, /^3 more times/);
});

test('different errors alert separately', async () => {
  const p = fakePipeline();
  await p.notify(orderError(1));
  await p.notify({ ...orderError(1), projectName: 'Other shop' });
  assert.equal(p.alerts.length, 2);
});

test('an alert Telegram did not accept is recorded as unsent and retried', async () => {
  const p = fakePipeline({ windowMs: 100 });
  p.state.online = false;
  await p.notify(orderError(1));
  assert.equal(p.logs[0].telegramSent, false);
  p.state.online = true;
  await wait(180);
  assert.equal(p.alerts.length, 1);
  assert.equal(p.logs[0].telegramSent, true);
});

test('ordinary 4xx is logged only, until it piles up', async () => {
  const p = fakePipeline({ clientErrorThreshold: 5 });
  const login = { projectName: 'Shop', statusCode: 401, message: 'Wrong password' };
  for (let i = 0; i < 4; i += 1) await p.notify(login);
  assert.equal(p.alerts.length, 0);
  await p.notify(login);
  assert.equal(p.alerts.length, 1);
});

test('a flood of different errors is capped, and a failed database does not block alerts', async () => {
  const p = fakePipeline({ maxAlertsPerMinute: 3, saveLog: async () => { throw new Error('db down'); } });
  for (const name of ['a', 'b', 'c', 'd', 'e']) await p.notify({ projectName: name, level: 'error', message: 'x' });
  assert.equal(p.alerts.length, 3);
});

test('bad input is normalised instead of rejected', () => {
  const event = normalizeEvent({ level: 'FATAL', message: { a: 1 }, details: 'text', statusCode: 'abc', projectName: 5 });
  assert.deepEqual([event.level, event.message, event.statusCode, event.projectName], ['critical', '{"a":1}', null, '5']);
  assert.deepEqual(event.details, {});
  assert.equal(normalizeEvent().message, 'No message provided');
});

test('template is escaped, ordered and within the Telegram limit', () => {
  const message = formatTelegramAlert(buildAlert(normalizeEvent({
    ...orderError(7), projectName: 'A & B <Shop>', message: 'MongoServerSelectionError: <timeout> & retry',
  })));
  assert.match(message, /A &amp; B &lt;Shop&gt;/);
  assert.ok(message.indexOf('Problem:') < message.indexOf('Error:') && message.indexOf('Error:') < message.indexOf('Fix:'));
  assert.match(message, /Database not reachable/);
  const details = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, '<&>'.repeat(300)]));
  assert.ok(formatTelegramAlert({ title: 'x'.repeat(9000), details }).length <= 4096);
});

test('health rules recognise real problems', () => {
  assert.equal(evaluateProbe({ status: 200, body: 'running' }).healthy, true);
  assert.equal(evaluateProbe({ status: 200, body: '{"success":true,"status":"ready","database":"connected"}' }).healthy, true);
  assert.match(evaluateProbe({ status: 200, body: '{"success":true,"database":"disconnected"}' }).issue, /Database/);
  assert.match(evaluateProbe({ status: 404, routing: 'no-server' }).issue, /No service/);
  assert.match(evaluateProbe({ status: 503, body: 'This service has been suspended by its owner.' }).issue, /suspended/);
  assert.equal(evaluateProbe({ status: 200, body: '{"success":false}' }).healthy, false);
  assert.equal(evaluateProbe({ status: 0, networkError: 'No answer' }).healthy, false);
});

test('down alerts: one, then hourly, then recovery', () => {
  const now = new Date();
  assert.equal(planAlert({}, false, now), 'down');
  assert.equal(planAlert({ lastAlertAt: new Date(now - 5 * 60000) }, false, now), null);
  assert.equal(planAlert({ lastAlertAt: new Date(now - 61 * 60000) }, false, now), 'reminder');
  assert.equal(planAlert({ lastAlertAt: now }, true, now), 'recovered');
  assert.equal(planAlert({}, true, now), null);
  assert.equal(formatDuration(75 * 60000), '1 h 15 min');
});

test('secrets are masked', () => {
  const masked = akReporter.redact('mongodb+srv://user:pw1@host/db Bearer abc.def password=hunter2 me@mail.com');
  assert.doesNotMatch(masked, /pw1|abc\.def|hunter2|me@/);
});

async function centralStub() {
  const received = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; }).on('end', () => {
      received.push(JSON.parse(body));
      res.writeHead(201).end('{}');
    });
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { received, url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

const clientApp = `
const express = require('express');
const { createReporter } = require('./client-reporter/akReporter.cjs');
const app = express();
app.use(createReporter({ projectName: 'Client' }).middleware);
app.use(express.json());
app.get('/health', (q, r) => r.status(503).json({ message: 'skip me' }));
app.post('/orders', async (q, r) => { await null; try { null.id } catch (e) { console.error('Order failed:', e); r.status(500).json({ message: 'Server error' }); } });
app.get('/silent', (q, r) => r.status(502).json({ message: 'Razorpay is down' }));
app.get('/login', (q, r) => r.status(401).json({ message: 'no' }));
app.get('/crash', () => setImmediate(() => { throw new Error('boom crash'); }));
const s = app.listen(0, '127.0.0.1', () => console.log('PORT ' + s.address().port));
`;

test('client reporter sends real errors, and delivers a crash before exit', { timeout: 30000 }, async (t) => {
  const central = await centralStub();
  const child = spawn(process.execPath, ['-e', clientApp], { cwd: backendDir, env: { ...process.env, AK_MONITOR_URL: central.url } });
  t.after(() => { child.kill(); central.close(); });
  const [output] = await once(child.stdout, 'data');
  const base = `http://127.0.0.1:${String(output).match(/PORT (\d+)/)[1]}`;

  await fetch(`${base}/health`);
  await fetch(`${base}/login`);
  await fetch(`${base}/orders?token=abc`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"a":1}' });
  await fetch(`${base}/silent`);
  for (let i = 0; i < 50 && central.received.length < 2; i += 1) await wait(50);

  assert.equal(central.received.length, 2);
  const order = central.received.find((log) => log.details.endpoint === '/orders');
  assert.match(order.message, /Order failed: Cannot read properties of null/);
  assert.equal(order.statusCode, 500);
  assert.equal(central.received.find((log) => log.statusCode === 502).message, 'Razorpay is down');

  const exited = once(child, 'exit');
  fetch(`${base}/crash`).catch(() => {});
  const [code] = await exited;
  assert.notEqual(code, 0);
  assert.ok(central.received.some((log) => log.type === 'SERVER_CRASH' && /boom crash/.test(log.message)));
});

test('central server starts, reports health and rejects bad JSON cleanly', { timeout: 30000 }, async (t) => {
  // Empty values stop dotenv loading the real database and Telegram settings.
  const child = spawn(process.execPath, ['server.js'], {
    cwd: backendDir,
    env: { ...process.env, PORT: '5987', MONGODB_URI: '', TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '', RENDER: '' },
  });
  t.after(() => child.kill());
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  for (let i = 0; i < 200 && !output.includes('Server running'); i += 1) await wait(100);
  assert.match(output, /Server running/);

  const health = await fetch('http://127.0.0.1:5987/api/health');
  assert.equal(health.status, 503);
  assert.equal((await health.json()).database, 'disconnected');
  const bad = await fetch('http://127.0.0.1:5987/api/logs/ingest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(bad.status, 400);
});
