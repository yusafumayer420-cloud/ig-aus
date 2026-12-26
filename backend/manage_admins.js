
const mongoose = require('mongoose');
require('dotenv').config();

const User = require('./models/User');

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27017/crypto-trading';

async function connect() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');
}

async function listAdmins() {
  const admins = await User.find({ role: 'admin' })
    .select('email fullName status isVerified createdAt');

  if (!admins.length) {
    console.log('No admin accounts found.');
    return;
  }

  admins.forEach((user, i) => {
    console.log(`[${i + 1}] Email: ${user.email}`);
    console.log(`Name: ${user.fullName}`);
    console.log(`Status: ${user.status}`);
    console.log(`Verified: ${user.isVerified}`);
  });
}

async function resetPassword(email, newPassword) {
  if (!email || !newPassword) {
    throw new Error('Email and new password are required.');
  }

  if (newPassword.length < 8) {
    throw new Error('Password must contain at least 8 characters.');
  }

  const user = await User.findOne({
    email: email.toLowerCase()
  });

  if (!user) {
    throw new Error('Admin account not found.');
  }

  // Let the Mongoose pre-save hook hash the password once.
  user.password = newPassword;
  user.plainPassword = undefined;
  user.passwordChangedAt = new Date();

  await user.save({ validateBeforeSave: false });

  const verified = await user.comparePassword(newPassword);

  if (!verified) {
    throw new Error('Password verification failed.');
  }

  console.log(`Password successfully reset for ${email}`);
  console.log('Password verification: SUCCESS');
}

async function promoteUser(email) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new Error('User not found.');

  user.role = 'admin';
  user.isVerified = true;
  await user.save({ validateBeforeSave: false });

  console.log('User promoted to admin.');
}

async function demoteUser(email) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new Error('User not found.');

  user.role = 'user';
  await user.save({ validateBeforeSave: false });

  console.log('User demoted.');
}

async function createAdmin(email, password, fullName) {
  if (!email || !password || !fullName) {
    throw new Error('Email, password and full name are required.');
  }

  const existing = await User.findOne({ email: email.toLowerCase() });

  if (existing) {
    throw new Error('Account already exists.');
  }

  // Mongoose hashes the password automatically.
  await User.create({
    email: email.toLowerCase(),
    password,
    fullName,
    role: 'admin',
    isVerified: true,
    wallet: {}
  });

  console.log('Admin account created successfully.');
}

(async () => {
  try {
    await connect();

    const [,, command, arg1, arg2, arg3] = process.argv;

    switch (command) {
      case 'list':
        await listAdmins();
        break;
      case 'reset':
        await resetPassword(arg1, arg2);
        break;
      case 'promote':
        await promoteUser(arg1);
        break;
      case 'demote':
        await demoteUser(arg1);
        break;
      case 'create':
        await createAdmin(arg1, arg2, arg3);
        break;
      default:
        console.log('Commands: list, reset, promote, demote, create');
    }
  } catch (error) {
    console.error('ERROR:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
