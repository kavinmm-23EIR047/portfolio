import SystemLog from '../models/SystemLog.js';

const LEVELS = new Set(['info', 'warn', 'error', 'critical']);
const HOUR_MS = 60 * 60 * 1000;
export const PROBLEM_LEVELS = ['error', 'critical'];

const asText = (value) => (typeof value === 'string' ? value.trim().slice(0, 100) : '');
const chosen = (value) => (asText(value) && asText(value) !== 'ALL' ? asText(value) : '');
const wholeNumber = (value, fallback, max) => {
  const number = Number.parseInt(value, 10);
  return number >= 1 ? Math.min(number, max) : fallback;
};

/** A repeated error keeps its first date, so also match on when it was last seen. */
const seenSince = (date) => ({ $or: [{ createdAt: { $gte: date } }, { lastSeenAt: { $gte: date } }] });

/** Turns the query string of the logs page into a safe database filter. */
export function parseLogQuery(query = {}, now = Date.now()) {
  const and = [];
  if (chosen(query.project)) and.push({ projectName: chosen(query.project) });
  if (chosen(query.type)) and.push({ type: chosen(query.type) });
  if (query.level === 'problems') and.push({ level: { $in: PROBLEM_LEVELS } });
  else if (query.level === 'open') and.push({ level: { $in: PROBLEM_LEVELS }, resolved: { $ne: true } });
  else if (LEVELS.has(query.level)) and.push({ level: query.level });

  const status = chosen(query.status);
  if (/^[45]xx$/.test(status)) and.push({ statusCode: { $gte: status[0] * 100, $lt: status[0] * 100 + 100 } });
  else if (/^\d{3}$/.test(status)) and.push({ statusCode: Number(status) });

  const hours = wholeNumber(query.hours, 0, 24 * 365);
  if (hours) and.push(seenSince(new Date(now - hours * HOUR_MS)));

  const search = asText(query.search);
  if (search) {
    const pattern = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    and.push({ $or: ['message', 'type', 'projectName', 'details.issue', 'details.endpoint'].map((field) => ({ [field]: pattern })) });
  }
  return { filter: and.length ? { $and: and } : {}, page: wholeNumber(query.page, 1, 100000), limit: wholeNumber(query.limit, 100, 200) };
}

/** Returns the filter for a clean-up, or null when the request is not valid. */
export function parseClearQuery(query = {}, now = Date.now()) {
  if (query.olderThanDays === undefined) return {};
  if (!/^\d{1,4}$/.test(query.olderThanDays) || Number(query.olderThanDays) < 1) return null;
  const cutoff = new Date(now - Number(query.olderThanDays) * 24 * HOUR_MS);
  return { createdAt: { $lt: cutoff }, $or: [{ lastSeenAt: null }, { lastSeenAt: { $lt: cutoff } }] };
}

/** Marks earlier errors of a service as recovered. Never throws: a log update must not stop monitoring. */
export async function resolveLogs(projectName, types, resolvedAt) {
  try {
    await SystemLog.updateMany(
      { projectName, type: { $in: types }, resolved: { $ne: true } },
      { $set: { resolved: true, ...(resolvedAt ? { resolvedAt } : {}) } },
    );
  } catch (error) {
    console.warn('⚠️ Could not mark logs as recovered:', error.message);
  }
}

/** Problems per project in the last hours, newest first. */
export function problemSummaryPipeline(hours = 24, now = Date.now()) {
  return [
    { $match: { level: { $in: PROBLEM_LEVELS }, ...seenSince(new Date(now - hours * HOUR_MS)) } },
    { $addFields: { seenAt: { $ifNull: ['$lastSeenAt', '$createdAt'] } } },
    { $sort: { seenAt: -1 } },
    {
      $group: {
        _id: '$projectName',
        count: { $sum: { $add: [1, { $ifNull: ['$repeatCount', 0] }] } },
        lastSeen: { $first: '$seenAt' },
        lastMessage: { $first: '$message' },
        lastStatusCode: { $first: '$statusCode' },
        lastResolved: { $first: '$resolved' },
      },
    },
    { $sort: { lastSeen: -1 } },
  ];
}
