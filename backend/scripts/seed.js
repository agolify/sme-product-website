require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function createInitialAdmin() {
  if (process.argv[2] !== '--create-admin') {
    throw new Error('This script only creates the first admin account. Run it with --create-admin after setting ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME and MONGODB_URI.');
  }

  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const name = String(process.env.ADMIN_NAME || '').trim();
  if (!process.env.MONGODB_URI || !email || !name || password.length < 12) {
    throw new Error('Set MONGODB_URI, ADMIN_EMAIL, ADMIN_NAME and an ADMIN_PASSWORD of at least 12 characters. No data was changed.');
  }

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const existingAdmin = await User.exists({ role: 'admin' });
  if (existingAdmin) throw new Error('An admin account already exists. No data was changed.');
  const existingEmail = await User.exists({ email });
  if (existingEmail) throw new Error('That email already belongs to an account. No data was changed.');

  await User.create({ email, password, name, role: 'admin' });
  console.log(`Created initial admin account for ${email}. No products or existing users were changed.`);
}

createInitialAdmin()
  .catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
