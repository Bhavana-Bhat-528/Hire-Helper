/**
 * seedDevWorker.js — Development-only script to create a Dev Tester worker account.
 *
 * USAGE:
 *   node utils/seedDevWorker.js
 *
 * This script:
 *   - Connects to the local MongoDB using MONGO_URI from .env
 *   - Checks if dev.tester@hirehelper.test already exists
 *   - If yes: resets the password (since this is a dev-only account) and prints credentials
 *   - If no: creates the account with a random password
 *   - Prints the plaintext password exactly once so you can save it
 *   - Does NOT run automatically in production — must be invoked manually
 *
 * IDEMPOTENT: Safe to run multiple times.
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';

const DEV_WORKER = {
  name: 'Dev Tester',
  email: 'dev.tester@hirehelper.test',
  role: 'jobseeker',
};

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI not set in .env');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB.');

  // Generate a strong random password
  const plainPassword = crypto.randomBytes(12).toString('base64url'); // ~16 chars, URL-safe
  const passwordHash = await bcrypt.hash(plainPassword, 12);

  let existing = await User.findOne({ email: DEV_WORKER.email });

  if (existing) {
    console.log(`\n⚠  Account "${DEV_WORKER.email}" already exists (ID: ${existing._id}).`);
    console.log('   Resetting password for development use...');

    // Use updateOne with $set to bypass the `select: false` on passwordHash
    await User.updateOne(
      { _id: existing._id },
      { $set: { passwordHash, name: DEV_WORKER.name, role: DEV_WORKER.role, isVerified: true } }
    );

    existing = await User.findById(existing._id);
    console.log('   Password reset successfully.\n');
  } else {
    existing = await User.create({
      name: DEV_WORKER.name,
      email: DEV_WORKER.email,
      passwordHash,
      role: DEV_WORKER.role,
      isVerified: true,
    });
    console.log(`\n✅ Account created successfully.\n`);
  }

  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║          DEV TESTER — Worker Account Credentials           ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log(`║  Name:      ${DEV_WORKER.name.padEnd(47)}║`);
  console.log(`║  Email:     ${DEV_WORKER.email.padEnd(47)}║`);
  console.log(`║  Password:  ${plainPassword.padEnd(47)}║`);
  console.log(`║  Role:      ${DEV_WORKER.role.padEnd(47)}║`);
  console.log(`║  User ID:   ${String(existing._id).padEnd(47)}║`);
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  ⚠  Save this password now — it will not be shown again.   ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');

  console.log('\n── Login test command ──');
  console.log(`curl -X POST http://localhost:5000/api/auth/signin \\`);
  console.log(`  -H "Content-Type: application/json" \\`);
  console.log(`  -d '{"email":"${DEV_WORKER.email}","password":"${plainPassword}"}'`);
  console.log('');

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
