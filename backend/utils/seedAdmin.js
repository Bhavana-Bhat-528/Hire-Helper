import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';

// Usage:  npm run seed:admin
// Reads ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD from backend/.env
const run = async () => {
  const { MONGO_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  if (!MONGO_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error('Set MONGO_URI, ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first.');
    process.exit(1);
  }
  if (ADMIN_PASSWORD.length < 8) {
    console.error('ADMIN_PASSWORD must be at least 8 characters.');
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI);
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email });

  if (existing && existing.role === 'admin') {
    console.log(`Admin already exists: ${email}`);
  } else if (existing) {
    await User.updateOne({ _id: existing._id }, { $set: { role: 'admin', isVerified: true } });
    console.log(`Existing account promoted to admin: ${email}`);
  } else {
    await User.create({
      name: (ADMIN_NAME || 'Admin').trim(),
      email,
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      role: 'admin',
      isVerified: true,
    });
    console.log(`Admin created: ${email}`);
  }

  await mongoose.disconnect();
};

run().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exit(1);
});
