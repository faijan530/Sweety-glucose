# Sweety – Security Architecture & Verification

## 1. Authentication & Credential Protection
- **Password Hashing:** `bcrypt` with cost factor `10` (`SALT_ROUNDS = 10` in `server/src/services/authService.js`). Plaintext passwords are never stored or returned.
- **Response Projection:** User queries explicitly select safe fields (`id`, `name`, `email`, `role`, `createdAt`); `passwordHash` is stripped from registration, login, `/api/auth/me`, doctor lists, and patient lists.
- **JWT Verification:** Signed and verified using `jsonwebtoken` and `JWT_SECRET` from environment variables. On every protected request, `authenticate` also loads the live user record (including current `role`) from PostgreSQL so invalid/deleted users or role changes take effect immediately.

## 2. Authorization, Role Isolation & Anti-Escalation
- **No Public Doctor Signup:** `POST /api/auth/register` hardcodes `role: 'PATIENT'` in `prisma.user.create`; Zod schema ignores unknown fields, preventing mass-assignment/role-escalation attacks.
- **Explicit CLI Doctor Provisioning:** `server/src/scripts/promoteToDoctor.js` requires explicit account identification (`--email` or `--id`) and confirmation (`--confirm` or interactive `y/N`), without printing `passwordHash`.
- **Role Guards (`requireRole`):**
  - `PATIENT` routes (`/api/readings`, `/api/reports`, `/api/exports`, `/api/patient`) return `403` for `DOCTOR` tokens.
  - `DOCTOR` routes (`/api/doctor`) return `403` for `PATIENT` tokens.
- **IDOR & Relationship Enforcement:**
  - Personal reading/export operations verify `reading.userId === req.user.id` and `job.data.userId === req.user.id` (`403 Forbidden` otherwise).
  - Every doctor reading/report request calls `verifyApprovedDoctorPatient(req.user.id, req.params.patientId)`, blocking `PENDING`, `REVOKED`, or non-existent links with `403 Forbidden`.
  - Self-assignment (`doctorId === patientId`) is blocked in both `doctorService` (`400`) and PostgreSQL (`CHECK ("doctorId" <> "patientId")`).

## 3. Caching & Export Security
- **User-Scoped Redis Keys:** Every cached report uses `sweety:report:<type>:userId:<userId>:date:<date>`, preventing cross-user cache leakage even when doctor and patient views request identical dates.
- **CSV Injection Mitigation:** `exportProcessor.js` escapes formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) via `escapeCsvCell()` before writing CSV output.
- **Private Export Storage & Path Safety:** Files are written inside resolved `env.exportDir` using UUID filenames (`${job.id}_${randomUUID()}.csv`), `jobId` ownership is checked on `/status` and `/download`, filesystem paths are never returned in API responses, `exportService.js` guards against path traversal with `resolvedPath.startsWith(exportDir + path.sep)`, and files expire (`410 Gone`) after `EXPORT_FILE_TTL_MS`.

## 4. Infrastructure & Environment Hygiene
- **HTTP Headers & CORS:** `helmet()` enabled globally; `cors({ origin: env.clientUrl })` restricts browser origins.
- **Error Handling:** `errorMiddleware.js` masks unexpected `500` error details when `NODE_ENV === 'production'`.
- **Secrets Management:** `.gitignore` ignores `.env`, `.env.local`, `.env.*.local`, `server/.env`, and `client/.env`. `.dockerignore` prevents copying `.env*` files into Docker images.
