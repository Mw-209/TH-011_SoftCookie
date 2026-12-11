# Sprint 3 — AI Use and Reflection

**LLM/agent used:** Google Antigravity (Gemini / Claude)

## Selected Key Prompts (Sprint 3 & Final Delivery)

| # | Prompt (summarised) | What we did with the result |
| :---: | :--- | :--- |
| 1 | Author the `F-08` contract and implement server-authoritative attendance metrics (`GET /api/events/:id/summary`, `calculateAttendanceMetrics`, and Attendance Summary card on `OrganizerRosterPage`) for Issue `#36`. | Verified `BR-10` 2-decimal rounding, zero-division handling (`0%`), `403` ownership/role isolation, and passing tests (`TEST-59`–`TEST-62`, PR `#43`). |
| 2 | Audit the repository on `main` against `project_final_delivery_v1.pdf` to check which baseline requirements, docs, tests, or cloud checks were incomplete or out of sync. | Identified that `FR-12` (catalog search/filter/sort) remained unimplemented, `F-08` had a `SkillCategory` enum typo, `README.md` still showed Sprint 1 counts and a hardcoded demo password, `deploy/smoke_test.py` expected `data` as a list instead of `data.events`, and Cloud SQL `/api/ready` needed checking. |
| 3 | Split the remaining Sprint 3 work into bounded GitHub Issues (`#54` for `FR-12` code/tests + E2E, `#55` for final traceability/docs/release) with clean TDD RED $\rightarrow$ GREEN progression. | Created Issues `#54` and `#55`, implementing `FR-12` on `feature/54-f08-catalog-search-filter` with compiling RED tests (`37e7fb5`) followed by GREEN implementation (`c9080f6`). |
| 4 | Review PR `#56` against `F-08` (`FR-12`, `AC-39`), `schema.prisma`, TDD rules, and GitHub Actions CI status. | Caught that `.github/workflows/ci-docker.yml` did not yet include `sprint3-staging` (so CI had not run on PR `#56`) and noticed `startAt_desc` and `createdAt_desc` returned identical order in `event-catalog-filter.api.test.ts`; requested fixes, verified `a723475` and green CI Run `#48807261640` (315/315 Vitest), then approved and merged PR `#56`. |
| 5 | Synchronize `README.md`, `docs/features.md`, `docs/traceability.md`, `docs/sprints/sprint-3/*`, and Lab 6 UAT handoff on `feature/55-sprint3-final-release` (Issue `#55`) without committing or pushing before manual review. | Updated every baseline requirement (`FR-01`–`FR-12`, `BR-01`–`BR-11`, `NFR-01`–`NFR-05`) to match verified automated tests, removed the hardcoded local password from `README.md`, aligned seeded account names with `server/prisma/seed.ts`, and fixed the `F-08` enum mismatch. |

## Reflection
In Sprint 3, using AI assistants for systematic repository auditing and PR review paid off most when paired with direct inspection of actual GitHub Actions runs, Prisma schemas, and live endpoints. Specifically, manual verification caught three subtle issues that could easily have been missed: (1) the `F-08` contract initially listed `LEADERSHIP`/`CREATIVITY` instead of the real `DATA_AI`/`CAREER` enum values in `schema.prisma`; (2) PR `#56` targeted `sprint3-staging` before `sprint3-staging` was added to `.github/workflows/ci-docker.yml`; and (3) `README.md` still referenced a non-existent `server/.env.example` and a hardcoded local demo password, which we cleaned up to uphold the repository's zero-secrets rule.
