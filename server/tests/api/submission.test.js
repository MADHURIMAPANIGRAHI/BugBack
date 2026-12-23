const request = require('supertest');
const app = require('../../src/app');
const { registerUser, authHeader, createDbAssignment } = require('../testUtils');

const VALID_JS = Buffer.from('function check(x) {\n  if (x < 10) {\n    return true;\n  }\n  return false;\n}\n');

describe('Submissions API (/api/assignments/:id/submissions)', () => {
  test('enrolled student can upload a valid .js file and list own submissions', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });

    const uploadRes = await request(app)
      .post(`/api/assignments/${assignment._id}/submissions`)
      .set(authHeader(student.token))
      .attach('file', VALID_JS, '../../evil/sample.js');

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.submission.functionCount).toBe(1);
    expect(uploadRes.body.submission.fileName).toBe('sample.js');

    const listRes = await request(app)
      .get(`/api/assignments/${assignment._id}/submissions/me`)
      .set(authHeader(student.token));

    expect(listRes.status).toBe(200);
    expect(listRes.body.submissions).toHaveLength(1);
    expect(listRes.body.submissions[0].fileName).toBe('sample.js');
    expect(listRes.body.submissions[0].challengeId).toBeNull();
  });

  test('rejects un-enrolled student with 403 FORBIDDEN', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id);

    const res = await request(app)
      .post(`/api/assignments/${assignment._id}/submissions`)
      .set(authHeader(student.token))
      .attach('file', VALID_JS, 'sample.js');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  test('rejects non-.js file with 400 INVALID_FILE_TYPE', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });

    const res = await request(app)
      .post(`/api/assignments/${assignment._id}/submissions`)
      .set(authHeader(student.token))
      .attach('file', VALID_JS, 'notes.txt');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_FILE_TYPE');
  });

  test('rejects file larger than 200 KB with 400 FILE_TOO_LARGE', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });
    const tooLarge = Buffer.alloc(201 * 1024, 'a');

    const res = await request(app)
      .post(`/api/assignments/${assignment._id}/submissions`)
      .set(authHeader(student.token))
      .attach('file', tooLarge, 'big.js');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('FILE_TOO_LARGE');
  });

  test('rejects syntax error with 400 SYNTAX_ERROR', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });

    const res = await request(app)
      .post(`/api/assignments/${assignment._id}/submissions`)
      .set(authHeader(student.token))
      .attach('file', Buffer.from('function broken( { return 1;'), 'broken.js');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SYNTAX_ERROR');
  });

  test('rejects file with no eligible functions with 400 NO_ELIGIBLE_FUNCTION', async () => {
    const faculty = await registerUser(app, { role: 'faculty' });
    const student = await registerUser(app, { role: 'student' });
    const assignment = await createDbAssignment(faculty.user.id, {
      studentIds: [student.user.id],
    });

    const res = await request(app)
      .post(`/api/assignments/${assignment._id}/submissions`)
      .set(authHeader(student.token))
      .attach('file', Buffer.from('const x = 10;\nconsole.log(x);\n'), 'nofn.js');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('NO_ELIGIBLE_FUNCTION');
  });
});
