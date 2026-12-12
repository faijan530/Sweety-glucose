const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');
const request = require('supertest');

const TEST_REDIS_URL =
  process.env.TEST_REDIS_URL || 'redis://127.0.0.1:6380';
const mockQueueName = `sweety-export-test-${Date.now()}`;
const TEST_EXPORT_DIR = path.join(
  os.tmpdir(),
  `sweety-exports-${Date.now()}`
);

let mockConnection;
let mockQueue;

jest.mock('../src/jobs/exportQueue', () => ({
  EXPORT_QUEUE_NAME: mockQueueName,
  createBullConnection: () => mockConnection,
  getExportQueue: () => mockQueue,
  closeExportQueue: async () => {},
}));

const env = require('../src/config/env');
env.exportDir = TEST_EXPORT_DIR;

const app = require('../src/app');
const {
  cleanupExpiredExports,
  processMonthlyExportJob,
} = require('../src/jobs/exportProcessor');
const {
  cleanupByEmailPrefix,
  registerTestUser,
  disconnectDb,
} = require('./helpers/testDb');

const USER_PREFIX = 'jest_export_';

async function waitForJobState(token, jobId, targetStates, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await request(app)
      .get(`/api/exports/${jobId}/status`)
      .set('Authorization', `Bearer ${token}`);
    if (res.status === 200 && targetStates.includes(res.body.data.status)) {
      return res;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for job ${jobId} to reach ${targetStates}`);
}

describe('BullMQ Monthly CSV Export API & Worker', () => {
  let userA;
  let userB;
  let worker;

  beforeAll(async () => {
    await fs.mkdir(TEST_EXPORT_DIR, { recursive: true });
    await cleanupByEmailPrefix(USER_PREFIX);

    mockConnection = new Redis(TEST_REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      connectTimeout: 3000,
    });

    mockQueue = new Queue(mockQueueName, {
      connection: mockConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 50,
        },
      },
    });

    const ts = Date.now();
    userA = await registerTestUser(`${USER_PREFIX}a_${ts}@example.com`, {
      name: 'Export Patient A',
    });
    userB = await registerTestUser(`${USER_PREFIX}b_${ts}@example.com`, {
      name: 'Export Patient B',
    });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ date: '2026-12-05', timeSlot: 'MORNING_FASTING', value: 94 });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ date: '2026-12-10', timeSlot: 'AFTER_LUNCH', value: 136 });

    // Other month reading should not appear in 2026-12 export
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ date: '2026-11-25', timeSlot: 'AFTER_DINNER', value: 152 });

    // User B reading should never appear in User A's export
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ date: '2026-12-10', timeSlot: 'MORNING_FASTING', value: 250 });
  });

  afterEach(async () => {
    if (worker) {
      await worker.close();
      worker = null;
    }
  });

  afterAll(async () => {
    if (mockQueue) {
      await mockQueue.obliterate({ force: true }).catch(() => {});
      await mockQueue.close().catch(() => {});
    }
    if (mockConnection) {
      await mockConnection.quit().catch(() => mockConnection.disconnect());
    }
    await fs.rm(TEST_EXPORT_DIR, { recursive: true, force: true });
    await cleanupByEmailPrefix(USER_PREFIX);
    await disconnectDb();
  });

  test('rejects unauthenticated and invalid month export requests', async () => {
    const unauth = await request(app)
      .post('/api/exports/monthly')
      .send({ month: '2026-12' });
    expect(unauth.status).toBe(401);

    const invalid = await request(app)
      .post('/api/exports/monthly')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ month: '2026-13' });
    expect(invalid.status).toBe(400);
  });

  test('enqueues job (202), deduplicates active export, processes CSV, enforces ownership, and allows download', async () => {
    const first = await request(app)
      .post('/api/exports/monthly')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ month: '2026-12' });

    expect(first.status).toBe(202);
    expect(first.body.success).toBe(true);
    expect(first.body.data).toMatchObject({
      status: 'queued',
      month: '2026-12',
    });
    const { jobId } = first.body.data;
    expect(jobId).toBeTruthy();

    // Duplicate request while job is still queued returns existing jobId
    const duplicate = await request(app)
      .post('/api/exports/monthly')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ month: '2026-12' });
    expect(duplicate.status).toBe(202);
    expect(duplicate.body.data.jobId).toBe(jobId);

    // Cross-user status & download denied before and after completion
    const otherStatus = await request(app)
      .get(`/api/exports/${jobId}/status`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(otherStatus.status).toBe(403);

    const notReadyDownload = await request(app)
      .get(`/api/exports/${jobId}/download`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(notReadyDownload.status).toBe(409);

    // Start BullMQ Worker to process the queued job
    worker = new Worker(
      mockQueueName,
      (job) => processMonthlyExportJob(job, { exportDir: TEST_EXPORT_DIR }),
      { connection: mockConnection, concurrency: 2 }
    );

    const statusRes = await waitForJobState(userA.token, jobId, ['completed']);
    expect(statusRes.body.data).toMatchObject({
      jobId,
      status: 'completed',
      month: '2026-12',
      rowCount: 2,
    });
    // Ensure filesystem path is never leaked
    expect(JSON.stringify(statusRes.body)).not.toContain(TEST_EXPORT_DIR);
    expect(statusRes.body.data.fileName).toBeUndefined();

    // Cross-user download denied
    const otherDownload = await request(app)
      .get(`/api/exports/${jobId}/download`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(otherDownload.status).toBe(403);

    // Authorized owner downloads CSV
    const downloadRes = await request(app)
      .get(`/api/exports/${jobId}/download`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-type']).toMatch(/text\/csv/);
    expect(downloadRes.text).toBe(
      [
        'Date,Time Slot,Glucose (mg/dL)',
        '2026-12-05,MORNING_FASTING,94',
        '2026-12-10,AFTER_LUNCH,136',
      ].join('\n')
    );
  }, 15000);

  test('retries failed jobs with backoff and marks status as failed after max attempts', async () => {
    const createRes = await request(app)
      .post('/api/exports/monthly')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ month: '2026-10' });

    expect(createRes.status).toBe(202);
    const { jobId } = createRes.body.data;

    let attemptCount = 0;
    worker = new Worker(
      mockQueueName,
      async () => {
        attemptCount += 1;
        throw new Error('Simulated CSV write failure');
      },
      { connection: mockConnection, concurrency: 1 }
    );

    const failedStatus = await waitForJobState(userB.token, jobId, ['failed']);
    expect(attemptCount).toBe(3);
    expect(failedStatus.body.data).toMatchObject({
      jobId,
      status: 'failed',
      month: '2026-10',
      failedReason: 'Simulated CSV write failure',
    });
  });

  test('cleans up expired CSV files and returns 410 on download of expired export', async () => {
    const createRes = await request(app)
      .post('/api/exports/monthly')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ month: '2026-11' });

    const { jobId } = createRes.body.data;

    worker = new Worker(
      mockQueueName,
      (job) => processMonthlyExportJob(job, { exportDir: TEST_EXPORT_DIR }),
      { connection: mockConnection, concurrency: 1 }
    );

    await waitForJobState(userA.token, jobId, ['completed']);

    const job = await mockQueue.getJob(jobId);
    const generatedFile = path.join(TEST_EXPORT_DIR, job.returnvalue.fileName);

    // Backdate mtime to simulate an expired export file
    const past = new Date(Date.now() - 10_000);
    await fs.utimes(generatedFile, past, past);

    const removed = await cleanupExpiredExports(TEST_EXPORT_DIR, 1000);
    expect(removed).toBeGreaterThanOrEqual(1);

    const downloadExpired = await request(app)
      .get(`/api/exports/${jobId}/download`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(downloadExpired.status).toBe(410);
  });
});
