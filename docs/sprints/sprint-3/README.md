# Sprint 3 Engineering Contracts, Test Plan (STS) & Definition of Done

**Course:** CPE 334 — Introduction to Software Engineering in the Age of AI Agents (Semester 1/2026)  
**Project Theme:** Theme 3 — Event Registration and Attendance System (University Skill-Building Context)  
**Team Name:** TH-011_SoftCookie  
**Sprint:** Sprint 3 (Attendance Reporting, Event Summaries, Filtering & Final Delivery)  
**Document Version:** 2.0 (Final Release — Complete Sprint 3 Verification)  
**Last Updated:** 2026-12-11  
**Integration Branch:** `sprint3-staging` $\rightarrow$ `main`

---

## 1. Sprint 3 Goal and Contract Index

### 1.1 Sprint 3 Goal
Complete the final vertical slice of the University Skill-Building Event Registration System and verify 100% baseline traceability across Sprints 1–3 and Labs 5–7:
1. **Attendance Reporting & Event Summaries (`F-08`, `FR-11`, `BR-10`):** Server-computed organizer attendance summary dashboard per event (`GET /api/events/:id/summary`).
2. **Event Catalog Search, Filtering & Sorting (`F-08`, `FR-12`, `AC-39`):** Responsive keyword search (`title`, `location`, `eventCode`), `skillCategory` filter (`TECHNICAL`, `DATA_AI`, `COMMUNICATION`, `CAREER`), `Available seats only` toggle, and sort controls (`startAt_asc`, `startAt_desc`, `createdAt_desc`) on `/events`.
3. **Cross-Sprint Hardening & Final Release Verification:** 100% baseline traceability (`FR-01`–`FR-12`, `BR-01`–`BR-11`, `NFR-01`–`NFR-05`), `deploy/smoke_test.py` fix, Lab 6 UAT handoff synced onto `main`, full Vitest (`315/315`) + Playwright E2E (`31/31`) regression verification, and final GCP Cloud Run release.

### 1.2 Sprint 3 Feature Contracts

| Feature ID | Feature Name | Contract Document | Linked Requirements | Acceptance Criteria | Automated Tests |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **F-08** | Attendance Reporting, Event Summaries & Event Filtering | [`F-08-attendance-reporting-and-filtering.md`](./F-08-attendance-reporting-and-filtering.md) | `FR-11`, `FR-12`, `BR-04`, `BR-05`, `BR-10`, `NFR-02`, `NFR-04`, `NFR-05` | `AC-35` – `AC-39` | `TEST-59` – `TEST-65` (`UNIT-09`–`10`, `API-31`–`33`, `UI-11`–`12`, `E2E-11`) |

* **Companion Sprint 3 Process Documents:**
  * [`reviewer.md`](./reviewer.md) — Sprint 3 Peer Review Log, Issue/PR Chains & Contribution Summary.
  * [`ai-use.md`](./ai-use.md) — Sprint 3 AI Agent Declaration, Selected Prompts & Reflection.

---

## 2. Sprint 3 Issue & Delivery Completion Summary

| Issue | PR | Scope Description | Author | Reviewer | Status |
| :---: | :---: | :--- | :---: | :---: | :---: |
| **`#36`** (`S3-1`) | **`#43`** | Sprint 3 `F-08` contracts + `GET /api/events/:id/summary`, `calculateAttendanceMetrics`, Attendance Summary Panel (`TEST-59`–`TEST-62`). | Kusumas (`@Mw-209`) | Thitikan (`@thitikan48`) | **Merged & Verified** |
| **`#54`** (`S3-2`) | **`#56`** | `FR-12` catalog search, category filter, availability toggle, sort (`parseEventListFilter`, `listEvents`, `EventCatalogPage`), `TEST-63`–`TEST-65` (`E2E-11`), `workers: 1`, `ci-docker.yml` `sprint3-staging` trigger, and `deploy/smoke_test.py` fix (`5c3b4af`). | Kusumas (`@Mw-209`) | Thitikan (`@thitikan48`) | **Merged & Verified** |
| **`#55`** (`S3-3`) | *Release PR* | Final traceability & documentation sync (`README.md`, `docs/features.md`, `docs/traceability.md`, `docs/sprints/sprint-3/*`, Lab 6 UAT doc sync), final `sprint3-staging` $\rightarrow$ `main` release, tag, and GCP deployment verification. | Thitikan (`@thitikan48`) | Kusumas (`@Mw-209`) | **In Progress (Final Release)** |

---

## 3. Master Planned-Test Table (Sprint 3 STS)

| Test ID | Type ID | Level | Req / AC | What It Tests | Expected Result | Automated Test File | Status |
| :--- | :---: | :---: | :---: | :--- | :--- | :--- | :---: |
| **TEST-59** | `UNIT-09` | Unit | `AC-35`, `AC-36`, `BR-10` | `calculateAttendanceMetrics` rounding & zero-division guard | Exact 2-decimal attendance rate and skill hours delivered; `0` when active count is `0` | `server/tests/unit/attendance-summary.unit.test.ts` | **Passed** |
| **TEST-60** | `API-31` | API | `AC-35`, `AC-36`, `FR-11` | Owning organizer `GET /api/events/:id/summary` with mixed statuses | `200 OK` with server-authoritative summary matching DB | `server/tests/api/event-summary.api.test.ts` | **Passed** |
| **TEST-61** | `API-32` | API | `AC-37`, `BR-04`, `BR-05` | Non-owner organizer, participant, anonymous, and unknown event summary calls | `403 FORBIDDEN_OWNERSHIP`, `403 FORBIDDEN_ROLE`, `401`, `404` | `server/tests/api/event-summary.api.test.ts` | **Passed** |
| **TEST-62** | `UI-11` | UI | `AC-38`, `FR-11` | Attendance Summary Panel rendering on `OrganizerRosterPage` | Displays Attendance Rate %, Delivered Skill Hours, and active/attended counts | `client/tests/OrganizerAttendanceSummary.test.tsx` | **Passed** |
| **TEST-63** | `UNIT-10` / `API-33` | Unit & API | `AC-39`, `FR-12`, `NFR-04` | `parseEventListFilter` & `GET /api/events` search, category, `onlyAvailable`, sort (`startAt_asc`, `startAt_desc`, `createdAt_desc`), `401`, `400` (**TDD RED `37e7fb5` $\rightarrow$ GREEN `c9080f6`**) | Returns filtered/sorted events `< 500 ms`; rejects invalid query params (`400 VALIDATION_ERROR`) | `server/tests/unit/event-catalog-filter.unit.test.ts`, `server/tests/api/event-catalog-filter.api.test.ts` | **Passed** |
| **TEST-64** | `UI-12` | UI | `AC-39`, `FR-12`, `NFR-05` | `EventCatalogPage` search input, category select, availability checkbox, `"No matching events"`, and `Clear filters` | Dynamically updates displayed cards and empty state cleanly | `client/tests/EventCatalogFilter.test.tsx` | **Passed** |
| **TEST-65** | `E2E-11` | E2E | `AC-35`–`39` | Participant searches/filters catalog; organizer checks in participant and verifies summary updates (`0%` $\rightarrow$ `50%`) | Verified end-to-end across full browser workflow (`31/31` E2E scenarios) | `e2e/tests/sprint3-reporting.spec.ts` | **Passed** |

---

## 4. Sprint 3 Definition of Done (DoD)
- [x] Sprint 3 `F-08` contract (`AC-35`–`AC-39`, `TEST-59`–`TEST-65`) committed prior to implementation (`Issue #36`, `PR #43`).
- [x] Attendance summary (`FR-11`, `BR-10`) and event catalog search/filtering/sorting (`FR-12`) implemented with TDD RED (`37e7fb5`) $\rightarrow$ GREEN (`c9080f6`) and teammate-reviewed PR (`PR #56`).
- [x] Full CI pipeline (`ci-docker.yml` Run `#48807261640`) passing on `sprint3-staging`: **213 server tests + 102 client tests = 315/315 passed** (0 failed, 0 skipped) + clean Docker build.
- [x] Full Playwright E2E regression (`E2E-01`–`E2E-11`, 31 scenarios) passing locally with `workers: 1`.
- [x] Traceability matrix, feature inventory, `README.md`, Sprint 3 reviewer/AI-use logs, and Lab 6 UAT handoff synchronized for final release (`Issue #55`).
- [ ] Final release PR (`sprint3-staging` $\rightarrow$ `main`) reviewed, merged, tagged, deployed to GCP Cloud Run, and verified post-deployment.
