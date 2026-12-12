# Sweety – Doctor Role & Role-Based Access Control (Phase 7)

This document details user roles, authorization enforcement, the doctor-patient consent workflow, API endpoints, database relationships, and migration safety.

---

## 1. User Roles (`UserRole` enum)

| Role | Default on Public Register | Intended Purpose |
|---|---|---|
| `PATIENT` | Yes | Records personal glucose readings, views personal reports/exports, and approves or revokes doctor access. |
| `DOCTOR` | No (CLI-provisioned only) | Requests access to patients by email and views read-only readings and reports for **approved** patients. |

Public registration (`POST /api/auth/register`) always sets `role = 'PATIENT'` regardless of request payload fields. To promote an existing account to `DOCTOR`:

```bash
cd server
npm run promote:doctor -- --email doctor@example.com
```

Pass `--confirm` only when automating intentionally, otherwise the CLI displays non-sensitive account metadata (`id`, `name`, `email`, `role`) and asks for explicit `(y/N)` confirmation.

---

## 2. Authorization Matrix

| Action / Resource | Unauthenticated | `PATIENT` | `DOCTOR` (No / Pending / Revoked link) | `DOCTOR` (`APPROVED` link) |
|---|---|---|---|---|
| `POST /api/auth/register`, `/login` | Allow | Allow | Allow | Allow |
| `GET /api/auth/me` | `401` | Allow | Allow | Allow |
| Personal readings (`/api/readings/*`) | `401` | Own only (`403` others) | `403` | `403` |
| Personal reports (`/api/reports/*`) | `401` | Own only | `403` | `403` |
| Monthly CSV exports (`/api/exports/*`) | `401` | Own only (`403` others) | `403` | `403` |
| Incoming requests / revoke (`/api/patient/*`) | `401` | Own only (`403` others) | `403` | `403` |
| Request patient access (`POST /api/doctor/patient-requests`) | `401` | `403` | Allow (`PATIENT` targets only) | Allow |
| List approved patients (`GET /api/doctor/patients`) | `401` | `403` | Own `APPROVED` list | Own `APPROVED` list |
| View patient readings (`GET /api/doctor/patients/:patientId/readings`) | `401` | `403` | `403` | Read-only Allow |
| View patient reports (`GET /api/doctor/patients/:patientId/reports/*`) | `401` | `403` | `403` | Read-only Allow |
| Modify/delete patient readings | `401` | `403` (for other patients) | `403` / `404` | `403` / `404` |

---

## 3. Doctor-Patient Relationship Workflow (`RelationshipStatus`)

1. **Request (`PENDING`):**
   - Doctor submits patient's registered email via `POST /api/doctor/patient-requests`.
   - Backend checks account exists (`404` if not), is not the doctor's own account (`400`), has `PATIENT` role (`400`), and no `DoctorPatient` record already exists (`409`).
2. **Patient Review (`APPROVED` or `REVOKED`):**
   - Patient reviews `PENDING` requests on the Patient Dashboard (`GET /api/patient/doctor-requests`).
   - Only the targeted patient can call `PATCH /api/patient/doctor-requests/:id/approve` (`APPROVED`) or `PATCH /api/patient/doctor-requests/:id/reject` (`REVOKED`). Another patient receives `403`.
3. **Authorized Access (`APPROVED`):**
   - Every `/api/doctor/patients/:patientId/*` request verifies an `APPROVED` `DoctorPatient` record exists between `req.user.id` (from JWT + PostgreSQL) and `:patientId`.
4. **Revocation (`REVOKED`):**
   - Patient calls `PATCH /api/patient/doctors/:doctorId/revoke` at any time.
   - All subsequent doctor reads immediately return `403 Forbidden`.

---

## 4. Database Relationship Diagram

```mermaid
erDiagram
    User ||--o{ GlucoseReading : "owns"
    User ||--o{ DoctorPatient : "requests as doctor"
    User ||--o{ DoctorPatient : "receives as patient"

    User {
        string id PK
        string name
        string email UK
        UserRole role "PATIENT | DOCTOR"
        string passwordHash
        datetime createdAt
        datetime updatedAt
    }

    GlucoseReading {
        string id PK
        string userId FK
        date readingDate
        TimeSlot timeSlot
        int value
        datetime createdAt
        datetime updatedAt
    }

    DoctorPatient {
        string id PK
        string doctorId FK
        string patientId FK
        RelationshipStatus status "PENDING | APPROVED | REVOKED"
        datetime createdAt
        datetime updatedAt
    }
```

Integrity safeguards in `20261212072853_add_doctor_role_and_relationships`:
- Non-destructive `ALTER TABLE "User" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'PATIENT'` preserves all existing user rows and readings.
- `DoctorPatient_doctorId_patientId_key` (`@@unique([doctorId, patientId])`) prevents duplicate links.
- `DoctorPatient_doctor_not_patient_check` (`CHECK ("doctorId" <> "patientId")`) prevents self-assignment at the PostgreSQL layer.

---

## 5. Migration Safety & Rollback Considerations

- Existing `User` and `GlucoseReading` records are preserved automatically during migration.
- In production, always deploy forward fixes via `prisma migrate deploy` rather than destructive resets.
- If a rollback is ever required before any production doctor relationships are needed, back up `DoctorPatient` rows first, drop `DoctorPatient` and `User.role` via a new forward migration (never `prisma migrate reset` on live data).
