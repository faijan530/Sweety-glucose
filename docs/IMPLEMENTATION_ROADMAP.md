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
| **Phase 5** | Redis Report Caching | Completed | `ioredis` | No | Medium |
| **Phase 6** | BullMQ Background Jobs | Completed | `bullmq` | No | Medium |
| **Phase 7** | Doctor Role & Patient Authorization | Completed | None | Yes (`UserRole` enum + `DoctorPatient` link) | High |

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

## Phase 5 — Redis Report Caching *(Completed)*

### Goal
Cache `GET /api/reports/daily`, `GET /api/reports/month-to-date`, and `GET /api/reports/monthly` per authenticated `userId` and selected `date` in Redis with configurable TTLs (`60s`, `120s`, `300s`), user-scoped invalidation on reading mutations, and automatic PostgreSQL fallback when Redis is unavailable.

### Implemented Files
- **Backend:**
  - `server/package.json` — added `ioredis`
  - `server/src/config/env.js` & `.env.example` — added `REDIS_URL`, `CACHE_TTL_DAILY`, `CACHE_TTL_MTD`, `CACHE_TTL_MONTHLY`
  - `server/src/config/redis.js` — lazy `ioredis` singleton with offline-queue disabled and safe error logging
  - `server/src/services/cacheService.js` — `sweety:report:<type>:userId:<id>:date:<date>` keys, per-user tracking Set invalidation, and fail-open fallback
  - `server/src/services/reportService.js` — `withReportCache` wrapper on daily, month-to-date, and previous-month reports
  - `server/src/services/readingService.js` — calls `invalidateUserReportCache(userId)` after create, update, and delete
  - `server/src/server.js` — graceful Redis & Prisma disconnect on `SIGINT`/`SIGTERM`
  - `server/tests/cache.test.js` — tests cache hit/miss, TTL expiration (`60s`/`120s`/`300s`), invalidation after create/update/delete, multi-user isolation, and Redis outage fallback
- **Docs:**
  - `docs/REDIS_CACHING.md` — documents key format, TTLs, invalidation strategy, and fallback behavior

---

## Phase 6 — BullMQ Background Report Export *(Completed)*

### Goal
Generate Monthly Report CSV exports asynchronously using a separate BullMQ worker so API requests stay non-blocking, with authenticated status polling, private download authorization, retries with exponential backoff, and expired file cleanup.

### Implemented Files
- **Backend:**
  - `server/package.json` — added `bullmq` and `"worker": "node src/jobs/exportWorker.js"` script
  - `server/src/config/env.js`, `.env.example`, `.gitignore`, `server/.dockerignore` — export directory (`EXPORT_DIR`), TTL (`EXPORT_FILE_TTL_MS`), worker concurrency, and retry config
  - `server/src/validators/exportValidator.js` — Zod schemas for `month`, `jobId`, and worker payload
  - `server/src/jobs/exportQueue.js` — BullMQ `Queue` with `attempts: 3` and exponential backoff
  - `server/src/jobs/exportProcessor.js` — CSV generation (injection-safe), unique filenames, and expired-file cleanup
  - `server/src/jobs/exportWorker.js` — standalone worker process separate from Express `server.js`
  - `server/src/services/exportService.js`, `exportController.js`, `exportRoutes.js`, `app.js`, `server.js` — `POST /api/exports/monthly` (`202`), `GET /api/exports/:jobId/status`, `GET /api/exports/:jobId/download`
  - `docker-compose.yml` — added `worker` service sharing `sweety_exports` volume with `server`
  - `server/tests/exports.test.js` — BullMQ integration tests against isolated Redis covering job creation, deduplication, worker completion, retries/failure, ownership (`403`), download, and expired file cleanup
- **Frontend:**
  - `client/src/services/report.service.js` — added `requestMonthlyExport`, `fetchExportStatus`, `downloadExportCsv`
  - `client/src/components/reports/MonthlyExportCard.jsx` & `client/src/pages/Reports.jsx` — monthly CSV export trigger, status polling, and authenticated download button
  - `client/src/tests/Reports.test.jsx` — tested CSV export request, status polling, and download
- **Docs:**
  - `docs/BULLMQ_EXPORTS.md` — documents queue, worker, API flow, and security controls

---

## Phase 7 — Doctor Role & Patient Authorization *(Completed)*

### Goal
Introduce role-based access control (`PATIENT` default, `DOCTOR`), explicit doctor-patient consent workflow (`PENDING` -> `APPROVED` / `REVOKED`), and read-only patient monitoring while keeping public registration strictly `PATIENT` and protecting all private patient mutations.

### Implemented Files
- **Database (`server/prisma/`):**
  - `server/prisma/schema.prisma` — added `UserRole`, `RelationshipStatus`, `User.role` (default `PATIENT`), and `DoctorPatient` (`@@unique([doctorId, patientId])`, status indexes, cascade FKs)
  - `server/prisma/migrations/20261212072853_add_doctor_role_and_relationships/migration.sql` — non-destructive role column default (`PATIENT`), `DoctorPatient` table, indexes, FKs, and `CHECK ("doctorId" <> "patientId")`
- **Backend:**
  - `server/src/middleware/authMiddleware.js` & `roleMiddleware.js` — loads live `req.user.role` and enforces `requireRole(...)`
  - `server/src/services/authService.js` — forces `role: 'PATIENT'` on public signup and includes `role` in JWT & auth responses
  - `server/src/routes/readingRoutes.js`, `reportRoutes.js`, `exportRoutes.js` — restricted to `PATIENT` via `requireRole('PATIENT')`
  - `server/src/validators/doctorValidator.js`, `server/src/services/doctorService.js`, `doctorController.js`, `patientController.js`, `doctorRoutes.js`, `patientRoutes.js`, `app.js` — `/api/doctor/*` and `/api/patient/*` consent, revocation, and read-only report/reading endpoints
  - `server/src/scripts/promoteToDoctor.js` & `server/package.json` (`promote:doctor`) — safe CLI script with confirmation to promote an account to `DOCTOR`
  - `server/tests/doctor.test.js` — RBAC, consent workflow, revocation, IDOR, and self-assignment tests
- **Frontend:**
  - `client/src/services/doctor.service.js`, `client/src/routes/ProtectedRoute.jsx`, `Navbar.jsx`, `Login.jsx`, `Register.jsx`, `App.jsx` — role-aware navigation & guards
  - `client/src/components/patient/DoctorAccessPanel.jsx` & `Dashboard.jsx` — patient request approval/rejection and access revocation UI
  - `client/src/components/readings/ReadingList.jsx` & `ReadingItem.jsx` (`readOnly`), `DoctorDashboard.jsx`, `DoctorPatientDetail.jsx` — doctor access requests, approved patient list, and read-only patient readings/reports
  - `client/src/tests/DoctorRbac.test.jsx` & `Dashboard.test.jsx` — role routing, consent panel, and doctor portal UI tests
- **Docs:**
  - `docs/DOCTOR_RBAC.md` & `README.md` — user roles, authorization matrix, consent workflow, API overview, and ER diagram

---

## Final Verification Phase *(Completed)*

- Verified backend Jest integration suite (`6/6` suites, `39/39` tests), frontend Vitest + RTL suite (`8/8` files, `32/32` tests), and Vite production build (`747` modules).
- Verified PostgreSQL schema, `2` applied migrations (`34` readings and existing user rows preserved), constraints, and indexes.
- Rebuilt and verified all `5` Docker Compose services (`postgres`, `redis`, `server`, `worker`, `client`), live Nginx `/api` proxy, Redis cache miss/hit latency, BullMQ worker CSV export, and container restart persistence.
- Created final verification documentation: `docs/PROJECT_ARCHITECTURE.md`, `docs/API_DOCUMENTATION.md`, `docs/DATABASE_DESIGN.md`, `docs/SECURITY.md`, `docs/TESTING_REPORT.md`, and updated `docs/DOCKER_SETUP.md`.
