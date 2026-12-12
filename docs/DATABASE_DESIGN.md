# Sweety – Database Design

**DBMS:** PostgreSQL 15+  
**ORM:** Prisma (`server/prisma/schema.prisma`)

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ GlucoseReading : "owns"
    User ||--o{ DoctorPatient : "requests (doctorId)"
    User ||--o{ DoctorPatient : "approves (patientId)"

    User {
        uuid id PK
        string name
        string email UK
        UserRole role "DEFAULT 'PATIENT'"
        string passwordHash
        datetime createdAt
        datetime updatedAt
    }

    GlucoseReading {
        uuid id PK
        uuid userId FK
        date readingDate
        TimeSlot timeSlot
        int value
        datetime createdAt
        datetime updatedAt
    }

    DoctorPatient {
        uuid id PK
        uuid doctorId FK
        uuid patientId FK
        RelationshipStatus status "DEFAULT 'PENDING'"
        datetime createdAt
        datetime updatedAt
    }
```

---

## 2. Enums

- **`UserRole`**: `PATIENT`, `DOCTOR`
- **`TimeSlot`**: `MORNING_FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`
- **`RelationshipStatus`**: `PENDING`, `APPROVED`, `REVOKED`

---

## 3. Constraints & Indexes (Verified in PostgreSQL)

### `User`
- `User_pkey` (`PRIMARY KEY (id)`)
- `User_email_key` (`UNIQUE (email)`)
- Non-null `role` column defaulting to `'PATIENT'` so existing accounts migrate safely without data loss.

### `GlucoseReading`
- `GlucoseReading_pkey` (`PRIMARY KEY (id)`)
- `GlucoseReading_userId_fkey` (`FOREIGN KEY (userId) REFERENCES "User"(id) ON DELETE CASCADE`)
- `GlucoseReading_userId_readingDate_timeSlot_key` (`UNIQUE (userId, readingDate, timeSlot)`) — enforces at most one reading per meal slot per day (and therefore at most 4 per day) at the database level even under concurrent writes.
- `GlucoseReading_userId_readingDate_idx` (`INDEX (userId, readingDate)`) — accelerates paginated lists, daily reports, and range aggregations.

### `DoctorPatient`
- `DoctorPatient_pkey` (`PRIMARY KEY (id)`)
- `DoctorPatient_doctorId_fkey` (`FOREIGN KEY (doctorId) REFERENCES "User"(id) ON DELETE CASCADE`)
- `DoctorPatient_patientId_fkey` (`FOREIGN KEY (patientId) REFERENCES "User"(id) ON DELETE CASCADE`)
- `DoctorPatient_doctorId_patientId_key` (`UNIQUE (doctorId, patientId)`) — prevents duplicate relationship rows between the same doctor and patient.
- `DoctorPatient_doctor_not_patient_check` (`CHECK ("doctorId" <> "patientId")`) — enforces at PostgreSQL level that a doctor cannot be linked as their own patient.
- `DoctorPatient_doctorId_status_idx` (`INDEX (doctorId, status)`) & `DoctorPatient_patientId_status_idx` (`INDEX (patientId, status)`) — accelerate approved patient lists and pending approval queues.

---

## 4. Migration History

1. `20261211161241_init`: Creates `TimeSlot`, `User`, and `GlucoseReading` with foreign key and composite unique constraint.
2. `20261212072853_add_doctor_role_and_relationships`: Adds `UserRole`, `RelationshipStatus`, `User.role` (`DEFAULT 'PATIENT'`), `DoctorPatient`, indexes, FKs, and self-assignment `CHECK` constraint non-destructively.

---

## 5. Data Safety Notes

- Never run `prisma migrate reset` or `docker compose down -v` on environments with real or local data.
- Production startup uses `npx prisma migrate deploy`, which safely applies only unapplied migrations without dropping data.
