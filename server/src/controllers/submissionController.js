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

  // Consume any pending retake flag on earlier submissions in this assignment
  await Submission.updateMany(
    { assignmentId: assignment._id, studentId: req.user._id, retakeAllowed: true },
    { $set: { retakeAllowed: false } }
  );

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
    .select('fileName createdAt retakeAllowed')
    .sort({ createdAt: -1 });

  const submissionIds = submissions.map((s) => s._id);
  const challenges = await Challenge.find({ submissionId: { $in: submissionIds } })
    .select('submissionId questionIndex totalQuestions startedAt expiresAt')
    .sort({ questionIndex: 1 });
  const challengeIds = challenges.map((c) => c._id);
  const attempts = await Attempt.find({ challengeId: { $in: challengeIds } }).select(
    'challengeId status score submittedAt unfairReason'
  );

  const challengesBySub = new Map();
  challenges.forEach((c) => {
    const key = c.submissionId.toString();
    if (!challengesBySub.has(key)) challengesBySub.set(key, []);
    challengesBySub.get(key).push(c);
  });
  const attemptByChallenge = new Map(attempts.map((a) => [a.challengeId.toString(), a]));

  const items = submissions.map((s) => {
    const chList = challengesBySub.get(s._id.toString()) || [];
    const gradedAttempts = chList
      .map((c) => attemptByChallenge.get(c._id.toString()))
      .filter(Boolean);
    const activeGraded = gradedAttempts.filter((a) => a.status !== 'voided');
    const nextOpen = chList.find((c) => !attemptByChallenge.has(c._id.toString())) || chList[0] || null;
    const allCompleted = chList.length > 0 && gradedAttempts.length === chList.length;
    const avgScore =
      activeGraded.length > 0
        ? Math.round(activeGraded.reduce((sum, a) => sum + a.score, 0) / activeGraded.length)
        : null;

    const primaryAttempt =
      allCompleted && gradedAttempts.length === 1
        ? gradedAttempts[0]
        : allCompleted
          ? {
              _id: gradedAttempts[0]._id,
              status: avgScore !== null && avgScore >= 70 ? 'correct' : 'wrong',
              score: avgScore !== null ? avgScore : 0,
              submittedAt: gradedAttempts[gradedAttempts.length - 1].submittedAt,
              unfairReason: gradedAttempts.some((a) => Boolean(a.unfairReason)) ? 'yes' : null,
            }
          : null;

    return {
      id: s._id.toString(),
      fileName: s.fileName,
      createdAt: s.createdAt,
      retakeAllowed: Boolean(s.retakeAllowed),
      challengeId: nextOpen ? nextOpen._id.toString() : null,
      challengeStarted: chList.some((c) => Boolean(c.startedAt)),
      questionCount: chList.length || assignment.questionCount || 1,
      completedCount: gradedAttempts.length,
      averageScore: avgScore,
      expiresAt: nextOpen ? nextOpen.expiresAt : null,
      attempt: primaryAttempt
        ? {
            id: primaryAttempt._id.toString(),
            status: primaryAttempt.status,
            score: primaryAttempt.score,
            submittedAt: primaryAttempt.submittedAt,
            reported: Boolean(primaryAttempt.unfairReason),
          }
        : null,
    };
  });

  res.status(200).json({ submissions: items });
});

module.exports = { uploadSubmission, listMySubmissions };
