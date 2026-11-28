# Sprint 3 Engineering Contracts, Test Plan (STS) & Definition of Done

**Course:** CPE 334 — Introduction to Software Engineering in the Age of AI Agents (Semester 1/2026)  
**Project Theme:** Theme 3 — Event Registration and Attendance System (University Skill-Building Context)  
**Team Name:** TH-011_SoftCookie  
**Sprint:** Sprint 3 (Attendance Reporting, Event Summaries, Filtering & Final Delivery)  
**Document Version:** 1.0 (Deliverable 2 Baseline Specification)  
**Last Updated:** 2026-11-28  
**Integration Branch:** `sprint2-staging` (Progress checkpoint for Deliverable 2) $\rightarrow$ `sprint3-staging` (Final Sprint 3 development)  

---

## 1. Sprint 3 Goal and Contract Index

### 1.1 Sprint 3 Goal
Complete the final vertical slice of the University Skill-Building Event Registration System:
1. **Attendance Reporting & Event Summaries (`F-08`, `FR-11`, `BR-10`):** Provide organizers with server-computed summary dashboards per event (`attendanceRatePercent`, `totalSkillHoursDelivered`, `attendedCount`, `registeredCount`, `cancelledCount`, `remainingSeats`).
2. **Event Catalog Search & Filtering (`F-08`, `FR-12`):** Provide participants and organizers with responsive keyword search, skill category filtering, and seat availability toggles on `/events`.
3. **Cross-Sprint Hardening & Final Verification:** Verify 100% baseline traceability (`FR-01`–`FR-12`, `BR-01`–`BR-10`, `NFR-01`–`NFR-05`), resolve UAT findings, and execute full multi-viewport E2E test suites.

### 1.2 Sprint 3 Feature Contracts

| Feature ID | Feature Name | Contract Document | Linked Requirements | Acceptance Criteria | Planned Tests |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **F-08** | Attendance Reporting, Event Summaries & Event Filtering | [`F-08-attendance-reporting-and-filtering.md`](./F-08-attendance-reporting-and-filtering.md) | `FR-11`, `FR-12`, `BR-04`, `BR-05`, `BR-10`, `NFR-02`, `NFR-04`, `NFR-05` | `AC-35` – `AC-39` | `TEST-59` – `TEST-65` (`UNIT-09`–`10`, `API-31`–`33`, `UI-11`–`12`, `E2E-11`) |

---

## 2. Deliverable 2 Checkpoint Progress vs. Remaining Sprint 3 Plan

In compliance with the CPE 334 Deliverable 2 requirements (29 Nov 2026), initial working progress is implemented and demonstrated on `sprint2-staging`:

### 2.1 Implemented at Deliverable 2 Checkpoint (Issue #36)
* Complete Sprint 3 Engineering Contracts committed (`docs/sprints/sprint-3/*`).
* Server-authoritative Attendance Summary API: `GET /api/events/:id/summary` enforcing `BR-04`, `BR-05`, and `BR-10`.
* Pure calculation service & Unit test: `calculateAttendanceMetrics` (`TEST-59` / `UNIT-09`).
* API integration suite: `TEST-60` (`API-31`), `TEST-61` (`API-32`).
* Frontend Attendance Summary Component on `/organizer/events/:id/registrations` (`TEST-62` / `UI-11`).

### 2.2 Remaining Sprint 3 Backlog (Target Completion: 13 December 2026)

| Work Item | Target Requirement | Scope Description | Owner | Target Completion |
| :--- | :--- | :--- | :--- | :--- |
| **Catalog Search & Filtering** | `FR-12`, `NFR-04` | Keyword search (`title`, `location`, `eventCode`), category filter, availability toggle on `/events` (`TEST-63`, `TEST-64`). | Kusumas (`Mw-209`) | 5 Dec 2026 |
| **UAT Defect Hardening** | Course Requirement | Resolve any defect findings reported during Lab 6 / Sprint 2 UAT and perform regression verification. | Thitikarn (`thitikan48`) | 7 Dec 2026 |
| **Full E2E & Multi-Viewport Suite** | `NFR-05`, `TEST-65` | Playwright `E2E-11` covering search through attendance summary workflows on desktop and mobile viewports. | Kusumas (`Mw-209`) | 9 Dec 2026 |
| **Final Release, Demo & Report** | Project Delivery | Final production deployment to GCP Cloud Run, demo video recording, and comprehensive engineering report PDF. | Both (`Mw-209`, `thitikan48`) | 13 Dec 2026 |

---

## 3. Sprint 3 Acceptance Criteria Summary

* **`AC-35` (Summary Calculation):** Owning organizer receives server-authoritative attendance metrics (`attendanceRatePercent` rounded to 2 decimals, `totalSkillHoursDelivered`, etc.) from `GET /api/events/:id/summary`.
* **`AC-36` (Zero Division Edge Case):** Zero active registrations cleanly returns `0.00%` attendance rate without runtime exception.
* **`AC-37` (Summary Security):** Non-owning organizers (`403 FORBIDDEN_OWNERSHIP`), participants (`403 FORBIDDEN_ROLE`), and unauthenticated requests (`401`) are rejected.
* **`AC-38` (Roster Summary UI):** Organizer roster displays summary metrics card above participant table.
* **`AC-39` (Catalog Search & Filter):** Search bar and filters on `/events` filter catalog dynamically.
