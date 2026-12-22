# RoadSense — Detect. Report. Track. Make Roads Safer.

Pothole detection and road-damage monitoring platform for citizens, vehicle owners, government road authorities and administrators.

**Stack:** Next.js 15 (App Router, React 19, TypeScript) · Tailwind CSS · Prisma + PostgreSQL · Leaflet/OpenStreetMap · Recharts · JWT cookie sessions (jose + bcrypt) · optional YOLO inference service (FastAPI).

## Quick start
```bash
cp .env.example .env            # set SESSION_SECRET (openssl rand -base64 48)
docker compose up -d db         # or use any PostgreSQL 14+; adjust DATABASE_URL
npm install
npx prisma migrate deploy       # create tables
npm run db:seed                 # demo data around Trichy (DELETES existing data)
npm run dev                     # http://localhost:3000
```
Demo logins (password `RoadSense@123`): `citizen@`, `owner@`, `gov@` (City Corporation), `highways@` (Highways dept), `admin@` — all `@roadsense.test`.

Production: `npm run build && npm start`. For a real deployment don't run the seed; create roles + an admin yourself (the seed script shows the `Role` rows `CITIZEN, VEHICLE_OWNER, GOVERNMENT, ADMIN` that registration requires).

Tests: `npm test` runs unit tests plus integration tests against `BASE_URL` (default `http://localhost:3100`; start with `npx next start -p 3100` on a seeded DB).

## What's real, and what needs configuration
| Feature | Status |
|---|---|
| Auth, roles, RBAC, rate limiting, audit log, uploads (validated by file content), CRUD, workflow, notifications, analytics | Fully working against PostgreSQL |
| Map, GPS, camera capture, proximity alerts (audio/visual/system notification) | Working in the browser; GPS/camera need permission and HTTPS (or localhost) |
| **AI detection** | Needs `DETECTION_API_URL` (contract: `docs/DETECTION_API.md`, reference service: `services/detector`). **Without it the UI says "Demo mode" and analyses nothing.** No trained weights are bundled. |
| Safe-route suggestions | Needs `ROUTING_URL` (OSRM-compatible). Ranks alternatives by *known reported* potholes; never claims a route is pothole-free; not turn-by-turn navigation. |
| Address search / reverse geocoding | Needs `GEOCODER_URL` (Nominatim-compatible). Otherwise use GPS or the map pin. |
| Email notifications | Needs `SMTP_*`. Otherwise in-app only. |
| Department system integration | In-app notifications to the department's officials always; external webhook only if `DEPARTMENT_WEBHOOK_URL` is set. |

**Alert limitations:** browsers stop running page scripts/GPS when the tab or app is closed or the device sleeps, so continuous background tracking isn't possible from a web page. Alerts work while RoadSense is open (a backgrounded tab may still raise system notifications). A native app would be needed for true background tracking.

## Architecture
```
prisma/            schema, migrations, seed
src/app/(auth)     login, register
src/app/(app)      citizen pages, /gov/*, /admin/*  (server-side role guard per page)
src/app/api        REST route handlers (docs/API.md)
src/lib            auth/session, RBAC scope, workflow, geo, severity, storage, notify, audit, analytics
src/components     UI kit, map, forms, charts
```
* **Security:** bcrypt hashes, signed HTTP-only session cookies re-validated against the DB each request (deactivation is immediate), login lockout, per-IP rate limits (in-memory — use Redis if you run several instances), zod validation on every input, magic-byte upload validation + size limits, security headers, department-scoped government access, owner-only edits, audit log of sensitive actions.
* **Privacy:** public views show the reporter's first name only; email/phone are visible only to officials handling the complaint.
* **Coordinates** are stored as `Float` lat/lng with composite indexes; nearby search uses a bounding box + haversine. Move to PostGIS if you need very large scale.
* **Severity thresholds** (High > 10 cm, Medium 5–10 cm, Low < 5 cm), duplicate radius, alert distances and the "repaired" vote threshold are editable at `/admin/settings`.
* Uploads are stored on local disk (`UPLOAD_DIR`). Swap `src/lib/storage.ts` for S3/Supabase Storage in multi-server deployments.
* Map region is configurable via `NEXT_PUBLIC_MAP_*`; departments define their own service areas.

Seed data uses approximate sample coordinates for BHEL Road, Thillai Nagar, Cantonment, Srirangam etc. and placeholder illustrations instead of real photographs.

## Deploying on Render (+ Neon Postgres)
1. Create a Neon database and copy its **direct** (non-pooled) connection string.
2. Render → New → Web Service → this repo, branch `main`, runtime Node. Instance type **Starter or higher** (persistent disks aren't available on Free).
3. Build command: `npm install --include=dev && npx prisma migrate deploy && npm run db:bootstrap && npm run build` · Start command: `npm start`
4. Disks → add a disk mounted at `/var/data` (1 GB is plenty to start).
5. Environment variables: `DATABASE_URL`, `SESSION_SECRET`, `UPLOAD_DIR=/var/data/uploads`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `NEXT_PUBLIC_MAP_CENTER_LAT/LNG/ZOOM`, plus any optional integrations from `.env.example`.
6. Deploy, open the `onrender.com` URL, sign in as the admin, then create departments, repair teams and government accounts under Admin.

## Deploying on Vercel (+ Neon Postgres + Vercel Blob)
1. Import the repo; set **Application Preset: Next.js** (not "Services") and branch `main`. `vercel.json` already sets the install/build commands (migrate → bootstrap → build).
2. Storage tab → **Create → Blob** → connect it to the project (adds `BLOB_READ_WRITE_TOKEN`). Uploaded photos are then stored in Blob.
3. Environment variables: `DATABASE_URL` (Neon), `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `NEXT_PUBLIC_MAP_CENTER_LAT/LNG/ZOOM`.
4. Photos are downscaled in the browser (≤1600 px) because Vercel limits request bodies to ~4.5 MB.
5. The in-memory rate limiter is per serverless instance, so it's only a soft limit on Vercel; use Redis (e.g. Upstash) for strict limits.

## Demo site (sample data for presentations)
Run a **separate** deployment against a **separate** database so demo data never touches production.
1. Neon → create a new branch/database (e.g. `demo`) and copy its connection string.
2. Load it from your computer (the seed WIPES that database first):
   ```bash
   DATABASE_URL="<demo connection string>" npx prisma migrate deploy
   DATABASE_URL="<demo connection string>" npm run db:seed
   ```
3. Create a second Vercel project from the same repo with `DATABASE_URL=<demo string>`, a new `SESSION_SECRET`, `NEXT_PUBLIC_DEMO_MODE=true` and the Blob token. Do **not** set `ADMIN_*`.
4. Demo logins (password `RoadSense@123`): `citizen@`, `owner@`, `gov@`, `highways@`, `admin@` `roadsense.test`. Re-run the seed before a presentation to reset and refresh the sample dates.
