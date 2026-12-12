# Sweety – Project Architecture

## 1. System Overview

**Sweety** is a full-stack blood glucose tracking and care-coordination application built with a strict separation between the React + Vite SPA (`client/`), the Express MVC + Service API (`server/`), PostgreSQL (`prisma`), Redis caching, and a standalone BullMQ background export worker.

---

## 2. High-Level Architecture

```mermaid
flowchart LR
    Browser["Browser (React + Vite SPA)"] -->|"/api/* (Vite dev proxy / Nginx prod proxy)"| API["Express API (server/src/app.js)"]
    API -->|"Prisma ORM"| PG[("PostgreSQL 15+")]
    API -->|"ioredis (report cache + invalidation)"| Redis[("Redis 7+")]
    API -->|"BullMQ Queue.add"| Redis
    Worker["BullMQ Worker (server/src/jobs/exportWorker.js)"] -->|"Poll / process jobs"| Redis
    Worker -->|"Query user readings"| PG
    Worker -->|"Write CSV"| Exports[("Shared Export Dir (/tmp/exports)")]
    API -->|"Stream owned CSV"| Exports
```

---

## 3. Monorepo Structure

```text
Sweety/
  client/
    src/
      components/
        common/       # Button, ErrorMessage, Input, Loader, Pagination
        layout/       # Navbar, DashboardLayout
        patient/      # DoctorAccessPanel (approve / reject / revoke)
        readings/     # ReadingForm, ReadingList, ReadingItem (readOnly support)
        reports/      # ReportSummary, DailyReadingList, DailyGlucoseChart, MonthlyGlucoseChart, MonthlyExportCard
      context/        # AuthContext (session restore via /api/auth/me)
      hooks/          # useAuth
      pages/          # Login, Register, Dashboard, Readings, Reports, DoctorDashboard, DoctorPatientDetail
      routes/         # ProtectedRoute (auth + allowedRoles)
      services/       # api.js, auth.service.js, reading.service.js, report.service.js, doctor.service.js
      tests/          # Vitest + React Testing Library suites (8 files)
      utils/          # charts.js, date.js, validation.js
  server/
    prisma/
      migrations/     # Versioned PostgreSQL migrations (init + add_doctor_role_and_relationships)
      schema.prisma   # Models & enums
      seed.js         # Idempotent demo patient + sample readings
    src/
      config/         # env.js, prisma.js, redis.js
      controllers/    # authController, readingController, reportController, exportController, doctorController, patientController
      jobs/           # exportQueue.js, exportProcessor.js, exportWorker.js
      middleware/     # authMiddleware.js, roleMiddleware.js, validateMiddleware.js, errorMiddleware.js
      routes/         # authRoutes, readingRoutes, reportRoutes, exportRoutes, doctorRoutes, patientRoutes
      scripts/        # promoteToDoctor.js (CLI doctor provisioning)
      services/       # authService, readingService, reportService, cacheService, exportService, doctorService
      utils/          # AppError.js, jwt.js, dateUtils.js
      validators/     # authValidator, readingValidator, reportValidator, exportValidator, doctorValidator
      app.js          # Express app definition
      server.js       # HTTP listener + graceful shutdown
    tests/            # Jest + Supertest integration suites (6 files)
  docs/               # Architecture, API, Database, Security, Docker, RBAC, Cache, Queue, Testing reports
  docker-compose.yml  # 5-service stack: postgres, redis, server, worker, client
```

---

## 4. Request Lifecycle (Backend MVC + Service)

1. **Routing (`routes/*.js`):** Applies `authenticate`, `requireRole(...)`, and Zod `validate(...)` middleware before invoking controllers.
2. **Controllers (`controllers/*.js`):** Extract `req.user.id`, `req.params`, `req.query`, and `req.body`; call service functions; return normalized `{ success: true, data }` JSON responses.
3. **Services (`services/*.js`):** Encapsulate business rules, Prisma queries/transactions, Redis read-through caching/invalidation, BullMQ enqueueing, and relationship checks.
4. **Centralized Error Handling (`middleware/errorMiddleware.js`):** Converts `AppError`, Prisma `P2002` conflicts (`409`), and JWT errors (`401`) into uniform `{ success: false, message }` JSON responses without leaking stack traces in production.

---

## 5. Key Cross-Cutting Design Decisions

- **UTC Calendar Date Storage:** All reading dates use PostgreSQL `@db.Date` (`YYYY-MM-DD`) and `APP_TIMEZONE` (`UTC` default) so day and month report boundaries never drift across client timezones.
- **Fail-Open Redis Caching:** Report endpoints read/write per-user Redis keys (`sweety:report:<type>:userId:<id>:date:<date>`), track keys in a per-user Redis Set for fast invalidation on mutations, and automatically fall back to PostgreSQL when Redis is down or unconfigured.
- **Separated Worker Process:** CSV generation runs outside Express in `src/jobs/exportWorker.js` (`npm run worker`), sharing `/app/tmp/exports` via Docker volume `sweety_exports` in containerized deployments.
- **Role-Aware Frontend Routing:** `ProtectedRoute` inspects `user.role` (`PATIENT` vs `DOCTOR`), isolating `/dashboard`, `/readings`, and `/reports` for patients and `/doctor` and `/doctor/patients/:patientId` for doctors.
