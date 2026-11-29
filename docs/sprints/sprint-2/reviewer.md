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
| [37](https://github.com/Mw-209/TH-011_SoftCookie/issues/37) | [47](https://github.com/Mw-209/TH-011_SoftCookie/pull/47) | `feature/37-deliverable2-release` | Kusumas | Thitikan | Approved |

---

### Detailed Review Exchanges

#### Issue 32 : [S2-1] Sprint 2 Engineering Contracts & Feature Specifications (Parts A-E) PR #38
```
Kusumas's review comment :
Good

Thitikan's response :
Thanks
```

#### Issue 33 : [S2-2] F-05: Registration Deadlines & Event Capacity Management PR #39
```
Kusumas's review comment :
Great ! Everything looks good to me.

Thitikan's response :
OK
```

#### Issue 34 : [S2-3] F-06: Participant Registration Cancellation & Re-Registration PR #40
```
Kusumas's review comment :
Everything looks good. Reviewed the cancel/re-register flow, state guards, and UI changes — all match the F-06 spec. CI

Thitikan's response :
Thanks for the review!
```

#### Issue 35 : [S2-4] F-07: Participant Check-In & Attendance Recording PR #42
```
Thitikan's review comment :
Thanks! Code matches the F-07 contract and CI is green. One things before I approve

TDD evidence (required by the F-07 DoD): 8cdfda3 adds tests and implementation together, so there is no RED step. Please don't rewrite history. Instead, run the new tests against the base 0b15242 (RED), then on this branch (GREEN), and add both outputs with the commit SHAs to the PR description.

Kusumas's response :
Thanks for the review! I've updated the PR description with the retrospective TDD evidence comparing the pre-F07 base commit (0b15242) as RED against the feature branch commit (e07a06a) as GREEN, along with the detailed failure/passing test breakdowns.

Thitikan's review comment :
Approved. Code and tests look good, and CI is green. Thanks!
```

#### Issue 36 : [S3-1] Sprint 3 Contracts (F-08) & Initial Working Progress PR #43
```
Thitikan's review comment :
Approved. Contracts were committed before code, the BR-10 formulas and access guards are tested, and CI is green.

Kusumas's response :
Thanks!!
```
#### Issue 36 : [S2-5] Deliverable 2 Traceability, E2E Regression & GCP Candidate Release PR #47
```
Thitikan's review comment :
Thanks! CI is green and the E2E suite looks solid. A few accuracy fixes before I approve
1. reviewer.md: the #37 row links PR 45 (that's the Lab 6 fix). Please change it to PR 47.

Kusumas's response :
I've fixed it already!

Thitikan's review comment :
Approved. The PR link is fixed, CI is green, and the E2E suite and Deliverable 2 docs look good.
```
---

## Team Contribution Summary

| Team Member | Student ID | GitHub Username | Role & Contributions | Estimated Contribution |
| :--- | :--- | :--- | :--- | :---: |
| **Kusumas Kerdbankram** | 67070505209 | `Mw-209` | F-07 check-in backend/frontend implementation & testing (Issue #35), Sprint 3 contracts & F-08 attendance summary (Issue #36), Deliverable 2 Playwright E2E lifecycle regression tests, traceability, and release documentation (Issue #37), peer reviews for Issues #32, #33, #34 | **50%** |
| **Thitikan Tiranobpakan** | 67070505213 | `thitikan48` | Sprint 2 contracts & planning (Issue #32), F-05 capacity & deadline management implementation & testing (Issue #33), F-06 registration cancellation & re-registration (Issue #34), peer reviews for Issues #35, #36, #37, TDD verification audits | **50%** |
