# Sweety – API Documentation

**Base URL (Local):** `http://localhost:5000/api` (or `/api` via Vite/Nginx proxy)  
**Authentication Header:** `Authorization: Bearer <jwt_token>`  
**Standard Error Envelope:**
```json
{
  "success": false,
  "message": "Human-readable error description",
  "errors": [{ "field": "value", "message": "Optional validation details" }]
}
```

---

## 1. Health Check

### `GET /api/health` (Public)
- **200 OK:** `{ "success": true, "message": "Sweety API is running" }`

---

## 2. Authentication (`/api/auth`)

### `POST /api/auth/register` (Public)
Creates a new **`PATIENT`** account (any client-supplied `role` field is ignored).
- **Body:** `{ "name": string (2..100), "email": string, "password": string (8..72) }`
- **201 Created:** `{ "success": true, "data": { "user": { "id", "name", "email", "role": "PATIENT", "createdAt" }, "token" } }`
- **400 Bad Request / 409 Conflict** on invalid fields or duplicate email.

### `POST /api/auth/login` (Public)
- **Body:** `{ "email": string, "password": string }`
- **200 OK:** `{ "success": true, "data": { "user": { "id", "name", "email", "role", "createdAt" }, "token" } }`
- **401 Unauthorized** on invalid credentials.

### `GET /api/auth/me` (Protected: `PATIENT` | `DOCTOR`)
- **200 OK:** `{ "success": true, "data": { "user": { "id", "name", "email", "role", "createdAt" } } }`
- **401 Unauthorized** if token missing/invalid/expired.

---

## 3. Patient Glucose Readings (`/api/readings`) — `PATIENT` Only

`DOCTOR` accounts receive **403 Forbidden**.

| Method | Endpoint | Query / Body | Success | Description |
|---|---|---|---|---|
| `POST` | `/api/readings` | `{ date, timeSlot, value }` (`40..600` integer, no future date) | `201` | Create reading (`409` on duplicate day+slot) |
| `GET` | `/api/readings` | `?page=1&limit=20&date=&from=&to=&timeSlot=` (`limit <= 100`) | `200` | Paginated owned readings sorted newest date first, chronological slots |
| `GET` | `/api/readings/:id` | UUID param | `200` | Get single owned reading (`403` other user, `404` missing) |
| `PUT` | `/api/readings/:id` | `{ date?, timeSlot?, value? }` | `200` | Transactional collision-safe update (`409` duplicate slot, `403` other user) |
| `DELETE` | `/api/readings/:id` | UUID param | `200` | Delete owned reading (`403` other user, `404` missing) |

Allowed `timeSlot` values: `MORNING_FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`.

---

## 4. Patient Reports (`/api/reports`) — `PATIENT` Only

`DOCTOR` accounts receive **403 Forbidden**. Daily, month-to-date, and monthly endpoints use Redis caching (`60s`, `120s`, `300s` TTL) with PostgreSQL fallback.

| Method | Endpoint | Query | Success | Response Data (`data.report`) |
|---|---|---|---|---|
| `GET` | `/api/reports/daily` | `?date=YYYY-MM-DD` (defaults today UTC) | `200` | `{ date, totalReadings, highest, lowest, average, readings }` |
| `GET` | `/api/reports/month-to-date` | `?date=YYYY-MM-DD` | `200` | `{ startDate, endDate, totalReadings, highest, lowest, average }` |
| `GET` | `/api/reports/monthly` | `?date=YYYY-MM-DD` | `200` | `{ year, month, startDate, endDate, totalReadings, highest, lowest, average }` (previous month) |
| `GET` | `/api/reports/monthly-trend` | `?month=YYYY-MM` | `200` | `{ month, startDate, endDate, points: [{ date, average, readingCount }] }` |

Empty periods return `totalReadings: 0` with `highest`, `lowest`, and `average` set to `null`.

---

## 5. Monthly CSV Exports (`/api/exports`) — `PATIENT` Only

| Method | Endpoint | Body / Params | Success | Description |
|---|---|---|---|---|
| `POST` | `/api/exports/monthly` | `{ "month": "YYYY-MM" }` | `202` | Queues or deduplicates BullMQ export (`{ jobId, status, month }`; `503` if Redis down) |
| `GET` | `/api/exports/:jobId/status` | `jobId` | `200` | Poll status (`queued`, `processing`, `completed`, `failed`, `rowCount`; `403` if not owner) |
| `GET` | `/api/exports/:jobId/download` | `jobId` | `200` | Streams `text/csv` attachment (`409` not ready, `410` expired, `403` if not owner) |

---

## 6. Patient Doctor-Access Management (`/api/patient`) — `PATIENT` Only

| Method | Endpoint | Params / Query | Success | Description |
|---|---|---|---|---|
| `GET` | `/api/patient/doctor-requests` | `?status=PENDING|APPROVED|REVOKED` | `200` | List incoming requests and connected doctors |
| `PATCH` | `/api/patient/doctor-requests/:id/approve` | Request UUID | `200` | Approve `PENDING` request -> `APPROVED` (`403` other patient, `409` already processed) |
| `PATCH` | `/api/patient/doctor-requests/:id/reject` | Request UUID | `200` | Reject `PENDING` request -> `REVOKED` (`403` other patient, `409` already processed) |
| `PATCH` | `/api/patient/doctors/:doctorId/revoke` | Doctor UUID | `200` | Revoke doctor access -> `REVOKED` (`404` missing link, `409` already revoked) |

---

## 7. Doctor Portal & Read-Only Patient Monitoring (`/api/doctor`) — `DOCTOR` Only

`PATIENT` accounts receive **403 Forbidden**. Every patient data endpoint verifies an `APPROVED` `DoctorPatient` link (`403` for pending, revoked, or unrelated patients).

| Method | Endpoint | Query / Body | Success | Description |
|---|---|---|---|---|
| `POST` | `/api/doctor/patient-requests` | `{ "patientEmail": string }` | `201` | Create `PENDING` request (`404` unknown email, `400` self/non-patient, `409` duplicate) |
| `GET` | `/api/doctor/patient-requests` | `?status=PENDING|APPROVED|REVOKED` | `200` | List doctor's outgoing requests |
| `GET` | `/api/doctor/patients` | — | `200` | List approved patients only |
| `GET` | `/api/doctor/patients/:patientId/readings` | Same pagination/filters as `/api/readings` | `200` | Read-only paginated patient readings |
| `GET` | `/api/doctor/patients/:patientId/reports/daily` | `?date=YYYY-MM-DD` | `200` | Patient daily report |
| `GET` | `/api/doctor/patients/:patientId/reports/month-to-date` | `?date=YYYY-MM-DD` | `200` | Patient month-to-date report |
| `GET` | `/api/doctor/patients/:patientId/reports/monthly` | `?date=YYYY-MM-DD` | `200` | Patient previous-month report |
| `GET` | `/api/doctor/patients/:patientId/reports/monthly-trend` | `?month=YYYY-MM` | `200` | Patient monthly trend points |
