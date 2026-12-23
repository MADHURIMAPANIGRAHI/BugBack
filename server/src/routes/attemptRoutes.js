const express = require('express');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { submitAttemptSchema } = require('../validators/attemptValidator');
const { submitAttempt } = require('../controllers/attemptController');

const router = express.Router();

router.use(requireAuth);

router.post(
  '/challenges/:id/attempts',
  requireRole('student'),
  validate(submitAttemptSchema),
  submitAttempt
);

module.exports = router;
