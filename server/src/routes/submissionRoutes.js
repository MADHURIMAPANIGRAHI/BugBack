const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { uploadSingleJs } = require('../middleware/upload');
const { uploadSubmission, listMySubmissions } = require('../controllers/submissionController');

const router = express.Router();

router.use(requireAuth);

router.post('/assignments/:id/submissions', requireRole('student'), uploadSingleJs, uploadSubmission);
router.get('/assignments/:id/submissions/me', requireRole('student'), listMySubmissions);

module.exports = router;
