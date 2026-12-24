const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
  }

  const token = header.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw new AppError(401, 'INVALID_TOKEN', 'Token is invalid or expired');
  }

  const user = await User.findById(payload.sub).select('name email role emailVerified tokenVersion');
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists');
  }

  // Reject tokens minted before a security event (e.g. unverified account takeover cleanup)
  const tokenVersion = typeof payload.tv === 'number' ? payload.tv : 0;
  if (tokenVersion !== (user.tokenVersion || 0)) {
    throw new AppError(401, 'SESSION_REVOKED', 'Your session has ended. Please sign in again.');
  }

  // Enforce email verification strictly on the server
  if (!user.emailVerified) {
    throw new AppError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Please verify your email address before continuing.'
    );
  }

  req.user = user;
  next();
});

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission for this action'));
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
