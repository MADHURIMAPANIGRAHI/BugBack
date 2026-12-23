const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  generateChallenge,
  startChallenge,
  allowRetake,
} = require('../controllers/challengeController');

const router = express.Router();

router.use(requireAuth);

router.post('/submissions/:id/challenges', generateChallenge);
router.post('/submissions/:id/retake', requireRole('faculty'), allowRetake);
router.post('/challenges/:id/start', startChallenge);

module.exports = router;
