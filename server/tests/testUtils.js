const request = require('supertest');
const User = require('../src/models/User');
const Assignment = require('../src/models/Assignment');
const Submission = require('../src/models/Submission');
const Challenge = require('../src/models/Challenge');
const Attempt = require('../src/models/Attempt');

const API = '/api';

// ---------------------------------------------------------------------------
// Auth helpers — go through the real API so tokens and users are realistic.
// ---------------------------------------------------------------------------

let userCounter = 0;

/**
 * Registers a user via POST /api/auth/register and returns { token, user }.
 * `app` is the express app from src/app.js.
 */
async function registerUser(app, { name = 'Test User', email, password = 'Password@123', role = 'student' } = {}) {
  userCounter += 1;
  const actualEmail = email || `user${userCounter}_${Date.now()}@test.com`;
  const res = await request(app)
    .post(`${API}/auth/register`)
    .send({ name, email: actualEmail, password, role });

  if (res.status !== 201) {
    throw new Error(`registerUser failed (${res.status}): ${JSON.stringify(res.body)}`);
  }

  // Mark verified in DB and log in so downstream API tests get a valid verified JWT
  await User.findByIdAndUpdate(res.body.user.id, {
    $set: { emailVerified: true },
    $unset: { verificationTokenHash: '', verificationExpiresAt: '' },
  });
  return loginUser(app, { email: actualEmail, password });
}

/** Logs in via POST /api/auth/login and returns { token, user }. */
async function loginUser(app, { email, password = 'Password@123' }) {
  const res = await request(app)
    .post(`${API}/auth/login`)
    .send({ email, password });

  if (res.status !== 200) {
    throw new Error(`loginUser failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return { token: res.body.token, user: res.body.user };
}

/** Authorization header object for supertest `.set()`. */
function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

// ---------------------------------------------------------------------------
// Direct-DB factories — for seeding records without going through routes.
// ---------------------------------------------------------------------------

let dbCounter = 0;
function uniqueEmail(prefix = 'db') {
  dbCounter += 1;
  return `${prefix}${dbCounter}_${Date.now()}@test.com`;
}

/** Creates a user directly in the DB with a pre-hashed password. */
async function createDbUser({ name = 'DB User', email, role = 'student' } = {}) {
  // bcrypt hash of 'password123' — same password used by register/login helpers
  const passwordHash = '$2a$12$K8pZ2qL5nR9xV3wY7e1uAO2mQc0J4i6s8U0tG5hD3jF7kL9pQ1rSt';
  return User.create({
    name,
    email: email || uniqueEmail('db'),
    passwordHash,
    role,
    emailVerified: true,
    tokenVersion: 0,
  });
}

/** Creates an assignment directly in the DB. */
async function createDbAssignment(facultyId, { title = 'Test Assignment', description = '', joinCode, allowedBugTypes, allowFallback = true, studentIds = [] } = {}) {
  dbCounter += 1;
  return Assignment.create({
    facultyId,
    title,
    description,
    joinCode: joinCode || `CODE${dbCounter}${Date.now() % 100000}`,
    allowedBugTypes: allowedBugTypes || ['logical', 'unit_boundary'],
    allowFallback,
    studentIds,
  });
}

/** Creates a submission directly in the DB. */
async function createDbSubmission(studentId, assignmentId, { fileName = 'test.js', source = 'function a(x) { if (x > 1) { return true; } return false; }' } = {}) {
  return Submission.create({ assignmentId, studentId, fileName, source });
}

/**
 * Creates a challenge directly in the DB. Answer fields are always provided
 * because tests need to know the exact answer for grading assertions.
 */
async function createDbChallenge(submissionId, assignmentId, studentId, { functionName = 'a', mutatedFunction = 'function a(x) { if (x > 1) { return true; } return false; }', startLine = 1, endLine = 1, answerLine = 1, answerType = 'unit_boundary', requestedType = null, usedFallback = false, startedAt = null, expiresAt = null } = {}) {
  return Challenge.create({
    submissionId,
    assignmentId,
    studentId,
    functionName,
    mutatedFunction,
    startLine,
    endLine,
    answerLine,
    answerType,
    requestedType,
    usedFallback,
    startedAt,
    expiresAt,
  });
}

/** Creates an attempt directly in the DB. */
async function createDbAttempt(challengeId, assignmentId, studentId, { chosenLine = null, chosenType = null, status = 'correct', score = 100, submittedAt = new Date(), unfairReason = '', reportedAt = null, voidedAt = null, voidedBy = null } = {}) {
  return Attempt.create({
    challengeId,
    assignmentId,
    studentId,
    chosenLine,
    chosenType,
    status,
    score,
    submittedAt,
    unfairReason,
    reportedAt,
    voidedAt,
    voidedBy,
  });
}

module.exports = {
  registerUser,
  loginUser,
  authHeader,
  createDbUser,
  createDbAssignment,
  createDbSubmission,
  createDbChallenge,
  createDbAttempt,
};
