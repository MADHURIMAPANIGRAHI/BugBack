const express = require('express');
const rateLimit = require('express-rate-limit');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const {
  registerSchema,
  loginSchema,
  googleAuthSchema,
  resendVerificationSchema,
} = require('../validators/authValidator');
const {
  register,
  login,
  verifyEmail,
  resendVerification,
  googleAuth,
  getMe,
} = require('../controllers/authController');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    code: 'TOO_MANY_REQUESTS',
    message: 'Too many auth attempts. Please try again later.',
    details: null,
  },
});

const resendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    code: 'TOO_MANY_REQUESTS',
    message: 'Too many verification email requests. Please wait 15 minutes and try again.',
    details: null,
  },
});

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/google', authLimiter, validate(googleAuthSchema), googleAuth);
router.get('/verify-email', verifyEmail);
router.post(
  '/resend-verification',
  resendLimiter,
  validate(resendVerificationSchema),
  resendVerification
);
router.get('/me', requireAuth, getMe);

module.exports = router;
