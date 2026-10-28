/**
 * seedDevWorker.js — Development-only script to create or reuse the Dev Tester worker account.
 *
 * USAGE:
 *   node utils/seedDevWorker.js
 *   node utils/seedDevWorker.js --reset-password
 *
 * This script intentionally does not overwrite the existing password unless the caller explicitly
 * requests a reset. That keeps the Dev Tester account stable for daily local testing.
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

const resetRequested = process.argv.includes('--reset-password') || process.env.RESET_DEV_WORKER_PASSWORD === 'true';

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI not set in .env');
    process.exit(1);
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Dev Tester account seeding is forbidden in production.');
  }

  const hostname = new URL(uri).hostname.toLowerCase();
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
  if (!isLocal && process.env.ALLOW_REMOTE_DEV_SEED !== 'true') {
    throw new Error('Remote account seeding is disabled. Set ALLOW_REMOTE_DEV_SEED=true only for an approved development database.');
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB.');

  const plainPassword = crypto.randomBytes(12).toString('base64url');
  const passwordHash = await bcrypt.hash(plainPassword, 12);

  let existing = await User.findOne({ email: DEV_WORKER.email });

  if (existing) {
    if (existing.role !== DEV_WORKER.role) {
      throw new Error(`Account ${DEV_WORKER.email} already exists with role "${existing.role}"; no account changes were made.`);
    }
    if (!resetRequested) {
      console.log(`\n✓ Account "${DEV_WORKER.email}" already exists (ID: ${existing._id}).`);
      console.log('   Leaving the password unchanged. Re-run with --reset-password to rotate it deliberately.');
      console.log('\n── Local test login ──');
      console.log('Use the current password for this account stored in your local environment or your previous seed output.');
      await mongoose.disconnect();
      return;
    }

    console.log(`\n⚠  Account "${DEV_WORKER.email}" already exists (ID: ${existing._id}).`);
    console.log('   Resetting password only because --reset-password was requested.');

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

  console.log('── Browser local-storage test ──');
  console.log('const token = "<paste JWT from /api/auth/signin response>";');
  console.log('localStorage.setItem("hire_helper_token", token);');
  console.log('window.location.reload();');
  console.log('');

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
