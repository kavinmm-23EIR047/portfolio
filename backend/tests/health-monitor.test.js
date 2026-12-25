import test from 'node:test';
import assert from 'node:assert/strict';
import SystemLog from '../models/SystemLog.js';

process.env.TELEGRAM_BOT_TOKEN = 'test';
process.env.TELEGRAM_CHAT_ID = 'test';
process.env.SAKTHI_BREVO_API_KEY = 'test';

const messages = [];
const logs = [];
let siteStatus = 200;
let brevo = { status: 200, body: { plan: [{ credits: 200 }] } };

SystemLog.create = async (doc) => { logs.push(doc); return doc; };
const resolved = [];
SystemLog.updateMany = async (filter, update) => { resolved.push({ project: filter.projectName, types: filter.type.$in, ...update.$set }); };
globalThis.fetch = async (url, options) => {
  if (url.includes('api.telegram.org')) {
    messages.push(JSON.parse(options.body).text);
    return Response.json({ ok: true });
  }
  if (url.includes('api.brevo.com')) return Response.json(brevo.body, { status: brevo.status });
  return Response.json({ success: siteStatus === 200 }, { status: siteStatus });
};

const { pingService } = await import('../utils/healthMonitor.js');
const { checkSakthiBrevoEmail } = await import('../utils/clientServicesMonitor.js');

test('a service going down and up sends exactly one alert each way', { timeout: 60000, concurrency: true }, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const service = { name: 'Shop', url: 'https://shop.test', healthPath: '/health', save: async () => {} };
  const ping = async () => {
    const done = pingService(service);
    for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve));
    t.mock.timers.tick(20000); // the wait before the confirming check
    return done;
  };

  assert.equal((await ping()).status, 'online');
  assert.equal(messages.length, 0);

  siteStatus = 500;
  assert.equal((await ping()).status, 'offline');
  assert.equal((await ping()).status, 'offline');
  assert.equal(messages.length, 1);
  assert.match(messages[0], /Website\/API is down/);
  assert.equal(service.consecutiveFailures, 2);

  siteStatus = 200;
  await ping();
  await ping();
  assert.equal(messages.length, 2);
  assert.match(messages[1], /Back online/);
  assert.deepEqual(logs.map((log) => log.type), ['SERVER_DOWN', 'SERVER_RECOVERED']);
  assert.equal(resolved.length, 1);
  assert.deepEqual([resolved[0].project, resolved[0].types, resolved[0].resolved], ['Shop', ['SERVER_DOWN'], true]);
  assert.ok(resolved[0].resolvedAt instanceof Date);
});

test('email service alerts once per change of state', async () => {
  messages.length = 0;
  await checkSakthiBrevoEmail();
  assert.equal(messages.length, 0);
  brevo = { status: 401, body: { message: 'Key not found' } };
  await checkSakthiBrevoEmail();
  await checkSakthiBrevoEmail();
  assert.equal(messages.length, 1);
  assert.match(messages[0], /Key not found/);
  brevo = { status: 200, body: { plan: [{ credits: 0 }] } };
  await checkSakthiBrevoEmail();
  brevo = { status: 200, body: { plan: [{ credits: 300 }] } };
  await checkSakthiBrevoEmail();
  assert.equal(messages.length, 3);
  assert.match(messages[1], /limit is used up/);
  assert.match(messages[2], /working again/);
});

test('a sleeping server is woken up without a false DOWN alert', { timeout: 60000 }, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  messages.length = 0;
  siteStatus = 502;
  const service = { name: 'Sleepy', url: 'https://sleepy.test', healthPath: '/health', save: async () => {} };
  const settle = async () => { for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve)); };
  const done = pingService(service);
  for (let i = 0; i < 3; i += 1) { await settle(); t.mock.timers.tick(20000); }
  siteStatus = 200;
  await settle();
  t.mock.timers.tick(20000);
  assert.equal((await done).status, 'cold_boot');
  assert.equal(messages.length, 1);
  assert.match(messages[0], /started automatically/);
});

test('a server that never wakes up is reported as down', { timeout: 60000 }, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  messages.length = 0;
  siteStatus = 503;
  const done = pingService({ name: 'Dead', url: 'https://dead.test', healthPath: '/', save: async () => {} });
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 20; j += 1) await new Promise((resolve) => setImmediate(resolve));
    t.mock.timers.tick(20000);
  }
  assert.equal((await done).status, 'offline');
  assert.equal(messages.length, 1);
  assert.match(messages[0], /Website\/API is down/);
});
