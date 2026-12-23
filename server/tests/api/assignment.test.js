const request = require('supertest');
const app = require('../../src/app');
const { registerUser, authHeader } = require('../testUtils');

describe('Assignments API (/api/assignments)', () => {
  test('faculty can create an assignment with selected bug types and join code', async () => {
    const { token } = await registerUser(app, { role: 'faculty' });

    const res = await request(app)
      .post('/api/assignments')
      .set(authHeader(token))
      .send({
        title: 'Lab 1 Debugging',
        description: 'Spot the planted bug',
        allowedBugTypes: ['syntax', 'logical', 'syntax'],
        allowFallback: false,
      });

    expect(res.status).toBe(201);
    expect(res.body.assignment.title).toBe('Lab 1 Debugging');
    expect(res.body.assignment.joinCode).toMatch(/^[A-Z0-9]{8}$/);
    expect(res.body.assignment.allowedBugTypes).toEqual(['syntax', 'logical']);
    expect(res.body.assignment.allowFallback).toBe(false);
    expect(res.body.assignment.studentCount).toBe(0);
  });

  test('student is forbidden from creating assignments', async () => {
    const { token } = await registerUser(app, { role: 'student' });

    const res = await request(app)
      .post('/api/assignments')
      .set(authHeader(token))
      .send({ title: 'Hack Lab' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  test('rejects invalid bug types or empty allowedBugTypes', async () => {
    const { token } = await registerUser(app, { role: 'faculty' });

    const res = await request(app)
      .post('/api/assignments')
      .set(authHeader(token))
      .send({ title: 'Bad Types', allowedBugTypes: [] });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  test('student joins by code (duplicate join is idempotent) and does not see allowedBugTypes', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });

    const created = await request(app)
      .post('/api/assignments')
      .set(authHeader(faculty.token))
      .send({ title: 'Arrays Lab', allowedBugTypes: ['syntax'] });
    const { id, joinCode } = created.body.assignment;

    const firstJoin = await request(app)
      .post('/api/assignments/join')
      .set(authHeader(student.token))
      .send({ joinCode: joinCode.toLowerCase() });
    expect(firstJoin.status).toBe(200);
    expect(firstJoin.body.assignment.id).toBe(id);
    expect(firstJoin.body.assignment.allowedBugTypes).toBeUndefined();

    const duplicateJoin = await request(app)
      .post('/api/assignments/join')
      .set(authHeader(student.token))
      .send({ joinCode });
    expect(duplicateJoin.status).toBe(200);

    const facultyList = await request(app).get('/api/assignments').set(authHeader(faculty.token));
    expect(facultyList.body.assignments[0].studentCount).toBe(1);

    const studentList = await request(app).get('/api/assignments').set(authHeader(student.token));
    expect(studentList.body.assignments).toHaveLength(1);
    expect(studentList.body.assignments[0].allowedBugTypes).toBeUndefined();
  });

  test('invalid join code returns 404 INVALID_JOIN_CODE', async () => {
    const student = await registerUser(app, { role: 'student' });

    const res = await request(app)
      .post('/api/assignments/join')
      .set(authHeader(student.token))
      .send({ joinCode: 'ZZZZ9999' });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('INVALID_JOIN_CODE');
  });

  test('only owning faculty can update assignment bug types', async () => {
    const owner = await registerUser(app, { role: 'faculty' });
    const otherFaculty = await registerUser(app, { role: 'faculty' });

    const created = await request(app)
      .post('/api/assignments')
      .set(authHeader(owner.token))
      .send({ title: 'Loops Lab', allowedBugTypes: ['loop_bug'] });
    const { id } = created.body.assignment;

    const forbidden = await request(app)
      .patch(`/api/assignments/${id}/bug-types`)
      .set(authHeader(otherFaculty.token))
      .send({ allowedBugTypes: ['syntax'] });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe('FORBIDDEN');

    const updated = await request(app)
      .patch(`/api/assignments/${id}/bug-types`)
      .set(authHeader(owner.token))
      .send({ allowedBugTypes: ['syntax', 'return_bug'], allowFallback: false });
    expect(updated.status).toBe(200);
    expect(updated.body.assignment.allowedBugTypes).toEqual(['syntax', 'return_bug']);
    expect(updated.body.assignment.allowFallback).toBe(false);
  });
});
