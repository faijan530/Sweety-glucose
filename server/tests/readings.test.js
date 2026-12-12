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

describe('Reading Pagination API', () => {
  let tokenOwner;
  let tokenOther;

  beforeAll(async () => {
    const ts = Date.now();
    const owner = await registerTestUser(`${TEST_PREFIX}page_owner_${ts}@example.com`, {
      name: 'Paged Owner',
    });
    const other = await registerTestUser(`${TEST_PREFIX}page_other_${ts}@example.com`, {
      name: 'Paged Other',
    });
    tokenOwner = owner.token;
    tokenOther = other.token;

    // Seed 5 readings for owner across 2 dates (insert AFTER_DINNER before MORNING_FASTING to verify enum sort)
    const ownerSeed = [
      { date: '2026-11-20', timeSlot: 'AFTER_DINNER', value: 150 },
      { date: '2026-11-20', timeSlot: 'MORNING_FASTING', value: 90 },
      { date: '2026-11-21', timeSlot: 'AFTER_DINNER', value: 155 },
      { date: '2026-11-21', timeSlot: 'AFTER_LUNCH', value: 140 },
      { date: '2026-11-21', timeSlot: 'MORNING_FASTING', value: 95 },
    ];

    for (const item of ownerSeed) {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenOwner}`)
        .send(item);
    }

    // Seed reading for another user to verify ownership isolation in pagination totals
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenOther}`)
      .send({ date: '2026-11-21', timeSlot: 'MORNING_FASTING', value: 210 });
  });

  afterAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    await disconnectDb();
  });

  test('returns default pagination metadata and sorted readings', async () => {
    const res = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${tokenOwner}`);

    expect(res.status).toBe(200);
    expect(res.body.data.pagination).toEqual({
      currentPage: 1,
      limit: 20,
      totalItems: 5,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    expect(
      res.body.data.readings.map((r) => `${r.date}:${r.timeSlot}`)
    ).toEqual([
      '2026-11-21:MORNING_FASTING',
      '2026-11-21:AFTER_LUNCH',
      '2026-11-21:AFTER_DINNER',
      '2026-11-20:MORNING_FASTING',
      '2026-11-20:AFTER_DINNER',
    ]);
  });

  test('supports custom page and limit across multiple pages', async () => {
    const page1 = await request(app)
      .get('/api/readings?page=1&limit=2')
      .set('Authorization', `Bearer ${tokenOwner}`);

    expect(page1.status).toBe(200);
    expect(page1.body.data.pagination).toEqual({
      currentPage: 1,
      limit: 2,
      totalItems: 5,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: false,
    });
    expect(page1.body.data.readings.map((r) => r.timeSlot)).toEqual([
      'MORNING_FASTING',
      'AFTER_LUNCH',
    ]);

    const page2 = await request(app)
      .get('/api/readings?page=2&limit=2')
      .set('Authorization', `Bearer ${tokenOwner}`);

    expect(page2.status).toBe(200);
    expect(page2.body.data.pagination).toEqual({
      currentPage: 2,
      limit: 2,
      totalItems: 5,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
    expect(
      page2.body.data.readings.map((r) => `${r.date}:${r.timeSlot}`)
    ).toEqual(['2026-11-21:AFTER_DINNER', '2026-11-20:MORNING_FASTING']);

    const page3 = await request(app)
      .get('/api/readings?page=3&limit=2')
      .set('Authorization', `Bearer ${tokenOwner}`);

    expect(page3.status).toBe(200);
    expect(page3.body.data.pagination).toEqual({
      currentPage: 3,
      limit: 2,
      totalItems: 5,
      totalPages: 3,
      hasNextPage: false,
      hasPreviousPage: true,
    });
    expect(page3.body.data.readings).toHaveLength(1);
    expect(page3.body.data.readings[0]).toMatchObject({
      date: '2026-11-20',
      timeSlot: 'AFTER_DINNER',
    });
  });

  test('allows maximum limit of 100 and rejects limits above 100', async () => {
    const validMax = await request(app)
      .get('/api/readings?limit=100')
      .set('Authorization', `Bearer ${tokenOwner}`);
    expect(validMax.status).toBe(200);
    expect(validMax.body.data.pagination.limit).toBe(100);

    const overMax = await request(app)
      .get('/api/readings?limit=101')
      .set('Authorization', `Bearer ${tokenOwner}`);
    expect(overMax.status).toBe(400);
  });

  test('rejects invalid page and limit values', async () => {
    const invalidQueries = [
      'page=0',
      'page=-1',
      'page=abc',
      'page=1.5',
      'limit=0',
      'limit=-5',
      'limit=xyz',
      'limit=2.5',
    ];

    for (const query of invalidQueries) {
      const res = await request(app)
        .get(`/api/readings?${query}`)
        .set('Authorization', `Bearer ${tokenOwner}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    }
  });

  test('combines date filter with pagination and enforces user ownership', async () => {
    const res = await request(app)
      .get('/api/readings?date=2026-11-21&page=2&limit=2')
      .set('Authorization', `Bearer ${tokenOwner}`);

    expect(res.status).toBe(200);
    expect(res.body.data.pagination).toEqual({
      currentPage: 2,
      limit: 2,
      totalItems: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });
    expect(res.body.data.readings).toHaveLength(1);
    expect(res.body.data.readings[0]).toMatchObject({
      date: '2026-11-21',
      timeSlot: 'AFTER_DINNER',
      value: 155,
    });

    const otherUserRes = await request(app)
      .get('/api/readings?date=2026-11-21&page=1&limit=10')
      .set('Authorization', `Bearer ${tokenOther}`);
    expect(otherUserRes.status).toBe(200);
    expect(otherUserRes.body.data.pagination.totalItems).toBe(1);
    expect(otherUserRes.body.data.readings).toHaveLength(1);
    expect(otherUserRes.body.data.readings[0].value).toBe(210);
  });

  test('returns empty paginated result gracefully when no readings match', async () => {
    const res = await request(app)
      .get('/api/readings?date=2026-01-01&page=1&limit=20')
      .set('Authorization', `Bearer ${tokenOwner}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      readings: [],
      pagination: {
        currentPage: 1,
        limit: 20,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  });
});
