import User from '../../models/User.js';
import Task from '../../models/Task.js';
import Request from '../../models/Request.js';
import Notification from '../../models/Notification.js';
import AuditLog from '../../models/AuditLog.js';
import {
  handle, isValidId, escapeRegex, getReason, getPaging, logAction,
} from '../../utils/adminHelpers.js';

const notAdmin = { role: { $ne: 'admin' } };

// Tabs on the Users page
const TAB_FILTERS = {
  all: {},
  jobseeker: { role: 'jobseeker' },
  business: { role: 'business' },
  unverified: { isVerified: false },
  suspended: { isSuspended: true },
};

// Loads the target user. Sends the error response itself and returns null if it can't.
const loadTarget = async (req, res) => {
  if (!isValidId(req.params.id)) {
    res.status(400).json({ message: 'Invalid user id.' });
    return null;
  }
  const user = await User.findById(req.params.id).select('name email role isVerified isSuspended');
  if (!user) {
    res.status(404).json({ message: 'User not found.' });
    return null;
  }
  if (user.role === 'admin') {
    res.status(400).json({ message: 'Admin accounts cannot be changed from here.' });
    return null;
  }
  return user;
};

// GET /api/admin/users?tab=all&search=&page=1&limit=10
export const listUsers = handle(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const tab = TAB_FILTERS[req.query.tab] ? req.query.tab : 'all';
  const filter = { ...notAdmin, ...TAB_FILTERS[tab] };

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [users, total, all, jobseeker, business, unverified, suspended] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .select('name email role isVerified isSuspended location avatarUrl createdAt'),
    User.countDocuments(filter),
    User.countDocuments(notAdmin),
    User.countDocuments({ ...notAdmin, role: 'jobseeker' }),
    User.countDocuments({ ...notAdmin, role: 'business' }),
    User.countDocuments({ ...notAdmin, isVerified: false }),
    User.countDocuments({ ...notAdmin, isSuspended: true }),
  ]);

  res.json({
    success: true,
    users,
    counts: { all, jobseeker, business, unverified, suspended },
    total,
    page,
    pages: Math.max(Math.ceil(total / limit), 1),
  });
});

// GET /api/admin/users/:id  ->  details panel
export const getUser = handle(async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid user id.' });

  const user = await User.findOne({ _id: req.params.id, ...notAdmin }).select(
    'name email phone location avatarUrl role isVerified isSuspended suspendedReason suspendedAt createdAt'
  );
  if (!user) return res.status(404).json({ message: 'User not found.' });

  const [tasksPosted, requestsMade, recentActivity] = await Promise.all([
    Task.countDocuments({ postedBy: user._id }),
    Request.countDocuments({ applicant: user._id }),
    AuditLog.find({ targetType: 'user', targetId: user._id }).sort({ createdAt: -1 }).limit(3),
  ]);

  return res.json({ success: true, user, stats: { tasksPosted, requestsMade }, recentActivity });
});

// PATCH /api/admin/users/:id/suspend   body: { reason }
export const suspendUser = handle(async (req, res) => {
  const reason = getReason(req.body);
  if (reason.length < 3) return res.status(400).json({ message: 'Please give a reason.' });

  const user = await loadTarget(req, res);
  if (!user) return null;
  if (user.isSuspended) return res.status(400).json({ message: 'User is already suspended.' });

  await User.updateOne(
    { _id: user._id },
    { $set: { isSuspended: true, suspendedReason: reason, suspendedAt: new Date() } }
  );
  await logAction(req, {
    action: 'SUSPENDED_USER', targetType: 'user', targetId: user._id,
    targetLabel: user.name, details: reason,
  });
  return res.json({ success: true, message: 'User suspended.' });
});

// PATCH /api/admin/users/:id/reactivate
export const reactivateUser = handle(async (req, res) => {
  const user = await loadTarget(req, res);
  if (!user) return null;
  if (!user.isSuspended) return res.status(400).json({ message: 'User is not suspended.' });

  await User.updateOne(
    { _id: user._id },
    { $set: { isSuspended: false, suspendedReason: '', suspendedAt: null } }
  );
  await logAction(req, {
    action: 'REACTIVATED_USER', targetType: 'user', targetId: user._id, targetLabel: user.name,
  });
  return res.json({ success: true, message: 'User reactivated.' });
});

// PATCH /api/admin/users/:id/verify  (manual email verification)
export const verifyUser = handle(async (req, res) => {
  const user = await loadTarget(req, res);
  if (!user) return null;
  if (user.isVerified) return res.status(400).json({ message: 'User is already verified.' });

  await User.updateOne(
    { _id: user._id },
    { $set: { isVerified: true, otp: null, otpExpiry: null, otpAttempts: 0 } }
  );
  await logAction(req, {
    action: 'VERIFIED_USER', targetType: 'user', targetId: user._id,
    targetLabel: user.name, details: 'Manual verification',
  });
  return res.json({ success: true, message: 'User verified.' });
});

// DELETE /api/admin/users/:id   body: { reason }
// Permanent. Also removes the user's tasks, requests and notifications.
export const deleteUser = handle(async (req, res) => {
  const reason = getReason(req.body);
  if (reason.length < 3) return res.status(400).json({ message: 'Please give a reason.' });

  const user = await loadTarget(req, res);
  if (!user) return null;

  const taskIds = await Task.distinct('_id', { postedBy: user._id });

  await Request.deleteMany({ $or: [{ applicant: user._id }, { task: { $in: taskIds } }] });
  await Notification.deleteMany({ $or: [{ user: user._id }, { relatedTask: { $in: taskIds } }] });
  await Task.deleteMany({ postedBy: user._id });
  // Jobs this worker was assigned to go back to Open (or just lose the worker if already finished)
  await Task.updateMany(
    { assignedTo: user._id, status: 'In Progress' },
    { $set: { assignedTo: null, status: 'Open' } }
  );
  await Task.updateMany({ assignedTo: user._id }, { $set: { assignedTo: null } });
  await User.deleteOne({ _id: user._id });

  await logAction(req, {
    action: 'DELETED_USER', targetType: 'user', targetId: user._id,
    targetLabel: user.name, details: reason,
  });
  return res.json({ success: true, message: 'User deleted.' });
});
