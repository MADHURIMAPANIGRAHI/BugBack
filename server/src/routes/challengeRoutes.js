const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { generateChallenge, startChallenge } = require('../controllers/challengeController');

const router = express.Router();

router.use(requireAuth);

router.post('/submissions/:id/challenges', generateChallenge);
router.post('/challenges/:id/start', startChallenge);

module.exports = router;
