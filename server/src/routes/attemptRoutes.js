const express = require('express');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { submitAttemptSchema, reportAttemptSchema } = require('../validators/attemptValidator');
const { submitAttempt, reportAttempt, voidAttempt } = require('../controllers/attemptController');

const router = express.Router();

router.use(requireAuth);

router.post(
  '/challenges/:id/attempts',
  requireRole('student'),
  validate(submitAttemptSchema),
  submitAttempt
);
router.post(
  '/attempts/:id/report',
  requireRole('student'),
  validate(reportAttemptSchema),
  reportAttempt
);
router.patch('/attempts/:id/void', requireRole('faculty'), voidAttempt);

module.exports = router;
