# Evidence: Shift coverage, read side

Plan: `docs/plans/2026-12-04-shift-coverage-read.md` · Phase: implement (W1 done: S1, S2; W2 done: S3–S8; next: wave W3, steps S9–S13, in a new session)
Verify round: 0/2 · Review round: 0/3 · Extra instructions: single-agent, one wave per fresh session; commit and push each wave to PR #14 (owner, 2026-12-04)

## Environment

- Runtimes used: Node 24.15.0, npm (macOS, Darwin 27.2.0)
- W2 backend: Temurin 25.0.5.1 and Maven 3.9.11 from `/private/tmp` (repository `/private/tmp/hrm-m2`), Docker 29.1.3, `postgres:19.0-alpine3.23` (Testcontainers)

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `npm --prefix contracts test -- test/icu-demo.test.ts` | 0 | unit | Node 24.15.0 | S1: 18 tests, including negative controls for rest, limit, overfill and drift |
| 2 | `npm --prefix contracts ci` | 0 | static | Node 24.15.0 | |
| 3 | `npm --prefix contracts audit signatures` | 0 | static | Node 24.15.0 | no dependency change |
| 4 | `npm --prefix contracts run check` | 0 | contract (mock) | Node 24.15.0 | fixtures:check (15 files), lint, bundle, generate, typecheck, 380 tests |
| 5 | `npm --prefix apps/web run typecheck`, `run lint`, `run build`, `run build:mock` | 0 | static | Node 24.15.0 | `build` warns that `sign-in.css` is 1 kB over its 6 kB budget; no web source changed |
| 6 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24.15.0 | 62 tests |
| 7 | `npm --prefix evals run eval:static` | 0 | static | Node 24.15.0 | 98 tests |
| 8 | Hosted CI on PR #14 at `174c96c`: `contract`, `foundation`, `harness-static` | success | as each job | GitHub Actions | |

| 9 | `mvn -f services/core-api/pom.xml verify` before W2 changes | 0 | unit / api-live | Java 25, PostgreSQL 19 | baseline on `3df8a04` |
| 10 | `npm --prefix contracts run check` after adding V005 emission | 0 | contract | Node 24.15.0 | 381 tests; the drift check covers V005 |
| 11 | `git diff --exit-code a87eeff -- …/V004__synthetic_demo_week.sql` | 0 | static | git | SHA-256 pinned in `SeedSteppingTest` |
| 12 | `mvn … verify` first run with the coverage reads | 1 | api-live | Java 25, PostgreSQL 19 | failing run: Hibernate logged the exception message of a connection failure (SPEC-01-AC-398); fixed in `application.yaml` |
| 13 | `-Dtest=CoverageReadTest#anAssignmentCommittedDuringAShiftsReadIsNotSeenInPart` with isolation temporarily `READ_COMMITTED` | 1 | api-live | Java 25, PostgreSQL 19 | failing run for SPEC-04-AC-12: body showed version 4 with 1 assigned; isolation restored |
| 14 | `mvn -f services/core-api/pom.xml verify` | 0 | unit / api-live | Java 25, PostgreSQL 19 | 72 tests |
| 15 | `validate-responses.mjs` on `live-auth`, `contract-spike`, `coverage-read` captures | 0 | api-live | Node 24.15.0 | 6, 4 and 11 responses; the third is added to `foundation.yml` |
| 16 | `node scripts/check-uuids.mjs`; `docker compose config --quiet`; `docker compose --profile demo config --quiet` | 0 | static | Node 24.15.0, Docker 29.1.3 | 1647 UUID literals |

| 17 | `npm --prefix apps/web test -- --watch=false` with the new auth-epoch and query-only-focus tests, before the S7 change | 1 | unit | Node 24.15.0 | failing runs for SPEC-04-AC-111 (session became anonymous) and SPEC-03-AC-53 (focus moved to the `h1`) |
| 18 | `npm --prefix apps/web run test:browser-mock-a11y` after removing the 801/1440 sign-in rules | 1 | browser-mock | headless shell 1234 | failing runs: `.brand-copy h2` 1.4:1 at 1440x900, then `.brand-tag` 1:1 at 1024x768; fixed in `sign-in.css` |
| 19 | `npm --prefix apps/web run typecheck`, `run lint`, `run build`, `run build:mock` | 0 | static | Node 24.15.0 | initial bundle 496.74 kB (warning at 500 kB); coverage chunk lazy; `sign-in.css` 6.81 kB over its 6 kB warning, under the 8 kB error |
| 20 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24.15.0 | 130 tests |
| 21 | `test:browser-mock` and `test:browser-mock-a11y` with `start:mock` on 4300 (`HRM_MOCK_URL`; 4200 belongs to the Docker demo) | 0 | browser-mock | cached headless shell 1234 via `PLAYWRIGHT_CHROMIUM_EXECUTABLE` | 57 axe scans, 67 brand-text pixel checks (min 5.6:1), 1920x1080 and the SPEC-02 R2 sizes added |
| 22 | `test:browser-mock-errors` with `start` on 4201 | 0 | browser-mock (intercepted) | same | |
| 23 | `npm --prefix evals run eval:static`; `npm --prefix contracts run check` | 0 | static / contract | Node 24.15.0 | 98 and 381 tests |
| 24 | Hosted CI on PR #14 at `e227690`: `contract`, `core-api`, `web`, `harness static` | success | as each job | GitHub Actions | `core-api` includes the new coverage response validation |

SPEC-04-AC-321 (non-blocking, measured by `ReadVolumeTest`, written to `target/coverage-read-timing.txt`): Mac OS X aarch64, 10 processors, 200 employees, 21 shifts; p95 of 20 warm requests: departments 2 ms, shifts 7 ms, workload 6 ms, employees 5 ms, candidates 10 ms. Measured against Testcontainers PostgreSQL with an in-JVM application, not the compose stack the criterion names.

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| Browser-live checks and full browser acceptance for coverage | later waves | S14, S15 |
| Compose demo start with V005 (existing volume V004 → V005) | not started on purpose until V005 is final (S15 precondition) | S15 |
| SPEC-04-AC-321 on the compose stack | measured on Testcontainers only | S15 or accept |

## AC status

| AC | Verdict (met / partial / unmet / not verified) | Mode | Evidence (`path:line`, test, check #) |
| --- | --- | --- | --- |
| SPEC-04-AC-311 | met | contract | `contracts/test/icu-demo.test.ts` fixture and dataset tests; `checkFixture`; check 4 |
| SPEC-04-AC-312 | met | contract | `checkFixture` (96 employees, 24–36 places) and its negative control; check 4 |
| SPEC-01-AC-452 | met | contract | `checkExampleOrders`, assigned-employee order included; check 4 |

CC-1–CC-7 are in the contract (check 4). SPEC-01-AC-92 and the other seed criteria stay open until the Java rules and PostgreSQL prove them (S3, S4, S6); the generator's rules are not evidence for them.

## Contract version step

`info.version` 1.0.0 → **1.1.0**, class compatible (`api-contract-governance`): new required response members `ShiftSummary.assignedEmployees`, `WeeklyWorkload.weeklyPlannedLimitMinutes`, `EmployeeWorkload.weeklyPlannedLimitMinutes`, `CandidateResponse.minimumRestMinutes`; `Candidate.workloadByWeek` gains `maxItems: 1`; examples regenerated. CC-5 and CC-7 change the described behaviour of three reads to start-week membership and attribution (CR-003, owner-approved); no served implementation or web view relied on the old wording. Contract frozen after W1.

## Demo state decided in S1

96 ICU employees; 10 shifts, 245 places; pre-confirmation gaps of 1 on `…001`, `…005`, `…007` (243 after Anna on `…001`). `…002` replaces the examples-only `…009` on Tuesday (D3), so V005 deletes no V004 shift. Optimization examples keep Clara → `…005` and David → `…007`. Over-limit state: limit 2100; `…003` has one over-limit assigned employee, `…005` more than three. Seed versions: `…001` stays 3, the other week shifts show 2.

- 2026-12-04 SPEC-01 revision 3.9 approved by the owner.
- 2026-12-04 Plan approved by the owner (single-agent). A script check found all 318 in-force SPEC-04 criteria assigned in the plan's traceability table. No code written.
- 2026-12-04 W1 implemented (single-agent). Deviations: V005 emission moved to S3 (see Skipped or owed); `contracts/AGENTS.md` and `INSIGHTS.md` updated now instead of S17 because the next wave reads them; `.github/workflows/contract.yml` unchanged, as `npm test` includes the drift check.

W2 lane A (S3–S6), api-live unless noted (check 14): SPEC-04-AC-1–20, 35, 298, 325, 326 (`CoverageReadTest`, `LoweredLimitTest`); AC-21–33 unit (`EligibilityRulesTest`, `ArchitectureTest`); AC-34 (`PreConfirmationFixtureTest`); AC-118, SPEC-01-AC-500 (`SeedExampleEquivalenceTest`); AC-315, SPEC-01-AC-216, 218, 220, 284, 454, 488–493, 495–499 (`SeedSteppingTest`, `SchemaIntegrationTest`); SPEC-01-AC-92, 494 (`SeedRulesTest`); AC-14 (`SchedulingPolicyStartupTest`); AC-317, NFR-7 (`ReadVolumeTest`); SPEC-01-AC-482 (`TimeZoneIndependenceTest`); AC-362 static (`CacheHeaderSourceTest`). Verdicts per ID are for `plan-verifier` in S18. SPEC-01-AC-361 and 363 are covered for the operations that exist; the write and optimization operations are not built.

W2 lane A notes: `ProblemWriter` no longer sets `Cache-Control` (SPEC-01-AC-362; the security layer writes it, proven on 401–503). `WorkforceReads.periodsUnscoped` is called only after a scoped read. Wording to reconcile in S17 or a spec revision: SPEC-01 "Cross-module operations" says candidate facts join a `READ COMMITTED` GET, while plan decision D4 (approved) runs the coverage reads `REPEATABLE READ`.

W2 lane B (S7, S8): unit — SPEC-04-AC-39–41, 43, 48–51, 77, 78, 80, 107, 111, 112, 119–123, 219, NFR-8 (`coverage-controller.spec.ts`, `coverage-api.spec.ts`, `berlin.spec.ts`, `week-view.spec.ts`, `auth-boundary-interceptor.spec.ts`; AC-42 implemented, proof in S15); SPEC-02-AC-41, 44–47, 51 (`return-target*.spec.ts`, `styles.spec.ts`); SPEC-03-AC-53, 66 (`shell.spec.ts`, `styles.spec.ts`). AC-111 closes sign-in F11. Browser-mock rows of S7 (SPEC-02-AC-39, 48–50, 52–54; SPEC-03-AC-50–52, 54–58, 61, 62, 64, 65, 67, 68, 70–74; SPEC-04-AC-36, 37) are only partly asserted by the updated smoke and a11y scripts; named assertions are S14.

W2 lane B notes: `/coverage` renders no region yet (S9). The default mock opens Cardiology first (server order, AC-39), which has no coverage example, so S9 shows the not-in-mock state there. The sign-in artwork inset changed and the brand tag became narrower; at 600x500 the password placeholder is cut off (for the S16 visual check). Sign-in contrast now passes at 1920x1080, which was an accepted finding of UI-SHELL-01.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
