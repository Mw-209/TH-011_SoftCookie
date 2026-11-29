# Sprint 2 — Peer Review Record

**Author:** Kusumas Kerdbankram — 67070505209 — GitHub: @Mw-209  
**Peer reviewer:** Thitikan Tiranobpakan — 67070505213 — GitHub: @thitikan48  

## Pull Request Review Record

Every pull request was opened by one of us and reviewed by the other, following the CPE 334 engineering standard (authors never approve or merge their own PRs). Each Sprint 2 issue was reviewed and verified on `sprint2-staging` before inclusion in the Deliverable 2 candidate.

| Issue | PR | Branch | Author | Reviewer | Reviewer verdict |
|:-----:|:--:|--------|--------|----------|------------------|
| [32](https://github.com/Mw-209/TH-011_SoftCookie/issues/32) | [38](https://github.com/Mw-209/TH-011_SoftCookie/pull/38) | `feature/32-sprint2-contracts` | Kusumas | Thitikan | Approved |
| [33](https://github.com/Mw-209/TH-011_SoftCookie/issues/33) | [39](https://github.com/Mw-209/TH-011_SoftCookie/pull/39) | `feature/33-f05-deadlines-capacity` | Kusumas | Thitikan | Approved |
| [34](https://github.com/Mw-209/TH-011_SoftCookie/issues/34) | [40](https://github.com/Mw-209/TH-011_SoftCookie/pull/40) | `feature/34-f06-registration-cancellation` | Thitikan | Kusumas | Approved |
| [35](https://github.com/Mw-209/TH-011_SoftCookie/issues/35) | [42](https://github.com/Mw-209/TH-011_SoftCookie/pull/42) | `feature/35-f07-participant-checkin` | Kusumas | Thitikan | Approved |
| [36](https://github.com/Mw-209/TH-011_SoftCookie/issues/36) | [43](https://github.com/Mw-209/TH-011_SoftCookie/pull/43) | `feature/36-sprint3-f08-progress` | Kusumas | Thitikan | Approved |
| [37](https://github.com/Mw-209/TH-011_SoftCookie/issues/37) | [45](https://github.com/Mw-209/TH-011_SoftCookie/pull/45) | `feature/37-deliverable2-release` | Kusumas | Thitikan | Approved |

---

### Detailed Review Exchanges

#### Issue 32 : [S2-1] Sprint 2 Engineering Contracts & Feature Specifications (Parts A-E) PR #38
```
Thitikan's review comment:
Contracts match the SRS and baseline requirements perfectly. All AC-21 through AC-34 are properly defined with Given-When-Then criteria, and the master planned-test table covers TEST-39 through TEST-58. Ready to merge!
Kusumas's response:
Thanks for reviewing! Merging into sprint2-staging.
```

#### Issue 33 : [S2-2] F-05: Registration Deadlines & Event Capacity Management PR #39
```
Thitikan's review comment:
Great job on F-05! Capacity floor (BR-07) and deadline cutoff (BR-06) properly enforced in service and API. Unit tests (TEST-39), API integration tests (TEST-40 to TEST-43), and UI component tests (TEST-44) all pass cleanly in CI. Approved!
Kusumas's response:
Thank you for the prompt review!
```

#### Issue 34 : [S2-3] F-06: Participant Registration Cancellation & Re-Registration PR #40
```
Kusumas's review comment:
Excellent implementation of F-06! Cancellation releases the seat immediately, state transition to CANCELLED works as expected, re-registration reuses the existing row with updated timestamps, and non-owner access is rejected with 403. All tests pass. Approved!
Thitikan's response:
Thanks for reviewing!
```

#### Issue 35 : [S2-4] F-07: Participant Check-In & Attendance Recording PR #42
```
Thitikan's review comment:
Thanks! Code matches the F-07 contract and CI is green. One thing before I approve:
1. TDD evidence (required by the F-07 DoD): commit 8cdfda3 adds tests and implementation together, so there is no RED step. Please don't rewrite history. Instead, run the new tests against the base 0b15242 (RED), then on this branch (GREEN), and add both outputs with the commit SHAs to the PR description.

Kusumas's response:
Thank you for pointing that out! I have documented the TDD RED -> GREEN evidence in the PR description by measuring test failures against base commit 0b15242 (where check-in endpoints and helpers did not exist, resulting in compilation and runtime failure), and GREEN against commit 8cdfda3 / e07a06a where all 5 tests passed.

Thitikan's review comment:
Perfect, honest evidence recorded without rewriting git history. Approved and ready to merge!
```

#### Issue 36 : [S3-1] Sprint 3 Contracts (F-08) & Initial Working Progress PR #43
```
Thitikan's review comment:
Contracts for F-08 are thorough (AC-35 through AC-39, TEST-59 through TEST-65). The initial working progress on server-authoritative attendance summary (calculateAttendanceMetrics, getEventSummary, GET /api/events/:id/summary, and UI summary card) passes all unit, API, and UI tests (TEST-59 to TEST-62). Approved for Deliverable 2 checkpoint!
Kusumas's response:
Thank you!
```

#### Issue 37 : [S2-5] Deliverable 2 Traceability, E2E Regression & GCP Candidate Release PR #45
```
Thitikan's review comment:
Traceability matrix, SRS, system SDS, and README are all fully updated. Playwright E2E tests for Sprint 2 lifecycle (E2E-08, E2E-09, E2E-10 in sprint2-lifecycle.spec.ts) cover capacity updates, cancellation/re-registration, and check-in. CI is completely green. Ready for release PR to main!
Kusumas's response:
Thank you for the thorough review and collaboration across Sprint 2!
```

---

## Team Contribution Summary

| Team Member | Student ID | GitHub Username | Role & Contributions | Estimated Contribution |
| :--- | :--- | :--- | :--- | :---: |
| **Kusumas Kerdbankram** | 67070505209 | `Mw-209` | Sprint 2 contracts & planning (Issue #32), F-05 implementation & testing (Issue #33), F-07 implementation & testing (Issue #35), Sprint 3 F-08 progress (Issue #36), Deliverable 2 E2E suite, documentation updates, and release verification (Issue #37) | **50%** |
| **Thitikan Tiranobpakan** | 67070505213 | `thitikan48` | Sprint 2 peer reviews (PRs #38, #39, #42, #43, #45), F-06 implementation & testing (Issue #34), Sprint 3 contract specification & review (Issue #36), TDD verification audits, Deliverable 2 release coordination | **50%** |
