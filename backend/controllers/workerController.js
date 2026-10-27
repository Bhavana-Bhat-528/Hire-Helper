import Task from '../models/Task.js';
import Request from '../models/Request.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';

// ── Shared helper ────────────────────────────────────────────────────────────

async function requireWorker(req, res) {
  const worker = await User.findById(req.userId);
  if (!worker) {
    res.status(401).json({ message: 'Authentication required. Worker account not found.' });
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

    const pendingRequestsCount = await Request.countDocuments({
      applicant: workerId,
      status: 'pending',
      requestType: 'direct_invitation',
    });

    const completedJobsCount = await Task.countDocuments({
      assignedTo: workerId,
      status: 'Completed',
    });

    const now = new Date();
    const upcomingJobsCount = await Task.countDocuments({
      assignedTo: workerId,
      status: { $in: ['Open', 'In Progress'] },
      scheduledStart: { $gt: now },
    });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const todaySchedule = await Task.find({
      assignedTo: workerId,
      scheduledStart: { $gte: todayStart, $lte: todayEnd },
    })
      .sort({ scheduledStart: 1 })
      .populate('postedBy', 'name avatarUrl')
      .lean();

    const weekEnd = new Date(todayEnd);
    weekEnd.setDate(weekEnd.getDate() + 6);

    const weeklyTasks = await Task.find({
      assignedTo: workerId,
      scheduledStart: { $gte: todayStart, $lte: weekEnd },
    })
      .sort({ scheduledStart: 1 })
      .populate('postedBy', 'name avatarUrl')
      .lean();

    const weeklySchedule = {};
    for (const task of weeklyTasks) {
      const dateKey = task.scheduledStart.toISOString().split('T')[0];
      if (!weeklySchedule[dateKey]) weeklySchedule[dateKey] = [];
      weeklySchedule[dateKey].push(task);
    }

    const pendingRequests = await Request.find({
      applicant: workerId,
      status: 'pending',
      requestType: 'direct_invitation',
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
      status: { $in: ['Open', 'In Progress'] },
      $or: [{ scheduledStart: null }, { scheduledStart: { $exists: false } }],
    })
      .select('title category status')
      .limit(10)
      .lean();

    const availabilityConfigured = false;
    const freeSlots = null;

    return res.json({
      success: true,
      worker: {
        id: worker._id,
        name: worker.name,
        email: worker.email,
        avatarUrl: worker.avatarUrl || '',
        role: worker.role,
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

    const safePage  = Math.max(1, parseInt(page)  || 1);
    const safeLimit = Math.min(50, Math.max(1, parseInt(limit) || 12));
    const skip = (safePage - 1) * safeLimit;

    const filter = {
      status: 'Open',
      assignedTo: null,
      deadline: { $gt: new Date() },
    };

    if (category && TASK_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (location) {
      filter.location = { $regex: location.trim(), $options: 'i' };
    }

    if (minBudget !== undefined || maxBudget !== undefined) {
      filter.budget = {};
      if (minBudget !== undefined) filter.budget.$gte = Number(minBudget);
      if (maxBudget !== undefined) filter.budget.$lte = Number(maxBudget);
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { title:       { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { category:    { $regex: q, $options: 'i' } },
        { location:    { $regex: q, $options: 'i' } },
      ];
    }

    const sortMap = {
      newest:        { createdAt: -1 },
      oldest:        { createdAt:  1 },
      budget_high:   { budget: -1 },
      budget_low:    { budget:  1 },
      deadline_soon: { deadline: 1 },
    };
    const sortObj = sortMap[sort] || sortMap.newest;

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

    return res.json({
      success: true,
      job: {
        ...task,
        myApplicationStatus: myApp?.status || null,
        myProposedPrice:     myApp?.proposedPrice || null,
        myAppliedAt:         myApp?.createdAt || null,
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
    const { proposedPrice, coverMessage = '' } = req.body;

    // Input validation
    if (proposedPrice === undefined || proposedPrice === null || proposedPrice === '') {
      return res.status(400).json({ message: 'Proposed price is required.' });
    }
    const price = Number(proposedPrice);
    if (isNaN(price) || price < 0) {
      return res.status(400).json({ message: 'Proposed price must be a non-negative number.' });
    }
    if (coverMessage.length > 500) {
      return res.status(400).json({ message: 'Cover message must not exceed 500 characters.' });
    }

    // Task validation
    const task = await Task.findById(taskId).populate('postedBy', 'name _id');
    if (!task) {
      return res.status(404).json({ message: 'Job not found.' });
    }
    if (task.status !== 'Open') {
      return res.status(409).json({ message: `This job is no longer accepting applications (status: ${task.status}).` });
    }
    if (task.assignedTo) {
      return res.status(409).json({ message: 'This job has already been assigned to a worker.' });
    }
    if (new Date(task.deadline) <= new Date()) {
      return res.status(409).json({ message: 'The deadline for this job has passed.' });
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
    await Notification.create({
      user: task.postedBy._id,
      relatedTask: task._id,
      relatedRequest: application._id,
      type: 'REQUEST_RECEIVED',
      message: `${worker.name} submitted an offer of ${priceDisplay} for "${task.title}".`,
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

    return res.json({
      success: true,
      count: applications.length,
      applications,
    });
  } catch (error) {
    console.error('Error fetching my applications:', error);
    return res.status(500).json({ message: 'Server error while fetching applications.' });
  }
};
