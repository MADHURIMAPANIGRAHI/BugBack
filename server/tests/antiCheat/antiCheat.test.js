const request = require('supertest');
const app = require('../../src/app');
const Challenge = require('../../src/models/Challenge');
const Attempt = require('../../src/models/Attempt');
const {
  registerUser,
  authHeader,
  createDbAssignment,
  createDbSubmission,
  createDbChallenge,
} = require('../testUtils');

const SOURCE = 'function check(x) {\n  if (x < 5) {\n    return true;\n  }\n  return false;\n}\n';

function containsAnswerKeys(body) {
  const json = JSON.stringify(body || {});
  return (
    json.includes('answerLine') ||
    json.includes('answerType') ||
    json.includes('"solution"')
  );
}

describe('Anti-cheat & security checks', () => {
  test('second submission is rejected with 409 ALREADY_SUBMITTED', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SOURCE,
    });
    const now = new Date();
    const challenge = await createDbChallenge(submission._id, assignment._id, student.user.id, {
      answerLine: 2,
      answerType: 'unit_boundary',
      startedAt: now,
      expiresAt: new Date(now.getTime() + 180 * 1000),
    });

    const first = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ chosenLine: 2, chosenType: 'unit_boundary' });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ chosenLine: 2, chosenType: 'unit_boundary' });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('ALREADY_SUBMITTED');
  });

  test('late answer after expiresAt is rejected and saved as timed_out with score 0', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SOURCE,
    });
    const expiredAt = new Date(Date.now() - 5000);
    const challenge = await createDbChallenge(submission._id, assignment._id, student.user.id, {
      answerLine: 2,
      answerType: 'unit_boundary',
      startedAt: new Date(expiredAt.getTime() - 180 * 1000),
      expiresAt: expiredAt,
    });

    const res = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(student.token))
      .send({ chosenLine: 2, chosenType: 'unit_boundary' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('TIME_EXPIRED');
    expect(res.body.details.status).toBe('timed_out');
    expect(res.body.details.score).toBe(0);

    const saved = await Attempt.findOne({ challengeId: challenge._id });
    expect(saved).not.toBeNull();
    expect(saved.status).toBe('timed_out');
    expect(saved.score).toBe(0);
  });

  test('calling /start twice never resets or extends expiresAt', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SOURCE,
    });
    const challenge = await createDbChallenge(submission._id, assignment._id, student.user.id);

    const first = await request(app)
      .post(`/api/challenges/${challenge._id}/start`)
      .set(authHeader(student.token));
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/challenges/${challenge._id}/start`)
      .set(authHeader(student.token));
    expect(second.status).toBe(200);

    expect(second.body.challenge.startedAt).toBe(first.body.challenge.startedAt);
    expect(second.body.challenge.expiresAt).toBe(first.body.challenge.expiresAt);

    const dbRecord = await Challenge.findById(challenge._id);
    expect(dbRecord.expiresAt.toISOString()).toBe(first.body.challenge.expiresAt);
  });

  test('another student cannot start, submit, or report someone else challenge/attempt', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const studentA = await registerUser(app, { role: 'student' });
    const studentB = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [studentA.user.id, studentB.user.id],
    });
    const submission = await createDbSubmission(studentA.user.id, assignment._id, {
      source: SOURCE,
    });
    const now = new Date();
    const challenge = await createDbChallenge(submission._id, assignment._id, studentA.user.id, {
      answerLine: 2,
      answerType: 'unit_boundary',
      startedAt: now,
      expiresAt: new Date(now.getTime() + 180 * 1000),
    });

    const bStart = await request(app)
      .post(`/api/challenges/${challenge._id}/start`)
      .set(authHeader(studentB.token));
    expect(bStart.status).toBe(403);

    const bSubmit = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(studentB.token))
      .send({ chosenLine: 2, chosenType: 'unit_boundary' });
    expect(bSubmit.status).toBe(403);

    const aSubmit = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(studentA.token))
      .send({ skip: true });
    expect(aSubmit.status).toBe(201);

    const bReport = await request(app)
      .post(`/api/attempts/${aSubmit.body.attempt.id}/report`)
      .set(authHeader(studentB.token))
      .send({ reason: 'Trying to tamper with another student attempt.' });
    expect(bReport.status).toBe(403);
  });

  test('answerLine and answerType never appear in any student-facing response', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
      allowedBugTypes: ['unit_boundary'],
      allowFallback: false,
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SOURCE,
    });

    const generated = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(student.token));
    expect(containsAnswerKeys(generated.body)).toBe(false);

    const challengeId = generated.body.challenge.id;
    const started = await request(app)
      .post(`/api/challenges/${challengeId}/start`)
      .set(authHeader(student.token));
    expect(containsAnswerKeys(started.body)).toBe(false);

    const listRes = await request(app)
      .get(`/api/assignments/${assignment._id}/submissions/me`)
      .set(authHeader(student.token));
    expect(containsAnswerKeys(listRes.body)).toBe(false);

    const attemptRes = await request(app)
      .post(`/api/challenges/${challengeId}/attempts`)
      .set(authHeader(student.token))
      .send({ chosenLine: 1, chosenType: 'syntax' });
    // Raw internal keys never leak; post-submit solution is returned only after recording
    expect(attemptRes.status).toBe(201);
    expect(JSON.stringify(attemptRes.body)).not.toContain('answerLine');
    expect(JSON.stringify(attemptRes.body)).not.toContain('answerType');
    expect(attemptRes.body.attempt.solution).toBeDefined();
    expect(attemptRes.body.attempt.solution.type).toBe('unit_boundary');

    // Confirm faculty report IS allowed to see bugType and answerLine
    const reportRes = await request(app)
      .get(`/api/assignments/${assignment._id}/report`)
      .set(authHeader(faculty.token));
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.rows[0].challenge.answerLine).toBeDefined();
    expect(reportRes.body.rows[0].challenge.bugType).toBe('unit_boundary');
  });

  test('faculty cannot submit an attempt as a student', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SOURCE,
    });
    const now = new Date();
    const challenge = await createDbChallenge(submission._id, assignment._id, student.user.id, {
      startedAt: now,
      expiresAt: new Date(now.getTime() + 180 * 1000),
    });

    const res = await request(app)
      .post(`/api/challenges/${challenge._id}/attempts`)
      .set(authHeader(faculty.token))
      .send({ chosenLine: 2, chosenType: 'unit_boundary' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});
