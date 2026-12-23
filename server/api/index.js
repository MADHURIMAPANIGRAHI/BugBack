const mongoose = require('mongoose');
const app = require('../src/app');
const env = require('../src/config/env');

let connectionPromise = null;

async function ensureDatabase() {
  if (mongoose.connection.readyState === 1) return;
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(env.mongoUri).catch((err) => {
      connectionPromise = null;
      throw err;
    });
  }
  await connectionPromise;
}

module.exports = async (req, res) => {
  try {
    await ensureDatabase();
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    return res.status(503).json({
      code: 'DATABASE_UNAVAILABLE',
      message: 'Could not connect to database. Please try again shortly.',
      details: null,
    });
  }

  return app(req, res);
};
