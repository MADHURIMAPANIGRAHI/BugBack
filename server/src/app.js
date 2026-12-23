const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const env = require('./config/env');
const authRoutes = require('./routes/authRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const submissionRoutes = require('./routes/submissionRoutes');
const challengeRoutes = require('./routes/challengeRoutes');
const attemptRoutes = require('./routes/attemptRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Standard security headers
app.use(helmet());

// Allow only our configured frontend origin
app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true,
  })
);

// Limit JSON request body size
app.use(express.json({ limit: '50kb' }));

// Simple health check endpoint
app.get('/api/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(200).json({
    status: 'ok',
    database: dbReady ? 'connected' : 'disconnected',
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api', submissionRoutes);
app.use('/api', challengeRoutes);
app.use('/api', attemptRoutes);

// 404 and centralized error handler (must be last)
app.use(notFound);
app.use(errorHandler);

module.exports = app;
