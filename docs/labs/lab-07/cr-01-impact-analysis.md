# Lab 7 Part A — Change Request & Impact Analysis (`CR-01`, Issue `#50`)

**Course:** CPE 334 — Software Engineering in the Age of AI Agents (Semester 1/2026)  
**Team:** `TH-011_SoftCookie` (`Mw-209` Kusumas Kerdbankram, `thitikan48` Thitikan Tiranobpakan)  
**GitHub Issue:** `#50` — `[Lab 7] CR-01: Prevent registration for events whose times overlap (F-03 registration)`  
**Date:** 2026-11-29  
**Document Purpose:** Pre-implementation maintenance contract and impact analysis reviewed before code implementation (Lab 7 Part A).

---

## 1. Change Request Summary (Old vs. New Sprint 1 Behavior)

* **Change Type:** Adaptive/perfective maintenance — changed requirement (`BR-11`), not a defect.
* **Approval Basis:** Instructor/TA approval is not required per the course announcement *"Lab 7 Spec Sheet Change"* (*"You need not get Instructor or TA Approval for your change request to Sprint 1. Think of a good change to Sprint 1 among yourselves, but do try to make it a complex enough added feature and not just a trivial change."*). Agreed by both team members on 2026-11-29.

| Dimension | Baseline Sprint 1 Behavior (`F-03`) | New Maintained Behavior (`CR-01` / `BR-11`) |
| :--- | :--- | :--- |
| **Registration rule** | A `PARTICIPANT` may register for any open event with `remainingSeats >= 1` for which they do not already hold an active registration (`BR-02`, `BR-03`). Event schedules are not compared across events. | A `PARTICIPANT` **cannot** hold active registrations (`REGISTERED` or `ATTENDED`) for two events whose schedules overlap (`new.startAt < existing.endAt` **and** `new.endAt > existing.startAt`). |
| **Boundary rule** | Not applicable. | Back-to-back events (`new.startAt === existing.endAt` or `new.endAt === existing.startAt`) do **not** overlap and are accepted (`201 Created`). Overlap of even 1 minute is rejected (`409 Conflict`). |
| **Conflict response** | Not applicable. | Returns `409 Conflict` with `code: "SCHEDULE_CONFLICT"`, human-readable message naming the conflicting event code, and `details: { conflictingEventCode }`. If multiple active registrations overlap, selects the one with the **earliest `startAt`** (tie-breaker: ascending `eventCode`). No registration is created/reactivated and `remainingSeats` is unchanged. |
| **Cancellation & re-registration (`F-06`)** | `CANCELLED` rows release the seat and can be reactivated when capacity and deadline allow (`BR-08`). | `CANCELLED` registrations do **not** trigger a conflict. Re-registering a `CANCELLED` row enforces `BR-11` identically to a new registration. |
| **Concurrency safety** | Locks target `events` row (`SELECT ... FOR UPDATE`) to serialize last-seat competition (`DB-02`). | Locks participant `users` row (`SELECT ... FOR UPDATE`) **before** target `events` row (`SELECT ... FOR UPDATE`) so two simultaneous requests by the same participant for overlapping events serialize cleanly without deadlocks (`DB-04`). |
| **Existing data & migration** | N/A | Prospective only: any pre-existing overlapping rows are preserved as-is; **no database schema change or data migration is required**. |

---

## 2. Version Lineage & Intervening Development

Per Lab 7 guidelines, this maintenance change is applied on the evolving project repository (`staging` $\rightarrow$ `main`) rather than a separate Sprint 1 maintenance branch.

| Milestone | Git Ref / Commit | Scope Summary |
| :--- | :--- | :--- |
| **Accepted Sprint 1 Baseline** | Tag `sprint1-uat-baseline` (`ef41b8d`) | Completed Sprint 1 (`F-01`–`F-04`), deployed to Cloud Run revision `s55fa7796-00004-ktm`, passed 6/6 UAT cases with partner team `TH-050 Girlyberry`. |
| **Intervening Development** | `ef41b8d` $\rightarrow$ `286f6f8` | Lab 6 special exercise fix (`#44`, PR `#45` — trim description before length validation), Sprint 2 (`F-05` deadlines/capacity `#33`, `F-06` cancel/re-register `#34`, `F-07` check-in `#35`), Sprint 3 checkpoint (`F-08` attendance summary `#36`), Deliverable 2 release (`#37`, PR `#48`), and E2E selector stabilization (PR `#49`). |
| **Actual Pre-Change Commit** | `origin/main` & fast-forwarded `origin/staging` (`286f6f8`) | Clean baseline immediately before Lab 7 `CR-01` docs PR (`docs/50-lab7-schedule-conflict-contract`). Both `origin/main` and `origin/staging` point to `286f6f8`. |

---

## 3. Compact Impact Analysis Matrix

| Req ID / Concern | Feature(s) | Affected Spec & Doc Sections | AC IDs | STS Test IDs | Affected Code Modules / Data Impact |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **`BR-11`, `FR-04`**<br/>Schedule overlap check & deterministic `409 SCHEDULE_CONFLICT` | `F-03` | `docs/srs.md` (§5 `BR-11`, §8 `DEC-08`); `docs/features.md` (§2, §4 `CR-01`); `F-03` (§11.1, §11.3–11.4); `docs/system-sds.md` (§1.1, §4.1); `docs/traceability.md` (§2–3, §5) | `AC-40`, `AC-41` | `TEST-66` (`UNIT-11`), `TEST-67` (`API-34`) | `server/src/lib/errors.ts` (`ApiErrorCode`, `ApiError.scheduleConflict`); `server/src/services/registration.service.ts` (`findScheduleConflict`, `assertNoScheduleConflict`, `registerForEvent`); `server/tests/unit/schedule-conflict.unit.test.ts`, `server/tests/api/schedule-conflict.api.test.ts` |
| **`BR-11`, `FR-09`, `BR-08`**<br/>`CANCELLED` ignored; re-registration checked | `F-03`, `F-06` | `F-03` (§11.1, §11.3–11.4); `F-06` (§3.2 re-registration step 4); `docs/features.md` (§2 `F-06`); `docs/traceability.md` (§2–3) | `AC-42`, `AC-43` | `TEST-66` (`UNIT-11`), `TEST-68` (`API-35`) | `server/src/services/registration.service.ts` (filter active statuses `REGISTERED`/`ATTENDED` excluding current `eventId`, run check before both create and `CANCELLED` reactivation); `server/tests/api/schedule-conflict.api.test.ts` |
| **`BR-11`, `NFR-03`**<br/>Concurrent overlapping registrations by same participant | `F-03` | `docs/srs.md` (§8 `DEC-08`); `docs/system-sds.md` (§2.3 `DB-04`); `F-03` (§11.1, §11.3–11.4); `docs/traceability.md` (§4 `NFR-03`) | `AC-44` | `TEST-69` (`API-36`) | `server/src/services/registration.service.ts` (lock `users` row with `FOR UPDATE` **before** locking `events` row with `FOR UPDATE`); `server/tests/api/schedule-conflict.api.test.ts` |
| **`BR-11`, `FR-04`, `NFR-05`**<br/>UI conflict alert & recovery link on `/events/:id` | `F-03` | `F-03` (§11.2, §11.3–11.4); `docs/traceability.md` (§2–3) | `AC-45` | `TEST-70` (`UI-13`) | `client/src/api/client.ts` (add `"SCHEDULE_CONFLICT"` to `ApiErrorCode`); `client/src/components/RegistrationPanel.tsx` (show server conflict message + `"Review in My Registrations"` link, keep Register button enabled); `client/tests/ScheduleConflict.test.tsx` |
| **`BR-04`, `BR-05`, `NFR-02`**<br/>Roles, access & ownership | `F-01`, `F-03`, `F-04` | **No change** (`docs/system-sds.md` §4.2 matrix preserved) | `AC-13`, `AC-15` *(preserved)* | `API-14`, `API-16`, `API-34` *(precedence)* | **No change.** Registration remains `PARTICIPANT`-only (`401` unauthenticated, `403 FORBIDDEN_ROLE` for `ORGANIZER`). Overlap queries are strictly scoped to `currentUser.id` (`BR-04`/`BR-05`); no other participant's schedule is ever queried or exposed. |
| **Database Schema & Existing Data** | System-wide | **No migration (N/A)** (`docs/srs.md` §8 `DEC-08`, `docs/system-sds.md` §2.3 `DB-04`) | N/A | N/A | **No Prisma schema change or migration.** Reuses existing `events.startAt`, `events.endAt`, `events.eventCode`, `registrations.status`, and `users.id`. Pre-existing overlapping rows are retained untouched (prospective enforcement). |
| **Organizer Flows (`FR-02`, `FR-06`, `FR-07`, `FR-10`, `FR-11`)** | `F-02`, `F-04`, `F-05`, `F-07`, `F-08` | **No change** | Existing Sprint 1–3 ACs | Existing regression suites (see §5) | **No change.** Event creation/editing, roster, check-in, and attendance summary are unaffected (`startAt` and `endAt` are immutable in `F-05`). |

---

## 4. Error Precedence, Determinism & Deadlock Prevention

1. **Preserved Precedence Order on `POST /api/events/:id/registrations`:**
   `401 UNAUTHENTICATED` $\rightarrow$ `403 FORBIDDEN_ROLE` $\rightarrow$ `404 NOT_FOUND` (event missing) $\rightarrow$ `409 DEADLINE_PASSED` (`BR-06`) $\rightarrow$ `409 DUPLICATE_REGISTRATION` (`BR-03`) $\rightarrow$ `409 EVENT_FULL` (`BR-02`) $\rightarrow$ **`409 SCHEDULE_CONFLICT` (`BR-11`)**.
2. **Deterministic Tie-Breaking (`AC-41`):**
   When a participant holds multiple overlapping active registrations (for example, pre-existing legacy rows), overlapping candidates are sorted by `event.startAt ASC`, then `event.eventCode ASC`, and the first match supplies `details.conflictingEventCode`.
3. **Deadlock Prevention (`DB-04`):**
   `registerForEvent` always acquires `SELECT id FROM users WHERE id = $1 FOR UPDATE` **before** `SELECT id, capacity, "registrationDeadline", "startAt", "endAt" FROM events WHERE id = $2 FOR UPDATE`. Because no other transaction locks `events` and then `users`, lock acquisition forms a strict DAG (`users` $\rightarrow$ `events`), preventing circular-wait deadlocks while serializing concurrent registrations by the same participant (`AC-44`).

---

## 5. Preserved Existing Behavior & Regression Protection

Every previously verified Sprint 1, Lab 6, Sprint 2, and Sprint 3 behavior must remain unchanged after `CR-01` is implemented. The following automated regression suites guard each behavior locally and in CI (`test-and-docker`):

| Preserved Behavior & Requirement | What Must Remain Unchanged | Protecting Automated Regression Tests |
| :--- | :--- | :--- |
| **Capacity limit & last-seat concurrency (`BR-02`, `NFR-03`, `F-03`)** | Full events reject with `409 EVENT_FULL` (before overlap checks); parallel last-seat competition allows strictly 1 `201 Created` and never overbooks. | `server/tests/unit/registration-rules.unit.test.ts` (`TEST-21`), `server/tests/api/registrations.api.test.ts` (`TEST-24`, `TEST-25`) |
| **Duplicate active registration rejection (`BR-03`, `F-03`)** | Registering twice for the same event returns `409 DUPLICATE_REGISTRATION` (higher priority than `SCHEDULE_CONFLICT`) with 1 DB row. | `server/tests/unit/registration-rules.unit.test.ts` (`TEST-21`), `server/tests/api/registrations.api.test.ts` (`TEST-23`) |
| **Registration & cancellation deadline cutoff & capacity floor (`BR-06`, `BR-07`, `F-05`)** | Registrations/cancellations after `registrationDeadline` return `409 DEADLINE_PASSED` (higher priority than `SCHEDULE_CONFLICT`); capacity cannot drop below active count. | `server/tests/unit/event-update-and-deadline.unit.test.ts` (`TEST-39`), `server/tests/api/events-update.api.test.ts` (`TEST-40`–`TEST-43`), `client/tests/EventEditAndDeadline.test.tsx` (`TEST-44`) |
| **Authentication, RBAC & ownership privacy (`BR-04`, `BR-05`, `NFR-01`, `NFR-02`)** | Unauthenticated requests get `401`; `ORGANIZER` cannot register (`403 FORBIDDEN_ROLE`); participants cannot read/cancel others' registrations (`403 FORBIDDEN_OWNERSHIP`); non-owning organizers cannot read rosters or summaries. | `server/tests/api/auth.api.test.ts`, `server/tests/api/registrations.api.test.ts` (`TEST-26`, `TEST-28`), `server/tests/api/organizer-roster.api.test.ts` (`TEST-33`, `TEST-34`) |
| **Event creation, Lab 6 trim validation & discovery (`FR-02`, `FR-03`, `BR-01`, `#44`)** | Valid event publication, whitespace-trimmed description validation (`#44`), and catalog seat counts remain intact. | `server/tests/unit/event-rules.unit.test.ts`, `server/tests/api/events.api.test.ts`, `client/tests/CreateEvent.test.tsx`, `client/tests/EventCatalog.test.tsx` |
| **Cancellation seat release & non-conflicting re-registration (`FR-09`, `BR-08`, `F-06`)** | Cancelling a `REGISTERED` seat transitions to `CANCELLED` and increments `remainingSeats`; re-registering without an overlapping active event reactivates the existing row with its original `registrationNumber`. | `server/tests/unit/registration-lifecycle.unit.test.ts` (`TEST-46`), `server/tests/api/registration-cancel.api.test.ts` (`TEST-47`–`TEST-50`), `client/tests/RegistrationCancel.test.tsx` (`TEST-51`) |
| **Organizer check-in & attendance summary (`FR-10`, `FR-11`, `BR-09`, `BR-10`, `F-07`, `F-08`)** | Check-in (`REGISTERED` $\rightarrow$ `ATTENDED`) state guards and server-computed attendance/skill-hour metrics remain unaffected. | `server/tests/api/checkin.api.test.ts` (`TEST-54`–`TEST-56`), `server/tests/unit/attendance-summary.unit.test.ts` (`TEST-59`), `server/tests/api/event-summary.api.test.ts` (`TEST-60`–`TEST-61`), `client/tests/OrganizerCheckIn.test.tsx`, `client/tests/OrganizerAttendanceSummary.test.tsx` |
| **End-to-end Sprint 1 & Sprint 2 user journeys (`NFR-05`)** | Core login, event discovery, registration, cancellation, check-in, and responsive UI journeys pass without regression. | `client/tests/MyRegistrations.test.tsx`, `e2e/tests/auth-and-access.spec.ts`, `e2e/tests/organizer-journey.spec.ts`, `e2e/tests/participant-journey.spec.ts`, `e2e/tests/sprint2-lifecycle.spec.ts` |
