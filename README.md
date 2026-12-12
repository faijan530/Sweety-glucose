# Sweety – Blood Glucose Tracker

A full-stack blood glucose tracking web application where diabetes patients can register, log in, manage up to four daily blood glucose readings across meal slots, and view daily, month-to-date, and previous-month reports.

---

## Technology Stack

- **Frontend:** React 19, Vite, JavaScript, Tailwind CSS v4, React Router, Axios
- **Backend:** Node.js, Express.js, JavaScript (MVC + Service architecture), Zod, JWT (`jsonwebtoken`), `bcrypt`, `helmet`, `cors`
- **Database & ORM:** PostgreSQL, Prisma ORM
- **Testing:** Jest, Supertest

---

## Project Structure

```text
sweety/
  client/                # React + Vite frontend
    src/
      components/        # Common, layout, reading, and report components
      context/           # AuthContext for session management
      hooks/             # useAuth hook
      pages/             # Login, Register, Dashboard, Readings, Reports
      routes/            # ProtectedRoute guard
      services/          # Axios instance and API service modules
      utils/             # Date helpers and client-side validation
  server/                # Express + Prisma backend
    prisma/
      migrations/        # PostgreSQL migrations
      schema.prisma      # User, GlucoseReading, and TimeSlot schema
      seed.js            # Demo user and sample readings seed script
    src/
      config/            # Environment loader and Prisma client
      controllers/       # HTTP request/response handlers
      middleware/        # Auth, Zod validation, and error handling
      routes/            # Express routers (/api/auth, /api/readings, /api/reports)
      services/          # Business logic and database operations
      utils/             # AppError, JWT helpers, UTC calendar date utilities
      validators/        # Zod request schemas
      app.js             # Express application (exported for tests)
      server.js          # HTTP server entrypoint
    tests/               # Jest + Supertest integration tests
  .env.example
  .gitignore
  README.md
```

---

## Prerequisites

- **Node.js** `v20+`
- **npm** `v10+`
- **PostgreSQL** `14+` (running locally or accessible via connection URL)

---

## Installation & Environment Setup

### 1. Install Dependencies

```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### 2. Environment Configuration

Copy the environment template at the repository root into `server/.env`:

```bash
cp .env.example server/.env
```

Update `server/.env` with your PostgreSQL credentials and a strong `JWT_SECRET`:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:your_password@localhost:5432/sweety?schema=public"
JWT_SECRET="replace_with_a_strong_random_secret"
JWT_EXPIRES_IN="7d"
CLIENT_URL="http://localhost:5173"
APP_TIMEZONE="UTC"
```

*(Optional)* In `client/.env`, set `VITE_API_URL` if the API is not served via the default Vite `/api` proxy:

```env
VITE_API_URL="http://localhost:5000/api"
```

---

## Database Setup, Migrations & Seeding

Ensure PostgreSQL is running, then run migrations and seed sample data from `server/`:

```bash
cd server

# Generate Prisma Client and apply migrations (creates the database if needed)
npx prisma migrate dev

# Seed demo account and sample readings
npm run seed
# or: npx prisma db seed
```

### Demo Account Credentials

- **Email:** `demo@sweety.app`
- **Password:** `Demo@1234`

The seed script is idempotent and populates sample readings across today, yesterday, earlier in the current month, and the previous calendar month.

---

## Running the Application

Start the backend and frontend in separate terminals:

```bash
# Terminal 1 – Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 – Frontend (http://localhost:5173)
cd client
npm run dev
```

Vite proxies `/api/*` requests to `http://localhost:5000`.

---

## Running Tests

### Backend Tests (Jest + Supertest)

Backend integration tests run against PostgreSQL (`--runInBand` avoids parallel DB test interference):

```bash
cd server
npm test
```

### Frontend Tests (Vitest + React Testing Library)

```bash
cd client
npm test
```

The test suites cover:
- Registration, duplicate email rejection (`409`), login, wrong password (`401`), and `/api/auth/me`
- Unauthenticated access protection (`401`)
- Reading creation, range/integer validation (`40–600`), future-date rejection, concurrent duplicate-slot rejection (`409`), cross-user isolation (`403`), collision-safe updates, deletes, and PostgreSQL pagination (`?page=&limit=`)
- Daily, month-to-date, previous-month, and monthly-trend report calculations (including leap-year February, January → December year rollover, and empty report states)
- Frontend form validation, pagination controls, chart data transformations, and Dashboard/Readings loading, empty, and error states

---

## API Overview

All protected routes require `Authorization: Bearer <token>`.

### Authentication
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register patient (`name`, `email`, `password`) |
| `POST` | `/api/auth/login` | Public | Log in (`email`, `password`) and receive JWT |
| `GET` | `/api/auth/me` | Protected | Return current user profile (no `passwordHash`) |

### Glucose Readings
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/readings` | Protected | Add reading (`date`, `timeSlot`, `value` 40–600) |
| `GET` | `/api/readings` | Protected | List paginated user readings (`?page=1&limit=20&date=&from=&to=&timeSlot=`) |
| `GET` | `/api/readings/:id` | Protected | Fetch one reading owned by user |
| `PUT` | `/api/readings/:id` | Protected | Update owned reading safely |
| `DELETE` | `/api/readings/:id` | Protected | Delete owned reading |

Allowed `timeSlot` values: `MORNING_FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`.

### Reports
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/reports/daily?date=YYYY-MM-DD` | Patient | Daily highest, lowest, average (1 decimal), count, and slot list |
| `GET` | `/api/reports/month-to-date?date=YYYY-MM-DD` | Patient | Month 1st through `date` summary |
| `GET` | `/api/reports/monthly?date=YYYY-MM-DD` | Patient | Complete previous calendar month summary relative to `date` |
| `GET` | `/api/reports/monthly-trend?month=YYYY-MM` | Patient | Daily average readings across the selected month (dates with readings only) |

### Background CSV Exports
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/exports/monthly` | Patient | Queue async BullMQ monthly CSV export (`202 Accepted`) |
| `GET` | `/api/exports/:jobId/status` | Patient | Check queued/completed/failed export status |
| `GET` | `/api/exports/:jobId/download` | Patient | Download generated CSV for owned export |

### Doctor & Patient Consent Workflow
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/doctor/patient-requests` | Doctor | Request read-only access using `patientEmail` (`PENDING`) |
| `GET` | `/api/doctor/patient-requests` | Doctor | List outgoing access requests (`?status=`) |
| `GET` | `/api/doctor/patients` | Doctor | List `APPROVED` patients |
| `GET` | `/api/doctor/patients/:patientId/readings` | Doctor | View paginated readings of an approved patient |
| `GET` | `/api/doctor/patients/:patientId/reports/daily` | Doctor | View daily report of an approved patient |
| `GET` | `/api/doctor/patients/:patientId/reports/month-to-date` | Doctor | View month-to-date report of an approved patient |
| `GET` | `/api/doctor/patients/:patientId/reports/monthly` | Doctor | View previous-month report of an approved patient |
| `GET` | `/api/doctor/patients/:patientId/reports/monthly-trend` | Doctor | View monthly trend of an approved patient |
| `GET` | `/api/patient/doctor-requests` | Patient | List incoming/connected doctor relationships (`?status=`) |
| `PATCH` | `/api/patient/doctor-requests/:id/approve` | Patient | Approve a pending doctor request (`APPROVED`) |
| `PATCH` | `/api/patient/doctor-requests/:id/reject` | Patient | Reject a pending doctor request (`REVOKED`) |
| `PATCH` | `/api/patient/doctors/:doctorId/revoke` | Patient | Revoke a connected doctor's access (`REVOKED`) |

For detailed RBAC rules, authorization matrix, CLI doctor provisioning (`npm run promote:doctor -- --email <email>`), and database ER diagram, see [docs/DOCTOR_RBAC.md](docs/DOCTOR_RBAC.md).

---

## Assumptions

1. **Calendar Dates & Timezone (`APP_TIMEZONE="UTC"`):** Glucose readings are stored in PostgreSQL using `@db.Date` (`YYYY-MM-DD` without clock time) so day and month boundaries never shift across timezones. Future-date validation compares against the current date in `APP_TIMEZONE` (default `UTC`), matching the frontend's UTC date input helper.
2. **Default Report Date:** If `?date=` is omitted or empty on a report request, it defaults to today's date in `APP_TIMEZONE`; invalid calendar strings return `400 Bad Request`.
3. **Cross-User Reading Access:** Accessing, updating, or deleting another user's reading ID returns `403 Forbidden` (`404 Not Found` if the ID does not exist).
4. **Concurrency & Daily Limit:** PostgreSQL enforces `@@unique([userId, readingDate, timeSlot])`, guaranteeing at most one reading per slot per day (and therefore at most four per day) even under concurrent requests.

---

## Future Improvements

- Configurable per-user timezone preference for local midnight rollover.
- Target glucose range indicators (hypoglycemia / normal / hyperglycemia highlights) and CSV export for doctor visits.
- Refresh-token rotation and password reset flow.
