const request = require('supertest');
const app = require('../src/app');
const {
  cleanupByEmailPrefix,
  registerTestUser,
  disconnectDb,
} = require('./helpers/testDb');

const TEST_PREFIX = 'jest_reading_';

describe('Reading Management API', () => {
  let tokenA;
  let tokenB;

  beforeAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    const ts = Date.now();
    const userA = await registerTestUser(`${TEST_PREFIX}a_${ts}@example.com`, {
      name: 'Patient A',
    });
    const userB = await registerTestUser(`${TEST_PREFIX}b_${ts}@example.com`, {
      name: 'Patient B',
    });
    tokenA = userA.token;
    tokenB = userB.token;
  });

  afterAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    await disconnectDb();
  });

  test('rejects unauthenticated access to readings endpoints', async () => {
    const res = await request(app).get('/api/readings');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('creates a valid glucose reading and returns it formatted', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        date: '2026-12-01',
        timeSlot: 'MORNING_FASTING',
        value: 98,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reading).toMatchObject({
      date: '2026-12-01',
      timeSlot: 'MORNING_FASTING',
      value: 98,
    });
  });

  test('rejects values outside 40-600 and non-integer values', async () => {
    const invalidValues = [39, 601, 110.5];

    for (const value of invalidValues) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          date: '2026-12-02',
          timeSlot: 'MORNING_FASTING',
          value,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    }
  });

  test('rejects future dates', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        date: '2099-01-01',
        timeSlot: 'MORNING_FASTING',
        value: 110,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('rejects duplicate slot on the same date (including concurrent requests)', async () => {
    const date = '2026-12-03';
    const payload = {
      date,
      timeSlot: 'AFTER_BREAKFAST',
      value: 135,
    };

    const [first, second] = await Promise.all([
      request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(payload),
      request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(payload),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const dup = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(payload);

    expect(dup.status).toBe(409);
  });

  test('prevents accessing, updating, or deleting another user reading', async () => {
    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        date: '2026-12-04',
        timeSlot: 'AFTER_LUNCH',
        value: 145,
      });

    const readingId = created.body.data.reading.id;

    const getOther = await request(app)
      .get(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getOther.status).toBe(403);

    const updateOther = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ value: 120 });
    expect(updateOther.status).toBe(403);

    const deleteOther = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(deleteOther.status).toBe(403);

    const listB = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.readings).toHaveLength(0);
  });

  test('updates without creating a duplicate slot and deletes owned reading', async () => {
    const date = '2026-12-05';
    const first = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date, timeSlot: 'MORNING_FASTING', value: 92 });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date, timeSlot: 'AFTER_DINNER', value: 150 });

    const id = first.body.data.reading.id;

    const collision = await request(app)
      .put(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ timeSlot: 'AFTER_DINNER' });
    expect(collision.status).toBe(409);

    const updated = await request(app)
      .put(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ value: 96 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.reading.value).toBe(96);

    const deleted = await request(app)
      .delete(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleted.status).toBe(200);

    const afterDelete = await request(app)
      .get(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(afterDelete.status).toBe(404);
  });
});
