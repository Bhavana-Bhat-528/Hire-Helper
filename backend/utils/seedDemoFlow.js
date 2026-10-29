import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

import User from '../models/User.js';
import Task from '../models/Task.js';
import Request from '../models/Request.js';
import Notification from '../models/Notification.js';

const DEMO_REQUESTER = {
  name: 'Demo Requester',
  email: 'demo.requester@hirehelper.test',
  password: 'HireHelperDemo@2026!',
  phone: '9876543210',
  location: 'Bengaluru, Karnataka',
  role: 'business',
};
const DEMO_WORKER_EMAIL = 'dev.tester@hirehelper.test';
const DEMO_WORKER_NAME = 'Dev Tester';
const resetWorkerPassword = process.argv.includes('--reset-worker-password');
const inserted = { users: 0, tasks: 0, requests: 0, notifications: 0 };

const workerProfileDefaults = {
  professionalTitle: 'Skilled Service Technician',
  bio: 'A dependable local technician providing plumbing and electrical services in Bengaluru.',
  skills: ['Plumbing', 'Electrical'],
  experienceYears: 3,
  city: 'Bengaluru',
  state: 'Karnataka',
  serviceAreas: ['Bengaluru'],
  startingRate: 500,
  rateType: 'per_service',
  languages: ['Kannada', 'English'],
  isAvailable: true,
};

const demoJobs = [
  {
    title: 'Kitchen Sink Pipe Repair',
    category: 'Plumbing',
    location: 'Indiranagar, Bengaluru',
    budget: 1500,
    description: 'Kitchen sink pipe is leaking and needs immediate repair.',
    deadlineDays: 7,
  },
  {
    title: 'Ceiling Fan Installation',
    category: 'Electrical',
    location: 'Jayanagar, Bengaluru',
    budget: 1000,
    description: 'Need an electrician to install two ceiling fans.',
    deadlineDays: 8,
  },
  {
    title: 'Bathroom Tap Replacement',
    category: 'Plumbing',
    location: 'Koramangala, Bengaluru',
    budget: 800,
    description: 'Replace a damaged bathroom tap.',
    deadlineDays: 9,
  },
  {
    title: 'Electrical Switchboard Repair',
    category: 'Electrical',
    location: 'HSR Layout, Bengaluru',
    budget: 1200,
    description: 'Repair a faulty electrical switchboard.',
    deadlineDays: 10,
  },
];

function futureDeadline(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(18, 0, 0, 0);
  return date;
}

function isMissingProfileValue(value) {
  return value === undefined
    || value === null
    || (typeof value === 'string' && value.trim() === '')
    || (Array.isArray(value) && value.length === 0);
}

async function validateEnvironment() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is required to seed demo data.');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seeding is forbidden when NODE_ENV=production.');
  }
  if (process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error('Demo seeding is disabled. Set ALLOW_DEMO_SEED=true for this explicit command.');
  }

  let hostname;
  try {
    hostname = new URL(uri).hostname.toLowerCase();
  } catch {
    throw new Error('MONGO_URI must be a valid MongoDB connection URI.');
  }
  const localHosts = ['localhost', '127.0.0.1', '[::1]'];
  if (!localHosts.includes(hostname) && process.env.ALLOW_REMOTE_DEMO_SEED !== 'true') {
    throw new Error('Remote demo seeding is disabled. Explicitly approve a development database with ALLOW_REMOTE_DEMO_SEED=true.');
  }
}

async function ensureRequester() {
  let requester = await User.findOne({ email: DEMO_REQUESTER.email }).select('+passwordHash');

  if (!requester) {
    requester = await User.create({
      name: DEMO_REQUESTER.name,
      email: DEMO_REQUESTER.email,
      phone: DEMO_REQUESTER.phone,
      location: DEMO_REQUESTER.location,
      role: DEMO_REQUESTER.role,
      passwordHash: await bcrypt.hash(DEMO_REQUESTER.password, 12),
      isVerified: true,
    });
    inserted.users += 1;
    return requester;
  }

  if (requester.role !== DEMO_REQUESTER.role) {
    throw new Error(`The demo requester email already belongs to role "${requester.role}"; no account changes were made.`);
  }

  let changed = false;
  for (const [field, value] of Object.entries({
    name: DEMO_REQUESTER.name,
    phone: DEMO_REQUESTER.phone,
    location: DEMO_REQUESTER.location,
    isVerified: true,
  })) {
    if (requester[field] !== value) {
      requester[field] = value;
      changed = true;
    }
  }
  if (!(await bcrypt.compare(DEMO_REQUESTER.password, requester.passwordHash))) {
    requester.passwordHash = await bcrypt.hash(DEMO_REQUESTER.password, 12);
    changed = true;
  }
  if (changed) await requester.save();
  return requester;
}

async function findExistingWorker() {
  const byEmail = await User.findOne({ email: DEMO_WORKER_EMAIL });
  if (byEmail) return byEmail;

  const byName = await User.find({ name: DEMO_WORKER_NAME, role: 'jobseeker' }).limit(2);
  if (byName.length > 1) {
    throw new Error(`Multiple jobseeker accounts are named ${DEMO_WORKER_NAME}; identify the demo worker before seeding.`);
  }
  return byName[0] || null;
}

async function ensureWorker() {
  let worker = await findExistingWorker();
  if (worker && worker.role !== 'jobseeker') {
    throw new Error(`The Dev Tester account already exists with role "${worker.role}"; no account changes were made.`);
  }

  let generatedPassword;
  if (!worker) {
    generatedPassword = crypto.randomBytes(18).toString('base64url');
    worker = await User.create({
      name: DEMO_WORKER_NAME,
      email: DEMO_WORKER_EMAIL,
      passwordHash: await bcrypt.hash(generatedPassword, 12),
      role: 'jobseeker',
      isVerified: true,
      workerProfile: workerProfileDefaults,
    });
    inserted.users += 1;
  } else {
    const stored = await User.collection.findOne(
      { _id: worker._id },
      { projection: { workerProfile: 1 } }
    );
    const profile = stored?.workerProfile || {};
    const missingFields = Object.fromEntries(
      Object.entries(workerProfileDefaults)
        .filter(([field]) => isMissingProfileValue(profile[field]))
    );
    if (Object.keys(missingFields).length) {
      await User.updateOne(
        { _id: worker._id },
        { $set: Object.fromEntries(Object.entries(missingFields).map(([field, value]) => [`workerProfile.${field}`, value])) }
      );
    }

    if (resetWorkerPassword) {
      generatedPassword = crypto.randomBytes(18).toString('base64url');
      await User.updateOne(
        { _id: worker._id, role: 'jobseeker' },
        { $set: { passwordHash: await bcrypt.hash(generatedPassword, 12) } }
      );
    }
    worker = await User.findById(worker._id);
  }

  return { worker, generatedPassword };
}

async function ensureJob(requester, jobSpec) {
  let task = await Task.findOne({ postedBy: requester._id, title: jobSpec.title });
  if (task) {
    if (task.category !== jobSpec.category) {
      throw new Error(`Existing demo task "${jobSpec.title}" has a different category; it was preserved.`);
    }
    return task;
  }

  task = await Task.create({
    title: jobSpec.title,
    category: jobSpec.category,
    location: jobSpec.location,
    budget: jobSpec.budget,
    description: jobSpec.description,
    deadline: futureDeadline(jobSpec.deadlineDays),
    status: 'Open',
    postedBy: requester._id,
    assignedTo: null,
  });
  inserted.tasks += 1;
  return task;
}

async function ensureInvitation(task, requester, worker) {
  let request = await Request.findOne({ task: task._id, applicant: worker._id });
  if (request) {
    if (request.requestType !== 'direct_invitation') {
      throw new Error('The demo job already has a worker application; it was preserved and no invitation was created.');
    }
  } else {
    if (task.status !== 'Open' || task.assignedTo || task.deadline <= new Date()) {
      throw new Error('The existing kitchen sink demo job is no longer available for a new invitation; it was preserved.');
    }

    request = await Request.create({
      task: task._id,
      applicant: worker._id,
      requestType: 'direct_invitation',
      status: 'pending',
      proposedPrice: task.budget,
      coverMessage: 'Please help repair my leaking kitchen sink.',
    });
    inserted.requests += 1;
  }

  const notification = await Notification.findOne({
    user: worker._id,
    relatedRequest: request._id,
    type: 'REQUEST_RECEIVED',
  });
  if (!notification) {
    await Notification.create({
      user: worker._id,
      relatedTask: task._id,
      relatedRequest: request._id,
      type: 'REQUEST_RECEIVED',
      message: `${requester.name} invited you to help with "${task.title}".`,
    });
    inserted.notifications += 1;
  }
  return request;
}

async function main() {
  await validateEnvironment();
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const requester = await ensureRequester();
    const { worker, generatedPassword } = await ensureWorker();
    const tasks = [];
    for (const job of demoJobs) {
      tasks.push(await ensureJob(requester, job));
    }

    const invitation = await ensureInvitation(tasks[0], requester, worker);
    const [validTaskOwner, validWorker, validTask] = await Promise.all([
      User.exists({ _id: tasks[0].postedBy, role: 'business' }),
      User.exists({ _id: invitation.applicant, role: 'jobseeker' }),
      Task.exists({ _id: invitation.task, postedBy: requester._id }),
    ]);
    if (!validTaskOwner || !validWorker || !validTask) {
      throw new Error('Demo invitation references failed validation.');
    }

    console.log(`Demo requester ready: ${requester.email} (${requester.role}).`);
    console.log(`Dev Tester ready: ${worker.name} (${worker.email}, ${worker.role}).`);
    console.log(`Demo jobs available: ${tasks.length}.`);
    console.log(`Kitchen sink invitation status: ${invitation.status}.`);
    if (generatedPassword) {
      console.log(`Dev Tester one-time password: ${generatedPassword}`);
    } else if (resetWorkerPassword) {
      console.log('Dev Tester password was reset because --reset-worker-password was explicitly supplied.');
      console.log(`Dev Tester one-time password: ${generatedPassword}`);
    } else {
      console.log('Dev Tester password was not changed; use the existing development password or explicitly reset it.');
    }
    console.log(`Requester credentials: ${DEMO_REQUESTER.email} / ${DEMO_REQUESTER.password}`);
    console.log('Records inserted this run:', inserted);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error('Demo flow seeding failed:', error.message);
  process.exitCode = 1;
});
