import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLogQuery, parseClearQuery } from '../utils/logQueries.js';

test('log filters are built from the page controls', () => {
  assert.deepEqual(parseLogQuery({ project: 'ALL', level: 'ALL', status: 'ALL' }).filter, {});
  const { filter, page, limit } = parseLogQuery({ project: 'Shop', level: 'problems', status: '5xx', page: '3', limit: '9999' });
  assert.deepEqual(filter.$and, [
    { projectName: 'Shop' }, { level: { $in: ['error', 'critical'] } }, { statusCode: { $gte: 500, $lt: 600 } },
  ]);
  assert.deepEqual([page, limit], [3, 200]);
});

test('open problems leave out recovered errors', () => {
  assert.deepEqual(parseLogQuery({ level: 'open' }).filter.$and, [{ level: { $in: ['error', 'critical'] }, resolved: { $ne: true } }]);
});

test('unsafe input cannot reach the database', () => {
  assert.deepEqual(parseLogQuery({ project: { $ne: '' }, level: { $ne: '' }, status: { $gt: 1 } }).filter, {});
  const { filter } = parseLogQuery({ search: 'orders(' });
  assert.equal(filter.$and[0].$or[0].message.$regex, 'orders\\(');
});

test('an invalid clean-up age is refused instead of deleting everything', () => {
  for (const olderThanDays of ['', '0', 'abc', '-5', ['1', '2'], { $gt: 0 }]) assert.equal(parseClearQuery({ olderThanDays }), null);
  assert.deepEqual(parseClearQuery({}), {});
  assert.equal(parseClearQuery({ olderThanDays: '7' }, 8 * 86400000).createdAt.$lt.getTime(), 86400000);
});
