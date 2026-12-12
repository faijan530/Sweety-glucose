# Sweety – Docker & Docker Compose Guide

This guide explains how to build, run, and troubleshoot the containerized **Sweety** stack (`postgres`, `redis`, `server`, `worker`, and `client`) safely without interfering with any existing local PostgreSQL database.

---

## 1. Prerequisites & Installation

- **Docker Desktop** (Windows/macOS) or **Docker Engine + Docker Compose v2** (Linux)
- Ensure Docker daemon is running (`docker info` succeeds without connection errors).

---

## 2. Environment Setup (Isolated from Local `server/.env`)

1. Do **not** modify or overwrite `server/.env` or `client/.env`.
2. Create a separate Docker environment file at the repository root (for example `.env.docker`, which is ignored by Git via `.env.*.local` or keep `.env.docker` untracked — or copy `.env.example` to `.env` if you don't store secrets in Git):
   ```bash
   cp .env.example .env.docker.local
   ```
3. Edit `.env.docker.local` and set strong values for:
   - `POSTGRES_USER`
   - `POSTGRES_PASSWORD`
   - `POSTGRES_DB`
   - `JWT_SECRET`
4. **Port Isolation:** `POSTGRES_PORT` defaults to `5433` on the host (`5433:5432`), avoiding conflicts with an existing PostgreSQL instance running on `5432`.

---

## 3. Build & Start Commands

### Build All Images
```bash
docker compose --env-file .env.docker.local build
```

### Start All Services (Detached)
```bash
docker compose --env-file .env.docker.local up -d
```

### Check Container & Health Status
```bash
docker compose --env-file .env.docker.local ps
```

All services should start cleanly:
- `postgres`: `pg_isready` passes (`healthy`)
- `redis`: `redis-cli ping` returns `PONG` (`healthy`)
- `server`: runs `npx prisma migrate deploy` and passes `GET /api/health` (`healthy`, mapped via `SERVER_PORT`, default `5000`, or `5050` if local `5000` is occupied)
- `worker`: runs `node src/jobs/exportWorker.js` sharing the `sweety_exports` volume with `server` (`[ExportWorker] Listening on queue "monthly-report-export"`)
- `client`: serves Vite production assets via Nginx on `http://localhost:3000` and proxies `/api/*` to `http://server:5000`

### Optional: Seed Demo Data into the Docker Database
```bash
docker compose --env-file .env.docker.local exec server npm run seed
```

---

## 4. Stop Commands (Data-Safe)

### Stop Containers While Preserving Database Data
```bash
docker compose --env-file .env.docker.local down
```

> **WARNING — Database Safety:**  
> **NEVER** run `docker compose down -v` unless you intentionally want to destroy the `sweety_pgdata` and `sweety_redisdata` volumes and lose all containerized database data.  
> **NEVER** run `prisma migrate reset` on a database containing real data.

---

## 5. Verification Checklist

1. **Backend health:** `http://localhost:5000/api/health` returns `{"success":true,"message":"Sweety API is running"}`.
2. **Frontend via Nginx:** Open `http://localhost:3000`.
3. **Auth & CRUD:** Register a user, log in, add/edit/delete glucose readings, and verify Daily/Monthly charts and Reports.
4. **Persistence across restarts:** Run `docker compose --env-file .env.docker.local restart` (or `down` then `up -d`) and confirm previously created users and readings remain intact.

---

## 6. Troubleshooting

- **`failed to connect to the docker API` / `dockerDesktopLinuxEngine` not found:**
  Start **Docker Desktop** and wait until the engine status shows *Running*, then retry.
- **Port `5000` or `5432` already in use on host:**
  - If your local Express server is running on `5000`, either stop it or set `SERVER_PORT=5001` in `.env.docker.local`.
  - Docker PostgreSQL uses `POSTGRES_PORT=5433` by default so it won't collide with local PostgreSQL on `5432`.
- **`POSTGRES_PASSWORD` or `JWT_SECRET` is required error:**
  Ensure you pass `--env-file .env.docker.local` to every `docker compose` command (or name the root file `.env`).
- **Frontend shows 404 on page refresh:**
  Verify `client/nginx.conf` is copied into `/etc/nginx/conf.d/default.conf` with `try_files $uri $uri/ /index.html;`.
