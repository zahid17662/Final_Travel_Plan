# Travel Plan — System Design & Deployment Guide

> Setup, deployment and admin instructions for handover: see [CLIENT_HANDOVER.md](./CLIENT_HANDOVER.md).

This project is structured as a **modular monolith** optimized for academic presentation, ease of deployment, and enterprise reliability.

---

## 1. System Architecture

```
React 19 + TypeScript + Tailwind CSS (Vercel / Netlify)
   │  HTTPS, REST + JSON, WebSocket
   ▼
FastAPI Backend (Render / Railway / Fly.io)
   ├── Routers: /auth, /trips, /days, /places, /expenses, /reservations, /checklists, /guides, /admin
   ├── Services:
   │     ├── Route Optimizer (Nearest-Neighbor TSP heuristic with Haversine distance)
   │     ├── Expense Settle-Up (Net balance calculation & debtor-creditor matching)
   │     ├── Place Caching & POI Search
   │     └── Real-Time WebSocket Hub (/ws/trips/{id})
   └── Neon Serverless PostgreSQL (Connection Pooler)
```

---

## 2. Database Schema (17 Tables on Neon PostgreSQL)

1. `users` — Authentication (bcrypt), JWT, refresh tokens, role (`admin` / `user`).
2. `trips` — Trip metadata, cover photo, date bounds, privacy settings.
3. `trip_members` — Role-based authorization (`owner`, `editor`, `viewer`).
4. `trip_destinations` — Multi-destination ordering.
5. `places` — Cached master places database (eliminates paid API rate limits).
6. `days` — Itinerary days with unique `(trip_id, day_number)`.
7. `trip_places` — **Wanderlog Nullable Day Architecture**:
   - `day_id IS NULL` ➔ Unassigned "Places to visit" pool.
   - `day_id` set ➔ Assigned to specific itinerary day.
   - `position` (DOUBLE PRECISION) ➔ Fractional positions (`1.0, 1.5, 2.0`) for zero-cascade drag & drop.
8. `reservations` — Flights, hotels, rental cars, and restaurant confirmations.
9. `expenses` — Trip expenses with categories and payers.
10. `expense_splits` — User shares and split details.
11. `checklist_items` — Grouped packing & preparation checklist items.
12. `guides` — Community-published travel guides with likes and view tracking.
13. `guide_places` — Ordered places featured within guides.
14. `comments` — Trip comment threads.
15. `notifications` — Traveler activity updates.
16. `saved_places` — User bookmarked places.
17. `reports` — Content moderation queue for the Admin Panel.

---

## 3. Running Locally

This is a mono-repo: `client/` (React + Vite) and `server/` (FastAPI). A root `package.json` delegates npm scripts into the `client` workspace, so `npm run dev`/`npm run build`/`npm test` from the repo root work the same as before.

### Backend (FastAPI + Neon PostgreSQL)

```bash
cd server

# Install dependencies
pip install -r requirements.txt

# (Optional) Verify or initialize database tables
python -m app.db.init_db

# Run automated test suite
python -m pytest tests

# Start FastAPI development server on port 8000
python run.py
```
- Interactive Swagger API Documentation: [http://localhost:8000/docs](http://localhost:8000/docs)
- Health Check: [http://localhost:8000/health](http://localhost:8000/health)

### Frontend (React + Vite)

```bash
npm install       # installs the client workspace's dependencies too
npm run dev       # or: cd client && npm run dev
```

The Vite development server runs on `http://localhost:8443` and automatically proxies `/api` and `/auth` to `http://127.0.0.1:8000`.

- Admin Dashboard: Navigate to `#/admin` (accessible by admin users).
- Live Sync: Open any trip in `#/trip/:id` to experience real-time collaboration.

---

## 4. Production Deployment

| Service | Platform | Configuration |
|---|---|---|
| **Frontend** | Vercel or Netlify | `vercel.json` (repo root) builds `client/` via npm workspaces. |
| **Backend** | Render, Railway, or Fly.io | `server/Dockerfile` and `server/Procfile` provided; set Root Directory to `server`. |
| **Database** | Neon PostgreSQL | Pooled connection string in `server/.env`. |
| **CI/CD** | GitHub Actions | Automated tests on push configured in `.github/workflows/ci.yml`. |
