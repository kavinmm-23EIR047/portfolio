import test from 'node:test';
import assert from 'node:assert/strict';
import RenderUsage from '../models/RenderUsage.js';
import SystemLog from '../models/SystemLog.js';
import { runningSeconds, summarizeWorkspaces, checkRenderUsage } from '../utils/renderUsage.js';

const at = (minutes) => new Date(Date.UTC(2026, 11, 20, 0, minutes)).toISOString();
const row = (id, workspaceId, hours, observedHours) => ({
  serviceId: id, name: id, workspaceId, seconds: hours * 3600,
  countedFrom: new Date(Date.UTC(2026, 11, 1)), countedUntil: new Date(Date.UTC(2026, 11, 1, observedHours)),
});

test('running time ignores sleep, deploy overlap and readings outside the window', () => {
  const series = (...minutes) => ({ values: minutes.map((minute) => ({ timestamp: at(minute), value: 5e7 })) });
  const seconds = (list, from, to) => runningSeconds(list, Date.parse(at(from)), Date.parse(at(to)));
  assert.equal(seconds([series(0, 5, 10, 40, 45)], 0, 60), 1500);
  assert.equal(seconds([series(0, 5, 10), series(10, 15)], 0, 20), 1200);
  assert.equal(seconds([series(0, 5, 10)], 5, 10), 300);
  assert.equal(seconds([series(0, 60)], 0, 120), 7200);
  assert.equal(seconds([], 0, 60), 0);
});

test('the limit is shared by all services of a workspace', () => {
  const now = new Date(Date.UTC(2026, 11, 11));
  const [one, two, full] = summarizeWorkspaces([
    row('a', 'w1', 240, 240), row('b', 'w2', 240, 240), row('c', 'w2', 240, 240), row('d', 'w3', 700, 744),
  ], now);
  assert.deepEqual([one.state, Math.round(one.projectedHours)], ['healthy', 744]);
  assert.deepEqual([two.state, two.hours, Math.round(two.projectedHours)], ['will_exceed', 480, 1488]);
  assert.equal(full.state, 'nearly_used');
});

test('only free services are counted, and a bad key does not stop the other account', async () => {
  process.env.RENDER_API_KEYS = 'bad, good';
  process.env.TELEGRAM_BOT_TOKEN = '';
  const saved = [];
  SystemLog.create = async (doc) => doc;
  RenderUsage.findOne = async () => null;
  RenderUsage.find = async () => [];
  RenderUsage.updateOne = async (filter, update) => saved.push({ ...filter, ...update.$set, ...update.$inc });
  globalThis.fetch = async (url, { headers }) => {
    if (headers.Authorization !== 'Bearer good') return Response.json({}, { status: 401 });
    if (url.includes('/owners')) return Response.json([{ owner: { id: 'tea-1', name: 'Clients' } }]);
    if (url.includes('/metrics')) return Response.json([{ labels: [], unit: '', values: [{ timestamp: new Date().toISOString(), value: 1 }] }]);
    return Response.json(['free', 'starter'].map((plan) => ({
      cursor: plan, service: { id: `srv-${plan}`, name: plan, ownerId: 'tea-1', createdAt: at(0), suspended: 'not_suspended', serviceDetails: { plan, url: 'https://x.onrender.com' } },
    })));
  };
  await checkRenderUsage({ force: true });
  assert.deepEqual(saved.map((item) => [item.serviceId, item.workspaceName]), [['srv-free', 'Clients']]);
});
