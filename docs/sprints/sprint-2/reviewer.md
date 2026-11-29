# Sprint 2 — Peer Review Record

**Author:** Kusumas Kerdbankram — 67070505209 — GitHub: @Mw-209  
**Peer reviewer:** Thitikan Tiranobpakan — 67070505213 — GitHub: @thitikan48  

## Pull Request Review Record

Every pull request was opened by one of us and reviewed by the other, following the CPE 334 engineering standard (authors never approve or merge their own PRs). Each Sprint 2 issue was reviewed and verified on `sprint2-staging` before inclusion in the Deliverable 2 candidate.

| Issue | PR | Branch | Author | Reviewer | Reviewer verdict |
|:-----:|:--:|--------|--------|----------|------------------|
| [32](https://github.com/Mw-209/TH-011_SoftCookie/issues/32) | [38](https://github.com/Mw-209/TH-011_SoftCookie/pull/38) | `feature/32-sprint2-contracts` | Thitikan | Kusumas | Approved |
| [33](https://github.com/Mw-209/TH-011_SoftCookie/issues/33) | [39](https://github.com/Mw-209/TH-011_SoftCookie/pull/39) | `feature/33-f05-deadlines-capacity` | Thitikan | Kusumas | Approved |
| [34](https://github.com/Mw-209/TH-011_SoftCookie/issues/34) | [40](https://github.com/Mw-209/TH-011_SoftCookie/pull/40) | `feature/34-f06-registration-cancellation` | Thitikan | Kusumas | Approved |
| [35](https://github.com/Mw-209/TH-011_SoftCookie/issues/35) | [42](https://github.com/Mw-209/TH-011_SoftCookie/pull/42) | `feature/35-f07-participant-checkin` | Kusumas | Thitikan | Approved |
| [36](https://github.com/Mw-209/TH-011_SoftCookie/issues/36) | [43](https://github.com/Mw-209/TH-011_SoftCookie/pull/43) | `feature/36-sprint3-f08-progress` | Kusumas | Thitikan | Approved |
| [37](https://github.com/Mw-209/TH-011_SoftCookie/issues/37) | [45](https://github.com/Mw-209/TH-011_SoftCookie/pull/45) | `feature/37-deliverable2-release` | Kusumas | Thitikan | Approved |

---

### Detailed Review Exchanges

#### Issue 32 : [S2-1] Sprint 2 Engineering Contracts & Feature Specifications (Parts A-E) PR #38
```
Kusumas's review comment :
Great job on the Sprint 2 contracts! All requirements (FR-07 through FR-10) and business rules (BR-06 through BR-09) are mapped cleanly to AC-21 through AC-34 with Given-When-Then criteria. The master planned test table covers TEST-39 through TEST-58 and CI is configured for sprint2-staging. Approved!

Thitikan's response :
Thanks for reviewing! I'll merge into sprint2-staging now.
```

#### Issue 33 : [S2-2] F-05: Registration Deadlines & Event Capacity Management PR #39
```
Kusumas's review comment :
Looks solid! Capacity floor (BR-07) and deadline cutoff (BR-06) properly enforced in service and API with 409 status codes. The EventEditForm on Organizer Controls handles inline validation and error retention cleanly. Tests TEST-39 through TEST-44 pass in CI. Approved!

Thitikan's response :
Thanks a lot for checking! Merging.
```

#### Issue 34 : [S2-3] F-06: Participant Registration Cancellation & Re-Registration PR #40
```
Kusumas's review comment :
Everything looks good. Cancellation releases the seat immediately, state transition to CANCELLED works as expected, and re-registration reuses the existing row with updated registeredAt. Ownership guard (BR-05) rejects non-owners with 403. All tests pass. Approved!

Thitikan's response :
Thanks! Merging into sprint2-staging.
```

#### Issue 35 : [S2-4] F-07: Participant Check-In & Attendance Recording PR #42
This was the review round that required retrospective TDD evidence documentation, so both the request and response are recorded:
```
Thitikan's review comment :
Thanks! Code matches the F-07 contract and CI is green. One things before I approve:
1. TDD evidence (required by the F-07 DoD): 8cdfda3 adds tests and implementation together, so there is no RED step. Please don't rewrite history. Instead, run the new tests against the base 0b15242 (RED), then on this branch (GREEN), and add both outputs with the commit SHAs to the PR description.

Kusumas's response :
Thank you for pointing that out! I ran the check-in test suite against commit 0b15242 (RED baseline), confirming that tests failed to compile and execute because the check-in endpoints and service functions did not exist yet. Then ran against commit 8cdfda3 / e07a06a (GREEN), where all 5 tests passed cleanly. Both outputs and commit SHAs have been added to the PR description.

Thitikan's review comment :
Perfect, honest evidence recorded without rewriting git history. Approved and ready to merge!
```

#### Issue 36 : [S3-1] Sprint 3 Contracts (F-08) & Initial Working Progress PR #43
```
Thitikan's review comment :
Sprint 3 contracts for F-08 are well-documented (AC-35 through AC-39, TEST-59 through TEST-65). The initial working progress on server-authoritative attendance summary (calculateAttendanceMetrics, getEventSummary, GET /api/events/:id/summary, and UI Attendance Summary card) passes all unit, API, and UI tests (TEST-59 to TEST-62). Approved for Deliverable 2 checkpoint!

Kusumas's response :
Thanks for reviewing!
```

#### Issue 37 : [S2-5] Deliverable 2 Traceability, E2E Regression & GCP Candidate Release PR #45
```
Thitikan's review comment :
Playwright E2E lifecycle tests (E2E-08, E2E-09, E2E-10 in sprint2-lifecycle.spec.ts) cover capacity updates, cancellation/re-registration, and organizer check-in. Traceability matrix, specifications, and README are up to date. Approved for release PR to main!

Kusumas's response :
Thank you for the thorough review and great teamwork throughout Sprint 2!
```

---

## Team Contribution Summary

| Team Member | Student ID | GitHub Username | Role & Contributions | Estimated Contribution |
| :--- | :--- | :--- | :--- | :---: |
| **Kusumas Kerdbankram** | 67070505209 | `Mw-209` | F-07 check-in backend/frontend implementation & testing (Issue #35), Sprint 3 contracts & F-08 attendance summary (Issue #36), Deliverable 2 Playwright E2E lifecycle regression tests, traceability, and release documentation (Issue #37), peer reviews for Issues #32, #33, #34 | **50%** |
| **Thitikan Tiranobpakan** | 67070505213 | `thitikan48` | Sprint 2 contracts & planning (Issue #32), F-05 capacity & deadline management implementation & testing (Issue #33), F-06 registration cancellation & re-registration (Issue #34), peer reviews for Issues #35, #36, #37, TDD verification audits | **50%** |
