# Sweety – Redis Report Caching Architecture

## Overview
Sweety caches the three authenticated summary report endpoints in Redis using `ioredis` while keeping PostgreSQL (via Prisma) as the authoritative source of truth and seamless fallback.

### Cached Endpoints & Default TTLs
| Endpoint | Report Type | Default TTL | Env Override |
|---|---|---|---|
| `GET /api/reports/daily?date=` | `daily` | `60` seconds | `CACHE_TTL_DAILY` |
| `GET /api/reports/month-to-date?date=` | `month-to-date` | `120` seconds | `CACHE_TTL_MTD` |
| `GET /api/reports/monthly?date=` | `monthly` | `300` seconds | `CACHE_TTL_MONTHLY` |

Authentication (`/api/auth/*`) and reading mutation (`POST`/`PUT`/`DELETE /api/readings`) endpoints are never cached.

---

## Cache Key Design & User Isolation
Every key includes the authenticated `req.user.id` derived strictly from verified JWT middleware (never from query parameters):

```text
sweety:report:<reportType>:userId:<userId>:date:<YYYY-MM-DD>
```

Example:
```text
sweety:report:daily:userId:c2b8f7a0-...:date:2026-12-11
```

---

## Cache Invalidation Strategy
To avoid slow `KEYS *` scans or brittle pattern matching across all users, `cacheService.js` maintains a per-user Redis Set of active keys:

```text
sweety:report:keys:userId:<userId>
```

1. **On Cache Write:** `SET <key> <json> EX <ttl>` + `SADD <userSetKey> <key>` in a single Redis pipeline.
2. **On Reading Mutation (`createReading`, `updateReading`, `deleteReading`):** `invalidateUserReportCache(userId)` fetches `SMEMBERS <userSetKey>` and deletes only that user's cached report keys + tracking set in one `DEL` call. Other users' caches remain untouched.

---

## Graceful Degradation (Redis Outage Safety)
- `server/src/config/redis.js` uses `lazyConnect: true`, `enableOfflineQueue: false`, and bounded timeouts (`2000ms`).
- If `REDIS_URL` is unset or Redis becomes unreachable, `cacheService.js` logs a throttled warning (without exposing credentials or secrets) and falls back directly to PostgreSQL without returning HTTP `500`.
