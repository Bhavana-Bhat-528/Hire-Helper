import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

import User from '../models/User.js';
import Task from '../models/Task.js';
import Request from '../models/Request.js';
import Notification from '../models/Notification.js';

const DEV_WORKER_EMAIL = 'dev.tester@hirehelper.test';
const DEV_WORKER_NAME = 'Dev Tester';
const ALLOWED_CATEGORIES = new Set([
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
]);
const inserted = { users: 0, tasks: 0, requests: 0, notifications: 0 };
let generatedWorkerPassword = null;

const DEMO_WORKER_PROFILE = {
  professionalTitle: 'Multi-skilled Service Provider',
  bio: 'A dependable local service professional focused on clear communication and reliable work.',
  skills: ['Plumbing', 'Electrical'],
  experienceYears: 3,
  city: 'Bengaluru',
  state: 'Karnataka',
  serviceAreas: ['Koramangala', 'Indiranagar'],
  startingRate: 500,
  rateType: 'per_service',
  languages: ['Kannada', 'English'],
  isAvailable: true,
};

function relativeDate(offsetDays, hour = 9, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function nextAppointmentStart() {
  const date = new Date();
  date.setMinutes(Math.ceil(date.getMinutes() / 30) * 30, 0, 0);
  date.setHours(date.getHours() + 2);
  return date;
}

async function ensureAllowedEnvironment() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is required to seed worker demo data.');
  }
  if (process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error('Demo seeding is disabled. Set ALLOW_DEMO_SEED=true to explicitly enable it.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seeding is forbidden when NODE_ENV=production.');
  }

  let hostname;
  try {
    hostname = new URL(mongoUri).hostname.toLowerCase();
  } catch {
    throw new Error('MONGO_URI must be a valid MongoDB connection URI.');
  }

  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
  if (!isLocal && process.env.ALLOW_REMOTE_DEMO_SEED !== 'true') {
    throw new Error(
      'Remote demo seeding is disabled. Set ALLOW_REMOTE_DEMO_SEED=true only for an explicitly approved non-production development database.'
    );
  }
}

async function ensureWorker() {
  const existing = await User.findOne({ email: DEV_WORKER_EMAIL });
  if (existing) {
    if (existing.role !== 'jobseeker') {
      throw new Error(`${DEV_WORKER_EMAIL} already exists with a non-worker role; no account changes were made.`);
    }
    const stored = await User.collection.findOne(
      { _id: existing._id },
      { projection: { workerProfile: 1 } }
    );
    if (!stored?.workerProfile) {
      existing.workerProfile = { ...DEMO_WORKER_PROFILE };
      await existing.save();
    } else {
      const missingFields = Object.fromEntries(
        Object.entries(DEMO_WORKER_PROFILE)
          .filter(([field]) => !Object.hasOwn(stored.workerProfile, field))
      );
      if (Object.keys(missingFields).length) {
        existing.set('workerProfile', { ...stored.workerProfile, ...missingFields });
        await existing.save();
      }
    }
    return existing;
  }

  generatedWorkerPassword = crypto.randomBytes(18).toString('base64url');
  const passwordHash = await bcrypt.hash(generatedWorkerPassword, 12);
  const worker = await User.create({
    name: DEV_WORKER_NAME,
    email: DEV_WORKER_EMAIL,
    passwordHash,
    role: 'jobseeker',
    isVerified: true,
    workerProfile: { ...DEMO_WORKER_PROFILE },
  });
  inserted.users += 1;
  return worker;
}

async function ensureRequester({ name, email, phone }) {
  let user = await User.findOne({ email });
  if (user) {
    if (user.role !== 'business') {
      throw new Error(`Demo requester ${email} already exists with a non-requester role.`);
    }
    return user;
  }

  const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 12);
  user = await User.create({
    name,
    email,
    phone,
    passwordHash,
    role: 'business',
    isVerified: true,
  });
  inserted.users += 1;
  return user;
}

async function ensureTask({ postedBy, ...taskData }) {
  if (!ALLOWED_CATEGORIES.has(taskData.category)) {
    throw new Error(`Unsupported demo task category: ${taskData.category}`);
  }

  let task = await Task.findOne({
    title: taskData.title,
    category: taskData.category,
    postedBy,
  });
  const taskValues = {
    ...taskData,
    postedBy,
    assignedTo: taskData.assignedTo || null,
    scheduledStart: taskData.scheduledStart || null,
    scheduledEnd: taskData.scheduledEnd || null,
  };

  if (task) {
    task.set(taskValues);
    await task.save();
    return task;
  }

  task = await Task.create(taskValues);
  inserted.tasks += 1;
  return task;
}

async function ensureRequest({ task, applicant, ...requestData }) {
  const existing = await Request.findOne({ task, applicant });
  if (existing) return existing;

  const request = await Request.create({ task, applicant, ...requestData });
  inserted.requests += 1;
  return request;
}

async function ensureNotification({ user, relatedTask, ...notificationData }) {
  const existing = await Notification.findOne({
    user,
    relatedTask,
    type: notificationData.type,
    message: notificationData.message,
  });
  if (existing) return existing;

  const notification = await Notification.create({ user, relatedTask, ...notificationData });
  inserted.notifications += 1;
  return notification;
}

async function main() {
  await ensureAllowedEnvironment();

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to the approved development MongoDB database.');

    const worker = await ensureWorker();
    const requesters = {};
    for (const requester of [
      { key: 'priya', name: 'Priya Sharma', email: 'priya.sharma@hirehelper.demo', phone: '+919900000001' },
      { key: 'rahul', name: 'Rahul Mehta', email: 'rahul.mehta@hirehelper.demo', phone: '+919900000002' },
      { key: 'ananya', name: 'Ananya Rao', email: 'ananya.rao@hirehelper.demo', phone: '+919900000003' },
      { key: 'vikram', name: 'Vikram Nair', email: 'vikram.nair@hirehelper.demo', phone: '+919900000004' },
    ]) {
      requesters[requester.key] = await ensureRequester(requester);
    }

    const publicJobs = [
      { key: 'deepClean', title: 'Apartment Deep Cleaning — 2 BHK', category: 'Cleaning', budget: 2800, postedBy: requesters.priya, days: 5, location: 'Koramangala, Bengaluru' },
      { key: 'mathTutor', title: 'Mathematics Tutoring for Grade 10', category: 'Tutoring', budget: 900, postedBy: requesters.rahul, days: 8, location: 'Indiranagar, Bengaluru' },
      { key: 'furnitureDelivery', title: 'Furniture Delivery Assistance', category: 'Delivery', budget: 1200, postedBy: requesters.ananya, days: 4, location: 'Whitefield, Bengaluru' },
      { key: 'posterDesign', title: 'Poster Design for Community Event', category: 'Design', budget: 3200, postedBy: requesters.vikram, days: 10, location: 'HSR Layout, Bengaluru' },
      { key: 'homeMaintenance', title: 'General Home Maintenance Visit', category: 'Other', budget: 1800, postedBy: requesters.priya, days: 6, location: 'Jayanagar, Bengaluru' },
      { key: 'bathroomFixture', title: 'Bathroom Fixture Replacement', category: 'Plumbing', budget: 2100, postedBy: requesters.rahul, days: 7, location: 'Banaswadi, Bengaluru' },
      { key: 'lightRepair', title: 'Kitchen Light and Switch Repair', category: 'Electrical', budget: 1100, postedBy: requesters.ananya, days: 3, location: 'Marathahalli, Bengaluru' },
      { key: 'bookShelf', title: 'Bookshelf Assembly and Wall Mounting', category: 'Other', budget: 950, postedBy: requesters.vikram, days: 5, location: 'Bellandur, Bengaluru' },
      { key: 'brandDesign', title: 'Brand Identity Design for a Startup', category: 'Design', budget: 6000, postedBy: requesters.ananya, days: 12, location: 'Remote / Bengaluru' },
      { key: 'groceryDelivery', title: 'Grocery Delivery to Marathahalli', category: 'Delivery', budget: 650, postedBy: requesters.priya, days: 2, location: 'Marathahalli, Bengaluru' },
    ];

    const tasks = {};
    for (const job of publicJobs) {
      tasks[job.key] = await ensureTask({
        title: job.title,
        description: `A local requester needs help with ${job.title.toLowerCase()}. Please share your availability and a clear estimate before the deadline.`,
        category: job.category,
        budget: job.budget,
        location: job.location,
        deadline: relativeDate(job.days, 18),
        status: 'Open',
        postedBy: job.postedBy._id,
        assignedTo: null,
      });
    }

    const invitations = [
      {
        key: 'sinkInvitation',
        title: 'Kitchen Sink Drain Pipe Leak Repair',
        category: 'Plumbing',
        budget: 1500,
        postedBy: requesters.priya,
        location: 'Koramangala, Bengaluru',
        proposedPrice: 1450,
        coverMessage: 'Please inspect and repair the leaking sink connection this week.',
      },
      {
        key: 'fanInvitation',
        title: 'Ceiling Fan Installation — 2 Rooms',
        category: 'Electrical',
        budget: 2200,
        postedBy: requesters.rahul,
        location: 'Indiranagar, Bengaluru',
        proposedPrice: 2100,
        coverMessage: 'We would like your quote for installing two ceiling fans.',
      },
      {
        key: 'heaterInvitation',
        title: 'Water Heater Installation',
        category: 'Plumbing',
        budget: 2800,
        postedBy: requesters.ananya,
        location: 'Jayanagar, Bengaluru',
        proposedPrice: 2650,
        coverMessage: 'Please install a new bathroom water heater and check the connection.',
      },
    ];

    for (const invitation of invitations) {
      const task = await ensureTask({
        title: invitation.title,
        description: `Install or repair the requested home fixture at ${invitation.location}.`,
        category: invitation.category,
        budget: invitation.budget,
        location: invitation.location,
        deadline: relativeDate(6, 18),
        status: 'Open',
        postedBy: invitation.postedBy._id,
        assignedTo: null,
      });
      tasks[invitation.key] = task;
      invitation.request = await ensureRequest({
        task: task._id,
        applicant: worker._id,
        status: 'pending',
        requestType: 'direct_invitation',
        proposedPrice: invitation.proposedPrice,
        coverMessage: invitation.coverMessage,
      });
    }

    const todayStart = nextAppointmentStart();
    const appointmentSpecs = [
      { title: 'Electrical Outlet Safety Check', category: 'Electrical', budget: 1600, requester: requesters.vikram, start: todayStart, durationHours: 1.5 },
      { title: 'Wardrobe Door and Hinge Repair', category: 'Other', budget: 1300, requester: requesters.priya, start: relativeDate(2, 14), durationHours: 2 },
      { title: 'Kitchen Tap Replacement', category: 'Plumbing', budget: 1750, requester: requesters.rahul, start: relativeDate(4, 10), durationHours: 2 },
    ];
    for (const appointment of appointmentSpecs) {
      tasks[appointment.title] = await ensureTask({
        title: appointment.title,
        description: `Scheduled home service appointment for ${appointment.title.toLowerCase()}.`,
        category: appointment.category,
        budget: appointment.budget,
        location: appointment.requester.name === 'Priya Sharma' ? 'Koramangala, Bengaluru' : 'Indiranagar, Bengaluru',
        deadline: relativeDate(14, 18),
        status: 'In Progress',
        postedBy: appointment.requester._id,
        assignedTo: worker._id,
        scheduledStart: appointment.start,
        scheduledEnd: new Date(appointment.start.getTime() + appointment.durationHours * 60 * 60 * 1000),
      });
    }

    const completedSpecs = [
      { title: '3 BHK Deep Cleaning Before Move-In', category: 'Cleaning', budget: 3100, requester: requesters.ananya, dayOffset: -1 },
      { title: 'Grade 11 Mathematics Support — Completed', category: 'Tutoring', budget: 2400, requester: requesters.vikram, dayOffset: -3 },
      { title: 'Furniture Pickup and Delivery — Completed', category: 'Delivery', budget: 900, requester: requesters.rahul, dayOffset: -5 },
    ];
    for (const completed of completedSpecs) {
      const start = relativeDate(completed.dayOffset, 10);
      tasks[completed.title] = await ensureTask({
        title: completed.title,
        description: `Completed service for ${completed.requester.name}: ${completed.title.toLowerCase()}.`,
        category: completed.category,
        budget: completed.budget,
        location: 'Bengaluru',
        deadline: relativeDate(20, 18),
        status: 'Completed',
        postedBy: completed.requester._id,
        assignedTo: worker._id,
        scheduledStart: start,
        scheduledEnd: new Date(start.getTime() + 2 * 60 * 60 * 1000),
      });
    }

    for (const unscheduled of [
      { title: 'Balcony Door Handle Repair', category: 'Other', budget: 800, requester: requesters.priya },
      { title: 'Ceiling Light Fixture Check', category: 'Electrical', budget: 1000, requester: requesters.ananya },
    ]) {
      tasks[unscheduled.title] = await ensureTask({
        title: unscheduled.title,
        description: `Assigned service request for ${unscheduled.title.toLowerCase()}; appointment time is not scheduled yet.`,
        category: unscheduled.category,
        budget: unscheduled.budget,
        location: 'Bengaluru',
        deadline: relativeDate(9, 18),
        status: 'In Progress',
        postedBy: unscheduled.requester._id,
        assignedTo: worker._id,
      });
    }

    const application = await ensureRequest({
      task: tasks.brandDesign._id,
      applicant: worker._id,
      status: 'pending',
      requestType: 'worker_application',
      proposedPrice: 5500,
      coverMessage: 'I can create a clean brand identity package and deliver the required assets by your deadline.',
    });

    const workerNotifications = [
      { task: tasks.sinkInvitation, request: invitations[0].request, type: 'REQUEST_RECEIVED', message: 'Priya Sharma invited you to repair the kitchen sink leak.' },
      { task: tasks.fanInvitation, request: invitations[1].request, type: 'REQUEST_RECEIVED', message: 'Rahul Mehta invited you to install two ceiling fans.' },
      { task: tasks.brandDesign, request: application, type: 'GENERAL', message: 'Your application for Brand Identity Design for a Startup was submitted.' },
      { task: tasks[completedSpecs[0].title], request: null, type: 'TASK_COMPLETED', message: 'Your apartment deep-cleaning job was marked completed.' },
    ];
    for (const notification of workerNotifications) {
      await ensureNotification({
        user: worker._id,
        relatedTask: notification.task._id,
        relatedRequest: notification.request?._id || null,
        type: notification.type,
        message: notification.message,
      });
    }

    console.log(`Dev worker: ${worker.name} (${worker.email}), role=${worker.role}, id=${worker._id}`);
    if (generatedWorkerPassword) {
      console.log(`Generated password (shown once): ${generatedWorkerPassword}`);
    } else {
      console.log('Dev Tester already existed; its password was not changed. If unknown, use node utils/seedDevWorker.js --reset-password.');
    }
    console.log(`Demo public jobs available: ${publicJobs.length}`);
    console.log('Records inserted this run:');
    for (const [collection, count] of Object.entries(inserted)) {
      console.log(`  ${collection}: ${count}`);
    }
    console.log('Seed completed. Re-running it will reuse demo records rather than insert duplicates.');
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error('Worker demo seeding failed:', error.message);
  process.exitCode = 1;
});
