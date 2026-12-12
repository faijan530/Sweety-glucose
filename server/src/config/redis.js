const Redis = require('ioredis');
const env = require('./env');

let redisClient = null;
let lastErrorLogAt = 0;

function logRedisError(context, err) {
  if (env.nodeEnv === 'test') {
    return;
  }

  const now = Date.now();
  if (now - lastErrorLogAt > 10000) {
    lastErrorLogAt = now;
    console.warn(`[Redis] ${context}: ${err.message}`);
  }
}

function getRedisClient() {
  if (!env.redisUrl) {
    return null;
  }

  if (!redisClient) {
    redisClient = new Redis(env.redisUrl, {
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 2000,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => {
        if (env.nodeEnv === 'test') {
          return null;
        }
        return Math.min(times * 250, 5000);
      },
    });

    redisClient.on('error', (err) => {
      logRedisError('connection error', err);
    });
  }

  return redisClient;
}

async function ensureRedisConnected(client) {
  if (!client) {
    return false;
  }

  if (client.status === 'ready') {
    return true;
  }

  if (client.status === 'wait') {
    await client.connect();
    return client.status === 'ready';
  }

  return false;
}

async function closeRedisClient() {
  if (redisClient) {
    const clientToClose = redisClient;
    redisClient = null;
    try {
      await clientToClose.quit();
    } catch {
      clientToClose.disconnect();
    }
  }
}

module.exports = {
  getRedisClient,
  ensureRedisConnected,
  closeRedisClient,
  logRedisError,
};
