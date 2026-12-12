const { Worker } = require('bullmq');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { EXPORT_QUEUE_NAME, createBullConnection } = require('./exportQueue');
const {
  cleanupExpiredExports,
  processMonthlyExportJob,
} = require('./exportProcessor');

if (!env.redisUrl) {
  console.error('[ExportWorker] REDIS_URL is required to start the worker.');
  process.exit(1);
}

const connection = createBullConnection(env.redisUrl);

const worker = new Worker(EXPORT_QUEUE_NAME, processMonthlyExportJob, {
  connection,
  concurrency: env.exportWorkerConcurrency,
});

worker.on('ready', () => {
  console.log(
    `[ExportWorker] Listening on queue "${EXPORT_QUEUE_NAME}" (concurrency=${env.exportWorkerConcurrency})`
  );
});

worker.on('completed', (job) => {
  console.log(
    `[ExportWorker] Job ${job.id} completed for month ${job.data?.month}`
  );
});

worker.on('failed', (job, err) => {
  console.error(
    `[ExportWorker] Job ${job?.id || 'unknown'} failed (attempt ${job?.attemptsMade || 0}): ${err.message}`
  );
});

const cleanupInterval = setInterval(() => {
  cleanupExpiredExports().catch((err) => {
    console.error(`[ExportWorker] Cleanup error: ${err.message}`);
  });
}, 15 * 60 * 1000);
cleanupInterval.unref();

async function shutdown() {
  clearInterval(cleanupInterval);
  await worker.close();
  try {
    await connection.quit();
  } catch {
    connection.disconnect();
  }
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
