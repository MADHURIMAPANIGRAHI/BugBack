const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-for-jest';

let mongoServer;

async function connectTestDB() {
  if (mongoose.connection.readyState === 1) return;
  mongoServer = await MongoMemoryServer.create({
    instance: { launchTimeout: 30000 },
  });
  await mongoose.connect(mongoServer.getUri());
}

async function clearTestDB() {
  if (mongoose.connection.readyState !== 1) return;
  const { collections } = mongoose.connection;
  const tasks = Object.values(collections).map((collection) => collection.deleteMany({}));
  await Promise.all(tasks);
}

async function disconnectTestDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

// Register lifecycle hooks for API and anti-cheat test suites that need MongoDB
const path = require('path');
const testPath = (expect.getState && expect.getState().testPath) || '';
const needsDatabase =
  testPath.includes(`${path.sep}api${path.sep}`) ||
  testPath.includes(`${path.sep}antiCheat${path.sep}`);

if (needsDatabase) {
  beforeAll(connectTestDB, 30000);
  afterEach(clearTestDB);
  afterAll(disconnectTestDB);
}

module.exports = { connectTestDB, clearTestDB, disconnectTestDB };
