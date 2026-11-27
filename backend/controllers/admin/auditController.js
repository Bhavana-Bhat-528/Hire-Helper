import AuditLog from '../../models/AuditLog.js';
import { handle, escapeRegex, getPaging } from '../../utils/adminHelpers.js';

const TYPES = ['user', 'task', 'announcement'];

// GET /api/admin/audit-logs?type=all&search=&from=2026-11-01&to=2026-11-30&page=1
export const listAuditLogs = handle(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query, 15);
  const filter = {};

  if (TYPES.includes(req.query.type)) filter.targetType = req.query.type;

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ targetLabel: rx }, { details: rx }, { adminName: rx }];
  }

  const from = req.query.from ? new Date(req.query.from) : null;
  const to = req.query.to ? new Date(req.query.to) : null;
  if (from && !Number.isNaN(from.getTime())) filter.createdAt = { ...filter.createdAt, $gte: from };
  if (to && !Number.isNaN(to.getTime())) {
    to.setUTCHours(23, 59, 59, 999);
    filter.createdAt = { ...filter.createdAt, $lte: to };
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  res.json({ success: true, logs, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});
