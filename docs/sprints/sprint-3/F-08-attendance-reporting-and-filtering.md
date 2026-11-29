# Feature Engineering Contract — F-08: Attendance Reporting, Event Summaries & Filtering

**Sprint:** Sprint 3 (`feature/36-sprint3-f08-progress` (Issue #36))  
**Feature ID:** `F-08`  
**Linked Requirements:** `FR-11`, `FR-12`, `BR-04`, `BR-05`, `BR-10`, `NFR-02`, `NFR-04`, `NFR-05`  
**Dependencies:** `F-02` (Event Catalog), `F-06` (Registration Cancellation), `F-07` (Participant Check-In)  
**Contract Version:** 1.0 (Pre-Implementation Specification)  
**Last Updated:** 2026-11-28  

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
     - Filter events by `skillCategory` (`TECHNICAL`, `LEADERSHIP`, `COMMUNICATION`, `CREATIVITY`).
     - Filter by seat availability (`open` with remaining seats $> 0$ vs. `all`).
     - Sort by date (`startAt` ascending/descending) with clean responsive empty states.

---

## 2. Scope & Sprint Breakdown

* **Sprint 2 Deliverable 2 Checkpoint Scope (Initial Working Progress in Issue #36):**
  * Complete Sprint 3 Engineering Contracts (`docs/sprints/sprint-3/*`).
  * Server-authoritative attendance summary endpoint: `GET /api/events/:id/summary`.
  * Pure calculation unit tests (`UNIT-09` / `TEST-59`) covering `BR-10` rounding and division by zero.
  * API integration tests (`API-31`, `API-32` / `TEST-60`, `TEST-61`) covering accurate metric calculation and 401/403/404 security boundaries.
  * Attendance Summary metric card component on `/organizer/events/:id/registrations` (`UI-11` / `TEST-62`).
* **Remaining Sprint 3 Scope (Final Completion Target: 13 December 2026):**
  * Catalog keyword search and category/availability filter controls on `/events` (`FR-12`, `TEST-63`, `TEST-64`).
  * Full E2E verification (`E2E-11` / `TEST-65`).
  * Cross-sprint defect resolution, accessibility audit, final demo video, and PDF report.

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

---

## 4. Acceptance Criteria (Given–When–Then)

| AC ID | Given–When–Then Acceptance Criterion | Linked Reqs |
| :--- | :--- | :--- |
| **AC-35** | **Given** an authenticated owning `ORGANIZER`, **when** requesting `GET /api/events/:id/summary`, **then** the backend returns `200 OK` with exact server-computed metrics (`capacity`, `registeredCount`, `cancelledCount`, `attendedCount`, `activeRegistrationsCount`, `remainingSeats`, `attendanceRatePercent`, and `totalSkillHoursDelivered`) per `BR-10`. | `FR-11`, `BR-10`, `NFR-03` |
| **AC-36** | **Given** an event with zero active registrations (`registeredCount + attendedCount === 0`), **when** fetching `GET /api/events/:id/summary`, **then** `attendanceRatePercent` is strictly `0` (or `0.0`), and `totalSkillHoursDelivered` is `0`. | `FR-11`, `BR-10` |
| **AC-37** | **Given** a non-owning `ORGANIZER`, a `PARTICIPANT`, or an unauthenticated user, **when** requesting `GET /api/events/:id/summary`, **then** the backend rejects with `403 FORBIDDEN_OWNERSHIP`, `403 FORBIDDEN_ROLE`, or `401 UNAUTHENTICATED`; if the event does not exist, returns `404 NOT_FOUND`. | `BR-04`, `BR-05`, `NFR-02` |
| **AC-38** | **Given** an owning `ORGANIZER` viewing `/organizer/events/:id/registrations`, **when** the page loads, **then** an Attendance Summary card displays the server-authoritative metrics (attendance rate, delivered skill hours, attended vs. registered) alongside the roster. | `FR-11`, `BR-10`, `NFR-05` |
| **AC-39** | **Given** an authenticated user on `/events`, **when** applying keyword search (`title`, `location`, `eventCode`), category filter, or availability toggle, **then** the list dynamically updates matching records and displays an appropriate empty state if no matches occur. | `FR-12`, `NFR-04`, `NFR-05` |

---

## 5. Software Test Specification (STS)

| Test ID | Level | AC | Precondition & Action | Expected Result | Test File | Target Phase |
| :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| **TEST-59** | Unit | `AC-35`, `AC-36` | Pure test `calculateAttendanceMetrics`: zero registrations, mixed registrations, rounding to 2 decimals. | Returns exact formula values per `BR-10` (no division by zero). | `server/tests/unit/attendance-summary.unit.test.ts` | **Deliverable 2** |
| **TEST-60** | API | `AC-35`, `AC-36` | Owning organizer requests `GET /api/events/:id/summary` for event with registered, attended, and cancelled rows. | `200 OK` with complete summary payload matching database state. | `server/tests/api/event-summary.api.test.ts` | **Deliverable 2** |
| **TEST-61** | API | `AC-37` | Non-owner organizer, participant, and unauthenticated requests to `GET /api/events/:id/summary`. | Returns `403 FORBIDDEN_OWNERSHIP`, `403 FORBIDDEN_ROLE`, `401 UNAUTHENTICATED`, and `404 NOT_FOUND`. | `server/tests/api/event-summary.api.test.ts` | **Deliverable 2** |
| **TEST-62** | UI | `AC-38` | Render `OrganizerRosterPage` and inspect Attendance Summary Panel elements. | Displays Attendance Rate %, Delivered Skill Hours, and counts. | `client/tests/OrganizerAttendanceSummary.test.tsx` | **Deliverable 2** |
| **TEST-63** | Unit/API | `AC-39` | Catalog query filtering and sorting with various search strings and categories. | Returns correct filtered subset of events. | `server/tests/api/event-catalog-filter.api.test.ts` | Sprint 3 Final |
| **TEST-64** | UI | `AC-39` | Event catalog page search bar and category select interaction. | Filters displayed cards in real time; shows empty search state. | `client/tests/EventCatalogFilter.test.tsx` | Sprint 3 Final |
| **TEST-65** | E2E | `AC-35`–`39` | End-to-end organizer attendance reporting and participant catalog search. | Verified across full browser workflows. | `e2e/tests/sprint3-reporting.spec.ts` | Sprint 3 Final |

---

## 6. Definition of Done
- [ ] Contract published and committed to repository before implementation code.
- [ ] Initial Sprint 3 workflow implemented: `GET /api/events/:id/summary` and Attendance Summary Panel.
- [ ] Automated tests `TEST-59`, `TEST-60`, `TEST-61`, and `TEST-62` passing with zero regressions on existing suites.
- [ ] Remaining Sprint 3 tasks documented with clear ownership and completion target.
