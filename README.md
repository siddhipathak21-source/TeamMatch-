# TeamMatch — Full-Stack Web Application

TeamMatch is a student collaboration, explainable teammate matching, evidence-based skill verification, and consent-first campus placement platform.

- **1. `frontend/`:** Next.js 15 (React 19 + TypeScript) UI components, pages, styles, and Netlify security headers.
- **2. `backend/`:** Node.js + Express + Prisma ORM (`SQLite` locally, `PostgreSQL` in production) + JWT/RBAC API & unit/security tests.
- **3. `connection/`:** Dedicated integration bridge containing the endpoint manifest (`endpoints.json`), shared TypeScript contracts (`types.ts`), HTTP/cookie transport client (`client.ts`), identity consistency guards (`identityGuard.ts`, `identityBridge.js`), and shared CORS/cookie policy (`corsConfig.js`). See [connection/README.md](connection/README.md).

---

## Implemented Features (All 7 Phases)

1. **Auth, SQL Database Schema & Student Profile (Phase 1):** JWT signup/login/logout/me via `httpOnly` cookie, persistent SQLite/PostgreSQL schema, unique Student/College ID (`studentCode`) registration & sign-in (login with email or Student ID), student profile CRUD, self-declared skill management, read-only institution-sourced CGPA, and audit trail.
2. **Project Discovery (Phase 2):** Browse, search, category filter, deterministic keyword idea analyzer, create project, apply to join.
3. **Explainable Teammate Matching (Phase 3):** 6-factor weighted formula (`Required skill fit`, `Project interest`, `Availability`, `Commitment`, `Relevant experience`, `Learning goals`) with adjustable sliders persisted per user, human-readable "why" explanations, skill coverage matrix, and team selection.
4. **Team Workspace (Phase 4):** 3-column Kanban sprint board (`To do`, `In progress`, `Done`), sprint progress bar, and pending team invitations accept flow.
5. **Skill Verification (Phase 5):** 5-stage verification ledger (`Self-declared` → `Evidence submitted` → `Evidence reviewed` → `Practically assessed` → `Human confirmed`), advisory anomaly signals (for human review, never automated verdicts), and reviewer advance flow.
6. **Recruiter & Placement Hub (Phase 6):** Consent-gated candidate visibility (non-consenting students are excluded on the server), deterministic CGPA + skill eligibility checks before match suggestions, job creation, and shortlisting.
7. **Career Portfolio, Mentors & Settings (Phase 7):** Portfolio summary separating read-only institution grades from verified project artifacts, mentor directory & mentorship requests, privacy consent toggle, and audit log.

---

## Core Security & Trust Controls

- **Server-Side RBAC:** Self-registration always assigns `student`. Elevated roles (`recruiter`, `reviewer`, `admin`) can only be granted by an `admin` via `PATCH /api/admin/users/:id/role`.
- **Reviewer-Only Skill Verification:** Students cannot advance or approve their own skill verification evidence (`POST /api/verification/:id/review` requires `reviewer` or `admin` and blocks self-review).
- **Consent-Gated Placement Hub:** `GET /api/placement/hub`, `POST /api/placement/jobs`, and `POST /api/placement/jobs/:jobId/shortlist` require `recruiter` or `admin`. Non-consenting students (`consent = false`) are excluded on the server before response serialization.
- **Hardened JWT Sessions & Rate Limiting:** Sessions use `httpOnly; SameSite=Lax` cookies (never stored in `localStorage`/`sessionStorage`), fail-fast `JWT_SECRET` validation in production, and per-IP rate limiting on authentication endpoints.
- **Security Monitoring:** Failed logins, `401` unauthorized access, `403` forbidden role attempts, rate-limit hits, and admin role changes are recorded in `SecurityEvent` (never logging passwords or tokens) and viewable only by `admin`.
- **Input & Header Hardening:** Evidence URLs reject `javascript:`, `data:`, `vbscript:`, and `file:` schemes; `netlify.toml` sets `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`.
- **Deterministic eligibility before AI:** CGPA and required-skill rules execute deterministically first; match/fit notes are strictly advisory.
- **Institution records stay read-only:** Students cannot edit CGPA or self-promote skill verification tiers.

---

## Quick Start for Evaluators (1-Command Demo)

- **Windows PowerShell:** `.\start-demo.ps1`
- **macOS / Linux:** `bash start-demo.sh`

Or click **Instant Evaluator Demo** on the landing page (or **1-Click General Demo** in the Sign In modal) — backed by `POST /api/auth/demo-login` with a real SQLite/PostgreSQL user and `httpOnly` JWT session so evaluators are never blocked by signup.

### Run Automated Unit, API & Security Test Suites

```powershell
cd teammatch-app\backend
npm run test:unit   # Pure unit tests (no DB or server needed)
npm test            # Runs unit tests + starts isolated API server + runs 10 RBAC/API integration tests
```

Frontend typecheck:

```powershell
cd teammatch-app\frontend
npm run typecheck
```

### Documentation

- **API Reference:** [docs/API.md](docs/API.md)
- **Security & 5-Pillar Audit Report:** [docs/SECURITY.md](docs/SECURITY.md)
- **CI Workflow:** [.github/workflows/ci.yml](.github/workflows/ci.yml)

## Run Locally (SQLite + JWT)

### Prerequisites
- **Node.js 20+ LTS** (`npm` included) — <https://nodejs.org/> or `winget install OpenJS.NodeJS.LTS`

### 1. Start the Backend (`http://localhost:4000`)

```powershell
cd teammatch-app\backend
copy .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

### 2. Start the Frontend (`http://localhost:3000`)

```powershell
cd teammatch-app\frontend
copy .env.example .env.local
npm install
npm run dev
```

Open **http://localhost:3000**.

---

## Seeded Demo Accounts

| Role | Email | Student / User ID | Password | Notes |
| --- | --- | --- | --- | --- |
| General Evaluator | `demo@teammatch.edu` | `EVAL-2027-001` | `demo1234` | 1-click evaluator account (`consent: true`) |
| Student (Siddhi) | `siddhi@gmail.com` | `TM-2027-009` | `demo1234` | Verified student (`Siddhi`, CGPA `8.7`) |
| Student (Arnav) | `arnav@gmail.com` | `TM-2027-010` | `demo1234` | Verified student (`Arnav`, CGPA `8.4`) |
| Student (Aarav) | `aarav@college.edu` | `TM-2027-001` | `demo1234` | CGPA `8.1`, `consent: false`, 3 skills |
| Recruiter | `recruiter@campus.edu` | — | `demo1234` | Recruiter placement hub access |
| Reviewer | `reviewer@campus.edu` | — | `demo1234` | Skill verification reviewer |
| Admin | `admin@campus.edu` | — | `demo1234` | Security monitor & RBAC user management |

---

## Push to GitHub

```powershell
cd teammatch-app
git init
git add .
git commit -m "Initial full-stack TeamMatch web app"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

---

## Deploying to Vercel

Because `teammatch-app` is organized into **3 folders** (`frontend/`, `backend/`, `connection/`), deploy it on Vercel using your Git repository as two linked Vercel projects (or static `teammatch/` for a zero-backend demo):

### 1. Deploy Backend API (`backend/` on Vercel)
1. Provision a PostgreSQL database (Vercel Postgres / Neon / Supabase) and copy its `DATABASE_URL`.
2. In `backend/prisma/schema.prisma`, set `provider = "postgresql"` and push schema (`npx prisma db push`).
3. Import your GitHub repository in Vercel:
   - **Root Directory:** `backend`
   - Enable **"Include source files outside of the Root Directory"** (so Vercel includes `../connection/`).
   - **Environment Variables:**
     - `DATABASE_URL` = your PostgreSQL connection string
     - `JWT_SECRET` = 32+ character random secret
     - `FRONTEND_ORIGIN` = your Vercel frontend URL (e.g. `https://teammatch-web.vercel.app`)
     - `NODE_ENV` = `production`
     - `CROSS_ORIGIN_COOKIES` = `true`
     - `ENABLE_DEMO_LOGIN` = `true`

### 2. Deploy Frontend UI (`frontend/` on Vercel)
1. Import the same GitHub repository as a second Vercel project:
   - **Framework Preset:** `Next.js`
   - **Root Directory:** `frontend`
   - Enable **"Include source files outside of the Root Directory"** (so Vercel includes `../connection/`).
   - **Environment Variable:**
     - `NEXT_PUBLIC_API_URL` = your deployed Vercel backend URL (e.g. `https://teammatch-api.vercel.app`)
2. Redeploy after adding `FRONTEND_ORIGIN` on the backend to match the exact frontend URL.

---

## Deploying to Other Cloud Hosting (Netlify / Render / Railway)

### Option A: Netlify (Next.js + Netlify Database)
- Create a Netlify site (`https://app.netlify.com/projects/teammatch-campus`) with `@netlify/database` provisioned and run migrations/seed.
- In Netlify Project configuration → General → Visitor access → **Project visibility**, set visibility to **Public** so anyone opening the link from GitHub can access the live site.

### Option B: Render / Railway (Backend + Postgres) + Vercel (Frontend)
1. Provision managed PostgreSQL (Neon, Supabase, or Render PostgreSQL).
2. In `backend/prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"` and set `DATABASE_URL`.
3. Run `npx prisma db push` and `npm run db:seed`.
4. Deploy `backend/` (`npm install && npx prisma generate`, start: `npm start`) with `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_ORIGIN`, `NODE_ENV=production`.
5. Deploy `frontend/` (`npm run build`) with `NEXT_PUBLIC_API_URL` pointing to your backend URL.
