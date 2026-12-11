# Sprint 3 — Peer Review Record

**Co-Engineer:** Kusumas Kerdbankram — 67070505209 — GitHub: `@Mw-209`  
**Co-Engineer:** Thitikan Tiranobpakan — 67070505213 — GitHub: `@thitikan48`

## Pull Request Review Record

Every Sprint 3 pull request (and final release PR) was opened by one team member and reviewed/approved by the other, with automated `test-and-docker` CI verification before merging into `sprint3-staging` and releasing to `main`.

| Issue | PR | Branch | Author | Reviewer | CI Check | Reviewer Verdict |
| :---: | :---: | :--- | :---: | :---: | :---: | :---: |
| [36](https://github.com/Mw-209/TH-011_SoftCookie/issues/36) | [43](https://github.com/Mw-209/TH-011_SoftCookie/pull/43) | `feature/36-sprint3-f08-progress` | Kusumas | Thitikan | Passed | Approved |
| [54](https://github.com/Mw-209/TH-011_SoftCookie/issues/54) | [56](https://github.com/Mw-209/TH-011_SoftCookie/pull/56) | `feature/54-f08-catalog-search-filter` | Kusumas | Thitikan | Passed (`#48807261640`) | Approved |
| [55](https://github.com/Mw-209/TH-011_SoftCookie/issues/55) | *Pending PR* | `feature/55-sprint3-final-release` | Thitikan | Kusumas | Pending | Pending Review |

---

### Detailed Review Exchanges

#### Issue 36 : `[S3-1]` Sprint 3 Contracts (`F-08`) & Initial Working Progress — PR `#43`
```text
Thitikan's review comment (2026-11-28):
Approved. Contracts were committed before code, the BR-10 formulas and access guards are tested, and CI is green.

Kusumas's response:
Thanks!!
```

#### Issue 54 : `[S3-2]` `F-08`: Event Catalog Search, Filtering & E2E (`FR-12`) — PR `#56`
This PR went through a substantive review round that caught a missing CI branch trigger and strengthened the `createdAt_desc` sort test fixture before approval.

Round 1 — feedback requested (`2026-12-11T14:50Z` on commit `c9080f6`):
```text
Thitikan's review comment:
Code and tests match F-08 (FR-12, AC-39) and the real `SkillCategory` enum, and TDD RED (`37e7fb5`) -> GREEN (`c9080f6`) looks good.

One thing before I approve: CI (`test-and-docker`) didn't run because `sprint3-staging` isn't listed in `.github/workflows/ci-docker.yml` yet. Could you add `sprint3-staging` there so CI runs on this PR?

(Minor optional: in `event-catalog-filter.api.test.ts`, `startAt_desc` and `createdAt_desc` return the same order — giving `CODE_TECH_OPEN` a newer `createdAt` would make the sort check distinct.)

Kusumas's response (2026-12-11T14:55Z, commit a723475):
Fixed it already in `a723475`, thanks!
```

Round 2 — approved & merged (`2026-12-11T14:55Z`, CI Run `#48807261640` green: 213 server + 102 client = 315 Vitest passed, Docker build passed):
```text
Thitikan's review comment:
Approved! Thanks for adding `sprint3-staging` to CI and updating the `createdAt_desc` test order. CI is green and everything looks good to merge.
```

#### Issue 55 : `[S3-3]` Sprint 3 Final Traceability, UAT Re-test & Production Release
```text
Branch: feature/55-sprint3-final-release -> sprint3-staging -> Release PR to main.
Pending review by Kusumas (@Mw-209).
```

---

## Sprint 3 Team Contribution Summary

| Team Member | Student ID | GitHub Username | Sprint 3 Contributions | Estimated Contribution |
| :--- | :--- | :--- | :--- | :---: |
| **Kusumas Kerdbankram** | 67070505209 | `@Mw-209` | `F-08` Attendance Summary contract & implementation (`#36` / PR `#43`), `FR-12` catalog search/filter/sort implementation + TDD RED/GREEN + `E2E-11` + `smoke_test.py` & CI trigger fix (`#54` / PR `#56`), peer review of `#55` & final release verification | **50%** |
| **Thitikan Tiranobpakan** | 67070505213 | `@thitikan48` | Peer reviews of `#36` (PR `#43`) and `#54` (PR `#56`, identifying missing `sprint3-staging` CI trigger & `createdAt_desc` fixture distinction), Final Release documentation, traceability, `README.md`, `F-08` enum alignment, Lab 6 UAT sync (`#55`), and final GCP/UAT verification | **50%** |
