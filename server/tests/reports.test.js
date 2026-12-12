const request = require('supertest');
const app = require('../src/app');
const {
  cleanupByEmailPrefix,
  registerTestUser,
  disconnectDb,
} = require('./helpers/testDb');

const TEST_PREFIX = 'jest_report_';

describe('Reporting API', () => {
  let tokenA;
  let tokenB;

  beforeAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    const ts = Date.now();
    const userA = await registerTestUser(`${TEST_PREFIX}a_${ts}@example.com`, {
      name: 'Report Patient A',
    });
    const userB = await registerTestUser(`${TEST_PREFIX}b_${ts}@example.com`, {
      name: 'Report Patient B',
    });
    tokenA = userA.token;
    tokenB = userB.token;

    const seedA = [
      { date: '2024-02-29', timeSlot: 'MORNING_FASTING', value: 102 },
      { date: '2025-12-01', timeSlot: 'MORNING_FASTING', value: 90 },
      { date: '2025-12-31', timeSlot: 'AFTER_DINNER', value: 151 },
      { date: '2026-11-30', timeSlot: 'AFTER_DINNER', value: 160 },
      { date: '2026-12-01', timeSlot: 'MORNING_FASTING', value: 95 },
      { date: '2026-12-10', timeSlot: 'AFTER_DINNER', value: 141 },
      { date: '2026-12-10', timeSlot: 'MORNING_FASTING', value: 100 },
      { date: '2026-12-10', timeSlot: 'AFTER_LUNCH', value: 130 },
      { date: '2026-12-11', timeSlot: 'MORNING_FASTING', value: 200 },
    ];

    for (const item of seedA) {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(item);
    }

    // Separate user data on same date should not leak into User A reports
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        date: '2026-12-10',
        timeSlot: 'MORNING_FASTING',
        value: 500,
      });
  });

  afterAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    await disconnectDb();
  });

  test('rejects unauthenticated access to report endpoints', async () => {
    const res = await request(app).get('/api/reports/daily?date=2026-12-10');
    expect(res.status).toBe(401);
  });

  test('calculates daily report with 1-decimal average, slot ordering, and user isolation', async () => {
    const res = await request(app)
      .get('/api/reports/daily?date=2026-12-10')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.data.report).toMatchObject({
      date: '2026-12-10',
      totalReadings: 3,
      highest: 141,
      lowest: 100,
      average: 123.7,
    });
    expect(
      res.body.data.report.readings.map((reading) => reading.timeSlot)
    ).toEqual(['MORNING_FASTING', 'AFTER_LUNCH', 'AFTER_DINNER']);
  });

  test('calculates month-to-date report within exact month boundaries', async () => {
    const res = await request(app)
      .get('/api/reports/month-to-date?date=2026-12-10')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.data.report).toEqual({
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      totalReadings: 4,
      highest: 141,
      lowest: 95,
      average: 116.5,
    });
  });

  test('calculates previous-month report across normal, year-rollover, and leap-year boundaries', async () => {
    const novRes = await request(app)
      .get('/api/reports/monthly?date=2026-12-10')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(novRes.status).toBe(200);
    expect(novRes.body.data.report).toEqual({
      year: 2026,
      month: 11,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      totalReadings: 1,
      highest: 160,
      lowest: 160,
      average: 160,
    });

    const decPrevYearRes = await request(app)
      .get('/api/reports/monthly?date=2026-01-15')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(decPrevYearRes.status).toBe(200);
    expect(decPrevYearRes.body.data.report).toEqual({
      year: 2025,
      month: 12,
      startDate: '2025-12-01',
      endDate: '2025-12-31',
      totalReadings: 2,
      highest: 151,
      lowest: 90,
      average: 120.5,
    });

    const leapFebRes = await request(app)
      .get('/api/reports/monthly?date=2024-03-10')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(leapFebRes.status).toBe(200);
    expect(leapFebRes.body.data.report).toEqual({
      year: 2024,
      month: 2,
      startDate: '2024-02-01',
      endDate: '2024-02-29',
      totalReadings: 1,
      highest: 102,
      lowest: 102,
      average: 102,
    });
  });

  test('returns graceful empty results for daily, month-to-date, and monthly reports', async () => {
    const [daily, mtd, monthly] = await Promise.all([
      request(app)
        .get('/api/reports/daily?date=2026-08-15')
        .set('Authorization', `Bearer ${tokenA}`),
      request(app)
        .get('/api/reports/month-to-date?date=2026-08-15')
        .set('Authorization', `Bearer ${tokenA}`),
      request(app)
        .get('/api/reports/monthly?date=2026-09-15')
        .set('Authorization', `Bearer ${tokenA}`),
    ]);

    expect(daily.status).toBe(200);
    expect(daily.body.data.report).toEqual({
      date: '2026-08-15',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
      readings: [],
    });

    expect(mtd.status).toBe(200);
    expect(mtd.body.data.report).toEqual({
      startDate: '2026-08-01',
      endDate: '2026-08-15',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
    });

    expect(monthly.status).toBe(200);
    expect(monthly.body.data.report).toEqual({
      year: 2026,
      month: 8,
      startDate: '2026-08-01',
      endDate: '2026-08-31',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
    });
  });

  test('returns monthly trend daily averages without inventing missing dates and enforces auth/isolation', async () => {
    const unauth = await request(app).get('/api/reports/monthly-trend?month=2026-12');
    expect(unauth.status).toBe(401);

    const invalid = await request(app)
      .get('/api/reports/monthly-trend?month=2026-13')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(invalid.status).toBe(400);

    const res = await request(app)
      .get('/api/reports/monthly-trend?month=2026-12')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.data.report).toEqual({
      month: '2026-12',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      points: [
        { date: '2026-12-01', average: 95, readingCount: 1 },
        { date: '2026-12-10', average: 123.7, readingCount: 3 },
        { date: '2026-12-11', average: 200, readingCount: 1 },
      ],
    });

    const emptyTrend = await request(app)
      .get('/api/reports/monthly-trend?month=2026-08')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(emptyTrend.status).toBe(200);
    expect(emptyTrend.body.data.report).toEqual({
      month: '2026-08',
      startDate: '2026-08-01',
      endDate: '2026-08-31',
      points: [],
    });
  });
});
