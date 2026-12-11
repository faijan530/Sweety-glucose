const request = require('supertest');
const app = require('../src/app');
const {
  cleanupByEmailPrefix,
  registerTestUser,
  disconnectDb,
} = require('./helpers/testDb');

const TEST_PREFIX = 'jest_auth_';

describe('Authentication API', () => {
  beforeAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
  });

  afterAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    await disconnectDb();
  });

  test('registers a new user and returns JWT without exposing passwordHash', async () => {
    const email = `${TEST_PREFIX}register_${Date.now()}@example.com`;

    const res = await request(app).post('/api/auth/register').send({
      name: 'Faijan Khan',
      email,
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user).toMatchObject({
      name: 'Faijan Khan',
      email,
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('rejects duplicate email registration (case-insensitive)', async () => {
    const email = `${TEST_PREFIX}dup_${Date.now()}@example.com`;
    await registerTestUser(email);

    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: `  ${email.toUpperCase()} `,
      password: 'Password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('logs in an existing user with valid credentials', async () => {
    const email = `${TEST_PREFIX}login_${Date.now()}@example.com`;
    await registerTestUser(email, { password: 'Password123' });

    const res = await request(app).post('/api/auth/login').send({
      email,
      password: 'Password123',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe(email);
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('rejects login with incorrect password', async () => {
    const email = `${TEST_PREFIX}wrongpass_${Date.now()}@example.com`;
    await registerTestUser(email, { password: 'Password123' });

    const res = await request(app).post('/api/auth/login').send({
      email,
      password: 'WrongPassword999',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('rejects unauthenticated access to /api/auth/me', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('returns authenticated user profile on /api/auth/me', async () => {
    const email = `${TEST_PREFIX}me_${Date.now()}@example.com`;
    const { token } = await registerTestUser(email, { name: 'Me User' });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({
      name: 'Me User',
      email,
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });
});
