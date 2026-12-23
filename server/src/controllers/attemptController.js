const Challenge = require('../models/Challenge');
const Attempt = require('../models/Attempt');
const { gradeAttempt } = require('../services/gradingService');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const submitAttempt = asyncHandler(async (req, res) => {
  // Explicitly select hidden answer fields only here on the server for grading
  const challenge = await Challenge.findById(req.params.id).select('+answerLine +answerType');
  if (!challenge) {
    throw new AppError(404, 'NOT_FOUND', 'Challenge not found');
  }

  if (
    req.user.role !== 'student' ||
    challenge.studentId.toString() !== req.user._id.toString()
  ) {
    throw new AppError(403, 'FORBIDDEN', 'You can only submit your own challenge');
  }

  if (!challenge.startedAt || !challenge.expiresAt) {
    throw new AppError(400, 'CHALLENGE_NOT_STARTED', 'Please start the challenge before submitting');
  }

  const existing = await Attempt.findOne({ challengeId: challenge._id });
  if (existing) {
    throw new AppError(409, 'ALREADY_SUBMITTED', 'This challenge has already been submitted');
  }

  const submittedAt = new Date();
  const timedOut = submittedAt.getTime() > challenge.expiresAt.getTime();
  const { skip, chosenLine, chosenType } = req.body;

  const graded = gradeAttempt({
    answerLine: challenge.answerLine,
    answerType: challenge.answerType,
    chosenLine,
    chosenType,
    skip,
    timedOut,
  });

  const attempt = await Attempt.create({
    challengeId: challenge._id,
    assignmentId: challenge.assignmentId,
    studentId: req.user._id,
    chosenLine: skip || timedOut ? null : chosenLine,
    chosenType: skip || timedOut ? null : chosenType,
    status: graded.status,
    score: graded.score,
    submittedAt,
  });

  if (timedOut) {
    throw new AppError(400, 'TIME_EXPIRED', 'Time expired. This attempt was recorded as timed out.', {
      attemptId: attempt._id.toString(),
      status: attempt.status,
      score: attempt.score,
    });
  }

  res.status(201).json({
    attempt: {
      id: attempt._id.toString(),
      challengeId: challenge._id.toString(),
      chosenLine: attempt.chosenLine,
      chosenType: attempt.chosenType,
      status: attempt.status,
      score: attempt.score,
      lineCorrect: graded.lineCorrect,
      typeCorrect: graded.typeCorrect,
      submittedAt: attempt.submittedAt,
    },
  });
});

module.exports = { submitAttempt };
