const env = require('../config/env');

function errorHandler(err, req, res, next) {
  // Known errors thrown intentionally using AppError
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Invalid MongoDB ObjectId format
  if (err.name === 'CastError') {
    return res.status(400).json({
      code: 'INVALID_ID',
      message: 'Invalid ID format',
      details: { field: err.path },
    });
  }

  // Duplicate unique field in MongoDB (e.g. email or joinCode)
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      code: 'DUPLICATE_VALUE',
      message: `A record with this ${field} already exists`,
      details: { field },
    });
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Database validation failed',
      details,
    });
  }

  // Broken JSON in request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      code: 'INVALID_JSON',
      message: 'Request body contains invalid JSON',
      details: null,
    });
  }

  if (env.nodeEnv !== 'test') {
    console.error(err);
  }

  return res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong on the server',
    details: null,
  });
}

module.exports = errorHandler;
