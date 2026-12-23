const request = require('supertest');
const app = require('../../src/app');
const {
  registerUser,
  authHeader,
  createDbAssignment,
  createDbSubmission,
  createDbChallenge,
  createDbAttempt,
} = require('../testUtils');

describe('Faculty Report API (GET /api/assignments/:id/report)', () => {
  test('returns accurate summary, needsViva, notAttempted, and excludes voided from average', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const sCorrect = await registerUser(app, { name: 'Correct Student', role: 'student' });
    const sWrong = await registerUser(app, { name: 'Wrong Student', role: 'student' });
    const sSkipped = await registerUser(app, { name: 'Skipped Student', role: 'student' });
    const sVoided = await registerUser(app, { name: 'Voided Student', role: 'student' });
    const sPending = await registerUser(app, { name: 'Pending Student', role: 'student' });

    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [
        sCorrect.user.id,
        sWrong.user.id,
        sSkipped.user.id,
        sVoided.user.id,
        sPending.user.id,
      ],
    });

    const seedAttempt = async (student, status, score) => {
      const sub = await createDbSubmission(student.user.id, assignment._id);
      const ch = await createDbChallenge(sub._id, assignment._id, student.user.id, {
        answerLine: 2,
        answerType: 'syntax',
      });
      await createDbAttempt(ch._id, assignment._id, student.user.id, { status, score });
    };

    await seedAttempt(sCorrect, 'correct', 100);
    await seedAttempt(sWrong, 'wrong', 0);
    await seedAttempt(sSkipped, 'skipped', 0);
    await seedAttempt(sVoided, 'voided', 50);

    const res = await request(app)
      .get(`/api/assignments/${assignment._id}/report`)
      .set(authHeader(faculty.token));

    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({
      totalStudents: 5,
      attemptedCount: 3, // correct + wrong + skipped (voided excluded!)
      needsVivaCount: 2, // wrong + skipped
      notAttemptedCount: 1,
      voidedCount: 1,
      averageScore: 33.3, // (100 + 0 + 0) / 3
    });
    expect(res.body.needsViva.map((r) => r.student.id).sort()).toEqual(
      [sWrong.user.id, sSkipped.user.id].sort()
    );
    expect(res.body.notAttempted.map((r) => r.student.id)).toEqual([sPending.user.id]);
    expect(res.body.voided.map((r) => r.student.id)).toEqual([sVoided.user.id]);

    // Faculty report includes bugType & answerLine for review
    const correctRow = res.body.rows.find((r) => r.student.id === sCorrect.user.id);
    expect(correctRow.challenge.bugType).toBe('syntax');
    expect(correctRow.challenge.answerLine).toBe(2);
  });

  test('blocks students and other faculty members with 403 FORBIDDEN', async () => {
    const owner = await registerUser(app, { role: 'faculty' });
    const otherFaculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(owner.user.id, {
      studentIds: [student.user.id],
    });

    const studentRes = await request(app)
      .get(`/api/assignments/${assignment._id}/report`)
      .set(authHeader(student.token));
    expect(studentRes.status).toBe(403);
    expect(studentRes.body.code).toBe('FORBIDDEN');

    const otherRes = await request(app)
      .get(`/api/assignments/${assignment._id}/report`)
      .set(authHeader(otherFaculty.token));
    expect(otherRes.status).toBe(403);
    expect(otherRes.body.code).toBe('FORBIDDEN');
  });
});
