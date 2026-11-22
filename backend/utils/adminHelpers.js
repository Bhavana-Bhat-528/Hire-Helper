import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';

const DAY = 24 * 60 * 60 * 1000;

// Wraps a controller so every admin endpoint has the same error handling
export const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error(`Admin error [${req.method} ${req.originalUrl}]:`, error);
    res.status(500).json({ message: 'Server error. Please try again.' });
  }
};

export const isValidId = (id) => mongoose.isValidObjectId(id);

export const escapeRegex = (text = '') => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getReason = (body) => String(body?.reason || '').trim();

export const getPaging = (query, defaultLimit = 10) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
};

// ?range=7d | 30d | 90d  (default 30d). Days are counted in UTC.
export const getRange = (query) => {
  const n = parseInt(query.range, 10);
  const days = [7, 30, 90].includes(n) ? n : 30;
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (days - 1));
  const prevSince = new Date(since.getTime() - days * DAY);
  return { days, since, prevSince };
};

export const dayLabels = (days) =>
  Array.from({ length: days }, (_, i) => {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - (days - 1 - i));
    return d.toISOString().slice(0, 10);
  });

// Counts documents per day since a date -> Map('2026-11-11' -> 4)
export const countByDay = async (Model, match, field, since) => {
  const rows = await Model.aggregate([
    { $match: { ...match, [field]: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: `$${field}` } },
        n: { $sum: 1 },
      },
    },
  ]);
  return new Map(rows.map((r) => [r._id, r.n]));
};

export const fillDays = (labels, map) => labels.map((label) => map.get(label) || 0);

// Percentage change between two windows
export const delta = (now, before) => {
  if (!before) return now > 0 ? 100 : 0;
  return Math.round(((now - before) / before) * 100);
};

// Writes one line to the activity log. A logging failure never blocks the admin action.
export const logAction = async (req, entry) => {
  try {
    await AuditLog.create({
      admin: req.user._id,
      adminName: req.user.name,
      targetId: null,
      targetLabel: '',
      details: '',
      ...entry,
    });
  } catch (error) {
    console.error('Could not write audit log:', error.message);
  }
};
