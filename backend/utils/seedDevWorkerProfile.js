import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';

const DEV_WORKER_EMAIL = 'dev.tester@hirehelper.test';
const DEFAULT_PROFILE = {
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

async function validateEnvironment() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required to seed the development worker profile.');
  }
  if (process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error('Set ALLOW_DEMO_SEED=true to explicitly enable development profile seeding.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development profile seeding is forbidden in production.');
  }

  let hostname;
  try {
    hostname = new URL(process.env.MONGO_URI).hostname.toLowerCase();
  } catch {
    throw new Error('MONGO_URI must be a valid MongoDB connection URI.');
  }
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)
    && process.env.ALLOW_REMOTE_DEMO_SEED !== 'true') {
    throw new Error('Remote development seeding requires ALLOW_REMOTE_DEMO_SEED=true.');
  }
}

async function seedProfile() {
  await validateEnvironment();
  await mongoose.connect(process.env.MONGO_URI);
  try {
    const worker = await User.findOne({ email: DEV_WORKER_EMAIL }).select('_id role');
    if (!worker) {
      throw new Error(`No existing Dev Tester account was found (${DEV_WORKER_EMAIL}).`);
    }
    if (worker.role !== 'jobseeker') {
      throw new Error('Dev Tester exists but is not a worker account; no profile was changed.');
    }

    const stored = await User.collection.findOne(
      { _id: worker._id },
      { projection: { workerProfile: 1 } }
    );
    const profileExists = Boolean(stored?.workerProfile);
    const missingFields = profileExists
      ? Object.entries(DEFAULT_PROFILE).filter(([field]) => (
        !Object.hasOwn(stored.workerProfile, field)
      ))
      : [['workerProfile', DEFAULT_PROFILE]];

    if (!missingFields.length) {
      console.log('Dev Tester already has all seeded profile fields; nothing changed.');
      return;
    }

    const filter = { _id: worker._id };
    const update = {};
    if (profileExists) {
      for (const [field, value] of missingFields) {
        filter[`workerProfile.${field}`] = { $exists: false };
        update[`workerProfile.${field}`] = value;
      }
    } else {
      filter.workerProfile = { $exists: false };
      update.workerProfile = DEFAULT_PROFILE;
    }

    const result = await User.collection.updateOne(filter, { $set: update });
    if (!result.modifiedCount) {
      console.log('Dev Tester profile changed during seeding; no existing values were overwritten.');
      return;
    }
    console.log(`Seeded ${Object.keys(update).length} missing Dev Tester profile field(s).`);
  } finally {
    await mongoose.disconnect();
  }
}

seedProfile().catch((error) => {
  console.error('Development worker profile seed failed:', error.message);
  process.exitCode = 1;
});
