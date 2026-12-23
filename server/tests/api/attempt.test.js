const request = require('supertest');
const app = require('../../src/app');
const {
  registerUser,
  authHeader,
  createDbAssignment,
  createDbSubmission,
  createDbChallenge,
} = require('../testUtils');

async function setupStartedChallenge({ answerLine = 2, answerType = 'logical', started = true } = {}) {
  const faculty = await registerUser(app, { role: 'faculty' });
  const student = await registerUser(app, { role: 'student' });
  const assignment = await createDbAssignment(faculty.user.id, {
    studentIds: [student.user.id],
  });
  const submission = await createDbSubmission(student.user.id, assignment._id);
  const now = new Date();
  const challenge = await createDbChallenge(submission._id, assignment._id, student.user.id, {
    answerLine,
    answerType,
    startedAt: started ? now : null,
    expiresAt: started ? new Date(now.getTime() + 180 * 1000) : null,
  });
  return { faculty, student, assignment, submission, challenge };
}

describe('Attempts API', () => {
  test('submitting before starting returns 400 CHALLENGE_NOT_STARTED', async () => {
    const { student, challenge } = await setupStartedChallenge({ started: false });

    const res = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ chosenLine: 2, chosenType: 'logical' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('CHALLENGE_NOT_STARTED');
  });

  test('correct line and type scores 100', async () => {
    const { student, challenge } = await setupStartedChallenge({
      answerLine: 3,
      answerType: 'unit_boundary',
    });

    const res = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ chosenLine: 3, chosenType: 'unit_boundary' });

    expect(res.status).toBe(201);
    expect(res.body.attempt.score).toBe(100);
    expect(res.body.attempt.status).toBe('correct');
    expect(res.body.attempt.lineCorrect).toBe(true);
    expect(res.body.attempt.typeCorrect).toBe(true);
  });

  test('correct line with wrong type scores 70 and stays status correct', async () => {
    const { student, challenge } = await setupStartedChallenge({
      answerLine: 3,
      answerType: 'syntax',
    });

    const res = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ chosenLine: 3, chosenType: 'logical' });

    expect(res.status).toBe(201);
    expect(res.body.attempt.score).toBe(70);
    expect(res.body.attempt.status).toBe('correct');
  });

  test('wrong line with matching type scores 30 and status wrong', async () => {
    const { student, challenge } = await setupStartedChallenge({
      answerLine: 3,
      answerType: 'logical',
    });

    const res = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ chosenLine: 1, chosenType: 'logical' });

    expect(res.status).toBe(201);
    expect(res.body.attempt.score).toBe(30);
    expect(res.body.attempt.status).toBe('wrong');
  });

  test('skip records score 0 and status skipped', async () => {
    const { student, challenge } = await setupStartedChallenge();

    const res = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ skip: true });

    expect(res.status).toBe(201);
    expect(res.body.attempt.score).toBe(0);
    expect(res.body.attempt.status).toBe('skipped');
  });

  test('student can report unfair bug and owning faculty can void the attempt', async () => {
    const { faculty, student, challenge } = await setupStartedChallenge();
    const otherFaculty = await registerUser(app, { role: 'faculty' });

    const submitRes = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ skip: true });
    const attemptId = submitRes.body.attempt.id;

    const shortReason = await request(app)
      .post(`/api/attempts/${attemptId}/report`)
      .set(authHeader(student.token))
      .send({ reason: 'bad' });
    expect(shortReason.status).toBe(400);
    expect(shortReason.body.code).toBe('VALIDATION_ERROR');

    const reported = await request(app)
      .post(`/api/attempts/${attemptId}/report`)
      .set(authHeader(student.token))
      .send({ reason: 'This planted bug does not change output.' });
    expect(reported.status).toBe(200);
    expect(reported.body.attempt.unfairReason).toBe('This planted bug does not change output.');

    const forbiddenVoid = await request(app)
      .patch(`/api/attempts/${attemptId}/void`)
      .set(authHeader(otherFaculty.token));
    expect(forbiddenVoid.status).toBe(403);

    const voided = await request(app)
      .patch(`/api/attempts/${attemptId}/void`)
      .set(authHeader(faculty.token));
    expect(voided.status).toBe(200);
    expect(voided.body.attempt.status).toBe('voided');

    const reportAfterVoid = await request(app)
      .post(`/api/attempts/${attemptId}/report`)
      .set(authHeader(student.token))
      .send({ reason: 'Trying to report after void.' });
    expect(reportAfterVoid.status).toBe(400);
    expect(reportAfterVoid.body.code).toBe('ALREADY_VOIDED');
  });
});
