const {
  getRedisClient,
  ensureRedisConnected,
  logRedisError,
} = require('../config/redis');

function buildReportCacheKey(reportType, userId, date) {
  return `sweety:report:${reportType}:userId:${userId}:date:${date}`;
}

function buildUserKeySet(userId) {
  return `sweety:report:keys:userId:${userId}`;
}

async function getReadyClient() {
  const client = getRedisClient();
  if (!client) {
    return null;
  }

  const ready = await ensureRedisConnected(client);
  return ready ? client : null;
}

async function getCachedReport(key) {
  try {
    const client = await getReadyClient();
    if (!client) {
      return null;
    }

    const raw = await client.get(key);
    if (!raw) {
      return null;
    }

    return JSON.parse(raw);
  } catch (err) {
    logRedisError('cache read failed', err);
    return null;
  }
}

async function setCachedReport(key, userId, value, ttlSeconds) {
  try {
    const client = await getReadyClient();
    if (!client) {
      return;
    }

    const userKeySet = buildUserKeySet(userId);
    const pipeline = client.pipeline();
    pipeline.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    pipeline.sadd(userKeySet, key);
    pipeline.expire(userKeySet, Math.max(ttlSeconds, 600));
    await pipeline.exec();
  } catch (err) {
    logRedisError('cache write failed', err);
  }
}

async function invalidateUserReportCache(userId) {
  try {
    const client = await getReadyClient();
    if (!client) {
      return;
    }

    const userKeySet = buildUserKeySet(userId);
    const keys = await client.smembers(userKeySet);

    if (keys.length > 0) {
      await client.del(...keys, userKeySet);
    } else {
      await client.del(userKeySet);
    }
  } catch (err) {
    logRedisError('cache invalidation failed', err);
  }
}

module.exports = {
  buildReportCacheKey,
  buildUserKeySet,
  getCachedReport,
  setCachedReport,
  invalidateUserReportCache,
};
