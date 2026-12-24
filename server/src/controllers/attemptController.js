const Assignment = require('../models/Assignment');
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
      solution: {
        line: challenge.answerLine,
        type: challenge.answerType,
      },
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
      // Safe to reveal only after this challenge attempt is permanently recorded
      solution: {
        line: challenge.answerLine,
        type: challenge.answerType,
      },
    },
  });
});

const reportAttempt = asyncHandler(async (req, res) => {
  const attempt = await Attempt.findById(req.params.id);
  if (!attempt) {
    throw new AppError(404, 'NOT_FOUND', 'Attempt not found');
  }

  if (attempt.studentId.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'FORBIDDEN', 'You can only report your own attempt');
  }

  if (attempt.status === 'voided') {
    throw new AppError(400, 'ALREADY_VOIDED', 'This attempt has already been voided');
  }

  attempt.unfairReason = req.body.reason;
  attempt.reportedAt = new Date();
  await attempt.save();

  res.status(200).json({
    attempt: {
      id: attempt._id.toString(),
      status: attempt.status,
      unfairReason: attempt.unfairReason,
      reportedAt: attempt.reportedAt,
    },
  });
});

const voidAttempt = asyncHandler(async (req, res) => {
  const attempt = await Attempt.findById(req.params.id);
  if (!attempt) {
    throw new AppError(404, 'NOT_FOUND', 'Attempt not found');
  }

  const assignment = await Assignment.findById(attempt.assignmentId);
  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Assignment not found');
  }

  if (assignment.facultyId.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'FORBIDDEN', 'You can only void attempts in your own assignments');
  }

  attempt.status = 'voided';
  attempt.voidedAt = new Date();
  attempt.voidedBy = req.user._id;
  await attempt.save();

  res.status(200).json({
    attempt: {
      id: attempt._id.toString(),
      status: attempt.status,
      voidedAt: attempt.voidedAt,
      voidedBy: attempt.voidedBy.toString(),
    },
  });
});

module.exports = { submitAttempt, reportAttempt, voidAttempt };
