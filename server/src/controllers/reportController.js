const Assignment = require('../models/Assignment');
const User = require('../models/User');
const Submission = require('../models/Submission');
const Challenge = require('../models/Challenge');
const Attempt = require('../models/Attempt');
const { isNeedsViva } = require('../services/gradingService');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const getAssignmentReport = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Assignment not found');
  }
  if (assignment.facultyId.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'FORBIDDEN', 'You can only view reports for your own assignments');
  }

  const students = await User.find({ _id: { $in: assignment.studentIds } })
    .select('name email')
    .sort({ name: 1 });

  const submissions = await Submission.find({ assignmentId: assignment._id })
    .select('studentId fileName createdAt')
    .sort({ createdAt: -1 });

  // Faculty report can see answerType/answerLine after challenges are generated
  const challenges = await Challenge.find({ assignmentId: assignment._id }).select(
    'submissionId studentId functionName requestedType usedFallback startedAt expiresAt +answerType +answerLine'
  );

  const attempts = await Attempt.find({ assignmentId: assignment._id }).select(
    'challengeId studentId chosenLine chosenType status score submittedAt unfairReason reportedAt voidedAt'
  );

  // Pick latest submission per student
  const latestSubByStudent = new Map();
  submissions.forEach((s) => {
    const key = s.studentId.toString();
    if (!latestSubByStudent.has(key)) latestSubByStudent.set(key, s);
  });

  const challengeBySub = new Map(challenges.map((c) => [c.submissionId.toString(), c]));
  const attemptByChallenge = new Map(attempts.map((a) => [a.challengeId.toString(), a]));

  const rows = [];
  const needsViva = [];
  const notAttempted = [];
  const voided = [];
  const scoredValues = [];

  students.forEach((student) => {
    const sub = latestSubByStudent.get(student._id.toString()) || null;
    const ch = sub ? challengeBySub.get(sub._id.toString()) || null : null;
    const at = ch ? attemptByChallenge.get(ch._id.toString()) || null : null;

    const row = {
      student: {
        id: student._id.toString(),
        name: student.name,
        email: student.email,
      },
      submission: sub
        ? {
            id: sub._id.toString(),
            fileName: sub.fileName,
            createdAt: sub.createdAt,
          }
        : null,
      challenge: ch
        ? {
            id: ch._id.toString(),
            functionName: ch.functionName,
            bugType: ch.answerType,
            answerLine: ch.answerLine,
            requestedType: ch.requestedType,
            usedFallback: ch.usedFallback,
            startedAt: ch.startedAt,
            expiresAt: ch.expiresAt,
          }
        : null,
      attempt: at
        ? {
            id: at._id.toString(),
            chosenLine: at.chosenLine,
            chosenType: at.chosenType,
            status: at.status,
            score: at.score,
            submittedAt: at.submittedAt,
            unfairReason: at.unfairReason,
            reportedAt: at.reportedAt,
            voidedAt: at.voidedAt,
          }
        : null,
      resultStatus: at ? at.status : 'not_attempted',
      needsViva: at ? isNeedsViva(at.status) : false,
    };

    rows.push(row);

    if (!at) {
      notAttempted.push(row);
    } else if (at.status === 'voided') {
      // Excluded from averageScore and needsViva per PRD
      voided.push(row);
    } else {
      scoredValues.push(at.score);
      if (isNeedsViva(at.status)) {
        needsViva.push(row);
      }
    }
  });

  const averageScore =
    scoredValues.length > 0
      ? Math.round((scoredValues.reduce((sum, v) => sum + v, 0) / scoredValues.length) * 10) / 10
      : null;

  res.status(200).json({
    assignment: {
      id: assignment._id.toString(),
      title: assignment.title,
      joinCode: assignment.joinCode,
      allowedBugTypes: assignment.allowedBugTypes,
      allowFallback: assignment.allowFallback,
    },
    summary: {
      totalStudents: students.length,
      attemptedCount: scoredValues.length,
      needsVivaCount: needsViva.length,
      notAttemptedCount: notAttempted.length,
      voidedCount: voided.length,
      averageScore,
    },
    rows,
    needsViva,
    notAttempted,
    voided,
  });
});

module.exports = { getAssignmentReport };
