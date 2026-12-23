const request = require('supertest');
const app = require('../../src/app');
const Challenge = require('../../src/models/Challenge');
const {
  registerUser,
  authHeader,
  createDbAssignment,
  createDbSubmission,
} = require('../testUtils');

const SAMPLE_SOURCE = [
  'function secretHelper() {',
  '  return 999;',
  '}',
  '',
  'function check(x, y) {',
  '  if (x < y && x > 0) {',
  '    return true;',
  '  }',
  '  return false;',
  '}',
].join('\n');

describe('Challenges API', () => {
  test('student owner generates a challenge once without receiving answer or mutatedFunction', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
      allowedBugTypes: ['unit_boundary'],
      allowFallback: false,
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SAMPLE_SOURCE,
    });

    const first = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(student.token));

    expect(first.status).toBe(201);
    expect(first.body.challenge.id).toBeDefined();
    expect(first.body.challenge.answerLine).toBeUndefined();
    expect(first.body.challenge.answerType).toBeUndefined();
    expect(first.body.challenge.requestedType).toBeUndefined();
    expect(first.body.challenge.mutatedFunction).toBeUndefined();

    // Calling generate again returns the same challenge (never re-rolls)
    const second = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(student.token));

    expect(second.status).toBe(200);
    expect(second.body.challenge.id).toBe(first.body.challenge.id);
  });

  test('faculty owner can specify preferredType override and see fallback metadata', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
      allowedBugTypes: ['syntax', 'logical'],
      allowFallback: true,
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SAMPLE_SOURCE,
    });

    const res = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(faculty.token))
      .send({ preferredType: 'syntax' });

    expect(res.status).toBe(201);
    expect(res.body.challenge.requestedType).toBe('syntax');
    expect(res.body.challenge.usedFallback).toBe(false);
  });

  test('student owner starts challenge and receives only the mutated function plus serverNow', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
      allowedBugTypes: ['logical'],
      allowFallback: false,
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SAMPLE_SOURCE,
    });

    const generated = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(student.token));
    const challengeId = generated.body.challenge.id;

    const started = await request(app)
      .post(`/api/challenges/${challengeId}/start`)
      .set(authHeader(student.token));

    expect(started.status).toBe(200);
    expect(started.body.challenge.mutatedFunction).toBeDefined();
    expect(started.body.challenge.mutatedFunction).not.toContain('secretHelper');
    expect(started.body.challenge.serverNow).toBeDefined();
    expect(started.body.challenge.expiresAt).toBeDefined();
    expect(started.body.challenge.durationSeconds).toBe(180);
    expect(started.body.challenge.answerLine).toBeUndefined();
    expect(started.body.challenge.answerType).toBeUndefined();
  });

  test('unrelated student cannot generate or start another student challenge', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const studentA = await registerUser(app, { role: 'student' });
    const studentB = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [studentA.user.id, studentB.user.id],
    });
    const submission = await createDbSubmission(studentA.user.id, assignment._id, {
      source: SAMPLE_SOURCE,
    });

    const forbiddenGen = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(studentB.token));
    expect(forbiddenGen.status).toBe(403);
    expect(forbiddenGen.body.code).toBe('FORBIDDEN');

    const ownGen = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(studentA.token));

    const forbiddenStart = await request(app)
      .post(`/api/challenges/${ownGen.body.challenge.id}/start`)
      .set(authHeader(studentB.token));
    expect(forbiddenStart.status).toBe(403);
    expect(forbiddenStart.body.code).toBe('FORBIDDEN');
  });

  test('faculty retake can force a specific bug type only without leaking it to the student', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
      allowedBugTypes: ['syntax'],
      allowFallback: true,
    });
    const submission = await createDbSubmission(student.user.id, assignment._id, {
      source: SAMPLE_SOURCE,
    });

    // First attempt is syntax only
    const first = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(student.token));
    expect(first.status).toBe(201);

    // Student cannot call retake
    const studentRetake = await request(app)
      .post(`/api/submissions/${submission._id}/retake`)
      .set(authHeader(student.token))
      .send({ preferredType: 'logical' });
    expect(studentRetake.status).toBe(403);

    // Faculty grants retake forcing logical bug only
    const retake = await request(app)
      .post(`/api/submissions/${submission._id}/retake`)
      .set(authHeader(faculty.token))
      .send({ preferredType: 'logical' });
    expect(retake.status).toBe(200);
    expect(retake.body.forcedBugType).toBe('logical');
    expect(retake.body.clearedChallenges).toBe(1);

    // Student regenerates challenge -> receives strictly logical, zero leak
    const second = await request(app)
      .post(`/api/submissions/${submission._id}/challenges`)
      .set(authHeader(student.token));
    expect(second.status).toBe(201);
    expect(second.body.challenge.id).not.toBe(first.body.challenge.id);
    expect(second.body.challenge.answerType).toBeUndefined();
    expect(second.body.challenge.requestedType).toBeUndefined();

    const saved = await Challenge.findById(second.body.challenge.id).select('+answerType');
    expect(saved.answerType).toBe('logical');
  });
});
