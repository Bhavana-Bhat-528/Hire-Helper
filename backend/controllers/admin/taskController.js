import Task from '../../models/Task.js';
import Request from '../../models/Request.js';
import User from '../../models/User.js';
import {
  handle, isValidId, escapeRegex, getReason, getPaging, logAction,
} from '../../utils/adminHelpers.js';

const STATUSES = ['Open', 'In Progress', 'Completed', 'Closed'];
const REQUEST_STATUSES = ['pending', 'accepted', 'rejected'];
const CATEGORIES = [
  'Plumbing', 'Electrical', 'Cleaning', 'Tutoring', 'Delivery', 'Design', 'Other',
];

// GET /api/admin/tasks?status=Open&category=Plumbing&search=&page=1
export const listTasks = handle(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const filter = {};
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (CATEGORIES.includes(req.query.category)) filter.category = req.query.category;

  const search = String(req.query.search || '').trim();
  if (search) filter.title = new RegExp(escapeRegex(search), 'i');

  const [tasks, total, statusRows] = await Promise.all([
    Task.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .select('title category budget deadline status postedBy assignedTo createdAt')
      .populate('postedBy', 'name email')
      .populate('assignedTo', 'name'),
    Task.countDocuments(filter),
    Task.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  statusRows.forEach((row) => { if (row._id in counts) counts[row._id] = row.n; });
  counts.all = Object.values(counts).reduce((a, b) => a + b, 0);

  res.json({
    success: true,
    tasks,
    counts,
    total,
    page,
    pages: Math.max(Math.ceil(total / limit), 1),
  });
});

// PATCH /api/admin/tasks/:id/close   body: { reason? }
export const closeTask = handle(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid task id.' });

  const task = await Task.findById(req.params.id).select('title status');
  if (!task) return res.status(404).json({ message: 'Task not found.' });
  if (task.status === 'Closed') return res.status(400).json({ message: 'Task is already closed.' });
  if (task.status === 'Completed') {
    return res.status(400).json({ message: 'Completed tasks cannot be closed.' });
  }

  // updateOne on purpose: task.save() would reject tasks whose deadline has already passed
  await Task.updateOne({ _id: task._id }, { $set: { status: 'Closed' } });
  await logAction(req, {
    action: 'CLOSED_TASK', targetType: 'task', targetId: task._id,
    targetLabel: task.title, details: getReason(req.body),
  });
  return res.json({ success: true, message: 'Task closed.' });
});

// DELETE /api/admin/tasks/:id   body: { reason }
export const deleteTask = handle(async (req, res) => {
  const reason = getReason(req.body);
  if (reason.length < 3) return res.status(400).json({ message: 'Please give a reason.' });
  if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid task id.' });

  const task = await Task.findById(req.params.id).select('title');
  if (!task) return res.status(404).json({ message: 'Task not found.' });

  await Request.deleteMany({ task: task._id });
  await Task.deleteOne({ _id: task._id });
  await logAction(req, {
    action: 'REMOVED_TASK', targetType: 'task', targetId: task._id,
    targetLabel: task.title, details: reason,
  });
  return res.json({ success: true, message: 'Task removed.' });
});

// GET /api/admin/requests?status=pending&search=&page=1   (the Requests tab)
export const listRequests = handle(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const filter = {};
  if (REQUEST_STATUSES.includes(req.query.status)) filter.status = req.query.status;

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const [taskIds, userIds] = await Promise.all([
      Task.distinct('_id', { title: rx }),
      User.distinct('_id', { name: rx }),
    ]);
    filter.$or = [{ task: { $in: taskIds } }, { applicant: { $in: userIds } }];
  }

  const [requests, total, statusRows] = await Promise.all([
    Request.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .select('task applicant proposedPrice coverMessage status requestType createdAt')
      .populate('task', 'title')
      .populate('applicant', 'name'),
    Request.countDocuments(filter),
    Request.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const counts = Object.fromEntries(REQUEST_STATUSES.map((s) => [s, 0]));
  statusRows.forEach((row) => { if (row._id in counts) counts[row._id] = row.n; });
  counts.all = Object.values(counts).reduce((a, b) => a + b, 0);

  res.json({
    success: true,
    requests,
    counts,
    total,
    page,
    pages: Math.max(Math.ceil(total / limit), 1),
  });
});
