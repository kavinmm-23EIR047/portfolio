import express from 'express';
import SystemLog from '../models/SystemLog.js';
import { notify } from '../utils/alertPipeline.js';
import { parseLogQuery, parseClearQuery, problemSummaryPipeline } from '../utils/logQueries.js';
import { getHttpErrorInfo, HTTP_ERROR_CATALOG } from '../utils/httpErrorGuide.js';

const router = express.Router();

// GET HTTP Error Catalog for reference & Admin Dashboard
router.get('/catalog', (req, res) => {
  res.json({ success: true, catalog: HTTP_ERROR_CATALOG });
});

// This endpoint is public because client apps post to it, so limit each sender.
const INGEST_LIMIT_PER_MINUTE = 120;
let ingestCounts = new Map();
setInterval(() => { ingestCounts = new Map(); }, 60000).unref();

function limitIngest(req, res, next) {
  const count = (ingestCounts.get(req.ip) || 0) + 1;
  ingestCounts.set(req.ip, count);
  if (count > INGEST_LIMIT_PER_MINUTE) {
    return res.status(429).json({ success: false, message: 'Too many logs. Try again in a minute.' });
  }
  next();
}

// Ingest remote log from ANY deployed project or frontend
router.post('/ingest', limitIngest, async (req, res) => {
  const body = req.body || {};
  const result = await notify(body);
  res.status(201).json({
    success: true,
    ...result,
    errorInfo: body.statusCode ? getHttpErrorInfo(body.statusCode, body.message) : null,
  });
});

// GET logs for Admin Dashboard with pagination and filtering
router.get('/', async (req, res) => {
  try {
    const { filter, page, limit } = parseLogQuery(req.query);
    const [logs, totalCount, criticalCount, warnCount, projects] = await Promise.all([
      SystemLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      SystemLog.countDocuments(filter),
      SystemLog.countDocuments({ level: 'critical' }),
      SystemLog.countDocuments({ level: 'warn' }),
      SystemLog.distinct('projectName'),
    ]);
    res.json({ success: true, logs, totalCount, criticalCount, warnCount, projects, page, pages: Math.max(1, Math.ceil(totalCount / limit)) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET errors per project in the last 24 hours
router.get('/summary', async (req, res) => {
  try {
    const rows = await SystemLog.aggregate(problemSummaryPipeline(24));
    res.json({ success: true, projects: rows.map(({ _id, ...row }) => ({ projectName: _id, ...row })) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE all logs, or only old ones with ?olderThanDays=30
router.delete('/clear', async (req, res) => {
  try {
    const filter = parseClearQuery(req.query);
    if (!filter) return res.status(400).json({ success: false, message: 'olderThanDays must be a whole number of days.' });
    const { deletedCount } = await SystemLog.deleteMany(filter);
    res.json({ success: true, deletedCount, message: `${deletedCount} logs deleted` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
