import User from '../../models/User.js';
import Task from '../../models/Task.js';
import Request from '../../models/Request.js';
import {
  handle, getRange, dayLabels, countByDay, fillDays, delta,
} from '../../utils/adminHelpers.js';

const DAY = 24 * 60 * 60 * 1000;
const notAdmin = { role: { $ne: 'admin' } };
const STATUSES = ['Open', 'In Progress', 'Completed', 'Closed'];

const titleCase = (text) =>
  text.replace(/\b\w/g, (letter) => letter.toUpperCase());

// Aggregation expression: trimmed, lower-case version of a text field ('' if missing)
const cleanText = (field) => ({ $toLower: { $trim: { input: { $ifNull: [field, ''] } } } });

// Average minutes between a task being posted and its first request
const avgMinutesToFirstRequest = async (from, to) => {
  const rows = await Request.aggregate([
    { $group: { _id: '$task', firstAt: { $min: '$createdAt' } } },
    { $lookup: { from: 'tasks', localField: '_id', foreignField: '_id', as: 't' } },
    { $unwind: '$t' },
    { $match: { 't.createdAt': { $gte: from, $lt: to } } },
    { $group: { _id: null, avgMs: { $avg: { $subtract: ['$firstAt', '$t.createdAt'] } } } },
  ]);
  return rows.length ? Math.round(rows[0].avgMs / 60000) : 0;
};

// GET /api/admin/stats?range=30d  ->  Overview page
export const getStats = handle(async (req, res) => {
  const { days, since, prevSince } = getRange(req.query);
  const labels = dayLabels(days);
  const now = Date.now();
  const d7 = new Date(now - 7 * DAY);
  const d3 = new Date(now - 3 * DAY);
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const inWindow = { $gte: since };
  const inPrev = { $gte: prevSince, $lt: since };

  const [
    totalUsers, openTasks, pendingRequests, completedThisMonth,
    usersNow, usersPrev, tasksNow, tasksPrev, reqNow, reqPrev, doneNow, donePrev,
    statusRows, unverifiedOld, pendingOld, staleRows, recentSignups,
    userDays, taskDays, reqDays, doneDays, signupRows,
  ] = await Promise.all([
    User.countDocuments(notAdmin),
    Task.countDocuments({ status: 'Open' }),
    Request.countDocuments({ status: 'pending' }),
    Task.countDocuments({ status: 'Completed', updatedAt: { $gte: monthStart } }),
    User.countDocuments({ ...notAdmin, createdAt: inWindow }),
    User.countDocuments({ ...notAdmin, createdAt: inPrev }),
    Task.countDocuments({ createdAt: inWindow }),
    Task.countDocuments({ createdAt: inPrev }),
    Request.countDocuments({ createdAt: inWindow }),
    Request.countDocuments({ createdAt: inPrev }),
    Task.countDocuments({ status: 'Completed', updatedAt: inWindow }),
    Task.countDocuments({ status: 'Completed', updatedAt: inPrev }),
    Task.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    User.countDocuments({ ...notAdmin, isVerified: false, createdAt: { $lt: d7 } }),
    Request.countDocuments({ status: 'pending', createdAt: { $lt: d3 } }),
    Task.aggregate([
      { $match: { status: 'Open', createdAt: { $lt: d7 } } },
      { $lookup: { from: 'requests', localField: '_id', foreignField: 'task', as: 'r' } },
      { $match: { r: { $size: 0 } } },
      { $count: 'n' },
    ]),
    User.find(notAdmin).sort({ createdAt: -1 }).limit(5)
      .select('name email role isVerified avatarUrl createdAt'),
    countByDay(User, notAdmin, 'createdAt', since),
    countByDay(Task, {}, 'createdAt', since),
    countByDay(Request, {}, 'createdAt', since),
    countByDay(Task, { status: 'Completed' }, 'updatedAt', since),
    User.aggregate([
      { $match: { ...notAdmin, createdAt: inWindow } },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            role: '$role',
          },
          n: { $sum: 1 },
        },
      },
    ]),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  statusRows.forEach((row) => { if (row._id in byStatus) byStatus[row._id] = row.n; });

  const roleMap = (role) =>
    new Map(signupRows.filter((r) => r._id.role === role).map((r) => [r._id.day, r.n]));

  res.json({
    success: true,
    range: days,
    kpis: {
      totalUsers: {
        value: totalUsers, delta: delta(usersNow, usersPrev), series: fillDays(labels, userDays),
      },
      openTasks: {
        value: openTasks, delta: delta(tasksNow, tasksPrev), series: fillDays(labels, taskDays),
      },
      pendingRequests: {
        value: pendingRequests, delta: delta(reqNow, reqPrev), series: fillDays(labels, reqDays),
      },
      completedThisMonth: {
        value: completedThisMonth, delta: delta(doneNow, donePrev), series: fillDays(labels, doneDays),
      },
    },
    signups: {
      labels,
      jobseekers: fillDays(labels, roleMap('jobseeker')),
      businesses: fillDays(labels, roleMap('business')),
    },
    tasksByStatus: { ...byStatus, total: Object.values(byStatus).reduce((a, b) => a + b, 0) },
    attention: {
      unverifiedOld,
      staleOpenTasks: staleRows[0]?.n || 0,
      pendingOldRequests: pendingOld,
    },
    recentSignups,
  });
});

// GET /api/admin/analytics?range=30d  ->  Analytics page
export const getAnalytics = handle(async (req, res) => {
  const { days, since, prevSince } = getRange(req.query);
  const labels = dayLabels(days);
  const inWindow = { $gte: since };
  const inPrev = { $gte: prevSince, $lt: since };

  const [
    created, completed, createdPrev, completedPrev,
    avgNow, avgPrev, activeNow, activePrev,
    createdDays, doneDays, cohort, categoryRows, taskCities, workerCities,
  ] = await Promise.all([
    Task.countDocuments({ createdAt: inWindow }),
    Task.countDocuments({ createdAt: inWindow, status: 'Completed' }),
    Task.countDocuments({ createdAt: inPrev }),
    Task.countDocuments({ createdAt: inPrev, status: 'Completed' }),
    avgMinutesToFirstRequest(since, new Date()),
    avgMinutesToFirstRequest(prevSince, since),
    Request.distinct('applicant', { createdAt: inWindow }),
    Request.distinct('applicant', { createdAt: inPrev }),
    countByDay(Task, {}, 'createdAt', since),
    countByDay(Task, { status: 'Completed' }, 'updatedAt', since),
    User.find({ ...notAdmin, createdAt: inWindow }).select('_id isVerified').lean(),
    Task.aggregate([
      { $match: { createdAt: inWindow } },
      { $group: { _id: '$category', n: { $sum: 1 } } },
      { $sort: { n: -1 } },
    ]),
    Task.aggregate([
      { $match: { createdAt: inWindow } },
      { $group: { _id: cleanText('$location'), tasks: { $sum: 1 } } },
      { $match: { _id: { $ne: '' } } },
    ]),
    User.aggregate([
      { $match: { role: 'jobseeker' } },
      { $group: { _id: cleanText('$workerProfile.city'), jobseekers: { $sum: 1 } } },
      { $match: { _id: { $ne: '' } } },
    ]),
  ]);

  // Signup funnel for people who joined in this range
  const ids = cohort.map((u) => u._id);
  const [posted, applied, doneOwners, doneWorkers] = await Promise.all([
    Task.distinct('postedBy', { postedBy: { $in: ids } }),
    Request.distinct('applicant', { applicant: { $in: ids } }),
    Task.distinct('postedBy', { postedBy: { $in: ids }, status: 'Completed' }),
    Task.distinct('assignedTo', { assignedTo: { $in: ids }, status: 'Completed' }),
  ]);
  const acted = new Set([...posted, ...applied].map(String));
  const finished = new Set([...doneOwners, ...doneWorkers].map(String));

  // Demand by city: tasks (by task location) joined with jobseekers (by profile city)
  const cities = new Map();
  taskCities.forEach((c) => cities.set(c._id, { city: c._id, tasks: c.tasks, jobseekers: 0 }));
  workerCities.forEach((c) => {
    const row = cities.get(c._id) || { city: c._id, tasks: 0, jobseekers: 0 };
    row.jobseekers = c.jobseekers;
    cities.set(c._id, row);
  });
  const demandByCity = [...cities.values()]
    .sort((a, b) => b.tasks - a.tasks || b.jobseekers - a.jobseekers)
    .slice(0, 7)
    .map((row) => ({ ...row, city: titleCase(row.city) }));

  const rate = (done, total) => (total ? Math.round((done / total) * 100) : 0);
  const rateNow = rate(completed, created);
  const ratePrev = rate(completedPrev, createdPrev);

  res.json({
    success: true,
    range: days,
    tiles: {
      completionRate: { value: rateNow, delta: rateNow - ratePrev },
      avgMinutesToFirstRequest: { value: avgNow, delta: delta(avgNow, avgPrev) },
      activeJobseekers: {
        value: activeNow.length, delta: delta(activeNow.length, activePrev.length),
      },
    },
    tasksCreatedVsCompleted: {
      labels,
      created: fillDays(labels, createdDays),
      completed: fillDays(labels, doneDays),
    },
    funnel: [
      { step: 'Signed up', count: cohort.length },
      { step: 'Verified email', count: cohort.filter((u) => u.isVerified).length },
      { step: 'Posted or applied', count: acted.size },
      { step: 'Completed a job', count: finished.size },
    ],
    topCategories: categoryRows.map((c) => ({ category: c._id, count: c.n })),
    demandByCity,
  });
});
