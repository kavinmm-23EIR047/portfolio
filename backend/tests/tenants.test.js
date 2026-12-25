import test from 'node:test';
import assert from 'node:assert/strict';
import SystemLog from '../models/SystemLog.js';
import TenantStatus from '../models/TenantStatus.js';
import { evaluateProbe, isDue } from '../utils/healthRules.js';

process.env.TELEGRAM_BOT_TOKEN = 'test';
process.env.TELEGRAM_CHAT_ID = 'test';
process.env.BILLDESK_AK_ADMIN_KEY = 'k'.repeat(32);
process.env.BILLDESK_API_URL = 'https://ollai.test';

const DAY = 86400000;
const messages = [];
const records = new Map();
let bridge = { status: 200, tenants: [] };
let telegramOk = true;

SystemLog.create = async (doc) => doc;
TenantStatus.find = async () => [...records.values()].map((record) => ({ ...record }));
TenantStatus.deleteOne = async ({ tenantId }) => records.delete(tenantId);
TenantStatus.updateOne = async ({ tenantId }, { $set, $setOnInsert = {} }) => {
  records.set(tenantId, { tenantId, ...(records.get(tenantId) || $setOnInsert), ...$set });
};
globalThis.fetch = async (url, options) => {
  if (url.includes('api.telegram.org')) {
    if (!telegramOk) return Response.json({ ok: false, description: 'no' }, { status: 403 });
    messages.push(JSON.parse(options.body).text);
    return Response.json({ ok: true });
  }
  assert.equal(options.headers['x-ak-admin-key'], process.env.BILLDESK_AK_ADMIN_KEY);
  const { status, tenants } = bridge;
  return Response.json(status === 200 ? { totals: { tenants: tenants.length }, tenants } : { message: 'denied' }, { status });
};

const { evaluateTenant, checkOllaibooksTenants, buildTenantDigest } = await import('../utils/ollaibooksMonitor.js');
const tenant = (id, days = 30, extra = {}, status = 'ACTIVE') => ({
  id, name: `Shop ${id}`, isActive: true, isSuspended: false,
  subscriptions: [{ status, currentPeriodEnd: new Date(Date.now() + days * DAY).toISOString(), plan: { name: 'POS' } }],
  ...extra,
});
const check = () => checkOllaibooksTenants({ force: true });

test('tenant states follow the Ollaibooks access rules', () => {
  const state = (value) => evaluateTenant(value).state;
  assert.equal(state(tenant('a')), 'healthy');
  assert.equal(state(tenant('a', 2)), 'expiring');
  assert.equal(state(tenant('a', -1)), 'expired');
  assert.equal(state(tenant('a', 30, {}, 'PAST_DUE')), 'payment_problem');
  assert.equal(state(tenant('a', 30, { isSuspended: true })), 'suspended');
  assert.equal(state(tenant('a', 30, { isActive: false })), 'inactive');
  assert.equal(state(tenant('a', 30, { subscriptions: [] })), 'no_subscription');
});

test('each change alerts once, undelivered alerts retry, deletions are noticed', async () => {
  bridge.tenants = [tenant('a'), tenant('b')];
  await check();
  assert.equal(messages.length, 0);

  bridge.tenants = [tenant('a', -1), tenant('b', 30, { isSuspended: true })];
  telegramOk = false;
  await check();
  telegramOk = true;
  await check();
  await check();
  assert.equal(messages.length, 1);
  assert.match(messages[0], /2 tenants need attention/);
  assert.match(messages[0], /Shop a[\s\S]*Shop b/);

  bridge.tenants = [tenant('a')];
  await check();
  await check();
  assert.equal(messages.length, 2);
  assert.match(messages[1], /Shop b[\s\S]*deleted/);
  assert.match(messages[1], /Shop a[\s\S]*Working normally again/);
  assert.equal(records.size, 1);
});

test('a wrong key alerts once and never marks tenants as deleted', async () => {
  messages.length = 0;
  bridge.status = 401;
  assert.match((await check()).error, /401/);
  await check();
  assert.equal(messages.length, 1);
  assert.match(messages[0], /AK_ADMIN_SERVICE_KEY/);
  assert.equal(records.size, 1);
});

test('a digest of many tenants stays short', () => {
  const digest = buildTenantDigest(Array.from({ length: 40 }, (_, i) => ({ name: `T${i}`, state: 'expired', issue: 'x' })));
  assert.match(digest.details['Not shown'], /^28 more/);
});

test('check intervals are honoured, except while a service is failing', () => {
  const ago = (minutes) => new Date(Date.now() - minutes * 60000);
  assert.equal(isDue({}), true);
  assert.equal(isDue({ checkIntervalMinutes: 30, lastChecked: ago(10) }), false);
  assert.equal(isDue({ checkIntervalMinutes: 30, lastChecked: ago(30) }), true);
  assert.equal(isDue({ checkIntervalMinutes: 5, lastChecked: ago(4.9) }), true);
  assert.equal(isDue({ checkIntervalMinutes: 30, lastChecked: ago(5), consecutiveFailures: 1 }), true);
});

test('the Ollaibooks database error format is recognised', () => {
  const body = JSON.stringify({ status: 'degraded', database: { status: "unhealthy: Can't reach database server" } });
  assert.match(evaluateProbe({ status: 200, body }).issue, /Database/);
});
