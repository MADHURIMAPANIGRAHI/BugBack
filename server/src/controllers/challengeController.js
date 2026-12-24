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
    questionIndex: challenge.questionIndex || 1,
    totalQuestions: challenge.totalQuestions || 1,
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
  const submission = await Submission.findById(req.params.id).select('+forcedBugType');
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

  // Never regenerate already-created challenges for the same submission
  const existingList = await Challenge.find({ submissionId: submission._id }).sort({
    questionIndex: 1,
  });
  if (existingList.length > 0) {
    return res.status(200).json({
      challenge: toSafeChallengeMeta(existingList[0], isFacultyOwner),
      challenges: existingList.map((c) => toSafeChallengeMeta(c, isFacultyOwner)),
    });
  }

  // Only faculty can choose a preferredType override for a specific student;
  // if faculty granted a retake with a forced bug type, honor it strictly.
  let preferredType = submission.forcedBugType || null;
  let strictForced = Boolean(submission.forcedBugType);
  if (isFacultyOwner && req.body && Object.keys(req.body).length > 0) {
    const parsed = generateChallengeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid preferred bug type', parsed.error.issues);
    }
    if (parsed.data?.preferredType) {
      preferredType = parsed.data.preferredType;
      strictForced = false;
    }
  }

  const targetCount = Math.min(5, Math.max(1, assignment.questionCount || 1));
  const picked = [];
  const seenKeys = new Set();
  const maxAttempts = Math.max(10, targetCount * 8);
  let lastFailure = null;

  for (let i = 0; i < maxAttempts && picked.length < targetCount; i += 1) {
    const mutation = createMutation(submission.source, {
      preferredType: strictForced ? preferredType : i === 0 ? preferredType : null,
      allowedTypes: strictForced ? [preferredType] : assignment.allowedBugTypes,
      allowFallback: strictForced ? false : assignment.allowFallback,
    });

    if (!mutation.ok) {
      lastFailure = mutation;
      if (picked.length === 0) break;
      continue;
    }

    const sig = `${mutation.answerLine}:${mutation.answerType}:${mutation.functionName}`;
    if (seenKeys.has(sig)) continue;
    seenKeys.add(sig);
    picked.push(mutation);
  }

  if (picked.length === 0) {
    const fail = lastFailure || {
      errorCode: 'NO_ELIGIBLE_MUTATION',
      message: 'Could not find an eligible mutation for this submission',
    };
    throw new AppError(400, fail.errorCode, fail.message);
  }

  const totalQuestions = picked.length;
  const created = await Challenge.insertMany(
    picked.map((mutation, idx) => ({
      submissionId: submission._id,
      assignmentId: assignment._id,
      studentId: submission.studentId,
      questionIndex: idx + 1,
      totalQuestions,
      functionName: mutation.functionName,
      mutatedFunction: mutation.mutatedFunction,
      startLine: mutation.startLine,
      endLine: mutation.endLine,
      answerLine: mutation.answerLine,
      answerType: mutation.answerType,
      requestedType: mutation.requestedType,
      usedFallback: mutation.usedFallback,
    }))
  );

  if (submission.retakeAllowed) {
    submission.retakeAllowed = false;
    await submission.save();
  }

  return res.status(201).json({
    challenge: toSafeChallengeMeta(created[0], isFacultyOwner),
    challenges: created.map((c) => toSafeChallengeMeta(c, isFacultyOwner)),
  });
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
  const siblingDocs = await Challenge.find({ submissionId: current.submissionId })
    .select('questionIndex totalQuestions startedAt')
    .sort({ questionIndex: 1 });
  const siblingAttempts = await Attempt.find({
    challengeId: { $in: siblingDocs.map((d) => d._id) },
  }).select('challengeId status score submittedAt unfairReason');
  const attemptByChallengeId = new Map(
    siblingAttempts.map((a) => [a.challengeId.toString(), a])
  );
  const attempt = attemptByChallengeId.get(current._id.toString()) || null;
  let solution = null;
  if (attempt && attempt.status !== 'voided') {
    // Reveal the answer only when the student revisits an already-completed attempt
    const answerDoc = await Challenge.findById(current._id).select('+answerLine +answerType');
    if (answerDoc) {
      solution = {
        line: answerDoc.answerLine,
        type: answerDoc.answerType,
      };
    }
  }

  const siblings = siblingDocs.map((doc) => {
    const at = attemptByChallengeId.get(doc._id.toString());
    return {
      id: doc._id.toString(),
      questionIndex: doc.questionIndex || 1,
      totalQuestions: doc.totalQuestions || siblingDocs.length,
      started: Boolean(doc.startedAt),
      status: at ? at.status : null,
      score: at && at.status !== 'voided' ? at.score : null,
    };
  });

  res.status(200).json({
    challenge: {
      id: current._id.toString(),
      submissionId: current.submissionId.toString(),
      questionIndex: current.questionIndex || 1,
      totalQuestions: current.totalQuestions || siblingDocs.length,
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
          ...(solution ? { solution } : {}),
        }
      : null,
    siblings,
  });
});

const allowRetake = asyncHandler(async (req, res) => {
  const submission = await Submission.findById(req.params.id);
  if (!submission) {
    throw new AppError(404, 'NOT_FOUND', 'Submission not found');
  }

  const assignment = await Assignment.findById(submission.assignmentId);
  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Assignment not found');
  }

  if (assignment.facultyId.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'FORBIDDEN', 'You can only allow retakes in your own assignments');
  }

  let forcedBugType = null;
  if (req.body && Object.keys(req.body).length > 0) {
    const parsed = generateChallengeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid retake bug type', parsed.error.issues);
    }
    forcedBugType = parsed.data?.preferredType || null;
  }

  submission.retakeAllowed = true;
  submission.forcedBugType = forcedBugType;
  await submission.save();

  const oldChallenges = await Challenge.find({ submissionId: submission._id }).select('_id');
  const oldChallengeIds = oldChallenges.map((c) => c._id);

  if (oldChallengeIds.length > 0) {
    await Attempt.deleteMany({ challengeId: { $in: oldChallengeIds } });
    await Challenge.deleteMany({ _id: { $in: oldChallengeIds } });
  }

  res.status(200).json({
    ok: true,
    submissionId: submission._id.toString(),
    clearedChallenges: oldChallengeIds.length,
    forcedBugType,
  });
});

module.exports = { generateChallenge, startChallenge, allowRetake };
