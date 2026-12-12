const { Queue } = require('bullmq');
const Redis = require('ioredis');
const env = require('../config/env');
const { logRedisError } = require('../config/redis');

const EXPORT_QUEUE_NAME = 'monthly-report-export';

let exportQueue = null;
let queueConnection = null;

function createBullConnection(redisUrl = env.redisUrl) {
  if (!redisUrl) {
    return null;
  }

  const connection = new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    connectTimeout: 3000,
  });

  connection.on('error', (err) => {
    logRedisError('bullmq connection error', err);
  });

  return connection;
}

function getExportQueue() {
  if (!env.redisUrl) {
    return null;
  }

  if (!exportQueue) {
    queueConnection = createBullConnection(env.redisUrl);
    exportQueue = new Queue(EXPORT_QUEUE_NAME, {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: env.exportJobAttempts,
        backoff: {
          type: 'exponential',
          delay: env.exportBackoffDelayMs,
        },
        removeOnComplete: {
          age: 3600,
          count: 500,
        },
        removeOnFail: {
          age: 86400,
          count: 500,
        },
      },
    });
  }

  return exportQueue;
}

async function closeExportQueue() {
  if (exportQueue) {
    const queue = exportQueue;
    exportQueue = null;
    await queue.close();
  }
  if (queueConnection) {
    const conn = queueConnection;
    queueConnection = null;
    try {
      await conn.quit();
    } catch {
      conn.disconnect();
    }
  }
}

module.exports = {
  EXPORT_QUEUE_NAME,
  createBullConnection,
  getExportQueue,
  closeExportQueue,
};
