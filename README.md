# SoftCookie Events System (TH-011_SoftCookie)

> University Skill-Building Event Registration & Attendance Management System  
> **Course:** CPE 334 — Introduction to Software Engineering in the Age of AI Agents (Semester 1/2026)  
> **Theme 3:** Event Registration and Attendance System  

---

## 👥 Team Members

| Team Member | Student ID | GitHub Username | Role |
| :--- | :--- | :--- | :--- |
| **Kusumas Kerdbankram** | 67070505209 | `Mw-209` | Co-Engineer (Full-Stack, DB, Testing, Review) |
| **Thitikan Tiranobpakan** | 67070505213 | `thitikan48` | Co-Engineer (Full-Stack, DB, Testing, Review) |

---

## 🎯 Sprint Delivery Overview

### Deliverable 1 (Sprint 1)
Sprint 1 delivered a verified, persistent vertical slice of the university event registration system:
- **F-01:** Session Authentication, Lifecycle & RBAC (`ORGANIZER` vs. `PARTICIPANT`).
- **F-02:** Event Creation, Publication & Discovery (`EVT-2026-NNNN`, soonest-first sorting).
- **F-03:** Concurrency-Safe Participant Registration with Atomic Capacity Locking (`SELECT ... FOR UPDATE`, `REG-2026-NNNN`).
- **F-04:** Organizer Event Registration Roster Inspection with Strict Ownership Isolation (`BR-05`).
- **Branding & UI:** SoftCookie Warm Bakery Theme with inlined custom cookie favicon and fully responsive desktop/tablet/mobile layouts.

### Deliverable 2 (Sprint 2 & Sprint 3 Checkpoint)
Deliverable 2 expanded the domain lifecycle with full event management, attendance recording, and cloud release readiness:
- **F-05:** Registration Deadlines & Event Capacity Management (`PATCH /api/events/:id`, capacity floor `BR-07`, deadline cutoff `BR-06`).
- **F-06:** Participant Registration Cancellation & Re-Registration (`POST /api/registrations/:id/cancel`, immediate seat release `BR-08`, re-registration support).
- **F-07:** Participant Check-In & Attendance Recording (`POST /api/events/:id/registrations/:regId/check-in`, `REGISTERED` $\rightarrow$ `ATTENDED`, timestamp persistence `BR-09`).
- **F-08 (Deliverable 2 Checkpoint):** Server-Authoritative Attendance Summary Metrics (`GET /api/events/:id/summary`, `BR-10`, Attendance Summary card on Organizer Roster).
- **Lab 6 Defect Fix (`#44`, PR `#45`/`#46`):** Trimmed `description` before `10–2000` length validation (`TH050-UAT-01`, `BR-01`).

### Final Release (Sprint 3 Completion & Lab 7 Maintenance)
Final Delivery completes 100% of the three-sprint baseline (`F-01`–`F-08`, `FR-01`–`FR-12`, `BR-01`–`BR-11`, `NFR-01`–`NFR-05`):
- **Lab 7 `CR-01` (`#50`, PR `#51`–`#53`):** Schedule conflict prevention (`BR-11`, `409 SCHEDULE_CONFLICT`) with deadlock-free two-row lock ordering (`users` $\rightarrow$ `events`, `DB-04`), back-to-back allowance, re-registration enforcement, and `/my-registrations` recovery UI (`TEST-66`–`TEST-70`).
- **F-08 Completion (`#54`, PR `#56`):** Event catalog keyword search (`title`, `location`, `eventCode`), `skillCategory` filter (`TECHNICAL`, `DATA_AI`, `COMMUNICATION`, `CAREER`), `onlyAvailable` toggle, and sorting (`startAt_asc`, `startAt_desc`, `createdAt_desc`) with full unit, API, UI, and E2E coverage (`TEST-63`–`TEST-65` / `E2E-11`).
- **Full Regression & Cloud Release (`#55`):** Synchronized documentation, Lab 6 UAT handoff on `main`, and final GCP Cloud Run deployment verification.

---

## 📡 API Endpoints Summary

| Method | Endpoint | Role | Feature / Business Rule |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/login` | Any | F-01: Authenticate with seeded credentials, set `HttpOnly` cookie |
| `POST` | `/api/auth/logout` | Any | F-01: Invalidate server session |
| `GET` | `/api/auth/me` | Any | F-01: Retrieve authenticated user profile and role |
| `GET` | `/api/health`, `/api/ready` | Public | Foundation: Liveness and database connectivity probes |
| `POST` | `/api/events` | `ORGANIZER` | F-02: Publish event (`EVT-2026-NNNN`, `BR-01`, `BR-04`, Lab 6 trim `#44`) |
| `GET` | `/api/events` | Authenticated | F-02, F-08: List published events with optional `search`, `category`, `onlyAvailable`/`availability`, and `sort` (`FR-03`, `FR-12`) |
| `GET` | `/api/events/:id` | Authenticated | F-02: Event details with authoritative remaining seats |
| `PATCH` | `/api/events/:id` | `ORGANIZER` (Owner) | F-05: Update capacity and deadline (`BR-06`, `BR-07`) |
| `POST` | `/api/events/:id/registrations` | `PARTICIPANT` | F-03, F-06, Lab 7: Register / Re-register with `users` $\rightarrow$ `events` row locks (`BR-02`, `BR-03`, `BR-06`, `BR-08`, `BR-11`) |
| `GET` | `/api/registrations/my` | `PARTICIPANT` | F-03: View owned registrations list (`BR-04`, `BR-05`) |
| `GET` | `/api/registrations/:id` | `PARTICIPANT` (Owner) | F-03: View owned registration details (`BR-05`) |
| `POST` | `/api/registrations/:id/cancel` | `PARTICIPANT` (Owner) | F-06: Cancel registration before deadline and release seat (`BR-06`, `BR-08`) |
| `GET` | `/api/events/:id/registrations` | `ORGANIZER` (Owner) | F-04: View participant roster with attendance status (`BR-04`, `BR-05`) |
| `POST` | `/api/events/:id/registrations/:regId/check-in` | `ORGANIZER` (Owner) | F-07: Record participant attendance check-in (`BR-09`) |
| `GET` | `/api/events/:id/summary` | `ORGANIZER` (Owner) | F-08: Retrieve server-computed attendance summary metrics (`BR-10`) |

---

## 🏗️ Architecture & Technology Stack

- **Frontend (`client/`):** React 18, TypeScript, Vite, React Router 6, Tailwind CSS (Warm Bakery theme palette).
- **Backend (`server/`):** Node.js 20, Express, TypeScript, Prisma ORM, PostgreSQL 16 (Dockerized).
- **Testing (`server/tests/`, `client/tests/`, `e2e/`):**
  - Vitest Unit & API Integration tests (with live PostgreSQL container).
  - Vitest React Testing Library component & theme tests.
  - Playwright End-to-End suite (`E2E-01`–`E2E-11`, `Desktop`, `Tablet`, `Mobile` viewports).
- **CI/CD & Cloud (`deploy/`, `.github/workflows/`):** GitHub Actions (`ci-docker.yml`, `deploy.yml` with keyless WIF) deploying to GCP Cloud Run + Cloud SQL (`s55fa7796`).

---

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v20 LTS recommended)
- [Docker & Docker Compose](https://www.docker.com/) (for PostgreSQL 16 and containerized runs)
- Git

### 2. Environment Configuration
Copy the root `.env.example` (never commit `.env` or real passwords to Git):
```bash
cp .env.example .env
```
Edit `.env` and replace `DEMO_USER_PASSWORD="change-me"` with a local test password (the seed script intentionally rejects `"change-me"`):
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/event_registration_db?schema=public"
SESSION_COOKIE_NAME="event_sys_session"
SESSION_TTL_HOURS=24
SEED_DEMO_DATA="true"
DEMO_USER_PASSWORD="<your-local-test-password>"
CORS_ORIGIN="http://localhost:5173"
NODE_ENV="development"
PORT=3000
```

### 3. Option A — One-Command Docker Verification (Recommended)
```bash
docker compose up --build -d
docker compose exec app npx prisma migrate deploy
docker compose exec app npm run prisma:seed
curl http://localhost:3000/api/health
curl http://localhost:3000/api/ready
```
Open **`http://localhost:3000`** in your browser. To stop: `docker compose down`.

### 4. Option B — Local Development Servers
Start PostgreSQL, run migrations and idempotent seed:
```powershell
docker compose up -d db
npm --prefix server ci
npm --prefix client ci
npm run prisma:generate
npm --prefix server exec prisma migrate deploy
npm run prisma:seed
```
Run backend (port `3000`) and frontend (port `5173`) in separate terminals:
```powershell
npm run dev:server
npm run dev:client
```
Open **`http://localhost:5173`** in your browser.

---

## 🔑 Seeded Demo Accounts (Synthetic Data)

All seeded accounts use the password configured via `DEMO_USER_PASSWORD` in `.env` (or GCP Secret Manager `s55fa7796-demo-password` in production; shared privately per course handoff — never committed to Git).

| Email | Role | Name | Permissions |
| :--- | :--- | :--- | :--- |
| `organizer1@university.edu` | `ORGANIZER` | Dr. Somchai Wattana | Publish events, manage/view owned rosters & summaries (`EVT-2026-0001`, `EVT-2026-0002`) |
| `organizer2@university.edu` | `ORGANIZER` | Prof. Nida Srisuk | Publish events, manage/view owned rosters & summaries (`EVT-2026-0003`) |
| `student1@university.edu` | `PARTICIPANT` | Kittipong Jaidee | Browse/filter catalog, register/cancel/re-register, view owned tickets |
| `student2@university.edu` | `PARTICIPANT` | Pimchanok Lert | Browse/filter catalog, register/cancel/re-register, view owned tickets |
| `student3@university.edu` | `PARTICIPANT` | Thanawat Suk | Browse/filter catalog, register/cancel/re-register, view owned tickets |
| `inactive@university.edu` | `PARTICIPANT` | Former Student | Inactive account (`isActive: false`, triggers `403` login rejection) |

---

## 🧪 Automated Build & Test Execution

All 70 planned test specifications (`TEST-01`–`TEST-70`) across Sprints 1–3 and Labs 6–7 are automated and passing (**315 Vitest tests + 31 Playwright E2E scenarios**):

### 1. Production Build
```powershell
npm run build
```

### 2. Server Unit & API Tests (19 files, 213 tests — requires PostgreSQL running)
```powershell
npm run test:server
```

### 3. Client Component, Filter & Theme Tests (14 files, 102 tests)
```powershell
npm run test:client
```

### 4. Playwright End-to-End Suite (6 spec files, 31 scenarios across Desktop/Tablet/Mobile)
*Requires backend (port 3000) and frontend (port 5173) running.*
```powershell
cd e2e
$env:DEMO_USER_PASSWORD="<your-local-test-password>"
npx playwright test
```

---

## 📚 Project Documentation

All sprint planning, contracts, test specifications, UAT handoff, deployment runbook, peer review records, and AI declarations are located in `docs/`:
- [`docs/srs.md`](docs/srs.md) — Software Requirements Specification (`FR-01`–`FR-12`, `BR-01`–`BR-11`, `NFR-01`–`NFR-05`).
- [`docs/features.md`](docs/features.md) — Complete Feature Inventory (`F-01`–`F-08`) and Scope Change Log.
- [`docs/system-sds.md`](docs/system-sds.md) — System-Level Software Design Specification (Database, API, Auth Matrix, `DB-01`–`DB-04`).
- [`docs/traceability.md`](docs/traceability.md) — Final Requirements-to-Verification Traceability Matrix (Sprints 1–3 & Labs 5–7).
- [`docs/sprints/plan.md`](docs/sprints/plan.md) — Three-Sprint Roadmap & Branch Topology.
- [`docs/sprints/sprint-1/README.md`](docs/sprints/sprint-1/README.md) — Sprint 1 Contracts, `AC-01`–`AC-20` & `TEST-01`–`TEST-38` (+ `reviewer.md`, `ai-use.md`).
- [`docs/sprints/sprint-2/README.md`](docs/sprints/sprint-2/README.md) — Sprint 2 Contracts, `AC-21`–`AC-34` & `TEST-39`–`TEST-58` (+ `reviewer.md`, `ai-use.md`).
- [`docs/sprints/sprint-3/README.md`](docs/sprints/sprint-3/README.md) — Sprint 3 Contracts (`F-08`), `AC-35`–`AC-39`, `TEST-59`–`TEST-65` (+ `reviewer.md`, `ai-use.md`).
- [`docs/labs/lab-05/deployment.md`](docs/labs/lab-05/deployment.md) — Lab 5 Docker, CI/CD, GCP Cloud Run Deployment, Persistence & Rollback Guide.
- [`docs/labs/lab-06/part-a-uat-handoff.md`](docs/labs/lab-06/part-a-uat-handoff.md) — Lab 6 Sprint 1 Independent UAT Preparation & Handoff Guide (`UAT-S1-01`–`06`).
- [`docs/labs/lab-07/cr-01-impact-analysis.md`](docs/labs/lab-07/cr-01-impact-analysis.md) — Lab 7 `CR-01` Impact Analysis & `BR-11` Schedule Conflict Contract.
