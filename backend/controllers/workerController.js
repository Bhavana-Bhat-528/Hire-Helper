import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Request from '../models/Request.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import crypto from 'crypto';
import { emitToUser } from '../socket.js';
import { dispatchNotification } from '../services/notificationService.js';
import {
  buildActiveOpenTaskFilter,
  getActiveDeadlineThreshold,
  isTaskExpired,
} from '../utils/taskExpiry.js';
import {
  calculateFreeSlots,
  DEFAULT_WORKER_AVAILABILITY,
} from '../utils/workerSchedule.js';

function dateKeyInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addDaysToDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

// ── Shared helper ────────────────────────────────────────────────────────────

async function requireWorker(req, res) {
  const worker = await User.findById(req.userId);
  if (!worker) {
    res.status(401).json({ message: 'Authentication required. Worker account not found.' });
    return null;
  }
  if (worker.isSuspended) {
    res.status(403).json({ message: 'Your account has been suspended. Please contact support.', suspended: true });
    return null;
  }
  if (worker.role !== 'jobseeker') {
    res.status(403).json({ message: 'Access denied. This endpoint is restricted to skilled workers.' });
    return null;
  }
  return worker;
}

/**
 * GET /api/worker/dashboard
 */
export const getWorkerDashboard = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;

    const workerId = worker._id;
    const now = new Date();
    const activeThreshold = getActiveDeadlineThreshold(now);
    const activeOpenTaskIds = await Task.find({
      status: 'Open',
      deadline: { $gte: activeThreshold },
    }).distinct('_id');

    const pendingRequestsCount = await Request.countDocuments({
      applicant: workerId,
      status: 'pending',
      requestType: 'direct_invitation',
      task: { $in: activeOpenTaskIds },
    });

    const completedJobsCount = await Task.countDocuments({
      assignedTo: workerId,
      status: 'Completed',
    });

    const upcomingJobsCount = await Task.countDocuments({
      assignedTo: workerId,
      scheduledStart: { $gt: now },
      $or: [
        { status: { $in: ['Assigned', 'In Progress', 'Awaiting Review'] } },
        { status: 'Open', deadline: { $gte: activeThreshold } },
      ],
    });

    const timeZone = typeof req.query.timezone === 'string' ? req.query.timezone : 'UTC';
    let todayKey;
    try {
      todayKey = dateKeyInTimeZone(new Date(), timeZone);
    } catch {
      return res.status(400).json({ message: 'A valid IANA timezone is required.' });
    }

    const firstScheduleDate = todayKey;
    const lastScheduleDate = addDaysToDateKey(todayKey, 6);
    const scheduleRangeStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const scheduleRangeEnd = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000);
    const weeklyTasks = await Task.find({
      assignedTo: workerId,
      scheduledStart: { $gte: scheduleRangeStart, $lte: scheduleRangeEnd },
    })
      .sort({ scheduledStart: 1 })
      .populate('postedBy', 'name avatarUrl')
      .lean();

    const weeklySchedule = {};
    for (const task of weeklyTasks) {
      const dateKey = dateKeyInTimeZone(task.scheduledStart, timeZone);
      if (dateKey < firstScheduleDate || dateKey > lastScheduleDate) continue;
      if (!weeklySchedule[dateKey]) weeklySchedule[dateKey] = [];
      weeklySchedule[dateKey].push(task);
    }
    const todaySchedule = weeklySchedule[todayKey] || [];

    const pendingRequests = await Request.find({
      applicant: workerId,
      status: 'pending',
      requestType: 'direct_invitation',
      task: { $in: activeOpenTaskIds },
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate({
        path: 'task',
        select: 'title category budget location deadline description imageUrl',
        populate: { path: 'postedBy', select: 'name avatarUrl' },
      })
      .lean();

    const recentActivities = await Notification.find({ user: workerId })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('relatedTask', 'title status')
      .lean();

    const unscheduledJobs = await Task.find({
      assignedTo: workerId,
      deadline: { $gt: now },
      $and: [
        {
          $or: [
            { status: { $in: ['Assigned', 'In Progress', 'Awaiting Review'] } },
            { status: 'Open', deadline: { $gte: activeThreshold } },
          ],
        },
        { $or: [{ scheduledStart: null }, { scheduledStart: { $exists: false } }] },
      ],
    })
      .select('title category status')
      .limit(10)
      .lean();

    const rawAssignedJobs = await Task.find({
      assignedTo: workerId,
      status: { $in: ['Assigned', 'In Progress', 'Awaiting Review', 'Completed'] },
    })
      .sort({ updatedAt: -1 })
      .limit(10)
      .select('title category budget location deadline status verification postedBy createdAt updatedAt')
      .populate('postedBy', 'name avatarUrl')
      .lean();

    const assignedJobs = rawAssignedJobs.map((job) => ({
      ...job,
      isOverdue: job.status !== 'Completed' && isTaskExpired(job, now),
    }));

    const availability = worker.workerProfile?.availability?.length
      ? worker.workerProfile.availability
      : DEFAULT_WORKER_AVAILABILITY;
    const availabilityConfigured = availability.length === 7;
    const freeSlots = calculateFreeSlots(
      todayKey,
      7,
      availability,
      weeklyTasks,
      timeZone,
    ).reduce((total, day) => total + day.count, 0);

    return res.json({
      success: true,
      worker: {
        id: worker._id,
        name: worker.name,
        email: worker.email,
        avatarUrl: worker.avatarUrl || '',
        role: worker.role,
        workerProfile: {
          isAvailable: worker.workerProfile?.isAvailable !== false,
        },
      },
      stats: {
        pendingRequests: pendingRequestsCount,
        upcomingJobs: upcomingJobsCount,
        completedJobs: completedJobsCount,
        freeSlots,
      },
      todaySchedule,
      weeklySchedule,
      unscheduledJobs,
      assignedJobs,
      pendingRequests,
      recentActivities,
      availabilityConfigured,
    });
  } catch (error) {
    console.error('Error fetching worker dashboard:', error);
    return res.status(500).json({ message: 'Server error while fetching worker dashboard.' });
  }
};

// ── Allowed categories (mirrors Task model enum) ──────────────────────────────
const TASK_CATEGORIES = ['Plumbing', 'Electrical', 'Cleaning', 'Tutoring', 'Delivery', 'Design', 'Other'];

class RequestActionError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function requestPopulation(query) {
  return query.populate({
    path: 'task',
    select: 'title description category budget location deadline imageUrl status assignedTo scheduledStart scheduledEnd postedBy',
    populate: { path: 'postedBy', select: 'name avatarUrl' },
  });
}

async function ensureActionNotification({ user, task, request, type, message, session }) {
  const result = await dispatchNotification({
    recipientId: user,
    relatedTask: task,
    relatedRequest: request,
    type,
    message,
    session,
  });
  return result?.notification || null;
}

function transactionsAvailable() {
  const topology = mongoose.connection.getClient()?.topology?.description?.type;
  return topology === 'Sharded' || topology?.startsWith('ReplicaSet');
}

async function acquireWorkerScheduleLock(workerId) {
  const now = new Date();
  const lockToken = crypto.randomUUID();
  const lock = await User.findOneAndUpdate(
    {
      _id: workerId,
      $or: [
        { scheduleLockUntil: null },
        { scheduleLockUntil: { $exists: false } },
        { scheduleLockUntil: { $lte: now } },
      ],
    },
    {
      $set: {
        scheduleLockToken: lockToken,
        scheduleLockUntil: new Date(now.getTime() + 60_000),
      },
    },
    { new: true }
  );
  if (!lock) {
    throw new RequestActionError(409, 'Another request is being processed. Please try again shortly.');
  }
  return lockToken;
}

async function releaseWorkerScheduleLock(workerId, lockToken) {
  await User.updateOne(
    { _id: workerId, scheduleLockToken: lockToken },
    { $unset: { scheduleLockToken: 1, scheduleLockUntil: 1 } }
  );
}

async function notifyClosedInvitations(requests, task, session) {
  await Promise.all(requests.map((request) => ensureActionNotification({
    user: request.applicant,
    task: task._id,
    request: request._id,
    type: 'REQUEST_REJECTED',
    message: `${task.title} is no longer available because the requester assigned it to another worker.`,
    session,
  })));
}

async function acceptDirectInvitation({ requestId, worker, workerName, session }) {
  const requestQuery = Request.findOne({
    _id: requestId,
    applicant: worker,
    requestType: 'direct_invitation',
  });
  if (session) requestQuery.session(session);
  const request = await requestQuery;
  if (!request) {
    throw new RequestActionError(404, 'Pending invitation not found.');
  }
  if (request.status !== 'pending') {
    throw new RequestActionError(409, 'This invitation has already been processed.');
  }

  const taskQuery = Task.findById(request.task);
  if (session) taskQuery.session(session);
  const task = await taskQuery;
  if (!task) {
    throw new RequestActionError(404, 'The task for this invitation no longer exists.');
  }
  if (task.status !== 'Open' || task.assignedTo) {
    throw new RequestActionError(409, 'This task is no longer available to accept.');
  }
  const requester = await User.findById(task.postedBy).select('isSuspended').lean();
  if (!requester || requester.isSuspended) {
    throw new RequestActionError(409, 'The requester account for this task is no longer active.');
  }
  const now = new Date();
  if (isTaskExpired(task, now)) {
    throw new RequestActionError(409, 'This task has expired because its deadline has passed.');
  }

  const hasStart = task.scheduledStart instanceof Date && !Number.isNaN(task.scheduledStart.getTime());
  const hasEnd = task.scheduledEnd instanceof Date && !Number.isNaN(task.scheduledEnd.getTime());
  if (hasStart !== hasEnd) {
    throw new RequestActionError(409, 'This invitation has an incomplete appointment interval.');
  }
  if (hasStart && hasEnd) {
    if (task.scheduledEnd <= task.scheduledStart) {
      throw new RequestActionError(409, 'This invitation has an invalid appointment interval.');
    }
    if (task.scheduledStart <= now) {
      throw new RequestActionError(409, 'The requested appointment time has already passed.');
    }

    const conflictingTaskQuery = Task.findOne({
      _id: { $ne: task._id },
      assignedTo: worker,
      status: { $nin: ['Completed', 'Closed'] },
      scheduledStart: { $lt: task.scheduledEnd },
      scheduledEnd: { $gt: task.scheduledStart },
    }).select('title scheduledStart scheduledEnd');
    if (session) conflictingTaskQuery.session(session);
    const conflict = await conflictingTaskQuery;
    if (conflict) {
      throw new RequestActionError(
        409,
        `This appointment overlaps with your scheduled job "${conflict.title}".`
      );
    }
  }

  const agreedCost =
    request.proposedPrice !== undefined && request.proposedPrice !== null
      ? request.proposedPrice
      : task.budget;

  const serviceTimeStr =
    task.serviceTime ||
    (task.deadline
      ? new Date(task.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '');

  const termsSnapshot = {
    title: task.title,
    description: task.description,
    category: task.category,
    agreedCost: Number(agreedCost),
    location: task.location || '',
    serviceDate: task.deadline,
    serviceTime: serviceTimeStr,
    snapshotAt: now,
  };

  const assignTaskQuery = Task.findOneAndUpdate(
    {
      _id: task._id,
      status: 'Open',
      assignedTo: null,
      deadline: { $gte: getActiveDeadlineThreshold(now) },
    },
    {
      $set: {
        assignedTo: worker,
        status: 'Assigned',
        agreedTerms: termsSnapshot,
        'verification.stage': 'NOT_STARTED',
      },
    },
    { new: true }
  );
  if (session) assignTaskQuery.session(session);
  const assignedTask = await assignTaskQuery;
  if (!assignedTask) {
    throw new RequestActionError(409, 'This task was accepted by someone else or is no longer available.');
  }

  let acceptedRequest;
  try {
    const respondQuery = Request.findOneAndUpdate(
      {
        _id: request._id,
        applicant: worker,
        requestType: 'direct_invitation',
        status: 'pending',
      },
      {
        $set: {
          status: 'accepted',
          respondedAt: now,
          responseMessage: '',
          agreedTerms: termsSnapshot,
        },
      },
      { new: true }
    );
    if (session) respondQuery.session(session);
    acceptedRequest = await respondQuery;
    if (!acceptedRequest) {
      throw new RequestActionError(409, 'This invitation has already been processed.');
    }
  } catch (error) {
    if (!session) {
      await Task.updateOne(
        { _id: task._id, assignedTo: worker, status: 'Assigned' },
        { $set: { assignedTo: null, status: 'Open', 'verification.stage': 'NOT_STARTED' } }
      );
      await Request.updateOne(
        { _id: request._id, status: 'accepted', respondedAt: now },
        { $set: { status: 'pending', respondedAt: null, responseMessage: '' } }
      );
    }
    throw error;
  }

  const otherInvitationsQuery = Request.find({
    task: task._id,
    applicant: { $ne: worker },
    requestType: 'direct_invitation',
    status: 'pending',
  }).select('_id applicant');
  if (session) otherInvitationsQuery.session(session);
  const otherInvitations = await otherInvitationsQuery;
  let consistencyWarning = false;
  if (otherInvitations.length) {
    try {
      const closeQuery = Request.updateMany(
        {
          _id: { $in: otherInvitations.map((invitation) => invitation._id) },
          status: 'pending',
        },
        {
          $set: {
            status: 'rejected',
            respondedAt: now,
            responseMessage: 'This invitation was closed because the task was assigned to another worker.',
          },
        }
      );
      if (session) closeQuery.session(session);
      await closeQuery;
    } catch (error) {
      if (session) throw error;
      consistencyWarning = true;
      console.error('Task assigned, but sibling invitations could not all be closed:', error);
    }
  }

  let notificationWarning = consistencyWarning;
  try {
    const requesterNotification = await ensureActionNotification({
      user: task.postedBy,
      task: task._id,
      request: request._id,
      type: 'REQUEST_ACCEPTED',
      message: `${workerName} accepted your request for ${task.title}.`,
      session,
    });
    const workerNotification = await ensureActionNotification({
      user: worker,
      task: task._id,
      request: request._id,
      type: 'REQUEST_ACCEPTED',
      message: `You accepted the request for ${task.title}.`,
      session,
    });
    await notifyClosedInvitations(otherInvitations, task, session);
    emitToUser(task.postedBy.toString(), 'notification:new', { notification: requesterNotification, type: 'REQUEST_ACCEPTED', taskId: task._id.toString(), requestId: request._id.toString() });
    emitToUser(worker.toString(), 'notification:new', { notification: workerNotification, type: 'REQUEST_ACCEPTED', taskId: task._id.toString(), requestId: request._id.toString() });
    emitToUser(task.postedBy.toString(), 'request:updated', { requestId: request._id.toString(), taskId: task._id.toString(), status: 'accepted' });
    emitToUser(worker.toString(), 'request:updated', { requestId: request._id.toString(), taskId: task._id.toString(), status: 'accepted' });
  } catch (error) {
    if (session) throw error;
    notificationWarning = true;
    console.error('Request accepted, but requester/worker notifications could not all be saved:', error);
  }

  return { request: acceptedRequest, task: assignedTask, notificationWarning };
}

async function declineDirectInvitation({ requestId, worker, workerName, message }) {
  const request = await Request.findOne({
    _id: requestId,
    applicant: worker,
    requestType: 'direct_invitation',
  }).populate('task', 'title postedBy deadline status');

  if (!request) {
    return { error: new RequestActionError(404, 'Pending invitation not found.') };
  }
  if (request.status !== 'pending') {
    return { error: new RequestActionError(409, 'This invitation has already been processed.') };
  }
  if (!request.task) {
    return { error: new RequestActionError(404, 'The task for this invitation no longer exists.') };
  }
  const now = new Date();
  if (isTaskExpired(request.task, now)) {
    return { error: new RequestActionError(409, 'This task has expired because its deadline has passed.') };
  }
  const updatedRequest = await Request.findOneAndUpdate(
    {
      _id: request._id,
      applicant: worker,
      requestType: 'direct_invitation',
      status: 'pending',
    },
    {
      $set: {
        status: 'rejected',
        respondedAt: now,
        responseMessage: message,
      },
    },
    { new: true }
  );
  if (!updatedRequest) {
    throw new RequestActionError(409, 'This invitation has already been processed.');
  }

  let notificationWarning = false;
  try {
    const requesterNotification = await ensureActionNotification({
      user: request.task.postedBy,
      task: request.task._id,
      request: request._id,
      type: 'REQUEST_REJECTED',
      message: `${workerName} declined your request for "${request.task.title}".${message ? ` Message: ${message}` : ''}`,
    });
    emitToUser(request.task.postedBy.toString(), 'notification:new', {
      notification: requesterNotification,
      type: 'REQUEST_REJECTED',
      taskId: request.task._id.toString(),
      requestId: request._id.toString(),
    });
    emitToUser(worker.toString(), 'request:updated', {
      requestId: request._id.toString(),
      taskId: request.task._id.toString(),
      status: 'rejected',
    });
    emitToUser(request.task.postedBy.toString(), 'request:updated', {
      requestId: request._id.toString(),
      taskId: request.task._id.toString(),
      status: 'rejected',
    });
  } catch (error) {
    notificationWarning = true;
    console.error('Request declined, but requester notification could not be saved:', error);
  }
  return { request: updatedRequest, notificationWarning };
}

export const getIncomingRequests = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;

    const statusMap = { pending: 'pending', accepted: 'accepted', declined: 'rejected', rejected: 'rejected' };
    const requestedStatus = typeof req.query.status === 'string' ? req.query.status.toLowerCase() : '';
    if (requestedStatus && requestedStatus !== 'all' && !statusMap[requestedStatus]) {
      return res.status(400).json({ message: 'Status must be pending, accepted, declined, or all.' });
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const sortMap = { newest: { createdAt: -1 }, oldest: { createdAt: 1 } };
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
    if (!['newest', 'oldest', 'deadline'].includes(sort)) {
      return res.status(400).json({ message: 'Sort must be newest, oldest, or deadline.' });
    }

    const activeOpenTaskIds = await Task.find(buildActiveOpenTaskFilter()).distinct('_id');

    const query = {
      applicant: worker._id,
      requestType: 'direct_invitation',
    };
    if (requestedStatus && requestedStatus !== 'all') {
      query.status = statusMap[requestedStatus];
    }

    const extraFilters = [];
    if (requestedStatus === 'pending') {
      extraFilters.push({ task: { $in: activeOpenTaskIds } });
    } else if (!requestedStatus || requestedStatus === 'all') {
      extraFilters.push({
        $or: [
          { status: { $ne: 'pending' } },
          { task: { $in: activeOpenTaskIds } },
        ],
      });
    }
    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      const matchingTasks = await Task.find({
        category: req.query.category.trim(),
      }).distinct('_id');
      extraFilters.push({ task: { $in: matchingTasks } });
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const search = new RegExp(escapeRegex(req.query.search.trim().slice(0, 100)), 'i');
      const [matchingTasks, matchingRequesters] = await Promise.all([
        Task.find({
          $or: [
            { title: search },
            { description: search },
            { category: search },
            { location: search },
          ],
        }).distinct('_id'),
        User.find({ name: search, role: 'business' }).distinct('_id'),
      ]);
      extraFilters.push({
        $or: [
          { task: { $in: matchingTasks } },
          { task: { $in: await Task.find({ postedBy: { $in: matchingRequesters } }).distinct('_id') } },
        ],
      });
    }
    if (extraFilters.length) query.$and = extraFilters;

    const countForStatus = (status) => Request.countDocuments({
      applicant: worker._id,
      requestType: 'direct_invitation',
      status,
      ...(status === 'pending' ? { task: { $in: activeOpenTaskIds } } : {}),
    });
    const [total, pending, accepted, rejected] = await Promise.all([
      Request.countDocuments(query),
      countForStatus('pending'),
      countForStatus('accepted'),
      countForStatus('rejected'),
    ]);

    let requests;
    if (sort === 'deadline') {
      const requestIds = await Request.aggregate([
        { $match: query },
        {
          $lookup: {
            from: Task.collection.name,
            localField: 'task',
            foreignField: '_id',
            as: 'task',
          },
        },
        { $unwind: '$task' },
        { $sort: { 'task.deadline': 1, createdAt: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: { _id: 1 } },
      ]);
      const orderedIds = requestIds.map(({ _id }) => _id);
      const found = await requestPopulation(Request.find({ _id: { $in: orderedIds } })).lean();
      const requestById = new Map(found.map((request) => [String(request._id), request]));
      requests = orderedIds.map((id) => requestById.get(String(id))).filter(Boolean);
    } else {
      requests = await requestPopulation(
        Request.find(query)
          .sort(sortMap[sort])
          .skip((page - 1) * limit)
          .limit(limit)
      ).lean();
    }

    return res.json({
      success: true,
      requests,
      counts: { pending, accepted, declined: rejected },
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Error fetching incoming requests:', error);
    return res.status(500).json({ message: 'Server error while fetching incoming requests.' });
  }
};

export const getIncomingRequestById = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;
    if (!mongoose.isValidObjectId(req.params.requestId)) {
      return res.status(400).json({ message: 'A valid request ID is required.' });
    }
    const request = await requestPopulation(Request.findOne({
      _id: req.params.requestId,
      applicant: worker._id,
      requestType: 'direct_invitation',
    })).lean();
    if (!request) {
      return res.status(404).json({ message: 'Incoming request not found.' });
    }
    if (request.status === 'pending' && isTaskExpired(request.task)) {
      return res.status(410).json({
        message: 'This task has expired because its deadline has passed.',
        expired: true,
      });
    }
    return res.json({ success: true, request });
  } catch (error) {
    console.error('Error fetching incoming request:', error);
    return res.status(500).json({ message: 'Server error while fetching request details.' });
  }
};

export const respondToIncomingRequest = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;
    if (!mongoose.isValidObjectId(req.params.requestId)) {
      return res.status(400).json({ message: 'A valid request ID is required.' });
    }
    const { action, message = '' } = req.body || {};
    if (!['accept', 'decline'].includes(action)) {
      return res.status(400).json({ message: 'Action must be either accept or decline.' });
    }
    if (typeof message !== 'string' || message.trim().length > 500) {
      return res.status(400).json({ message: 'Response message must be text with at most 500 characters.' });
    }

    if (action === 'decline') {
      const result = await declineDirectInvitation({
        requestId: req.params.requestId,
        worker: worker._id,
        workerName: worker.name,
        message: message.trim(),
      });
      if (result.error) {
        return res.status(result.error.status).json({ message: result.error.message });
      }
      return res.json({
        success: true,
        message: result.notificationWarning
          ? 'Request declined successfully, but the requester notification could not be saved.'
          : 'Request declined successfully. The requester has been notified.',
        request: result.request,
        ...(result.notificationWarning ? { warning: 'The request was declined, but the requester notification could not be saved.' } : {}),
      });
    }

    let lockToken;
    let session;
    const useTransactions = transactionsAvailable();
    try {
      lockToken = await acquireWorkerScheduleLock(worker._id);
      let result;
      if (useTransactions) {
        session = await mongoose.startSession();
        await session.withTransaction(async () => {
          result = await acceptDirectInvitation({
            requestId: req.params.requestId,
            worker: worker._id,
            workerName: worker.name,
            session,
          });
        });
      } else {
        result = await acceptDirectInvitation({
          requestId: req.params.requestId,
          worker: worker._id,
          workerName: worker.name,
          session: null,
        });
      }

      const populatedRequest = await requestPopulation(
        Request.findById(result.request._id)
      ).lean();
      return res.json({
        success: true,
        message: result.notificationWarning
          ? 'Request accepted and assigned, but one or more notifications could not be saved.'
          : 'Job accepted successfully!',
        request: populatedRequest,
        ...(result.notificationWarning ? { warning: 'The job was assigned, but one or more notifications could not be saved.' } : {}),
      });
    } finally {
      if (session) await session.endSession();
      if (lockToken) await releaseWorkerScheduleLock(worker._id, lockToken);
    }
  } catch (error) {
    if (error instanceof RequestActionError) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Error responding to incoming request:', error);
    return res.status(500).json({ message: 'Server error while processing the request.' });
  }
};

/**
 * GET /api/worker/jobs
 *
 * Returns publicly available Open tasks that are not assigned and whose
 * deadline is in the future.  Supports filtering, sorting, and pagination.
 *
 * Query params:
 *   search       – keyword matched against title/description/category/location
 *   category     – exact category name
 *   location     – partial, case-insensitive match
 *   minBudget / maxBudget – numeric budget range
 *   sort         – newest | oldest | budget_high | budget_low | deadline_soon
 *   page         – 1-based page number (default 1)
 *   limit        – results per page (default 12, max 50)
 */
export const getPublicJobs = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;

    const {
      search = '',
      category = '',
      location = '',
      minBudget,
      maxBudget,
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    const safePage = Math.max(1, parseInt(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, parseInt(limit) || 12));
    const skip = (safePage - 1) * safeLimit;

    const filter = {
      status: 'Open',
      assignedTo: null,
      deadline: { $gte: getActiveDeadlineThreshold() },
    };

    if (category && TASK_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (typeof location === 'string' && location.trim()) {
      filter.location = { $regex: escapeRegex(location.trim().slice(0, 100)), $options: 'i' };
    }

    if (minBudget !== undefined || maxBudget !== undefined) {
      const budgetFilter = {};
      if (minBudget !== undefined && minBudget !== '') {
        const minNum = Number(minBudget);
        if (!Number.isFinite(minNum) || minNum < 0) {
          return res.status(400).json({ message: 'Minimum budget must be a non-negative number.' });
        }
        budgetFilter.$gte = minNum;
      }
      if (maxBudget !== undefined && maxBudget !== '') {
        const maxNum = Number(maxBudget);
        if (!Number.isFinite(maxNum) || maxNum < 0) {
          return res.status(400).json({ message: 'Maximum budget must be a non-negative number.' });
        }
        budgetFilter.$lte = maxNum;
      }
      if (Object.keys(budgetFilter).length > 0) {
        filter.budget = budgetFilter;
      }
    }

    if (typeof search === 'string' && search.trim()) {
      const q = escapeRegex(search.trim().slice(0, 100));
      filter.$or = [
        { title: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
        { location: { $regex: q, $options: 'i' } },
      ];
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      budget_high: { budget: -1 },
      budget_low: { budget: 1 },
      deadline_soon: { deadline: 1 },
    };
    const sortObj = sortMap[sort] || sortMap.newest;

    const directInvitationTaskIds = await Request.find({
      applicant: worker._id,
      requestType: 'direct_invitation',
    }).distinct('task');
    if (directInvitationTaskIds.length) {
      filter._id = { $nin: directInvitationTaskIds };
    }

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .sort(sortObj)
        .skip(skip)
        .limit(safeLimit)
        .populate('postedBy', 'name avatarUrl')
        .lean(),
      Task.countDocuments(filter),
    ]);

    // Mark which tasks the authenticated worker has already applied to
    const taskIds = tasks.map((t) => t._id);
    const myApps = await Request.find({
      task: { $in: taskIds },
      applicant: worker._id,
    }).select('task status').lean();

    const appliedMap = {};
    for (const app of myApps) {
      appliedMap[app.task.toString()] = app.status;
    }

    const jobsWithStatus = tasks.map((t) => ({
      ...t,
      myApplicationStatus: appliedMap[t._id.toString()] || null,
    }));

    return res.json({
      success: true,
      total,
      page: safePage,
      pages: Math.ceil(total / safeLimit),
      jobs: jobsWithStatus,
    });
  } catch (error) {
    console.error('Error fetching public jobs:', error);
    return res.status(500).json({ message: 'Server error while fetching jobs.' });
  }
};

/**
 * GET /api/worker/jobs/:taskId
 *
 * Returns a single task along with the authenticated worker's application status.
 */
export const getJobById = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;

    if (!mongoose.isValidObjectId(req.params.taskId)) {
      return res.status(400).json({ message: 'A valid job ID is required.' });
    }

    const task = await Task.findById(req.params.taskId)
      .populate('postedBy', 'name avatarUrl')
      .lean();

    if (!task) {
      return res.status(404).json({ message: 'Job not found.' });
    }

    const myApp = await Request.findOne({
      task: task._id,
      applicant: worker._id,
    }).select('status proposedPrice createdAt').lean();

    const expired = isTaskExpired(task);
    const isAssignedToMe = String(task.assignedTo) === String(worker._id);
    const isWorkerInvolved = Boolean(myApp) || isAssignedToMe;
    if (expired && !isWorkerInvolved) {
      return res.status(410).json({
        message: 'This task has expired because its deadline has passed.',
        expired: true,
      });
    }
    if (task.status === 'Closed' && !isWorkerInvolved) {
      return res.status(410).json({
        message: 'This task has been cancelled by the requester.',
      });
    }

    return res.json({
      success: true,
      job: {
        ...task,
        isExpired: expired,
        isOverdue: isAssignedToMe && task.status !== 'Completed' && task.status !== 'Closed' && expired,
        myApplicationStatus: myApp?.status || null,
        myProposedPrice: myApp?.proposedPrice || null,
        myAppliedAt: myApp?.createdAt || null,
      },
    });
  } catch (error) {
    console.error('Error fetching job detail:', error);
    return res.status(500).json({ message: 'Server error while fetching job.' });
  }
};

/**
 * POST /api/worker/jobs/:taskId/apply
 *
 * Submits a worker-initiated application for a public job.
 * Validates all eligibility conditions before persisting.
 * Notifies the requester on success.
 */
export const applyForJob = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;

    const { taskId } = req.params;
    if (!mongoose.isValidObjectId(taskId)) {
      return res.status(400).json({ message: 'A valid job ID is required.' });
    }
    const { proposedPrice, coverMessage = '' } = req.body || {};

    // Input validation
    if (proposedPrice === undefined || proposedPrice === null || proposedPrice === '') {
      return res.status(400).json({ message: 'Proposed price is required.' });
    }
    const price = Number(proposedPrice);
    if (isNaN(price) || price < 0) {
      return res.status(400).json({ message: 'Proposed price must be a non-negative number.' });
    }
    if (typeof coverMessage !== 'string') {
      return res.status(400).json({ message: 'Cover message must be text.' });
    }
    if (coverMessage.length > 500) {
      return res.status(400).json({ message: 'Cover message must not exceed 500 characters.' });
    }

    // Task validation
    const task = await Task.findById(taskId).populate('postedBy', 'name _id isSuspended');
    if (!task) {
      return res.status(404).json({ message: 'Job not found.' });
    }
    if (!task.postedBy || task.postedBy.isSuspended) {
      return res.status(409).json({ message: 'The requester account for this job is no longer active.' });
    }
    if (task.status !== 'Open') {
      return res.status(409).json({ message: `This job is no longer accepting applications (status: ${task.status}).` });
    }
    if (task.assignedTo) {
      return res.status(409).json({ message: 'This job has already been assigned to a worker.' });
    }
    if (isTaskExpired(task)) {
      return res.status(409).json({ message: 'This task has expired because its deadline has passed.' });
    }
    if (task.postedBy._id.toString() === worker._id.toString()) {
      return res.status(400).json({ message: 'You cannot apply to your own job posting.' });
    }

    // Duplicate application check
    const existing = await Request.findOne({ task: taskId, applicant: worker._id });
    if (existing) {
      return res.status(409).json({ message: 'You have already applied for this job.' });
    }

    // Persist application
    const application = await Request.create({
      task: taskId,
      applicant: worker._id,
      proposedPrice: price,
      coverMessage: coverMessage.trim(),
      status: 'pending',
      requestType: 'worker_application',
    });

    // Notify requester
    const priceDisplay = `\u20b9${price.toLocaleString('en-IN')}`;
    await dispatchNotification({
      recipientId: task.postedBy._id,
      relatedTask: task,
      relatedRequest: application,
      type: 'REQUEST_RECEIVED',
      message: `${worker.name} submitted an offer of ${priceDisplay} for "${task.title}".`,
      title: `New Offer on "${task.title}" from ${worker.name}`,
      taskTitle: task.title,
    });

    emitToUser(task.postedBy._id.toString(), 'application:created', {
      requestId: application._id.toString(),
      taskId: task._id.toString(),
      applicantId: worker._id.toString(),
    });

    return res.status(201).json({
      success: true,
      message: 'Application submitted successfully! Waiting for the requester to review your offer.',
      application: {
        id: application._id,
        taskId: task._id,
        taskTitle: task.title,
        proposedPrice: price,
        coverMessage: application.coverMessage,
        status: application.status,
        createdAt: application.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'You have already applied for this job.' });
    }
    console.error('Error applying for job:', error);
    return res.status(500).json({ message: 'Server error while submitting application.' });
  }
};

/**
 * GET /api/worker/applications
 *
 * Returns all worker_application records submitted by the authenticated worker.
 */
export const getMyApplications = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;

    const applications = await Request.find({
      applicant: worker._id,
      requestType: 'worker_application',
    })
      .sort({ createdAt: -1 })
      .populate({
        path: 'task',
        select: 'title category budget location deadline status imageUrl',
        populate: { path: 'postedBy', select: 'name avatarUrl' },
      })
      .lean();

    const enrichedApplications = applications.map((app) => ({
      ...app,
      isExpired: isTaskExpired(app.task),
    }));

    return res.json({
      success: true,
      count: enrichedApplications.length,
      applications: enrichedApplications,
    });
  } catch (error) {
    console.error('Error fetching my applications:', error);
    return res.status(500).json({ message: 'Server error while fetching applications.' });
  }
};
