const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../../src/app');
const env = require('../../src/config/env');
const { registerUser, authHeader } = require('../testUtils');

describe('Auth API (/api/auth)', () => {
  describe('POST /api/auth/register', () => {
    test('registers a valid student and returns token without passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Student',
        email: 'Alice@Example.com',
        password: 'password123',
        role: 'student',
      });

      expect(res.status).toBe(201);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user).toMatchObject({
        name: 'Alice Student',
        email: 'alice@example.com',
        role: 'student',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    test('rejects duplicate email with 409 EMAIL_EXISTS', async () => {
      await registerUser(app, { email: 'dup@test.com', role: 'student' });
      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'dup@test.com',
        password: 'password123',
        role: 'faculty',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('EMAIL_EXISTS');
    });

    test('rejects invalid role and short password with 400 VALIDATION_ERROR', async () => {
      const badRole = await request(app).post('/api/auth/register').send({
        name: 'Bad Role',
        email: 'badrole@test.com',
        password: 'password123',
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

  describe('POST /api/auth/login', () => {
    test('logs in with valid credentials', async () => {
      await registerUser(app, { email: 'bob@test.com', password: 'password123', role: 'faculty' });

      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@test.com',
        password: 'password123',
      });

      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user.email).toBe('bob@test.com');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    test('returns generic 401 INVALID_CREDENTIALS for wrong password or unknown email', async () => {
      await registerUser(app, { email: 'real@test.com', password: 'password123' });

      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'real@test.com',
        password: 'wrongpassword',
      });
      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'missing@test.com',
        password: 'password123',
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
      const expiredToken = jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, {
        expiresIn: -10,
      });
      const expired = await request(app).get('/api/auth/me').set(authHeader(expiredToken));
      expect(expired.status).toBe(401);
      expect(expired.body.code).toBe('INVALID_TOKEN');
    });
  });
});
