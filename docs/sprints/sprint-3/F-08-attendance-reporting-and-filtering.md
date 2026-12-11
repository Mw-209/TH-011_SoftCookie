# Feature Engineering Contract — F-08: Attendance Reporting, Event Summaries & Filtering

**Sprint:** Sprint 3 (`feature/36-sprint3-f08-progress` Issue `#36` & `feature/54-f08-catalog-search-filter` Issue `#54`)  
**Feature ID:** `F-08`  
**Linked Requirements:** `FR-11`, `FR-12`, `BR-04`, `BR-05`, `BR-10`, `NFR-02`, `NFR-04`, `NFR-05`  
**Dependencies:** `F-02` (Event Catalog), `F-06` (Registration Cancellation), `F-07` (Participant Check-In)  
**Contract Version:** 2.0 (Final Release — `FR-11` & `FR-12` Implemented & Verified)  
**Last Updated:** 2026-12-11  

---

## 1. Feature Goal and Workflows

`F-08` delivers two interrelated discovery and reporting workflows to conclude the University Skill-Building Event Registration System baseline:

1. **Server-Authoritative Attendance Reporting & Event Summaries (`FR-11`, `BR-10`):**
   - Owning `ORGANIZER` accesses the event roster or dedicated summary view to inspect authoritative attendance metrics:
     - Event capacity, registered count (active, not checked in), cancelled count, attended count, total active registrations (`registeredCount + attendedCount`), and remaining seats.
     - Attendance rate: $\text{ROUND}\left(\frac{\text{attendedCount}}{\text{registeredCount} + \text{attendedCount}} \times 100, 2\right)$ when $(\text{registeredCount} + \text{attendedCount}) > 0$, else $0.00\%$.
     - Total skill hours delivered: $\text{attendedCount} \times \text{event.skillHours}$.
   - All calculations are performed on the server inside PostgreSQL / service layer to maintain audit integrity (`BR-10`).
   - Role and ownership boundaries strictly enforced (`BR-04`, `BR-05`).

2. **Event Catalog Search, Filtering & Sorting (`FR-12`, `NFR-04`):**
   - Authenticated users (`PARTICIPANT`, `ORGANIZER`) on `/events` can:
     - Search events by keyword matching `title`, `location`, or `eventCode` (case-insensitive substring match).
     - Filter events by `skillCategory` (`TECHNICAL`, `DATA_AI`, `COMMUNICATION`, `CAREER` — matching `server/prisma/schema.prisma` and `docs/srs.md`).
     - Filter by seat availability (`onlyAvailable=true` or `availability=open` with remaining seats $> 0$ vs. `all`).
     - Sort by date (`startAt_asc`, `startAt_desc`) or publication recency (`createdAt_desc`) with clean responsive empty states (`"No matching events"` + `"Clear filters"`).

---

## 2. Scope & Sprint Breakdown

* **Sprint 2 Deliverable 2 Checkpoint Scope (Initial Working Progress in Issue #36):**
  * Complete Sprint 3 Engineering Contracts (`docs/sprints/sprint-3/*`).
  * Server-authoritative attendance summary endpoint: `GET /api/events/:id/summary`.
  * Pure calculation unit tests (`UNIT-09` / `TEST-59`) covering `BR-10` rounding and division by zero.
  * API integration tests (`API-31`, `API-32` / `TEST-60`, `TEST-61`) covering accurate metric calculation and 401/403/404 security boundaries.
  * Attendance Summary metric card component on `/organizer/events/:id/registrations` (`UI-11` / `TEST-62`).
* **Sprint 3 Final Completion Scope (Completed in Issue `#54` / PR `#56` & Issue `#55`):**
  * Backend `parseEventListFilter` and query filtering/sorting on `GET /api/events` (`FR-12`, `TEST-63`: `UNIT-10` & `API-33`).
  * Event Catalog search, `skillCategory` selector, `Available seats only` toggle, sort selector, `Clear filters`, and `"No matching events"` state on `/events` (`TEST-64`: `UI-12`).
  * Full E2E verification (`TEST-65`: `E2E-11` in `e2e/tests/sprint3-reporting.spec.ts`), `deploy/smoke_test.py` fix, final traceability & release (`Issue #55`).

---

## 3. Layer Specifications

### 3.1 Data Layer
* **No Prisma schema migration required.** All necessary fields and enums (`Event.capacity`, `Event.skillHours`, `RegistrationStatus.REGISTERED`, `RegistrationStatus.ATTENDED`, `RegistrationStatus.CANCELLED`) already exist in PostgreSQL via Prisma.

### 3.2 REST API Specification

#### `GET /api/events/:id/summary`
* **Auth:** Owning `ORGANIZER` only (`BR-04`, `BR-05`).
* **Request:** No body.
* **Validation & Business Rules:**
  * Event `:id` must exist $\rightarrow$ else `404 NOT_FOUND`.
  * Ownership (`BR-05`): `event.organizerId === currentUser.id` $\rightarrow$ else `403 FORBIDDEN_OWNERSHIP`.
  * Role (`BR-04`): `currentUser.role === 'ORGANIZER'` $\rightarrow$ else `403 FORBIDDEN_ROLE`.
  * Unauthenticated $\rightarrow$ `401 UNAUTHENTICATED`.
* **Success (`200 OK`):**
  ```json
  {
    "data": {
      "summary": {
        "eventId": "event-uuid",
        "eventCode": "EVT-2026-0001",
        "title": "Full-Stack TypeScript Workshop",
        "skillCategory": "TECHNICAL",
        "skillHours": 3,
        "capacity": 20,
        "registeredCount": 5,
        "cancelledCount": 2,
        "attendedCount": 10,
        "activeRegistrationsCount": 15,
        "remainingSeats": 5,
        "attendanceRatePercent": 66.67,
        "totalSkillHoursDelivered": 30
      }
    }
  }
  ```

#### `GET /api/events` (Extended with `FR-12` Query Parameters)
* **Auth:** Any authenticated user (`PARTICIPANT` or `ORGANIZER`; `401 UNAUTHENTICATED` otherwise).
* **Query Parameters (all optional):**
  * `search`: Trimmed case-insensitive substring matching `title`, `location`, or `eventCode`.
  * `category`: `TECHNICAL` | `DATA_AI` | `COMMUNICATION` | `CAREER` (or `ALL` / empty). Invalid values return `400 VALIDATION_ERROR`.
  * `onlyAvailable` (`true`/`false`/`1`/`0`) or `availability` (`open`/`all`): When enabled, returns only events with `remainingSeats > 0`. Invalid values return `400 VALIDATION_ERROR`.
  * `sort`: `startAt_asc` (default) | `startAt_desc` | `createdAt_desc`. Invalid values return `400 VALIDATION_ERROR`.
* **Success (`200 OK`):** `{ "data": { "events": PublicEvent[] } }`.

---

## 4. Acceptance Criteria (Given–When–Then)

| AC ID | Given–When–Then Acceptance Criterion | Linked Reqs |
| :--- | :--- | :--- |
| **AC-35** | **Given** an authenticated owning `ORGANIZER`, **when** requesting `GET /api/events/:id/summary`, **then** the backend returns `200 OK` with exact server-computed metrics (`capacity`, `registeredCount`, `cancelledCount`, `attendedCount`, `activeRegistrationsCount`, `remainingSeats`, `attendanceRatePercent`, and `totalSkillHoursDelivered`) per `BR-10`. | `FR-11`, `BR-10`, `NFR-03` |
| **AC-36** | **Given** an event with zero active registrations (`registeredCount + attendedCount === 0`), **when** fetching `GET /api/events/:id/summary`, **then** `attendanceRatePercent` is strictly `0` (or `0.0`), and `totalSkillHoursDelivered` is `0`. | `FR-11`, `BR-10` |
| **AC-37** | **Given** a non-owning `ORGANIZER`, a `PARTICIPANT`, or an unauthenticated user, **when** requesting `GET /api/events/:id/summary`, **then** the backend rejects with `403 FORBIDDEN_OWNERSHIP`, `403 FORBIDDEN_ROLE`, or `401 UNAUTHENTICATED`; if the event does not exist, returns `404 NOT_FOUND`. | `BR-04`, `BR-05`, `NFR-02` |
| **AC-38** | **Given** an owning `ORGANIZER` viewing `/organizer/events/:id/registrations`, **when** the page loads, **then** an Attendance Summary card displays the server-authoritative metrics (attendance rate, delivered skill hours, attended vs. registered) alongside the roster. | `FR-11`, `BR-10`, `NFR-05` |
| **AC-39** | **Given** an authenticated user on `/events`, **when** applying keyword search (`title`, `location`, `eventCode`), category filter, availability toggle, or sort order, **then** the list dynamically updates matching records and displays an appropriate `"No matching events"` empty state with `"Clear filters"` if no matches occur. | `FR-12`, `NFR-04`, `NFR-05` |

---

## 5. Software Test Specification (STS)

| Test ID | Level | AC | Precondition & Action | Expected Result | Test File | Status |
| :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| **TEST-59** | Unit (`UNIT-09`) | `AC-35`, `AC-36` | Pure test `calculateAttendanceMetrics`: zero registrations, mixed registrations, rounding to 2 decimals. | Returns exact formula values per `BR-10` (no division by zero). | `server/tests/unit/attendance-summary.unit.test.ts` | **Passed** |
| **TEST-60** | API (`API-31`) | `AC-35`, `AC-36` | Owning organizer requests `GET /api/events/:id/summary` for event with registered, attended, and cancelled rows. | `200 OK` with complete summary payload matching database state. | `server/tests/api/event-summary.api.test.ts` | **Passed** |
| **TEST-61** | API (`API-32`) | `AC-37` | Non-owner organizer, participant, and unauthenticated requests to `GET /api/events/:id/summary`. | Returns `403 FORBIDDEN_OWNERSHIP`, `403 FORBIDDEN_ROLE`, `401 UNAUTHENTICATED`, and `404 NOT_FOUND`. | `server/tests/api/event-summary.api.test.ts` | **Passed** |
| **TEST-62** | UI (`UI-11`) | `AC-38` | Render `OrganizerRosterPage` and inspect Attendance Summary Panel elements. | Displays Attendance Rate %, Delivered Skill Hours, and counts. | `client/tests/OrganizerAttendanceSummary.test.tsx` | **Passed** |
| **TEST-63** | Unit & API (`UNIT-10`, `API-33`) | `AC-39`, `NFR-04` | Validate `parseEventListFilter` normalization/errors and test `GET /api/events` search, category, availability, sort (`startAt_asc`, `startAt_desc`, `createdAt_desc`), `401`, and `400`. | Returns exact filtered/sorted subset in `< 500 ms`; rejects invalid params with `400 VALIDATION_ERROR`. | `server/tests/unit/event-catalog-filter.unit.test.ts`, `server/tests/api/event-catalog-filter.api.test.ts` | **Passed** |
| **TEST-64** | UI (`UI-12`) | `AC-39` | Event catalog page search bar, category select, availability toggle, empty state, and `Clear filters`. | Filters displayed cards in real time; shows `"No matching events"` and resets cleanly. | `client/tests/EventCatalogFilter.test.tsx` | **Passed** |
| **TEST-65** | E2E (`E2E-11`) | `AC-35`–`39` | End-to-end participant catalog search/filter and organizer check-in updating Attendance Summary Panel (`0%` → `50%`). | Verified across full browser workflows (`31/31` E2E scenarios passing). | `e2e/tests/sprint3-reporting.spec.ts` | **Passed** |

---

## 6. Definition of Done
- [x] Contract published and committed to repository before implementation code (`PR #43`).
- [x] Attendance summary workflow (`FR-11`, `BR-10`) implemented and verified: `GET /api/events/:id/summary` and Attendance Summary Panel (`TEST-59`–`TEST-62`).
- [x] Event catalog search, filtering, and sorting (`FR-12`, `AC-39`) implemented with TDD RED (`37e7fb5`) → GREEN (`c9080f6`) and verified (`TEST-63`–`TEST-65`, `PR #56`).
- [x] All automated tests passing in CI (`test-and-docker` Run `#48807261640`: 213 server + 102 client = 315 Vitest tests, 0 failed, 0 skipped) and Playwright E2E (`31/31` scenarios).
