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
Deliverable 2 expands the domain lifecycle with complete event management, attendance recording, and cloud release readiness:
- **F-05:** Registration Deadlines & Event Capacity Management (`PATCH /api/events/:id`, capacity floor `BR-07`, deadline cutoff `BR-06`).
- **F-06:** Participant Registration Cancellation & Re-Registration (`POST /api/registrations/:id/cancel`, immediate seat release `BR-08`, re-registration support).
- **F-07:** Participant Check-In & Attendance Recording (`POST /api/events/:id/registrations/:regId/check-in`, `REGISTERED` $\rightarrow$ `ATTENDED`, timestamp persistence `BR-09`).
- **F-08 (Initial Progress - Deliverable 2 Checkpoint):** Server-Authoritative Attendance Summary Metrics (`GET /api/events/:id/summary`, `BR-10`, Attendance Summary card on Organizer Roster).
- **Release Verification & E2E Regression:** Playwright lifecycle suite (`TEST-45`, `TEST-52`, `TEST-58` / `E2E-08`–`E2E-10`) verifying full integration across features.

---

## 📡 API Endpoints Summary

| Method | Endpoint | Role | Feature / Business Rule |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/login` | Any | F-01: Authenticate with seeded credentials, set `HttpOnly` cookie |
| `POST` | `/api/auth/logout` | Any | F-01: Invalidate server session |
| `GET` | `/api/auth/me` | Any | F-01: Retrieve authenticated user profile and role |
| `GET` | `/api/health`, `/api/ready` | Public | Foundation: Liveness and database connectivity probes |
| `POST` | `/api/events` | `ORGANIZER` | F-02: Publish event (`EVT-2026-NNNN`, `BR-01`, `BR-04`) |
| `GET` | `/api/events` | Authenticated | F-02: List published events sorted by start date |
| `GET` | `/api/events/:id` | Authenticated | F-02: Event details with authoritative remaining seats |
| `PATCH` | `/api/events/:id` | `ORGANIZER` (Owner) | F-05: Update capacity and deadline (`BR-06`, `BR-07`) |
| `POST` | `/api/events/:id/registrations` | `PARTICIPANT` | F-03, F-06: Register / Re-register with row lock (`BR-02`, `BR-08`) |
| `GET` | `/api/registrations/my` | `PARTICIPANT` | F-03: View owned registrations list (`BR-04`, `BR-05`) |
| `GET` | `/api/registrations/:id` | `PARTICIPANT` (Owner) | F-03: View owned registration details (`BR-05`) |
| `POST` | `/api/registrations/:id/cancel` | `PARTICIPANT` (Owner) | F-06: Cancel registration before deadline and release seat (`BR-06`, `BR-08`) |
| `GET` | `/api/events/:id/registrations` | `ORGANIZER` (Owner) | F-04: View participant roster with attendance status (`BR-04`, `BR-05`) |
| `POST` | `/api/events/:id/registrations/:regId/check-in` | `ORGANIZER` (Owner) | F-07: Record participant attendance check-in (`BR-09`) |
| `GET` | `/api/events/:id/summary` | `ORGANIZER` (Owner) | F-08: Retrieve server-computed attendance summary metrics (`BR-10`) |

---

## 🏗️ Architecture & Technology Stack

- **Frontend (`client/`):** React 18, TypeScript, Vite, React Router 6, Tailwind CSS (Warm Bakery theme palette).
- **Backend (`server/`):** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL (Dockerized).
- **Testing (`tests/`, `e2e/`):**
  - Vitest Unit & API Integration tests (with live DB container).
  - Vitest React Testing Library component tests.
  - Playwright End-to-End suite (`Desktop`, `Tablet`, `Mobile` viewports).

---

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v20+ or v24 LTS recommended)
- [Docker & Docker Compose](https://www.docker.com/) (for PostgreSQL)
- Git

### 2. Environment Configuration
Copy `.env.example` in both server and root:
```bash
# In server directory
cp server/.env.example server/.env
```
Ensure `server/.env` includes:
```env
PORT=3000
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/event_sys?schema=public"
SESSION_SECRET="dev-insecure-session-secret-change-in-production"
DEMO_USER_PASSWORD="LocalDemoPass123!"
```

### 3. Start Database & Seed Data
Start PostgreSQL using Docker:
```powershell
docker compose up -d db
```
Run Prisma migrations and idempotent seed:
```powershell
cd server
npx prisma migrate dev --name init
npx prisma db seed
```

### 4. Run the Development Servers
In separate terminals:

**Backend (API Server on port 3000):**
```powershell
cd server
npm install
npm run dev
```

**Frontend (Client on port 5173):**
```powershell
cd client
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## 🔑 Demo Accounts

All seeded demo accounts share the password: **`LocalDemoPass123!`**

| Email | Role | Name | Permissions |
| :--- | :--- | :--- | :--- |
| `organizer1@university.edu` | `ORGANIZER` | Dr. Somchai Wattana | Publish events, view owned rosters (Event 1, 2) |
| `organizer2@university.edu` | `ORGANIZER` | Prof. Nida Srisuk | Publish events, view owned rosters (Event 3) |
| `student1@university.edu` | `PARTICIPANT` | Thanawat Suk | Browse catalog, register for events, view tickets |
| `student2@university.edu` | `PARTICIPANT` | Kanya Rat | Browse catalog, register for events, view tickets |
| `student3@university.edu` | `PARTICIPANT` | Anon Prasert | Browse catalog, register for events, view tickets |
| `inactive@university.edu` | `PARTICIPANT` | Deactivated User | Inactive account (triggers 403 login rejection) |

---

## 🧪 Automated Test Execution

All 38 planned tests (`TEST-01` to `TEST-38`) are 100% automated and pass cleanly:

### 1. Server Unit & API Tests (107 tests)
```powershell
cd server
npm test
```

### 2. Client Component & Responsive Style Tests (73 tests)
```powershell
cd client
npm test
```

### 3. Playwright End-to-End Suite (27 scenarios across viewports)
*Requires backend (port 3000) and frontend (port 5173) running.*
```powershell
cd e2e
$env:DEMO_USER_PASSWORD="LocalDemoPass123!"
npx playwright test
```

---

## 📚 Project Documentation

All sprint planning, contracts, test specifications, peer review records, and AI declarations are located in `docs/`:
- [`docs/srs.md`](docs/srs.md) — Software Requirements Specification (Requirements & Business Rules).
- [`docs/system-sds.md`](docs/system-sds.md) — Software Design Specification (Database, API, State Machine).
- [`docs/traceability.md`](docs/traceability.md) — Requirements to Tests Traceability Matrix (Sprints 1–3).
- [`docs/sprints/plan.md`](docs/sprints/plan.md) — Three-Sprint Roadmap & Branch Topology.
- [`docs/sprints/sprint-1/README.md`](docs/sprints/sprint-1/README.md) — Sprint 1 Master Test Table & Acceptance Criteria.
- [`docs/sprints/sprint-1/reviewer.md`](docs/sprints/sprint-1/reviewer.md) — Sprint 1 Peer Review Log & Contribution Record.
- [`docs/sprints/sprint-1/ai-use.md`](docs/sprints/sprint-1/ai-use.md) — Sprint 1 AI Agent Declaration & Reflection.
- [`docs/sprints/sprint-2/README.md`](docs/sprints/sprint-2/README.md) — Sprint 2 Master Test Table (`TEST-39`–`TEST-58`) & Definition of Done.
- [`docs/sprints/sprint-2/reviewer.md`](docs/sprints/sprint-2/reviewer.md) — Sprint 2 Peer Review Log & Contribution Record.
- [`docs/sprints/sprint-2/ai-use.md`](docs/sprints/sprint-2/ai-use.md) — Sprint 2 AI Agent Declaration & Reflection.
- [`docs/sprints/sprint-3/README.md`](docs/sprints/sprint-3/README.md) — Sprint 3 Roadmap, F-08 Contracts & Checkpoint Plan.
