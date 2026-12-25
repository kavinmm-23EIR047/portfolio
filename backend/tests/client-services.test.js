import test from 'node:test';
import assert from 'node:assert/strict';
import SystemLog from '../models/SystemLog.js';

for (const client of ['SAKTHI', 'CHOCOLATE_MINE', 'HM_BRAND']) {
  process.env[`${client}_BREVO_API_KEY`] = 'key';
  process.env[`${client}_TELEGRAM_BOT_TOKEN`] = 'token';
}
SystemLog.updateMany = async () => {};
globalThis.fetch = async (url) => Response.json(url.includes('brevo')
  ? { plan: [{ credits: 200 }] }
  : { ok: true, result: { username: 'shop_bot' } });

const { checkAllClientServices } = await import('../utils/clientServicesMonitor.js');

test('email and Telegram of every client are checked', async () => {
  const { services } = await checkAllClientServices();
  assert.deepEqual(services.map((service) => service.id), [
    'sakthi-brevo', 'sakthi-telegram', 'chocolate-mine-brevo', 'chocolate-mine-telegram', 'hm-brand-brevo', 'hm-brand-telegram',
  ]);
  assert.ok(services.every((service) => service.status === 'healthy' && service.projectName));
});

test('one dropped connection is retried, a lasting one is reported clearly', async (t) => {
  const working = globalThis.fetch;
  t.after(() => { globalThis.fetch = working; });
  let failures = 0;
  globalThis.fetch = async (url) => {
    if (url.includes('telegram') && failures++ < 3) throw new TypeError('fetch failed');
    return working(url);
  };
  const recovered = await checkAllClientServices();
  assert.ok(recovered.services.every((service) => service.status === 'healthy'));

  globalThis.fetch = async (url) => {
    if (url.includes('telegram')) throw new TypeError('fetch failed');
    return working(url);
  };
  const { services } = await checkAllClientServices();
  assert.equal(services.at(-1).status, 'error');
  assert.equal(services.at(-1).details.error, 'Could not connect to Telegram (tried twice)');
});
