// One-time migration: mark pre-existing users as verified so nobody gets locked out
// Usage: node src/scripts/verifyExistingUsers.js
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');

async function run() {
  await connectDB(env.mongoUri);
  const result = await User.updateMany(
    { emailVerified: { $exists: false } },
    { $set: { emailVerified: true, tokenVersion: 0 } }
  );
  console.log(`Updated ${result.modifiedCount} existing user(s) as emailVerified: true`);
  await disconnectDB();
}

run().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
