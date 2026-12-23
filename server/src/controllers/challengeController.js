const { z } = require('zod');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Challenge = require('../models/Challenge');
const Attempt = require('../models/Attempt');
const { BUG_TYPE_KEYS } = require('../constants/bugTypes');

const CHALLENGE_DURATION_SECONDS = 180;
const { createMutation } = require('../services/mutationService');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const generateChallengeSchema = z
  .object({
    preferredType: z.enum(BUG_TYPE_KEYS).optional(),
  })
  .strict()
  .optional();

function toSafeChallengeMeta(challenge, isFaculty = false) {
  const dto = {
    id: challenge._id.toString(),
    submissionId: challenge.submissionId.toString(),
    assignmentId: challenge.assignmentId.toString(),
    functionName: challenge.functionName,
    startLine: challenge.startLine,
    endLine: challenge.endLine,
    startedAt: challenge.startedAt,
    expiresAt: challenge.expiresAt,
  };
  if (isFaculty) {
    dto.requestedType = challenge.requestedType;
    dto.usedFallback = challenge.usedFallback;
  }
  return dto;
}

const generateChallenge = asyncHandler(async (req, res) => {
  const submission = await Submission.findById(req.params.id);
  if (!submission) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found');
  }

  const assignment = await Assignment.findById(submission.assignmentId);
  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Assignment not found');
  }

  const isStudentOwner =
    req.user.role === 'student' &&
    submission.studentId.toString() === req.user._id.toString();
  const isFacultyOwner =
    req.user.role === 'faculty' &&
    assignment.facultyId.toString() === req.user._id.toString();

  if (!isStudentOwner && !isFacultyOwner) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission for this submission');
  }

  // Never regenerate an already-created challenge for the same submission
  const existing = await Challenge.findOne({ submissionId: submission._id });
  if (existing) {
    return res.status(200).json({ challenge: toSafeChallengeMeta(existing, isFacultyOwner) });
  }

  // Only faculty can choose a preferredType override for a specific student
  let preferredType = null;
  if (isFacultyOwner && req.body && Object.keys(req.body).length > 0) {
    const parsed = generateChallengeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid preferred bug type', parsed.error.issues);
    }
    preferredType = parsed.data ? parsed.data.preferredType || null : null;
  }

  const mutation = createMutation(submission.source, {
    preferredType,
    allowedTypes: assignment.allowedBugTypes,
    allowFallback: assignment.allowFallback,
  });

  if (!mutation.ok) {
    throw new AppError(400, mutation.errorCode, mutation.message);
  }

  const challenge = await Challenge.create({
    submissionId: submission._id,
    assignmentId: assignment._id,
    studentId: submission.studentId,
    functionName: mutation.functionName,
    mutatedFunction: mutation.mutatedFunction,
    startLine: mutation.startLine,
    endLine: mutation.endLine,
    answerLine: mutation.answerLine,
    answerType: mutation.answerType,
    requestedType: mutation.requestedType,
    usedFallback: mutation.usedFallback,
  });

  return res.status(201).json({ challenge: toSafeChallengeMeta(challenge, isFacultyOwner) });
});

const startChallenge = asyncHandler(async (req, res) => {
  const challenge = await Challenge.findById(req.params.id);
  if (!challenge) {
    throw new AppError(404, 'NOT_FOUND', 'Challenge not found');
  }

  if (
    req.user.role !== 'student' ||
    challenge.studentId.toString() !== req.user._id.toString()
  ) {
    throw new AppError(403, 'FORBIDDEN', 'You can only start your own challenge');
  }

  // Atomic conditional update: only sets timer if not already started
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CHALLENGE_DURATION_SECONDS * 1000);
  const started = await Challenge.findOneAndUpdate(
    { _id: challenge._id, startedAt: null },
    { $set: { startedAt: now, expiresAt } },
    { new: true }
  );

  const current = started || (await Challenge.findById(challenge._id));
  const attempt = await Attempt.findOne({ challengeId: current._id }).select(
    'status score submittedAt unfairReason'
  );

  res.status(200).json({
    challenge: {
      id: current._id.toString(),
      functionName: current.functionName,
      mutatedFunction: current.mutatedFunction,
      startLine: current.startLine,
      endLine: current.endLine,
      startedAt: current.startedAt,
      expiresAt: current.expiresAt,
      durationSeconds: CHALLENGE_DURATION_SECONDS,
      serverNow: now,
    },
    attempt: attempt
      ? {
          id: attempt._id.toString(),
          status: attempt.status,
          score: attempt.score,
          submittedAt: attempt.submittedAt,
          reported: Boolean(attempt.unfairReason),
        }
      : null,
  });
});

module.exports = { generateChallenge, startChallenge };
