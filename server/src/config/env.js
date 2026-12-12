const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  appTimezone: process.env.APP_TIMEZONE || 'UTC',
  redisUrl: process.env.REDIS_URL || '',
  cacheTtlDaily: Number(process.env.CACHE_TTL_DAILY) || 60,
  cacheTtlMtd: Number(process.env.CACHE_TTL_MTD) || 120,
  cacheTtlMonthly: Number(process.env.CACHE_TTL_MONTHLY) || 300,
  exportDir:
    process.env.EXPORT_DIR || path.resolve(__dirname, '../../tmp/exports'),
  exportFileTtlMs: Number(process.env.EXPORT_FILE_TTL_MS) || 3600 * 1000,
  exportWorkerConcurrency: Number(process.env.EXPORT_WORKER_CONCURRENCY) || 2,
  exportJobAttempts: Number(process.env.EXPORT_JOB_ATTEMPTS) || 3,
  exportBackoffDelayMs: Number(process.env.EXPORT_BACKOFF_DELAY_MS) || 1000,
};

module.exports = env;
