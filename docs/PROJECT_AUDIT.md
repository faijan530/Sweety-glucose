# Sweety – Project Audit Report

**Audit Date:** 2026-12-12  
**Audit Scope:** Full inspection of `client/`, `server/`, Prisma schema & migrations, API contracts, auth/authorization, tests, dependencies, and date/timezone handling.  
**Source Code Modified During Audit:** None (read-only audit).

---

## 1. Existing Folder Structure

```text
sweety/
├── .env.example
├── .gitignore
├── README.md
├── client/
│   ├── .env                          # Local gitignored Vite env
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       ├── components/
│       │   ├── common/
│       │   │   ├── Button.jsx
│       │   │   ├── ErrorMessage.jsx
│       │   │   ├── Input.jsx
│       │   │   └── Loader.jsx
│       │   ├── layout/
│       │   │   ├── DashboardLayout.jsx
│       │   │   └── Navbar.jsx
│       │   ├── readings/
│       │   │   ├── ReadingForm.jsx
│       │   │   ├── ReadingItem.jsx
│       │   │   └── ReadingList.jsx
│       │   └── reports/
│       │       ├── DailyReadingList.jsx
│       │       └── ReportSummary.jsx
│       ├── context/
│       │   └── AuthContext.jsx
│       ├── hooks/
│       │   └── useAuth.js
│       ├── pages/
│       │   ├── Dashboard.jsx
│       │   ├── Login.jsx
│       │   ├── Readings.jsx
│       │   ├── Register.jsx
│       │   └── Reports.jsx
│       ├── routes/
│       │   └── ProtectedRoute.jsx
│       ├── services/
│       │   ├── api.js
│       │   ├── auth.service.js
│       │   ├── reading.service.js
│       │   └── report.service.js
│       └── utils/
│           ├── date.js
│           └── validation.js
└── server/
    ├── .env                          # Local gitignored server env
    ├── jest.config.js
    ├── package.json
    ├── package-lock.json
    ├── prisma/
    │   ├── schema.prisma
    │   ├── seed.js
    │   └── migrations/
    │       ├── migration_lock.toml
    │       └── 20261211161241_init/
    │           └── migration.sql
    ├── src/
    │   ├── app.js
    │   ├── server.js
    │   ├── config/
    │   │   ├── env.js
    │   │   └── prisma.js
    │   ├── controllers/
    │   │   ├── authController.js
    │   │   ├── readingController.js
    │   │   └── reportController.js
    │   ├── middleware/
    │   │   ├── authMiddleware.js
    │   │   ├── errorMiddleware.js
    │   │   └── validateMiddleware.js
    │   ├── routes/
    │   │   ├── authRoutes.js
    │   │   ├── readingRoutes.js
    │   │   └── reportRoutes.js
    │   ├── services/
    │   │   ├── authService.js
    │   │   ├── readingService.js
    │   │   └── reportService.js
    │   ├── utils/
    │   │   ├── AppError.js
    │   │   ├── dateUtils.js
    │   │   └── jwt.js
    │   └── validators/
    │       ├── authValidator.js
    │       ├── readingValidator.js
    │       └── reportValidator.js
    └── tests/
        ├── auth.test.js
        ├── readings.test.js
        ├── reports.test.js
        ├── setupEnv.js
        └── helpers/
            └── testDb.js
```

---

## 2. Dependencies & Versions

### Frontend (`client/package.json`)
| Package | Version | Purpose |
|---|---|---|
| `react` | `^19.0.0` | UI framework |
| `react-dom` | `^19.0.0` | DOM renderer |
| `react-router-dom` | `^7.4.0` | Client-side routing |
| `axios` | `^1.8.4` | HTTP client & interceptors |
| `vite` *(dev)* | `^6.2.2` | Dev server & bundler |
| `@vitejs/plugin-react` *(dev)* | `^4.3.4` | React Fast Refresh / JSX transform |
| `tailwindcss` *(dev)* | `^4.0.15` | Utility CSS |
| `@tailwindcss/vite` *(dev)* | `^4.0.15` | Vite Tailwind integration |

### Backend (`server/package.json`)
| Package | Version | Purpose |
|---|---|---|
| `express` | `^4.21.2` | HTTP framework |
| `@prisma/client` | `^6.6.0` | PostgreSQL ORM client |
| `bcrypt` | `^6.0.0` | Password hashing |
| `jsonwebtoken` | `^9.0.3` | JWT signing & verification |
| `zod` | `^4.6.7` | Request body/query/params validation |
| `cors` | `^2.8.5` | Cross-origin resource sharing |
| `helmet` | `^8.1.0` | Security headers |
| `dotenv` | `^16.4.7` | Environment variable loading |
| `prisma` *(dev)* | `^6.6.0` | Schema validation & migrations |
| `jest` *(dev)* | `^30.5.2` | Test runner (`--runInBand`) |
| `supertest` *(dev)* | `^7.3.2` | HTTP integration assertions |

---

## 3. Database Models & Migration History

### Migration History (`server/prisma/migrations/`)
- `20261211161241_init`: Creates `TimeSlot` enum, `User` table, `GlucoseReading` table, unique index on `User(email)`, index on `GlucoseReading(userId, readingDate)`, composite unique index on `GlucoseReading(userId, readingDate, timeSlot)`, and cascade foreign key `GlucoseReading.userId -> User.id`.

### Schema (`server/prisma/schema.prisma`)
- **`TimeSlot` enum:** `MORNING_FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`
- **`User` model:**
  - `id` (`String @id @default(uuid())`)
  - `name` (`String`)
  - `email` (`String @unique`)
  - `passwordHash` (`String`)
  - `readings` (`GlucoseReading[]`)
  - `createdAt`, `updatedAt`
- **`GlucoseReading` model:**
  - `id` (`String @id @default(uuid())`)
  - `userId` (`String`, FK to `User.id`, `onDelete: Cascade`)
  - `readingDate` (`DateTime @db.Date`)
  - `timeSlot` (`TimeSlot`)
  - `value` (`Int`)
  - `createdAt`, `updatedAt`
  - `@@unique([userId, readingDate, timeSlot])`
  - `@@index([userId, readingDate])`

---

## 4. Existing API Inventory & Frontend Integration

| Method | Endpoint | Auth | Backend Handler | Frontend Caller |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | `app.js` inline handler | N/A (health check) |
| `POST` | `/api/auth/register` | Public | `authController.register` | `auth.service.js` → `AuthContext.jsx` → `Register.jsx` |
| `POST` | `/api/auth/login` | Public | `authController.login` | `auth.service.js` → `AuthContext.jsx` → `Login.jsx` |
| `GET` | `/api/auth/me` | Protected | `authController.getMe` | `auth.service.js` → `AuthContext.jsx` |
| `POST` | `/api/readings` | Protected | `readingController.createReading` | `reading.service.js` → `Readings.jsx` (`ReadingForm.jsx`) |
| `GET` | `/api/readings` | Protected | `readingController.listReadings` | `reading.service.js` → `Readings.jsx` (`ReadingList.jsx`) |
| `GET` | `/api/readings/:id` | Protected | `readingController.getReadingById` | `reading.service.js` → `Readings.jsx` (on Edit click) |
| `PUT` | `/api/readings/:id` | Protected | `readingController.updateReading` | `reading.service.js` → `Readings.jsx` (`ReadingForm.jsx`) |
| `DELETE` | `/api/readings/:id` | Protected | `readingController.deleteReading` | `reading.service.js` → `Readings.jsx` (`ReadingItem.jsx`) |
| `GET` | `/api/reports/daily?date=` | Protected | `reportController.getDailyReport` | `report.service.js` → `Dashboard.jsx`, `Reports.jsx` |
| `GET` | `/api/reports/month-to-date?date=` | Protected | `reportController.getMonthToDateReport` | `report.service.js` → `Reports.jsx` |
| `GET` | `/api/reports/monthly?date=` | Protected | `reportController.getPreviousMonthReport` | `report.service.js` → `Reports.jsx` |

---

## 5. Authentication, Authorization & Date/Timezone Verification

- **Authentication:** `authMiddleware.js` verifies `Authorization: Bearer <token>` via `jsonwebtoken`, queries `User` with safe projection (`id`, `name`, `email`, `createdAt` — never `passwordHash`), and rejects missing/invalid/expired tokens with `401`. Frontend `api.js` attaches the token on requests and triggers `logout()` on non-auth `401` responses.
- **Authorization:** All reading queries filter by `req.user.id`. `findOwnedReading` in `readingService.js` enforces ownership inside `prisma.$transaction(...)` for updates/deletes (`404` if missing, `403` if owned by another user).
- **Date & Timezone Handling:**
  - `readingDate` is stored as PostgreSQL `@db.Date` via `parseUtcDate()` (`Date.UTC(y, m - 1, d)`), eliminating clock-time drift across timezones.
  - `isFutureDate()` compares `YYYY-MM-DD` strings against `getTodayDateString(env.appTimezone)` (`APP_TIMEZONE` defaults to `UTC`).
  - Frontend `getTodayDateString()` in `client/src/utils/date.js` reads `VITE_APP_TIMEZONE` (default `UTC`), keeping client and server aligned.
  - Previous calendar month boundaries in `getPreviousMonthRange()` use `Date.UTC(prevYear, prevMonth - 1, 1)` and `Date.UTC(prevYear, prevMonth, 0)`, handling leap years (e.g., Feb 29) and January → December rollovers without off-by-one errors.

---

## 6. Existing Test Inventory & Build Results

### Backend Integration Tests (`cd server && npx jest --runInBand`)
- **Result:** **PASS** — `3 passed, 3 total` suites, `18 passed, 18 total` tests (`4.89s`, `JEST_EXIT=0`).
  1. `server/tests/auth.test.js` (6 tests): registration without `passwordHash` leak, case-insensitive duplicate email rejection (`409`), valid login, wrong password (`401`), unauthenticated `/api/auth/me` (`401`), authenticated `/api/auth/me` (`200`).
  2. `server/tests/readings.test.js` (7 tests): unauthenticated rejection (`401`), valid reading creation (`201`), out-of-range/float value rejection (`400`), future date rejection (`400`), concurrent duplicate slot protection (`201`/`409`), cross-user `GET`/`PUT`/`DELETE` isolation (`403`), collision-safe update (`409`/`200`) and delete (`200`/`404`).
  3. `server/tests/reports.test.js` (5 tests): unauthenticated rejection (`401`), daily summary + meal-slot ordering + user isolation, month-to-date boundary checks, previous-month normal/year-rollover/leap-year boundaries, graceful empty report responses.

### Frontend Build (`cd client && npm run build`)
- **Result:** **PASS** — `125 modules transformed`, `dist/` built cleanly in `2.02s`.

---

## 7. Incomplete Functionality, Technical Debt & Optional Features Status

### Optional Enhancements Checklist (All Currently Absent)
| Enhancement | Status | Notes |
|---|---|---|
| Pagination (`GET /api/readings?page=1&limit=20`) | Not implemented | `listReadings` returns all matching rows |
| Recharts dashboard visualizations | Not implemented | No charting library installed |
| Frontend tests (Vitest + RTL) | Not implemented | No frontend test runner configured |
| Docker Compose | Not implemented | No `Dockerfile` or `docker-compose.yml` |
| Redis caching | Not implemented | Report queries always hit PostgreSQL directly |
| BullMQ background jobs | Not implemented | No queue/worker infrastructure |
| Doctor role & patient authorization | Not implemented | All users are single-role patients |

### Technical Debt & Observations
1. **Unpaginated `GET /api/readings`:** Works for small personal logs, but payload and DOM table size will grow linearly over months.
2. **Non-JSON response guard in `client/src/services/api.js`:** Axios response handling assumes JSON; if a static host rewrites an unknown `/api` path to `index.html`, callers receive `undefined` on `response.data.data`. (Non-blocking when `VITE_API_URL` is configured, worth hardening later.)
3. **Prisma 6 `package.json#prisma` seed deprecation warning:** Prisma logs a deprecation notice for `"prisma": { "seed": ... }` in `server/package.json` ahead of Prisma 7; completely functional on Prisma `6.19.3`.
4. **React 19 peer dependency compatibility:** `client` runs `react@^19.0.0`, which requires choosing React 19-compatible versions for `recharts` and `@testing-library/react`.

---

## 8. Overall Audit Status & Recommendation

- **Audit Status:** **PASS**
  - Core architecture (MVC + Service), database constraints, security boundaries, date/timezone calculations, frontend integration, production build, and all 18 backend integration tests are clean and passing.
- **Recommended Next Implementation Phase:** **Phase 1 — Pagination (`GET /api/readings?page=&limit=`)**
  - Lowest risk, zero new dependencies, immediately improves scalability on `GET /api/readings` and `Readings.jsx`, and establishes clean query metadata before adding charts or caching.
