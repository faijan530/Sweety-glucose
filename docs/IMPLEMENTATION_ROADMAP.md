# Sweety – Enhancement Implementation Roadmap

This roadmap sequences the **7 planned enhancements** incrementally so each phase keeps the existing MVC + Service architecture intact, maintains backward compatibility where needed, and passes verification before the next phase begins.

---

## Phase Ordering Overview

| Phase | Enhancement | Status | New Dependencies | DB Migration? | Risk Level |
|---|---|---|---|---|---|
| **Phase 1** | Pagination (`GET /api/readings`) | Completed | None | No | Low |
| **Phase 2** | Frontend Tests (Vitest + RTL) | Completed | `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom` | No | Low |
| **Phase 3** | Recharts Visualizations | Completed | `recharts` | No | Low–Medium |
| **Phase 4** | Docker Compose | Completed | None (Docker engine on host) | No | Low |
| **Phase 5** | Redis Report Caching | Pending | `redis` (or `ioredis`) | No | Medium |
| **Phase 6** | BullMQ Background Jobs | Pending | `bullmq` (+ `ioredis`) | No | Medium |
| **Phase 7** | Doctor Role & Patient Authorization | Pending | None | Yes (`UserRole` enum + `DoctorPatient` link) | High |

---

## Phase 1 — Pagination on `GET /api/readings` *(Completed)*

### Goal
Add validated pagination (`?page=1&limit=20`) to `GET /api/readings` and render clean page navigation in the UI without breaking existing filter support (`date`, `from`, `to`, `timeSlot`).

### Implemented Files
- **Backend:**
  - `server/src/validators/readingValidator.js` — added `page` (positive int, default `1`) and `limit` (positive int `1..100`, default `20`) to `listReadingsQuerySchema`
  - `server/src/services/readingService.js` — runs `Promise.all([findMany({ skip, take, orderBy: [{ readingDate: 'desc' }, { timeSlot: 'asc' }] }), count({ where })])`; returns `{ readings, pagination: { currentPage, limit, totalItems, totalPages, hasNextPage, hasPreviousPage } }`
  - `server/src/controllers/readingController.js` — returns `{ success: true, data: { readings, pagination } }`
  - `server/tests/readings.test.js` — added 6 integration tests covering default pagination, custom page/limit, max limit 100 (`101` rejected), invalid page/limit, date filter + pagination + user ownership, and empty results
- **Frontend:**
  - `client/src/services/reading.service.js` — returns `{ readings, pagination }`
  - `client/src/components/common/Pagination.jsx` — Previous/Next controls, current page & total pages indicator, total count
  - `client/src/components/readings/ReadingList.jsx` — renders `Pagination` below mobile cards & desktop table
  - `client/src/pages/Readings.jsx` — tracks `page` state (resets to `1` on date filter change or new entry, steps back cleanly if last item on `page > 1` is deleted)
- **Dependencies:** None.
- **Risks & Compatibility:**
  - Sorting by `timeSlot` in JS after DB `take/skip` would scramble cross-day boundaries if `orderBy` only sorts `readingDate`. Fix: sort deterministically in PostgreSQL (`orderBy: [{ readingDate: 'desc' }, { timeSlot: 'asc' }]` or `createdAt`) because PostgreSQL `TimeSlot` enum order matches `MORNING_FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`!
  - Existing Jest tests checking `res.body.data.readings` stay compatible as long as `data.readings` remains an array alongside `data.pagination`.

---

## Phase 2 — Frontend Tests (Vitest + React Testing Library) *(Completed)*

### Goal
Establish fast component and form-validation tests for `ReadingForm`, `Pagination`, and `Readings` page interactions using Vitest and React Testing Library.

### Implemented Files
- **Frontend:**
  - `client/package.json` — added `"test": "vitest run"` and `"test:watch": "vitest"` plus React 19-compatible Vitest & RTL devDependencies
  - `client/vite.config.js` — configured `test` (`environment: 'jsdom'`, `globals: true`, `setupFiles: './src/tests/setup.js'`, `server.deps.inline: ['@testing-library/jest-dom']`)
  - `client/src/tests/setup.js` — configured `@testing-library/jest-dom/vitest` and RTL `cleanup()`
  - `client/src/tests/ReadingForm.test.jsx` — 6 tests covering required validation, range (`40–600`) & whole-number checks, future-date rejection, create submit & reset, edit prefill/update/cancel, and API error + submitting disabled state
  - `client/src/tests/Pagination.test.jsx` — 3 tests covering empty hiding, page indicator + Previous/Next callbacks, and boundary/disabled button states
  - `client/src/tests/Readings.test.jsx` — 2 tests covering paginated page navigation, date filter resetting page to `1` + empty state, and error alert rendering
- **Dependencies (`client` devDependencies):** `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`.
- **Risks & Compatibility:**
  - Project uses **React 19 (`^19.0.0`)** — install `@testing-library/react@^16.2.0` (which supports React 19) and a `vitest` version compatible with Vite `^6.2.2` (`vitest@^3.0.0`).

---

## Phase 3 — Recharts Dashboard & Report Visualizations *(Completed)*

### Goal
Add responsive Daily Glucose Trend and Monthly Glucose Trend line charts to the Dashboard using Recharts without inventing missing slots/dates or introducing clinical/medical judgments.

### Implemented Files
- **Backend:**
  - `server/src/utils/dateUtils.js` — added `isValidMonthString`, `getMonthRange`, `getCurrentMonthString`
  - `server/src/validators/reportValidator.js` — added `monthlyTrendQuerySchema` validating `?month=YYYY-MM`
  - `server/src/services/reportService.js` — added `getMonthlyTrendReport` using Prisma `groupBy` on `readingDate` (`_avg.value`, `_count._all`) scoped to `userId`
  - `server/src/controllers/reportController.js` & `server/src/routes/reportRoutes.js` — exposed protected `GET /api/reports/monthly-trend`
  - `server/tests/reports.test.js` — verified auth, validation, daily average aggregation, user isolation, and empty months
- **Frontend:**
  - `client/package.json` — added `recharts`
  - `client/src/services/report.service.js` — added `fetchMonthlyTrend`
  - `client/src/utils/charts.js` — pure `transformDailyChartData` and `transformMonthlyChartData` helpers
  - `client/src/components/reports/DailyGlucoseChart.jsx` — Recharts daily line chart (`mg/dL`, available slots only, custom tooltip)
  - `client/src/components/reports/MonthlyGlucoseChart.jsx` — Recharts monthly average line chart (`mg/dL`, `<input type="month">`, no fake dates)
  - `client/src/pages/Dashboard.jsx` — integrated Daily and Monthly Trend charts alongside summary cards
  - `client/src/tests/Charts.test.jsx` & `client/src/tests/Dashboard.test.jsx` — 7 tests covering chart transformations, missing slots, empty/loading/error states, and date/month selection
- **Dependencies (`client`):** `recharts`.
- **Risks & Compatibility:**
  - **React 19 peer dependency warning:** Recharts `v2.x` historically declared `react: ^16 || ^17 || ^18` in peerDependencies (can fail `npm install` on strict peer resolution unless using `recharts@^2.15.0` or `recharts@^3.0.0` or `react-is` override). Verify clean `npm install` and `vite build` before adopting.
  - Ensure `ResponsiveContainer` sits inside an explicit-height container (`h-64` / `h-72`) so it renders properly on mobile and desktop.

---

## Phase 4 — Docker Compose (Local Full-Stack Containerization) *(Completed)*

### Goal
Provide a reproducible `docker-compose.yml` to run PostgreSQL (`5433:5432`), Redis (`6380:6379` / internal `6379`), backend (`server`), and frontend (`client`, Nginx `3000:80`) without modifying existing local PostgreSQL or `.env` files.

### Implemented Files
- `docker-compose.yml` — isolated `postgres` (`postgres:15-alpine`), `redis` (`redis:7-alpine`), `server`, and `client` services with named volumes (`sweety_pgdata`, `sweety_redisdata`) and health checks
- `server/Dockerfile` & `server/.dockerignore` — `node:20-slim` + `openssl`, `npm ci`, `npx prisma generate`, startup `npx prisma migrate deploy && node src/server.js`, `.env` excluded
- `client/Dockerfile`, `client/nginx.conf`, & `client/.dockerignore` — multi-stage Vite build served by `nginx:1.27-alpine`, proxying `/api/*` to `http://server:5000` with SPA fallback
- `.env.example` — added isolated Docker Compose placeholder variables
- `docs/DOCKER_SETUP.md` — setup, build, start, stop (without `-v`), and troubleshooting guide
- **Dependencies:** None in `package.json`.
- **Risks & Compatibility:**
  - `bcrypt` is a native addon — building inside `node:20-alpine` may require `python3 make g++` if no musl prebuilt binary exists, whereas `node:20-slim` (Debian glibc) supports prebuilt `bcrypt` binaries reliably without build tools. Prefer `node:20-slim`.
  - Keep `server/.env` and Docker service hostnames (`postgres` vs `localhost`) cleanly separated via Compose environment overrides.

---

## Phase 5 — Redis Report Caching

### Goal
Cache daily, month-to-date, and previous-month report results in Redis per `(userId, reportType, date)` and invalidate a user's cached reports whenever any reading for that user is created, updated, or deleted.

### Affected Files
- **Backend:**
  - `server/package.json` — add `ioredis` (or `redis`)
  - `server/src/config/env.js`, `.env.example` — add optional `REDIS_URL` (graceful fallback to uncached DB queries if Redis is disabled/unavailable in tests or local dev)
  - `server/src/config/redis.js` — Redis client singleton with safe connection/error handling
  - `server/src/services/reportService.js` — read-through cache with TTL (e.g., 300s) keyed by `reports:${userId}:...`
  - `server/src/services/readingService.js` — invalidate `reports:${userId}:*` (using `SCAN` / version-key bump rather than `KEYS`!) after `createReading`, `updateReading`, `deleteReading`
  - `server/tests/reports.test.js` — verify cache hit/miss & invalidation on reading mutation (using mock or test Redis)
  - `docker-compose.yml` — add `redis` service (if Phase 4 completed)
- **Frontend:** None (transparent to API consumers).
- **Dependencies (`server`):** `ioredis` (also usable by BullMQ in Phase 6).
- **Risks & Compatibility:**
  - **Key invalidation pattern:** Avoid `redis.keys('reports:*')` in production (blocking O(N)). Use a per-user cache version key (`report_version:${userId}`) or `SCAN`; incrementing a user's version integer on any reading write makes invalidation O(1) and race-free!
  - **Graceful degradation:** If Redis goes down or `REDIS_URL` is unset, log warning and fall back to PostgreSQL so core features never fail.

---

## Phase 6 — BullMQ Background Jobs (Daily Reminder Log)

### Goal
Run a scheduled BullMQ job that checks users with fewer than 4 readings for the current day and logs a structured reminder notification (plus optional queue inspection/test coverage).

### Affected Files
- **Backend:**
  - `server/package.json` — add `bullmq` (shares `ioredis` from Phase 5)
  - `server/src/config/env.js`, `.env.example` — add `ENABLE_JOBS` / `REMINDER_CRON` config
  - `server/src/jobs/reminderQueue.js` — BullMQ `Queue` and repeatable scheduler setup
  - `server/src/jobs/reminderWorker.js` — worker querying users with `< 4` readings for today (`getTodayDateString()`) and logging reminders cleanly
  - `server/src/server.js` — initialize queue/worker on server startup (NOT in `app.js`, so Supertest suites don't spawn background Redis workers!) and handle graceful shutdown (`SIGINT`/`SIGTERM`)
  - `server/tests/` — unit tests for the reminder job handler logic (mocking queue or testing DB query helper directly)
- **Frontend:** None (unless an optional notification view is requested later).
- **Dependencies (`server`):** `bullmq` (requires `ioredis` + Redis `>= 5.0`).
- **Risks & Compatibility:**
  - **Supertest isolation:** Never start BullMQ workers inside `app.js`; only attach them in `server.js` (or a dedicated worker entrypoint) so Jest tests stay fast and deterministic.
  - **Prisma `@db.Date` query:** Group `GlucoseReading` by `userId` where `readingDate = parseUtcDate(getTodayDateString())` and compare against users (`count < 4`, including users with `0` readings).

---

## Phase 7 — Doctor Role & Patient Authorization

### Goal
Introduce role-based access control (`PATIENT` default, `DOCTOR`) and explicit doctor-patient assignment so doctors can view assigned patients' readings and reports while remaining blocked from unassigned patients and unauthorized mutations.

### Affected Files
- **Database (`server/prisma/`):**
  - `server/prisma/schema.prisma` — add `enum UserRole { PATIENT DOCTOR }`, `role UserRole @default(PATIENT)` on `User`, and `DoctorPatient` join table (`doctorId`, `patientId`, `@@unique([doctorId, patientId])`)
  - New Prisma migration (`npx prisma migrate dev --name add_doctor_role`)
  - `server/prisma/seed.js` — optionally seed a demo doctor assigned to `demo@sweety.app`
- **Backend:**
  - `server/src/middleware/authMiddleware.js` — include `role` on `req.user`, add `requireRole(...roles)` middleware
  - `server/src/services/authService.js` & `server/src/validators/authValidator.js` — return `role` in user responses (keep public registration strictly `PATIENT` by default so users cannot self-assign `DOCTOR`!)
  - `server/src/services/doctorService.js`, `server/src/controllers/doctorController.js`, `server/src/routes/doctorRoutes.js` — endpoints for listing assigned patients (`GET /api/doctor/patients`) and viewing an assigned patient's readings/reports (`GET /api/doctor/patients/:patientId/readings`, `GET /api/doctor/patients/:patientId/reports/*`), verifying active `DoctorPatient` assignment (`403` if unassigned)
  - `server/src/app.js` — mount `/api/doctor`
  - `server/tests/doctor.test.js` — test RBAC (`PATIENT` blocked from `/api/doctor/*` → `403`), assigned patient access (`200`), unassigned patient access (`403`), and preventing doctors from mutating patient readings
- **Frontend:**
  - `client/src/context/AuthContext.jsx` — store `user.role`
  - `client/src/routes/ProtectedRoute.jsx` — support optional `allowedRoles` prop
  - `client/src/components/layout/Navbar.jsx` — show role-appropriate navigation links (`Doctor Portal` when `user.role === 'DOCTOR'`)
  - `client/src/services/doctor.service.js` — API client for doctor endpoints
  - `client/src/pages/DoctorDashboard.jsx` (and/or read-only patient report view) — patient selector + read-only daily/MTD/monthly reports
  - `client/src/App.jsx` — route `/doctor` protected by `allowedRoles={['DOCTOR']}`
- **Dependencies:** None.
- **Risks & Compatibility:**
  - **Privilege escalation risk:** Never allow `role: 'DOCTOR'` to be chosen freely on `POST /api/auth/register` without an explicit admin/invite mechanism; default all public registrations to `PATIENT` and provision doctor accounts via seed/admin flow.
  - **Cache key isolation (Phase 5 interaction):** Caching reports keyed by target `patientId` ensures doctor views reuse or respect the patient's `report_version:${patientId}`.
  - **Backward compatibility:** Existing `User` rows safely receive `role = 'PATIENT'` via `@default(PATIENT)` in the migration without breaking existing patients or tests.
