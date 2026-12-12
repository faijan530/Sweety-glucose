# Sweety – BullMQ Background CSV Export Architecture

## Overview
Monthly glucose CSV exports run asynchronously using **BullMQ** and **Redis**, keeping Express API handlers non-blocking and separate from worker execution.

---

## Components
- **Queue ([server/src/jobs/exportQueue.js](file:///c:/Users/faizadev/Downloads/Sweety/server/src/jobs/exportQueue.js)):** Configures `monthly-report-export` queue with `attempts: 3` and exponential backoff (`1000ms` base delay).
- **Processor ([server/src/jobs/exportProcessor.js](file:///c:/Users/faizadev/Downloads/Sweety/server/src/jobs/exportProcessor.js)):** Validates payload (`userId`, `month`), queries only that user's readings for the selected month via Prisma, escapes CSV values, writes uniquely named `.csv` files inside `EXPORT_DIR`, and cleans up expired files.
- **Standalone Worker ([server/src/jobs/exportWorker.js](file:///c:/Users/faizadev/Downloads/Sweety/server/src/jobs/exportWorker.js)):** Runs separately from `server.js` (`npm run worker` or Docker `worker` service) with configurable `EXPORT_WORKER_CONCURRENCY` (default `2`) and periodic cleanup.

---

## API Workflow
All endpoints require `Authorization: Bearer <token>` and derive `userId` strictly from `req.user.id`:

1. **`POST /api/exports/monthly`** (`{ month: "YYYY-MM" }`)
   - Validates `month`, checks for an active/queued export for `(userId, month)` to avoid duplicate jobs, enqueues BullMQ job, and returns **`202 Accepted`** with `{ jobId, status, month }`.
2. **`GET /api/exports/:jobId/status`**
   - Verifies job ownership (`403` if owned by another user, `404` if not found).
   - Returns `{ jobId, status, month, rowCount, createdAt, completedAt, failedReason }` without exposing internal filesystem paths.
3. **`GET /api/exports/:jobId/download`**
   - Verifies job ownership (`403`), completed state (`409` if still queued/processing/failed), and file expiration (`410` if expired).
   - Streams CSV with `Content-Type: text/csv; charset=utf-8`.

---

## Running Locally & in Docker
- **Local worker terminal:** `cd server && npm run worker` *(requires `REDIS_URL` in `server/.env`)*.
- **Docker Compose:** The `worker` service starts automatically alongside `server`, `postgres`, and `redis`, sharing the `sweety_exports` volume at `/app/tmp/exports`.
