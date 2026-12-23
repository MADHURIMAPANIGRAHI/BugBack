const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { generateChallenge } = require('../controllers/challengeController');

const router = express.Router();

router.use(requireAuth);

router.post('/submissions/:id/challenges', generateChallenge);

module.exports = router;
