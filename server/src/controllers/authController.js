const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');
const User = require('../models/User');
const { sendVerificationEmail } = require('../services/emailService');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const VERIFICATION_TTL_MS = 60 * 60 * 1000; // 1 hour

const googleClient = new OAuth2Client();

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generateVerificationToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
  };
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      tv: user.tokenVersion || 0,
      jti: crypto.randomUUID(),
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: Boolean(user.emailVerified),
  };
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const { rawToken, tokenHash, expiresAt } = generateVerificationToken();

  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    emailVerified: false,
    tokenVersion: 0,
    verificationTokenHash: tokenHash,
    verificationExpiresAt: expiresAt,
  });

  await sendVerificationEmail({ to: user.email, name: user.name, token: rawToken });

  res.status(201).json({
    requiresVerification: true,
    message: 'Account created! Please check your email and click the verification link before signing in.',
    user: toPublicUser(user),
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  // Block unverified accounts on the server
  if (!user.emailVerified) {
    throw new AppError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Please verify your email address before signing in. You can resend the verification link below.'
    );
  }

  const token = signToken(user);
  res.status(200).json({
    token,
    user: toPublicUser(user),
  });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const rawToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!rawToken || rawToken.length < 32) {
    throw new AppError(400, 'INVALID_VERIFICATION_TOKEN', 'Verification link is invalid.');
  }

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  // Atomically consume single-use token only if not expired
  const user = await User.findOneAndUpdate(
    {
      verificationTokenHash: tokenHash,
      verificationExpiresAt: { $gt: now },
    },
    {
      $set: { emailVerified: true },
      $unset: { verificationTokenHash: '', verificationExpiresAt: '' },
    },
    { new: true }
  );

  if (!user) {
    throw new AppError(
      400,
      'INVALID_VERIFICATION_TOKEN',
      'This verification link is invalid, expired, or has already been used.'
    );
  }

  res.status(200).json({
    verified: true,
    message: 'Email verified! You can now sign in to BugBack.',
  });
});

const resendVerification = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const genericResponse = {
    message:
      'If an unverified account exists for that email, a new verification link has been sent.',
  };

  const user = await User.findOne({ email }).select('+passwordHash');
  // Avoid leaking whether an email exists or is already verified
  if (!user || user.emailVerified || !user.passwordHash) {
    return res.status(200).json(genericResponse);
  }

  const { rawToken, tokenHash, expiresAt } = generateVerificationToken();
  user.verificationTokenHash = tokenHash;
  user.verificationExpiresAt = expiresAt;
  await user.save();

  await sendVerificationEmail({ to: user.email, name: user.name, token: rawToken });

  return res.status(200).json(genericResponse);
});

const googleAuth = asyncHandler(async (req, res) => {
  if (!env.googleClientId) {
    throw new AppError(
      503,
      'GOOGLE_AUTH_UNAVAILABLE',
      'Google Sign-In is not configured on the server yet.'
    );
  }

  const { credential } = req.body;

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.googleClientId,
    });
    payload = ticket.getPayload();
  } catch (err) {
    throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Google sign-in could not be verified.');
  }

  if (!payload || !payload.sub || !payload.email || payload.email_verified !== true) {
    throw new AppError(401, 'GOOGLE_EMAIL_NOT_VERIFIED', 'Google account email must be verified.');
  }

  const googleId = payload.sub;
  const email = payload.email.trim().toLowerCase();
  const displayName = (payload.name || email.split('@')[0] || 'Student').trim().slice(0, 80);

  // 1. Match by Google ID first (canonical identity)
  let user = await User.findOne({ googleId });

  if (!user) {
    // 2. Match by verified email (one email, one account)
    const existingByEmail = await User.findOne({ email }).select('+passwordHash');

    if (existingByEmail) {
      if (!existingByEmail.emailVerified) {
        // Pre-account-takeover protection:
        // An attacker could have registered this email with a password before the real owner used Google.
        // Remove the unverified password, invalidate all sessions, clear pending tokens, and keep role safe.
        existingByEmail.passwordHash = null;
        existingByEmail.verificationTokenHash = null;
        existingByEmail.verificationExpiresAt = null;
        existingByEmail.tokenVersion = (existingByEmail.tokenVersion || 0) + 1;
        existingByEmail.googleId = googleId;
        existingByEmail.emailVerified = true;
        existingByEmail.role = 'student';
        existingByEmail.name = displayName;
      } else {
        // Verified account — safely link Google ID without changing existing role
        existingByEmail.googleId = googleId;
      }

      await existingByEmail.save();
      user = existingByEmail;
    } else {
      // 3. Brand-new Google user — Google proves identity only, NEVER faculty role
      user = await User.create({
        name: displayName,
        email,
        googleId,
        passwordHash: null,
        role: 'student',
        emailVerified: true,
        tokenVersion: 0,
      });
    }
  }

  const token = signToken(user);
  res.status(200).json({
    token,
    user: toPublicUser(user),
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    user: toPublicUser(req.user),
  });
});

module.exports = {
  register,
  login,
  verifyEmail,
  resendVerification,
  googleAuth,
  getMe,
};
