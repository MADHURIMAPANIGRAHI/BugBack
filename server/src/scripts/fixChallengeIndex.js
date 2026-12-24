// One-time migration: drop legacy single-field unique index submissionId_1 on challenges
// so multi-question assignments (questionCount > 1) can store multiple docs per submission.
// Usage: node src/scripts/fixChallengeIndex.js
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const Challenge = require('../models/Challenge');

async function run() {
  await connectDB(env.mongoUri);
  const collection = Challenge.collection;
  const indexes = await collection.indexes();
  const legacy = indexes.find((idx) => idx.name === 'submissionId_1');

  if (legacy && legacy.unique) {
    await collection.dropIndex('submissionId_1');
    console.log('Dropped legacy unique index submissionId_1 from challenges.');
  } else {
    console.log('No legacy unique submissionId_1 index found.');
  }

  await Challenge.syncIndexes();
  console.log('Challenge indexes synced.');
  await disconnectDB();
}

run().catch((err) => {
  console.error('Index migration failed:', err.message);
  process.exit(1);
});
