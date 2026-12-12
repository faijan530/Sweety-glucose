# Sweety – Final Verification & Testing Report

This report records the **directly observed** results from verifying Sweety across backend tests, frontend tests, production build, PostgreSQL schema/constraints, Docker Compose runtime, security controls, and report caching/background job execution.

---

## 1. Automated Test Results

### Backend Integration Tests (`server/`: `npx jest --runInBand`)
- **Result:** **PASS** (`6 passed, 6 total` suites; `39 passed, 39 total` tests; `Time: 19.932 s`; `JEST_EXIT=0`).
- **Suites Verified:**
  - `tests/auth.test.js` (`6/6`): registration, duplicate email (`409`), login, bad password (`401`), unauthenticated `/api/auth/me` (`401`), authenticated `/api/auth/me` (`200`).
  - `tests/readings.test.js` (`13/13`): auth guard (`401`), creation, range (`40–600`) & integer validation, future-date rejection, concurrent duplicate-slot rejection (`409`), cross-user isolation (`403`), collision-safe updates, deletes, pagination defaults/bounds (`limit <= 100`), invalid page/limit rejection, and date filter + pagination.
  - `tests/reports.test.js` (`6/6`): unauthenticated guard (`401`), daily 1-decimal average & slot ordering, month-to-date, previous-month (normal, leap year, year rollover), empty states, and monthly-trend daily averages.
  - `tests/cache.test.js` (`4/4`): cache miss/hit for daily (`60s`), MTD (`120s`), and monthly (`300s`) reports, TTL expiry re-query, invalidation on create/update/delete, multi-user key isolation, and PostgreSQL fallback on Redis errors.
  - `tests/exports.test.js` (`4/4`): unauthenticated/invalid-month rejection, BullMQ enqueue (`202`), active job deduplication, CSV processing & download, cross-user `403`, retry/backoff failure handling, and expired file cleanup (`410`).
  - `tests/doctor.test.js` (`6/6`): public signup forcing `PATIENT` even when `role: 'DOCTOR'` is sent, mutual `403` isolation between `PATIENT` and `DOCTOR` routes, DB + API self-assignment prevention, pending/unrelated/revoked `403` blocking, approval/rejection workflow, and read-only patient monitoring.

### Frontend Tests & Build (`client/`: `npm test` & `npm run build`)
- **Vitest + React Testing Library (`npm test`):** **PASS** (`8 passed (8)` test files; `32 passed (32)` tests; `Duration: 23.75 s`; `VITEST_EXIT=0`).
  - Covers `Auth.test.jsx` (`4`), `ReadingForm.test.jsx` (`7`), `Readings.test.jsx` (`3`), `Pagination.test.jsx` (`3`), `Charts.test.jsx` (`5`), `Dashboard.test.jsx` (`2`), `Reports.test.jsx` (`4`), and `DoctorRbac.test.jsx` (`4`).
- **Production Vite Build (`npm run build`):** **PASS** (`747 modules transformed`, built in `14.22 s`, `BUILD_EXIT=0`).
  - *Note:* Production bundle emits a Vite informational warning that main JS chunk (`825.51 kB`) exceeds `500 kB` (Recharts + React bundle).

---

## 2. Database Verification (`Sweety` PostgreSQL via Prisma)
- **Migration Status:** **PASS** (`2 migrations found`, `Database schema is up to date!`).
- **Existing Data Preservation:** **PASS** (local DB verified intact with `5` users `[4 PATIENT, 1 DOCTOR]`, `34` glucose readings, and `2` relationships — no `migrate reset` used).
- **Verified Constraints & Indexes (`pg_constraint` / `pg_indexes`):**
  - Unique constraints: `User_email_key`, `GlucoseReading_userId_readingDate_timeSlot_key`, `DoctorPatient_doctorId_patientId_key`.
  - Foreign keys: `GlucoseReading_userId_fkey`, `DoctorPatient_doctorId_fkey`, `DoctorPatient_patientId_fkey`.
  - Check constraint: `DoctorPatient_doctor_not_patient_check` (`"doctorId" <> "patientId"`).
  - Indexes: `GlucoseReading_userId_readingDate_idx`, `DoctorPatient_doctorId_status_idx`, `DoctorPatient_patientId_status_idx`.

---

## 3. Infrastructure & Runtime Verification (Docker Compose)
- **Image Build & Stack Startup (`docker compose --env-file .env.docker.local up -d --build`):** **PASS** (`COMPOSE_UP_EXIT=0`).
  - `sweety-postgres-1` (`postgres:15-alpine`, port `5433->5432`): `healthy` (`pg_isready` accepting connections).
  - `sweety-redis-1` (`redis:7-alpine`, port `6380->6379`): `healthy` (`redis-cli ping` -> `PONG`).
  - `sweety-server-1` (`sweety-server`, port `5050->5000`): `healthy`.
  - `sweety-worker-1` (`sweety-worker`): running (`[ExportWorker] Listening on queue "monthly-report-export" (concurrency=2)`).
  - `sweety-client-1` (`sweety-client`, Nginx port `3000->80`): running (`GET http://localhost:3000/` -> `200`, `GET http://localhost:3000/api/health` -> `200`).
- **End-to-End Through Nginx Proxy:** **PASS**
  - Registered patient (`201`), created reading (`201`), verified daily report cache timing (first request miss `65.61 ms`, second request hit `18.76 ms`), queued CSV export (`202`) processed by `worker` to `completed` and downloaded (`200`, CSV verified), then restarted `postgres` + `server` and verified login (`200`) + reading persistence (`1` reading, `108 mg/dL`), followed by test row cleanup (`DOCKER_CLEANUP { count: 1 }`).

---

## 4. Security, Performance & Coverage Boundaries

### Security Verification — **PASS**
- Public `/api/auth/register` ignores client `role` and assigns `PATIENT`.
- Role guards isolate `/api/doctor/*` (`DOCTOR` only) from `/api/readings`, `/api/reports`, `/api/exports`, and `/api/patient/*` (`PATIENT` only).
- `DoctorPatient` approval is checked on every doctor patient-data route; `PENDING`, `REVOKED`, and unrelated targets return `403`.
- Cache keys include `userId`; exports check job ownership (`403`), avoid path leakage, guard path traversal, and expire files (`410`).
- `git ls-files` confirms only `.env.example` and `client/.env.example` are tracked (`.env` files ignored).

### Performance Observations
- **Measured:** Docker end-to-end daily report latency dropped from `65.61 ms` (PostgreSQL miss) to `18.76 ms` (Redis hit). Pagination executes PostgreSQL `skip`/`take` + `count` via `Promise.all` rather than loading full tables into Node.js. Monthly trend uses Prisma `groupBy` at the DB layer.
- **Note / Limitation (`NOT TESTED` under load):** Cache hit/miss improvement for `getMonthlyTrendReport` was not enabled because `monthly-trend` intentionally queries Prisma `groupBy` directly (no Redis cache wrapper), and high-concurrency stress benchmarking was **NOT TESTED**.

### Items Marked `NOT TESTED` / Remaining Manual Checks
- **Interactive Chromium visual click-through on live Docker/Render URLs:** Automated Vitest + RTL (`jsdom`) and live HTTP API/Nginx E2E checks all **PASSED**, while interactive desktop/mobile browser click-through after the latest `DoctorPatientDetail.jsx` layout update was **NOT TESTED** by an automated headless browser.
- **Render Production Redeploy:** Not yet pushed/deployed to Render — local Git repo must be committed/pushed and Render `DATABASE_URL` migrations (`npx prisma migrate deploy`) will apply automatically on deploy; note that BullMQ CSV exports require a managed Redis instance + background worker service on Render (whereas `/api/reports/*` work normally without Redis via PostgreSQL fallback).
