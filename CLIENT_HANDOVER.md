# Travel Plan — Client Handover

React 19 + TypeScript + Tailwind CSS v4 (Vite) frontend · FastAPI + Neon PostgreSQL backend.

| Part | Folder | Dev URL |
|---|---|---|
| Frontend (SPA, hash routing) | repo root | http://localhost:8443 |
| Backend API | `backend/` | http://localhost:8000 (docs at `/docs`) |

---

## 1. Quickstart (local)

**Prerequisites:** Node.js 22+ (tested on 24), npm 10+, Python 3.13, a [Neon](https://neon.tech) PostgreSQL project.

```bash
# --- one-time setup -------------------------------------------------------
npm install                                   # frontend deps
cd backend
python -m venv .venv && source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                          # then edit .env (see section 3)
alembic upgrade head                          # create the database tables (section 4)
cd ..

# --- run (two terminals) --------------------------------------------------
# Terminal 1 – API
cd backend && python run.py                   # http://localhost:8000
# Terminal 2 – web app
npm run dev                                   # http://localhost:8443  (proxies /api and /auth to :8000)
```

The backend **refuses to start** if `DATABASE_URL` or `SECRET_KEY` is missing — this is intentional (no secrets are baked into the code).

Run the quality gates at any time:

```bash
npx tsc --noEmit && npm run build             # frontend typecheck + production build
cd backend && python -m pytest tests          # 46 backend tests; no database needed
```

---

## 2. Production deployment

Architecture: **Vercel** (static frontend) → **Render / Railway / Docker** (API) → **Neon** (database).

### 2.1 Database (Neon)
1. Create a project; copy two connection strings from the dashboard:
   - **Pooled** (host contains `-pooler`) → `DATABASE_URL` (used by the running app).
   - **Direct** (no `-pooler`) → `DATABASE_URL_DIRECT` (used only for migrations).
2. Run the migration once (section 4).

### 2.2 Backend — Render
1. New **Web Service** → connect the repo → **Root Directory:** `backend` → **Runtime:** Docker (uses `backend/Dockerfile`).
2. Set environment variables (section 3). At minimum:
   `ENVIRONMENT=production`, `DATABASE_URL`, `SECRET_KEY`, `ALGORITHM=HS256`, `CORS_ORIGINS=https://<your-vercel-domain>`.
3. **Health Check Path:** `/health` (returns `503` while the database is unreachable).
4. Deploy, then run the migration and admin seed (sections 4–5) from the service shell or your machine.

### 2.3 Backend — Railway
New project → deploy from repo → set **Root Directory** to `backend`. It builds from the Dockerfile (a `Procfile` is also provided). Add the same variables and set the health check to `/health`.

### 2.4 Backend — plain Docker
```bash
docker build -t travelplan-api ./backend
docker run -d -p 8000:8000 --env-file backend/.env -e ENVIRONMENT=production travelplan-api
```
The image runs as a non-root user and has a built-in `HEALTHCHECK`.

### 2.5 Frontend — Vercel
1. Import the repo (framework preset **Vite**, build `npm run build`, output `dist`).
2. Edit `vercel.json` and replace **both** occurrences of `https://travelplan-backend.onrender.com` with your real API URL.
3. Optional: set `VITE_WS_URL=wss://<your-api-host>` for live collaboration (Vercel cannot proxy WebSockets; the browser connects to the API directly).
4. Deploy. Security headers (HSTS, `X-Frame-Options`, `nosniff`, …) are applied by `vercel.json`.
5. Put the final Vercel origin into the backend's `CORS_ORIGINS`.

> **Cross-domain cookies:** with the frontend and API on different domains, production uses `SameSite=None; Secure` cookies automatically (`ENVIRONMENT=production`). The app also sends the JWT as a `Bearer` header, so sign-in works either way.

### 2.6 Post-deploy smoke test
```bash
curl -s https://<api-host>/health          # {"status":"healthy","database":"connected",...}
```
Then sign up in the UI, create a trip, add a place, reload and confirm it persists.

---

## 3. Environment variable reference (`backend/.env`)

| Variable | Required | Example | Description |
|---|---|---|---|
| `ENVIRONMENT` | prod | `production` | `development` (default) or `production`. Production enforces strong secrets, explicit CORS, Secure cookies, API docs off. |
| `DATABASE_URL` | **yes** | `postgresql://user:pw@ep-x-pooler.region.aws.neon.tech/neondb?sslmode=require&channel_binding=require` | Neon **pooled** connection string used by the API. |
| `DATABASE_URL_DIRECT` | no | `postgresql://user:pw@ep-x.region.aws.neon.tech/neondb?sslmode=require&channel_binding=require` | Neon **direct** string for Alembic migrations (falls back to `DATABASE_URL`). |
| `SECRET_KEY` | **yes** | *(48+ random chars)* | JWT signing secret. ≥ 32 chars in production. `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `ALGORITHM` | prod | `HS256` | JWT algorithm (`HS256`/`HS384`/`HS512`). |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | no | `10080` | Access-token lifetime (default 7 days). |
| `CORS_ORIGINS` | prod | `https://travel-plan.vercel.app` | Comma-separated allowed origins. `*` is rejected. |
| `COOKIE_SECURE` | no | `true` | HTTPS-only cookies. Default: `true` in production. |
| `COOKIE_SAMESITE` | no | `none` | `lax` or `none`. Default: `none` in production, `lax` in development. |
| `ENABLE_DEMO_OAUTH` | no | `false` | Passwordless demo social login. **Keep `false` in production.** |
| `ENABLE_API_DOCS` | no | `false` | Expose `/docs` and `/redoc`. Default: off in production. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | seed only | `owner@example.com` / *(12+ chars)* | Read only by `python -m app.db.seed_admin`; remove afterwards. |

Frontend (build-time, optional): `VITE_WS_URL` — WebSocket base URL, e.g. `wss://api.example.com`.

---

## 4. Database migration & verification

```bash
cd backend
alembic upgrade head          # applies 0001_baseline_schema (idempotent, IF NOT EXISTS)
alembic current               # should print: 0001 (head)
```

Verify on Neon (SQL Editor, or `psql "$DATABASE_URL_DIRECT"`):

```sql
SELECT count(*) FROM information_schema.tables
WHERE table_schema = 'public' AND table_name <> 'alembic_version';   -- expect 17

SELECT is_nullable FROM information_schema.columns
WHERE table_name = 'trip_places' AND column_name = 'day_id';          -- expect YES
```

The 17 tables: `users, trips, trip_members, trip_destinations, places, days, trip_places, reservations, expenses, expense_splits, checklist_items, guides, guide_places, comments, notifications, saved_places, reports`.

Preview the SQL without touching the database: `alembic upgrade head --sql`.
Legacy shortcut (same schema): `python -m app.db.init_db`.

---

## 5. Administrator access

There is **no default administrator account** and no shared password — by design. Public sign-up always creates a normal `user`. Create the admin once:

```bash
cd backend
ADMIN_EMAIL=owner@yourcompany.com ADMIN_PASSWORD='a-long-unique-passphrase' python -m app.db.seed_admin
# -> Administrator owner@yourcompany.com created.
```
(Windows PowerShell: `$env:ADMIN_EMAIL='…'; $env:ADMIN_PASSWORD='…'; python -m app.db.seed_admin`.)

Then open the app → **Login** with those credentials → open **`/#/admin`** (also in the avatar menu as *Admin Panel*). Re-running the command resets that user's password and re-activates the account.

---

## 6. Operations notes
- **Cold starts:** Neon autosuspends; the connection pool validates connections (`check_connection`) with a 30 s timeout, so the first request after idle is slow, not failed.
- **Rotate secrets** by changing the env var and redeploying. Changing `SECRET_KEY` signs everyone out.
- **Backups:** Neon point-in-time restore — test a restore before launch.
- **Never commit** `backend/.env` (git-ignored).
