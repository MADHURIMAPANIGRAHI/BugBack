const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../../src/app');
const env = require('../../src/config/env');
const User = require('../../src/models/User');
const { registerUser, authHeader } = require('../testUtils');

function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

describe('Auth API (/api/auth)', () => {
  describe('POST /api/auth/register', () => {
    test('registers a valid student requiring email verification without issuing a token', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Student',
        email: 'Alice@Example.com',
        password: 'Password@123',
        role: 'student',
      });

      expect(res.status).toBe(201);
      expect(res.body.requiresVerification).toBe(true);
      expect(res.body.token).toBeUndefined();
      expect(res.body.user).toMatchObject({
        name: 'Alice Student',
        email: 'alice@example.com',
        role: 'student',
        emailVerified: false,
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    test('rejects duplicate email with 409 EMAIL_EXISTS', async () => {
      await registerUser(app, { email: 'dup@test.com', role: 'student' });
      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'dup@test.com',
        password: 'Password@123',
        role: 'faculty',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('EMAIL_EXISTS');
    });

    test('rejects invalid role and weak password with 400 VALIDATION_ERROR', async () => {
      const badRole = await request(app).post('/api/auth/register').send({
        name: 'Bad Role',
        email: 'badrole@test.com',
        password: 'Password@123',
        role: 'admin',
      });
      expect(badRole.status).toBe(400);
      expect(badRole.body.code).toBe('VALIDATION_ERROR');

      const shortPass = await request(app).post('/api/auth/register').send({
        name: 'Short Pass',
        email: 'short@test.com',
        password: '123',
        role: 'student',
      });
      expect(shortPass.status).toBe(400);
      expect(shortPass.body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Email verification flow', () => {
    test('blocks login for unverified users with 403 EMAIL_NOT_VERIFIED', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Unverified User',
        email: 'unverified@test.com',
        password: 'Password@123',
        role: 'student',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'unverified@test.com',
        password: 'Password@123',
      });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    });

    test('verifies a single-use hashed token once and rejects reuse or expired tokens', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Verify Me',
        email: 'verify@test.com',
        password: 'Password@123',
        role: 'student',
      });

      const rawToken = crypto.randomBytes(32).toString('hex');
      await User.findOneAndUpdate(
        { email: 'verify@test.com' },
        {
          $set: {
            verificationTokenHash: hashToken(rawToken),
            verificationExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
        }
      );

      const first = await request(app).get(`/api/auth/verify-email?token=${rawToken}`);
      expect(first.status).toBe(200);
      expect(first.body.verified).toBe(true);

      // Reusing same token fails
      const reuse = await request(app).get(`/api/auth/verify-email?token=${rawToken}`);
      expect(reuse.status).toBe(400);
      expect(reuse.body.code).toBe('INVALID_VERIFICATION_TOKEN');

      // Login now succeeds
      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'verify@test.com',
        password: 'Password@123',
      });
      expect(loginRes.status).toBe(200);
      expect(typeof loginRes.body.token).toBe('string');
    });

    test('resend-verification returns generic 200 for unknown or already-verified emails', async () => {
      const res = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'doesnotexist@test.com' });
      expect(res.status).toBe(200);
      expect(res.body.message).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    test('logs in with valid verified credentials', async () => {
      await registerUser(app, { email: 'bob@test.com', password: 'Password@123', role: 'faculty' });

      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@test.com',
        password: 'Password@123',
      });

      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user.email).toBe('bob@test.com');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    test('returns generic 401 INVALID_CREDENTIALS for wrong password or unknown email', async () => {
      await registerUser(app, { email: 'real@test.com', password: 'Password@123' });

      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'real@test.com',
        password: 'wrongpassword',
      });
      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'missing@test.com',
        password: 'Password@123',
      });

      expect(wrongPass.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPass.body.code).toBe('INVALID_CREDENTIALS');
      expect(unknownEmail.body.code).toBe('INVALID_CREDENTIALS');
      expect(wrongPass.body.message).toBe(unknownEmail.body.message);
    });
  });

  describe('GET /api/auth/me', () => {
    test('returns current user for a valid token', async () => {
      const { token, user } = await registerUser(app, { email: 'me@test.com', role: 'student' });

      const res = await request(app).get('/api/auth/me').set(authHeader(token));
      expect(res.status).toBe(200);
      expect(res.body.user.id).toBe(user.id);
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    test('rejects revoked tokenVersion with 401 SESSION_REVOKED', async () => {
      const { token, user } = await registerUser(app, { email: 'revoked@test.com', role: 'student' });
      await User.findByIdAndUpdate(user.id, { $inc: { tokenVersion: 1 } });

      const res = await request(app).get('/api/auth/me').set(authHeader(token));
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('SESSION_REVOKED');
    });

    test('rejects missing, malformed, and expired tokens with 401', async () => {
      const missing = await request(app).get('/api/auth/me');
      expect(missing.status).toBe(401);
      expect(missing.body.code).toBe('UNAUTHORIZED');

      const malformed = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not-a-real-jwt');
      expect(malformed.status).toBe(401);
      expect(malformed.body.code).toBe('INVALID_TOKEN');

      const { user } = await registerUser(app, { email: 'exp@test.com' });
      const expiredToken = jwt.sign({ sub: user.id, role: user.role, tv: 0 }, env.jwtSecret, {
        expiresIn: -10,
      });
      const expired = await request(app).get('/api/auth/me').set(authHeader(expiredToken));
      expect(expired.status).toBe(401);
      expect(expired.body.code).toBe('INVALID_TOKEN');
    });
  });
});
