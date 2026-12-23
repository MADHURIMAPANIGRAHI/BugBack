const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Challenge = require('../models/Challenge');
const Attempt = require('../models/Attempt');
const { extractFunctions } = require('../services/astExtractor');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function isEnrolled(assignment, userId) {
  return assignment.studentIds.some((id) => id.toString() === userId.toString());
}

const uploadSubmission = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Assignment not found');
  }
  if (!isEnrolled(assignment, req.user._id)) {
    throw new AppError(403, 'FORBIDDEN', 'You must join this assignment before uploading code');
  }

  if (!req.file) {
    throw new AppError(400, 'FILE_REQUIRED', 'Please upload a .js file');
  }

  const source = req.file.buffer.toString('utf8');
  if (!source.trim() || source.includes('\0')) {
    throw new AppError(400, 'INVALID_FILE_CONTENT', 'Uploaded file must be non-empty UTF-8 JavaScript text');
  }

  let extracted;
  try {
    extracted = extractFunctions(source);
  } catch (err) {
    throw new AppError(400, 'SYNTAX_ERROR', 'Uploaded JavaScript file has a syntax error', {
      line: err.loc ? err.loc.line : null,
      reason: err.message,
    });
  }

  if (extracted.functions.length === 0) {
    throw new AppError(
      400,
      'NO_ELIGIBLE_FUNCTION',
      'File must contain at least one function with a code block'
    );
  }

  const submission = await Submission.create({
    assignmentId: assignment._id,
    studentId: req.user._id,
    fileName: req.file.safeName,
    source,
  });

  res.status(201).json({
    submission: {
      id: submission._id.toString(),
      assignmentId: assignment._id.toString(),
      fileName: submission.fileName,
      functionCount: extracted.functions.length,
      createdAt: submission.createdAt,
    },
  });
});

const listMySubmissions = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Assignment not found');
  }
  if (!isEnrolled(assignment, req.user._id)) {
    throw new AppError(403, 'FORBIDDEN', 'You are not enrolled in this assignment');
  }

  const submissions = await Submission.find({
    assignmentId: assignment._id,
    studentId: req.user._id,
  })
    .select('fileName createdAt')
    .sort({ createdAt: -1 });

  const submissionIds = submissions.map((s) => s._id);
  const challenges = await Challenge.find({ submissionId: { $in: submissionIds } }).select(
    'submissionId startedAt expiresAt'
  );
  const challengeIds = challenges.map((c) => c._id);
  const attempts = await Attempt.find({ challengeId: { $in: challengeIds } }).select(
    'challengeId status score submittedAt unfairReason'
  );

  const challengeBySub = new Map(challenges.map((c) => [c.submissionId.toString(), c]));
  const attemptByChallenge = new Map(attempts.map((a) => [a.challengeId.toString(), a]));

  const items = submissions.map((s) => {
    const ch = challengeBySub.get(s._id.toString());
    const at = ch ? attemptByChallenge.get(ch._id.toString()) : null;
    return {
      id: s._id.toString(),
      fileName: s.fileName,
      createdAt: s.createdAt,
      challengeId: ch ? ch._id.toString() : null,
      challengeStarted: Boolean(ch && ch.startedAt),
      expiresAt: ch ? ch.expiresAt : null,
      attempt: at
        ? {
            id: at._id.toString(),
            status: at.status,
            score: at.score,
            submittedAt: at.submittedAt,
            reported: Boolean(at.unfairReason),
          }
        : null,
    };
  });

  res.status(200).json({ submissions: items });
});

module.exports = { uploadSubmission, listMySubmissions };
