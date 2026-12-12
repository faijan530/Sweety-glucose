const request = require('supertest');

function createMockRedis() {
  const store = new Map();
  const sets = new Map();
  let currentTimeMs = 1_700_000_000_000;
  let shouldThrow = false;
  let enabled = true;

  function purgeIfExpired(key) {
    const entry = store.get(key);
    if (entry && entry.expiresAt <= currentTimeMs) {
      store.delete(key);
    }
  }

  return {
    status: 'ready',
    isEnabled() {
      return enabled;
    },
    setEnabled(flag) {
      enabled = flag;
    },
    setShouldThrow(flag) {
      shouldThrow = flag;
    },
    advanceSeconds(seconds) {
      currentTimeMs += seconds * 1000;
    },
    clear() {
      store.clear();
      sets.clear();
      shouldThrow = false;
      enabled = true;
    },
    inspectEntry(key) {
      purgeIfExpired(key);
      return store.get(key) || null;
    },
    async get(key) {
      if (shouldThrow) throw new Error('Redis read unavailable');
      purgeIfExpired(key);
      const entry = store.get(key);
      return entry ? entry.value : null;
    },
    pipeline() {
      const ops = [];
      return {
        set(key, value, mode, ttlSeconds) {
          ops.push(() => {
            if (shouldThrow) throw new Error('Redis write unavailable');
            const ttl = mode === 'EX' ? ttlSeconds : 60;
            store.set(key, {
              value,
              ttlSeconds: ttl,
              expiresAt: currentTimeMs + ttl * 1000,
            });
          });
          return this;
        },
        sadd(setKey, member) {
          ops.push(() => {
            if (!sets.has(setKey)) sets.set(setKey, new Set());
            sets.get(setKey).add(member);
          });
          return this;
        },
        expire() {
          return this;
        },
        async exec() {
          if (shouldThrow) throw new Error('Redis pipeline unavailable');
          ops.forEach((fn) => fn());
          return ops.map(() => [null, 'OK']);
        },
      };
    },
    async smembers(setKey) {
      if (shouldThrow) throw new Error('Redis smembers unavailable');
      return Array.from(sets.get(setKey) || []);
    },
    async del(...keys) {
      if (shouldThrow) throw new Error('Redis del unavailable');
      let count = 0;
      for (const key of keys) {
        if (store.delete(key)) count += 1;
        if (sets.delete(key)) count += 1;
      }
      return count;
    },
  };
}

const mockRedis = createMockRedis();

jest.mock('../src/config/redis', () => ({
  getRedisClient: () => (mockRedis.isEnabled() ? mockRedis : null),
  ensureRedisConnected: async (client) => Boolean(client),
  closeRedisClient: async () => {},
  logRedisError: () => {},
}));

const app = require('../src/app');
const prisma = require('../src/config/prisma');
const {
  cleanupByEmailPrefix,
  registerTestUser,
  disconnectDb,
} = require('./helpers/testDb');

const TEST_PREFIX = 'jest_cache_';

describe('Redis Report Caching & Invalidation', () => {
  let userA;
  let userB;

  beforeAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    const ts = Date.now();
    userA = await registerTestUser(`${TEST_PREFIX}a_${ts}@example.com`, {
      name: 'Cache Patient A',
    });
    userB = await registerTestUser(`${TEST_PREFIX}b_${ts}@example.com`, {
      name: 'Cache Patient B',
    });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ date: '2026-12-10', timeSlot: 'MORNING_FASTING', value: 100 });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ date: '2026-11-15', timeSlot: 'AFTER_LUNCH', value: 130 });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ date: '2026-12-10', timeSlot: 'MORNING_FASTING', value: 220 });
  });

  beforeEach(() => {
    mockRedis.clear();
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    await disconnectDb();
  });

  test('caches daily (60s), month-to-date (120s), and monthly (300s) reports on miss and serves hits without DB queries', async () => {
    const findManySpy = jest.spyOn(prisma.glucoseReading, 'findMany');
    const aggregateSpy = jest.spyOn(prisma.glucoseReading, 'aggregate');

    const daily1 = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    const daily2 = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);

    expect(daily1.status).toBe(200);
    expect(daily2.body).toEqual(daily1.body);
    expect(findManySpy).toHaveBeenCalledTimes(1);

    const dailyKey = `sweety:report:daily:userId:${userA.user.id}:date:2026-12-10`;
    expect(mockRedis.inspectEntry(dailyKey)?.ttlSeconds).toBe(60);

    const mtd1 = await request(app)
      .get('/api/reports/month-to-date?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    const mtd2 = await request(app)
      .get('/api/reports/month-to-date?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);

    expect(mtd1.status).toBe(200);
    expect(mtd2.body).toEqual(mtd1.body);
    expect(aggregateSpy).toHaveBeenCalledTimes(1);

    const mtdKey = `sweety:report:month-to-date:userId:${userA.user.id}:date:2026-12-10`;
    expect(mockRedis.inspectEntry(mtdKey)?.ttlSeconds).toBe(120);

    const monthly1 = await request(app)
      .get('/api/reports/monthly?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    const monthly2 = await request(app)
      .get('/api/reports/monthly?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);

    expect(monthly1.status).toBe(200);
    expect(monthly2.body).toEqual(monthly1.body);
    expect(aggregateSpy).toHaveBeenCalledTimes(2);

    const monthlyKey = `sweety:report:monthly:userId:${userA.user.id}:date:2026-12-10`;
    expect(mockRedis.inspectEntry(monthlyKey)?.ttlSeconds).toBe(300);
  });

  test('re-queries PostgreSQL after TTL expires', async () => {
    const findManySpy = jest.spyOn(prisma.glucoseReading, 'findMany');

    await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(findManySpy).toHaveBeenCalledTimes(1);

    mockRedis.advanceSeconds(61);

    await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(findManySpy).toHaveBeenCalledTimes(2);
  });

  test('invalidates user report cache after create, update, and delete while isolating other users', async () => {
    const dailyKeyA = `sweety:report:daily:userId:${userA.user.id}:date:2026-12-10`;
    const dailyKeyB = `sweety:report:daily:userId:${userB.user.id}:date:2026-12-10`;

    const initialA = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    const initialB = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userB.token}`);

    expect(initialA.body.data.report.average).toBe(100);
    expect(initialB.body.data.report.average).toBe(220);
    expect(mockRedis.inspectEntry(dailyKeyA)).not.toBeNull();
    expect(mockRedis.inspectEntry(dailyKeyB)).not.toBeNull();

    // 1. Create invalidates User A only
    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ date: '2026-12-10', timeSlot: 'AFTER_DINNER', value: 160 });
    expect(created.status).toBe(201);
    const createdId = created.body.data.reading.id;

    expect(mockRedis.inspectEntry(dailyKeyA)).toBeNull();
    expect(mockRedis.inspectEntry(dailyKeyB)).not.toBeNull();

    const afterCreateA = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(afterCreateA.body.data.report).toMatchObject({
      totalReadings: 2,
      highest: 160,
      lowest: 100,
      average: 130,
    });

    // 2. Update invalidates User A cache
    const updated = await request(app)
      .put(`/api/readings/${createdId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ value: 140 });
    expect(updated.status).toBe(200);
    expect(mockRedis.inspectEntry(dailyKeyA)).toBeNull();

    const afterUpdateA = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(afterUpdateA.body.data.report.average).toBe(120);

    // 3. Delete invalidates User A cache
    const deleted = await request(app)
      .delete(`/api/readings/${createdId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(deleted.status).toBe(200);
    expect(mockRedis.inspectEntry(dailyKeyA)).toBeNull();

    const afterDeleteA = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(afterDeleteA.body.data.report).toMatchObject({
      totalReadings: 1,
      average: 100,
    });
  });

  test('falls back cleanly to PostgreSQL when Redis throws errors or is disabled', async () => {
    mockRedis.setShouldThrow(true);

    const [dailyErrRes, mtdErrRes, monthlyErrRes] = await Promise.all([
      request(app)
        .get('/api/reports/daily?date=2026-12-10')
        .set('Authorization', `Bearer ${userA.token}`),
      request(app)
        .get('/api/reports/month-to-date?date=2026-12-10')
        .set('Authorization', `Bearer ${userA.token}`),
      request(app)
        .get('/api/reports/monthly?date=2026-12-10')
        .set('Authorization', `Bearer ${userA.token}`),
    ]);

    expect(dailyErrRes.status).toBe(200);
    expect(dailyErrRes.body.data.report.average).toBe(100);
    expect(mtdErrRes.status).toBe(200);
    expect(monthlyErrRes.status).toBe(200);
    expect(monthlyErrRes.body.data.report.average).toBe(130);

    mockRedis.setEnabled(false);
    const noRedisRes = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(noRedisRes.status).toBe(200);
    expect(noRedisRes.body.data.report.average).toBe(220);
  });
});
