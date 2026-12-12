const dotenv = require('dotenv');

dotenv.config();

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
};

module.exports = env;
