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
  const challenges = await Challenge.find({ assignmentId: assignment._id })
    .select(
      'submissionId studentId questionIndex totalQuestions functionName requestedType usedFallback startedAt expiresAt +answerType +answerLine'
    )
    .sort({ questionIndex: 1 });

  const attempts = await Attempt.find({ assignmentId: assignment._id }).select(
    'challengeId studentId chosenLine chosenType status score submittedAt unfairReason reportedAt voidedAt'
  );

  // Group all submissions per student so teachers see every file & score (matches student dashboard)
  const subsByStudent = new Map();
  submissions.forEach((s) => {
    const key = s.studentId.toString();
    if (!subsByStudent.has(key)) subsByStudent.set(key, []);
    subsByStudent.get(key).push(s);
  });

  const challengesBySub = new Map();
  challenges.forEach((c) => {
    const key = c.submissionId.toString();
    if (!challengesBySub.has(key)) challengesBySub.set(key, []);
    challengesBySub.get(key).push(c);
  });
  const attemptByChallenge = new Map(attempts.map((a) => [a.challengeId.toString(), a]));

  const rows = [];
  const needsViva = [];
  const notAttempted = [];
  const voided = [];
  const scoredValues = [];

  students.forEach((student) => {
    const studentSubs = subsByStudent.get(student._id.toString()) || [null];

    studentSubs.forEach((sub) => {
      const chList = sub ? challengesBySub.get(sub._id.toString()) || [] : [];
      const ch = chList[0] || null;
      const atList = chList
        .map((item) => attemptByChallenge.get(item._id.toString()))
        .filter(Boolean);
      const at = atList[0] || null;

      const activeAttempts = atList.filter((a) => a.status !== 'voided');
      const allVoided = atList.length > 0 && activeAttempts.length === 0;
      const avgStudentScore =
        activeAttempts.length > 0
          ? Math.round(
              (activeAttempts.reduce((sum, a) => sum + a.score, 0) / activeAttempts.length) * 10
            ) / 10
          : null;
      const reportedAttempt = atList.find((a) => Boolean(a.unfairReason)) || null;
      const effectiveStatus =
        atList.length === 0
          ? 'not_attempted'
          : allVoided
            ? 'voided'
            : atList.length === 1
              ? at.status
              : activeAttempts.some((a) => isNeedsViva(a.status))
                ? activeAttempts.find((a) => isNeedsViva(a.status)).status
                : 'correct';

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
        questionCount: chList.length || assignment.questionCount || 1,
        completedCount: atList.length,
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
        attempt:
          atList.length > 0
            ? {
                id: (reportedAttempt || at)._id.toString(),
                chosenLine: at.chosenLine,
                chosenType: at.chosenType,
                status: effectiveStatus,
                score: avgStudentScore !== null ? avgStudentScore : 0,
                submittedAt: atList[atList.length - 1].submittedAt,
                unfairReason: reportedAttempt ? reportedAttempt.unfairReason : null,
                reportedAt: reportedAttempt ? reportedAttempt.reportedAt : null,
                voidedAt: allVoided ? at.voidedAt : null,
              }
            : null,
        resultStatus: effectiveStatus,
        needsViva: atList.length > 0 && !allVoided ? isNeedsViva(effectiveStatus) : false,
      };

      rows.push(row);

      if (atList.length === 0) {
        notAttempted.push(row);
      } else if (allVoided) {
        // Excluded from averageScore and needsViva per PRD
        voided.push(row);
      } else {
        scoredValues.push(avgStudentScore);
        if (isNeedsViva(effectiveStatus)) {
          needsViva.push(row);
        }
      }
    });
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
      questionCount: assignment.questionCount || 1,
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
