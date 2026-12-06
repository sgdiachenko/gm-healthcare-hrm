# Evidence: Shift coverage, read side

Plan: `docs/plans/2026-12-04-shift-coverage-read.md` · Phase: review closed, S18 close (W1–W4 done; W5: S17 done; S18: verification and three review rounds done, owner items open)
Verify round: 2/2 · Review round: 3/3 · Extra instructions: single-agent, one wave per fresh session; commit and push each wave to PR #14 (owner, 2026-12-04)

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

| 25 | `npm --prefix apps/web run typecheck`, `run lint`, `run build`, `run build:mock` after W3 | 0 | static | Node 24.15.0 | initial bundle 527.08 kB (warning at 500 kB; 496.74 kB before W3, confirmed by a stash build); coverage chunk 113.5 kB lazy; `sign-in.css` unchanged at 6.81 kB |
| 26 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24.15.0 | 247 tests (130 before W3); new files `view-logic`, `grid-nav`, `coverage-page`, `calendar-panel`, `shift-details`, `team-hours`, `phone-overview` specs |
| 27 | `test:browser-mock`, `test:browser-mock-a11y` with `start:mock` on 4300 after W3 | 0 | browser-mock | cached headless shell 1234 | no regression: 57 axe scans, 67 pixel checks; these scripts do not open `/coverage` yet (S14) |
| 28 | Playwright probe (not a check): `/coverage` on `start:mock` at 1280x800, 1024x768, 800x900 and 390x844, screenshots in the scratchpad | n/a | manual | cached headless shell 1234 | document 800 high at 1280x800 and the grid not scrolling (scrollHeight 470 = clientHeight 470); no horizontal scroll at any size; used to fix `--ctl`, the day header space, the cell head wrapping and the mock-miss text |
| 45 | `npm --prefix apps/web test -- --watch=false` on unchanged `21ea9b0`, 2026-12-05 | 1 | unit | Node 24.15.0 | 246/247: the Day view fell back to "today" when the drawer closed (AC-127); the hosted run of 2026-12-04 had passed by date. Fixed; the test pins the date and fails without the fix |
| 46 | `npm --prefix apps/web test -- --watch=false` after the refactor and after S14 | 0 | unit | Node 24.15.0 | 255 tests: the 247 of W3 and 8 for the pure view models |
| 47 | `test:browser-coverage` (first run) | 1 | browser-mock (intercepted) | headless shell 1234 | failing runs for real defects: focus lost after closing the drawer (`.cv-main` still inert), 48 px document scroll at 1280x560, Week view widening the page at 600–1023, no closing line on the phone not-available state, scrolling tab panel unreachable by keyboard, day button name without its visible text; no not-in-mock statement for calendar, workload, team hours and phone (`mock.mjs`, AC-116). All fixed |
| 48 | `test:browser-coverage` (`acceptance.mjs`, `volume.mjs`, `shell.mjs`) on `start` 4201 | 0 | browser-mock (intercepted) | same | 72 + 5 + 7 named assertions; the scripts fail when an in-scope `verify: browser-mock` criterion has no named assertion |
| 49 | `test:browser-coverage-mock` on `start:mock` 4300 | 0 | browser-mock | same | AC-113, 116, 299, 313, 314; SPEC-03-AC-50, 67 |
| 50 | `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors` | 0 | browser-mock | same | no regression; 57 axe scans |
| 51 | `run typecheck`, `run lint`, `run build`, `run build:mock`; `npm --prefix evals run eval:static` | 0 | static | Node 24.15.0 | initial bundle 526.30 kB under the 560 kB warning; coverage chunk 113.94 kB; `sign-in.css` 6.81 kB over its 6 kB warning; 98 harness tests |
| 52 | Hosted CI on PR #14 at `ce9385d`, then the next fix commit | 1 | browser-mock (intercepted) | GitHub Actions, ubuntu | two races in the new scripts, not in the product: AC-226 read a skeleton that had left the document; AC-316 measured the candidates list while waiting for the team list. Both now wait for the named list |
| 53 | Hosted CI on PR #14 at `34ea281`: `contract`, `core-api`, `web`, `harness static` | success | as each job | GitHub Actions | `web` runs 72, 5, 7 and 6 named coverage assertions |
| 54 | `npm --prefix apps/web run test:browser-coverage-live` (first run) against the rebuilt demo | 1 | browser-live | headless shell 1234 | real defect: the last screen-reader announcement (department, shift, counts) stayed in the live region after the session ended, also for the next user (SPEC-04-AC-110, AC-125). The other failures of this and the next two runs were wrong expectations in the new script (panel wording, an empty next week, AC-122 history) |
| 55 | `npm --prefix apps/web test -- --watch=false` before and after the `auth-session.ts` fix | 1, 0 | unit | Node 24.15.0 | 2 new tests fail without the fix (pending announcement survives); 257 pass with it |
| 56 | `run typecheck`, `run lint`, `run build:demo` | 0 | static | Node 24.15.0 | new `demo` build configuration (demo week 2026-11-30) used by `apps/web/Dockerfile`; initial bundle 541.93 kB (526.30 kB before: `LiveAnnouncer` moved into the initial chunk), under the 560 kB warning |
| 57 | `test:browser-coverage-live` (`scripts/coverage/live.mjs`) and `test:browser-live` with `HRM_LIVE_URL=http://127.0.0.1:4200` | 0 | browser-live | demo stack (Docker 29.1.3, `postgres:19.0-alpine3.23`), headless shell 1234 | 6/6 named assertions: SPEC-04-AC-38, 41, 42, 110, 117, 124, 125; SPEC-02-AC-24, 40, 42, 43; SPEC-03-AC-3. Tab activation is dispatched. Reads only |
| 58 | Demo volume migration: `flyway_schema_history` of `hrm-demo-pgdata` and `api-demo` startup log | n/a | api-live | demo stack | V001–V004 installed 2026-11-30, V005 installed 2026-12-04 23:01 UTC on the same volume; the startup observed in S15 logs "Successfully validated 5 migrations", schema 005. The upgrade itself ran at an earlier start, not observed in this session |
| 59 | `npm --prefix apps/web test -- --watch=false`; `run typecheck`; `run lint` after the S16 restyle | 0 | unit / static | Node 24.15.0 | 257 tests; the open-gaps end date (FD-8, AC-53) failed first, then passed |
| 60 | `test:browser-coverage` during the restyle | 1 | browser-mock (intercepted) | headless shell 1234 | real regressions found and fixed: three Week rows no longer fit 1280x800 (AC-346), text outside the four type pairs (SPEC-03-AC-65), sr-only text flagged as clipped with German strings (AC-359). Other failures were selectors of the native select, the moved Team hours button and one race in the chosen-candidate assertion |
| 61 | `test:browser-coverage`, `test:browser-coverage-mock`, `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors` after the restyle | 0 | browser-mock | headless shell 1234 | 72 + 5 + 7 and 6 named assertions; 57 axe scans. Run before the last open-gaps change; check 62 covers it |
| 62 | `test:browser-coverage` and `test:browser-coverage-live` on the final tree; `run build`; `evals` `eval:static` | see note | browser-mock / browser-live / static | headless shell 1234, demo stack | coverage 72 + 5 + 7 named assertions; live 6/6; 98 harness tests; initial bundle 574.23 kB **over the 560 kB warning** (no error); coverage chunk 274 kB (114 kB before Material select). `test:browser-live` passed after the restyle |
| 63 | Hosted CI on PR #14 at `054a8f4` (S15) | 1 | browser-mock (intercepted) | GitHub Actions | `web` 71/72: the chosen-candidate border was measured before the mark moved; the race is fixed in `bb44018` |
| 64 | Hosted CI on PR #14 at `bb44018`: `contract`, `core-api`, `web`, `harness static` | success | as each job | GitHub Actions | the live scripts are not run in CI |
| 65 | Owner review pass: `berlin.spec.ts` with the thousands cases before the change; then `npm --prefix apps/web test -- --watch=false`, `run typecheck`, `run lint`, `run build` | 1, then 0 | unit / static | Node 24.15.0 | 259 tests; initial bundle 574.58 kB, still over the 560 kB warning |
| 66 | `test:browser-coverage`, `test:browser-coverage-mock`, `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors`, `test:browser-coverage-live`, `test:browser-live`, `eval:static` on the final tree | 0 | browser-mock / browser-live / static | headless shell 1234, demo stack | 72 + 5 + 7, 6 mock and 6 live named assertions; 57 axe scans; 98 harness tests. Assertions that restated the old wording were updated |
| 67 | Owner instructions of 2026-12-05: `npm --prefix apps/web test -- --watch=false` with the new AC-280/282/366 tests before the change | 1, then 0 | unit | Node 24.15.0 | SPEC-04 revision 8: every assigned name in the cell from 1280, scrolling inside it; 260 tests |
| 68 | `test:browser-coverage` first run after the change | 1 | browser-mock (intercepted) | headless shell 1234 | axe `scrollable-region-focusable` on the cell name list. The list stays outside the Tab order (AC-175); Page Up/Down on the focused element scroll it, and the audit excludes that rule for exactly this list |
| 69 | All web, browser-mock, browser-live and `eval:static` checks on the final tree | 0 | unit / browser-mock / browser-live / static | headless shell 1234, demo stack | 73 + 5 + 7, 6 mock and 6 live named assertions; initial bundle 574.58 kB under the 590 kB warning (owner accepted raising it, 2026-12-05); `sign-in.css` still 810 B over its 6 kB warning |
| 70 | Mouse wheel scroll of a cell name list in Playwright Firefox and WebKit (probe, not a suite) | n/a | browser-mock (intercepted) | firefox-1572, webkit-2388 | both scroll the list |
| 71 | `mvn clean verify` with V006: first run | 1 | api-live | JDK 25.0.5.1, Maven 3.9.11, PostgreSQL 19 | `SeedExampleEquivalenceTest` (week 2026-12-07 reads), stepping tests: V006 collided with the V004.1 test row's derived assignment ID and with the `V006` test fixture, now `V900` |
| 72 | `mvn clean verify`; `node scripts/check-uuids.mjs`; three `validate-responses.mjs` runs | 0 | unit / api-live / static | as 71 | 74 tests; 1681 UUID literals; 6 + 4 + 11 responses conform |
| 73 | `npm --prefix apps/web test` with the AC-368 test before the change | 1, then 0 | unit | Node 24.15.0 | 262 tests |
| 74 | `contracts` `run check`; web `typecheck`, `lint`, `build`, `build:mock` | 0 | contract / static | Node 24.15.0 | 381 contract tests; initial bundle 574.61 kB under 590 kB; `sign-in.css` still over its 6 kB warning |
| 75 | `test:browser-coverage`, `test:browser-coverage-mock`, `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors` on the final tree (mock server on port 4210) | 0 | browser-mock | headless shell 1234 | 74 + 5 + 7 and 6 named assertions; 57 axe scans. A first run failed only because AC-368 had no named assertion |
| 76 | `test:browser-coverage-live`, `test:browser-live` on the rebuilt demo stack with V006; `eval:static`; `docker compose config` for both profiles | 0 | browser-live / static | headless shell 1234, PostgreSQL 19 | 6/6 named assertions; 98 harness tests. V006 is now applied to `hrm-demo-pgdata`: a later seed change needs a new migration |
| 77 | Hosted CI on PR #14 at `86e9f55`: `contract`, `core-api`, `web`, `harness static` | success | as each job | GitHub Actions | the live scripts are not run in CI |
| 78 | Owner answers to the choice list: web tests, `lint`, `build`, `build:mock`; `test:browser-coverage`, `test:browser-coverage-mock`, `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors`; `test:browser-coverage-live`, `test:browser-live` on the rebuilt demo; `eval:static` | 0 on the final tree | unit / browser-mock / browser-live / static | headless shell 1234, demo stack | 262 tests; 74 + 5 + 7, 6 mock and 6 live named assertions; 57 axe scans; 98 harness tests. Earlier runs failed on the phone over-limit text (unit) and a required-criteria list still naming SPEC-03-AC-70 |
| 79 | Hosted CI on PR #14 at `9c97b7e`: `contract`, `core-api`, `web`, `harness static` | success | as each job | GitHub Actions | the live scripts are not run in CI |
| 80 | After the "as recommended" decision: web tests, `typecheck`, `lint`, `build`, `build:mock`; the five browser-mock suites; `test:browser-coverage-live`, `test:browser-live` on the rebuilt demo; `eval:static` | 0 | unit / browser-mock / browser-live / static | headless shell 1234, demo stack | 262 tests; 74 + 5 + 7, 6 mock and 6 live named assertions; 57 axe scans; 98 harness tests; initial bundle 574.94 kB under the 590 kB warning |
| 81 | S17: `npm --prefix evals ci`, `run typecheck`, `run eval:static`; link check of the edited docs; grep for the old week-membership and 20-employee wording | 0 | static | Node 24.15.0 | 98 harness tests; no broken link; the only remaining hit is accepted ADR-0002 on facts that intersect the affected window, which is current behaviour. The edited `domain-transaction-reviewer` eval case (defect now: UTC week instead of Berlin start week) was not run model-backed (optional, cost) |
| 82 | S18 local run at `085fe89`, first pass: `mvn … verify` | 127 | n/a | macOS | `/private/tmp` cleanup had removed Maven and the local repository; the three `validate-responses.mjs` runs of that pass read captures from 20:17 and are not counted |
| 83 | S18 at `085fe89`: `mvn clean verify` (Maven 3.9.11 restored from the Apache archive, SHA-512 checked, empty local repository); `validate-responses.mjs` x3; `check-uuids.mjs` | 0 | unit / api-live / static | Temurin 25.0.5.1, PostgreSQL 19, Docker 29.1.3 | 74 tests; 6 + 4 + 11 responses conform; 1681 UUID literals. AC-321 p95 ms: departments 4, shifts 9, workload 6, employees 5, candidates 15 |
| 84 | S18 at `085fe89`: contracts `ci`, `audit signatures`, `run check`; web `ci`, `typecheck`, `lint`, `build`, `build:mock`, tests; `docker compose config` both profiles; `eval:static` | 0 | contract / static / unit | Node 24.15.0 | 381 contract and 262 web tests; initial bundle 574.94 kB; style budget warnings: `sign-in.css` 6.81 kB and `coverage-page.css` 6.05 kB over 6 kB (under the 8 kB error) |
| 85 | S18 at `085fe89`: `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-coverage-mock` (mock on 4300); `test:browser-mock-errors`, `test:browser-coverage` (4201); `test:browser-coverage-live`, `test:browser-live` on the rebuilt demo (4200) | 0 | browser-mock / browser-live | headless shell 1234, demo stack | 74 + 5 + 7, 6 mock and 6 live named assertions; 57 axe scans |
| 86 | Hosted CI on PR #14 at `085fe89`: `contract`, `core-api`, `static` passed when last read; `web` still running then | see note | as each job | GitHub Actions | superseded by the run on the next commit |
| 87 | Verify round 1 gaps, new assertions: `npm --prefix apps/web test` (AC-122, AC-171, SPEC-02-AC-45, SPEC-03-AC-60/69) | 0 | unit | Node 24.15.0 | 268 tests; the behaviour already existed |
| 88 | `mvn … verify` with the POST caller-snapshot probe (SPEC-01-AC-390); three `validate-responses.mjs` runs | 0 | api-live / static | as #83 | 75 tests; 6 + 4 + 11 responses conform |
| 89 | `test:browser-coverage-live` with the new session-retry assertions (SPEC-02-AC-40, AC-42) | 1 | browser-live | demo stack | real defect: after a failed session read on `/coverage` the page showed "No department" and "Loading departments" with no retry (SPEC-02-AC-27, AC-42) |
| 90 | `npm --prefix apps/web test` with the new page test before and after the `coverage-page.ts` fix | 1, 0 | unit | Node 24.15.0 | before: 1 failed of 269; after: 269 pass |
| 91 | After the fix: `lint`, `typecheck`, `build`, `build:mock`; `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-coverage-mock`, `test:browser-mock-errors`, `test:browser-coverage`; `test:browser-coverage-live`, `test:browser-live` on the rebuilt demo; `eval:static` | 0 | static / browser-mock / browser-live | headless shell 1234, demo stack | 75 + 5 + 7 (NFR-4 now drives day buttons and retry by keyboard), 6 mock and 8 live named assertions; 57 axe scans |
| 92 | Review round 1 fixes: `npm --prefix apps/web test` with `review-fixes.spec.ts` against the previous sources, then with the fixes | 1, 0 | unit | Node 24.15.0 | before: 5 failed of 274 (F4, F5, F6, F1, F8); after: 274 pass |
| 93 | `mvn verify` (Maven 3.9.11 from the scratchpad); three `validate-responses.mjs`; `check-uuids.mjs` | 0 | unit / api-live / static | as #83 | 79 tests (ArchUnit AC-257 rule with negative control, following-week candidates, temporary-failure set); 6 + 4 + 11 conform; 1686 UUID literals |
| 94 | All contract, web, browser-mock, intercepted, browser-live and `eval:static` checks on the fixed tree (the script's own `mvn` step used a removed path and is covered by #93) | 0 | contract / unit / static / browser-mock / browser-live | headless shell 1234, demo stack | 381 contract, 274 web tests; 75 + 5 + 7 (NFR-4 now operates department and week controls by keyboard), 6 mock and 8 live named assertions; 57 axe scans |
| 95 | `TemporaryFailureSetTest` with the SQLSTATEs thrown beneath the pool (review round 2, F10) | 1 | api-live | JDK 25.0.5.1, PostgreSQL 19 | real defect: a lost connection answered 500. The failed rollback ("Connection is closed") reached the boundary as `JpaSystemException` and the first failure was lost (SPEC-01-AC-390) |
| 96 | `mvn clean verify` with `TransactionManagerConfiguration`; the same test with the stock behaviour restored; three `validate-responses.mjs` | 0; 1 with stock behaviour; 0 | api-live | as #95 | 79 tests; the stock manager answers 500; 6 + 4 + 11 conform; 1686 UUID literals |
| 97 | `npm --prefix apps/web test` with the layout-change refusal assertions against the previous sources, then with the latch; `lint`, `build`, `build:mock` | 1, 0 | unit / static | Node 24.15.0 | before: 1 failed of 274 (F1 residual); after: 274 pass |
| 98 | All browser-mock and intercepted suites, `test:browser-coverage-live`, `test:browser-live` on the rebuilt demo, `eval:static` | 0 | browser-mock / browser-live / static | headless shell 1234, demo stack | 75 + 5 + 7, 6 mock and 8 live named assertions |
| 99 | `TemporaryFailureSetTest` logger assertion before and after the fix of review finding F21; `mvn clean verify`; three `validate-responses.mjs`; `check-uuids.mjs` | 1, then 0 | api-live / static | JDK 25.0.5.1, PostgreSQL 19 | before: the subclass logger was on; after: 80 tests, 6 + 4 + 11 conform, 1686 UUID literals |
| 100 | Rebuilt demo: `test:browser-coverage-live`, `test:browser-live`; `eval:static` | 0 | browser-live / static | headless shell 1234, demo stack | 8/8 named live assertions |
| 101 | Hosted CI on PR #14 at `b013737`: `contract`, `core-api`, `web`, `harness static` | success | as each job | GitHub Actions | the live scripts are not run in CI |
| 102 | After the owner's decisions: `mvn clean verify` with the V005 and V006 digests (F13); `eval:static`; ADR link check by that suite | 0 | api-live / static | JDK 25.0.5.1, PostgreSQL 19, Node 24.15.0 | 81 tests |
| 103 | Owner review changes of 2026-12-06 (SPEC-04 revision 12, SPEC-02 R3, SPEC-03 R4): `npm --prefix apps/web test` after removing `/home`, the disabled sign-in button, the kept week; first run after the home change | 1, then 0 | unit | Node 24.15.0 | 4 failed (team hours heading text, empty sign-in test), fixed; final 277 tests; 5 regression tests for the kept week pass |
| 104 | Browser suites after the changes: first runs | 1 | browser-mock / browser-live | headless shell 1234, demo stack | real findings: a `<header>` count that assumed one per page, indicator contrast measured on a disabled button (exempt), the phone case assumed a loading skeleton, an uncached week shows at once so the kept frame was the cached one, MSW failed the dev server's `/@ng/` component requests, the two dev servers synced the generated client under each other. All fixed in the scripts or the mock bootstrap |
| 105 | Final run: `lint`, `typecheck`, `build` (initial 572.53 kB; `coverage-page.css` 6.22 kB and `sign-in.css` 6.92 kB over the 6 kB warning), `build:mock`, contracts `run check`, `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-coverage-mock`, `test:browser-mock-errors`, `test:browser-coverage`, `test:browser-coverage-live`, `test:browser-live` on the rebuilt demo, `eval:static` | 0 | static / contract / browser-mock / browser-live | headless shell 1234, demo stack | 79 + 5 + 7, 6 mock and 8 live named assertions; 57 axe scans |
| 106 | Spinner layer over the kept week (owner, 2026-12-06): `npm --prefix apps/web test` (277), `lint`, then all browser-mock, intercepted, live and `eval:static` suites on the rebuilt demo; one capture at 1013 px during loading, kept in the session scratchpad | 0 | unit / browser-mock / browser-live | headless shell 1234, demo stack | 79 + 5 + 7, 6 mock and 8 live named assertions; the layer, its status text and the dimmed summary are asserted in AC-370/371 |
| 107 | Enter on sign-in did not work for the owner (2026-12-06). Reproduced on the demo with a headless browser: values filled without an `input` event (autofill) left the model empty, the button disabled and Enter silent; typing worked. Fixed (SPEC-02-AC-59: the form takes over filled fields within 250 ms and Enter submits at once). `npm --prefix apps/web test`, `lint`, all browser-mock, intercepted, live suites and `eval:static` | 1 before the fix, then 0 | unit / browser-mock / browser-live | headless shell 1234, demo stack | 279 unit tests; the three Enter scenarios (typed, autofill without events, change events only) reach `/coverage`; the earlier tests typed the values and could not see this. Real password-manager behaviour in Safari or Chrome is not measured |
| 108 | Owner's recording (2026-12-06, six week changes in the wide layout, frames read with ffmpeg) and a long name in team hours. Findings: the dimming and the spinner layer flashed on each answer that came within a fraction of a second; a long name pushed the hours onto a second line. Fixed: the layer and dimming appear only after 0.25 s and stay at least 0.4 s (SPEC-04-AC-371); the name is truncated on one line with a Material tooltip, shown at once and only when truncated (AC-377, AC-307 amended). `npm --prefix apps/web test`, `lint`, `build`, all browser-mock, intercepted, live suites and `eval:static` on the rebuilt demo; one capture of the tooltip kept in the scratchpad | 0 | unit / browser-mock / browser-live | headless shell 1234, demo stack | 281 unit tests; 80 + 5 + 7, 6 mock and 8 live named assertions; initial bundle 584.73 kB (572.53 kB before the tooltip, under the 590 kB warning). The recording itself was not played back: the flash is shown by a unit test that watches the layer for answers within 60 ms |
| 109 | Names in the Assigned and Candidates entries truncated with the tooltip too (owner, 2026-12-06; SPEC-04-AC-377 widened). First run: the Candidates name was not truncated because the entries sit in a grid, whose items do not shrink below their content; fixed with `min-width: 0`. A smoke step for autofilled values failed once, because the cleared form model wrote back over the values set next; a wait was added in the script. `npm --prefix apps/web test`, `lint`, `build`, all browser-mock, intercepted, live suites and `eval:static`, run twice | 0 | unit / browser-mock / browser-live | headless shell 1234, demo stack | 281 unit tests; 81 + 5 + 7, 6 mock and 8 live named assertions; initial bundle 584.73 kB |
| 110 | Owner screenshot (2026-12-06): in an excluded candidate the reason badge "Overlap" fell to a second line beside a long name. Fixed: name, role and badge form one non-wrapping row where the name gives way (`ui/person-entry.ts`); `acceptance.mjs` AC-377 now checks that the role and badge stay on the name line in both tabs. `npm --prefix apps/web test`, `lint`, all browser-mock, intercepted, live suites and `eval:static` on the rebuilt demo; capture of the real Cardiology candidates kept in the scratchpad | 0 | unit / browser-mock / browser-live | headless shell 1234, demo stack | 281 unit tests; 81 + 5 + 7, 6 mock and 8 live named assertions |

SPEC-04-AC-318–320 (non-blocking, `volume.mjs`, 200 employees, 21 shifts, Mac OS X aarch64, headless Chromium, intercepted answers): calendar and summary about 28 ms, candidates tab about 72 ms, one search keystroke about 17 ms. The first two are measured from the last response event to the rendered DOM, so they are indicative.

SPEC-04-AC-321 (non-blocking, measured by `ReadVolumeTest`, written to `target/coverage-read-timing.txt`): Mac OS X aarch64, 10 processors, 200 employees, 21 shifts; p95 of 20 warm requests: departments 2 ms, shifts 7 ms, workload 6 ms, employees 5 ms, candidates 10 ms. Measured against Testcontainers PostgreSQL with an in-JVM application, not the compose stack the criterion names.

## W4 part 1: refactor, S14 and owner layout remarks (2026-12-05)

Owner instructions for the wave: refactor the coverage frontend without behaviour change; raise the bundle warning to 560 kB; S14–S16; layout remarks; split after S14 if the token budget requires it. It was split.

- Refactor: pure view models (`region-view`, `calendar-model`, `summary-model`, `shift-details-model`, `team-hours-model`, `phone-model`), `shift-details-controller`, `team-hours-controller`, one `ui/data-region` for every loading, failure, stale and retry-focus state, `person-entry`, `candidate-list`, `no-match`.
- S14 limits for `plan-verifier`: every ID has a named assertion, but depth differs. NFR-4 does not drive day buttons or retry by keyboard; NFR-5 loading completion rests on the AC-239 announcement. German strings are put over the rendered English labels. "200% zoom" is emulated. SPEC-03-AC-72–74 set a long title in the DOM.
- Mock build: `localStorage['hrm.mockExampleSet'] = 'overLimit'` selects the over-limit examples (AC-299).
- Owner remarks applied now (guarded by the AC-140/346 assertion in `acceptance.mjs`): the calendar fills the height from 1024 and shift elements fill their cells; week controls stand at the right from 1024; the panel search field has gaps above and below.
- Owner remarks and parity differences left for S16, seen against `coverage-1920-assigned`: text sizes and colours; large headcount, one name per line and status at the foot of a shift element; green and amber fill bars; type column heading and subtitles; calendar card header with legend; summary as one joined strip; department field with floating label; styled open list of the department select (owner decision 2026-12-05: Angular Material select; closed field as the frames show, with the label on the border and a chevron; open panel as wide as the field, 8 px radius, soft shadow, rows 32 px from 600 and 40 px below, selected row on light blue with a check; keep AC-197 heights, keyboard and axe assertions, and the coverage chunk lazy); panel eyebrow "Selected shift", underline tabs with count badges, flat list rows.

### S16, second part (2026-12-05): remaining frames and owner additions

Method: the 40 board sources not compared before (canvas version `1796460850-1df4`) were rendered with JavaScript and network off and the app's Inter, put beside intercepted captures of the live build, and the differing places read from the boards' inline styles. Boards and captures stayed in the session scratchpad. Data in the captures differs (boards use illustrative numbers); copy differences stay accepted as P1. With the 6 frames of the first part, every `coverage-*` frame of the S16 list has been looked at; `1024-candidates`, `1920-candidates`, `640-short` variants and some `state-other` / `state-partial` tiles share components with compared frames and were captured but not each viewed. SPEC-04-AC-247, NFR-6 and SPEC-03-AC-63, AC-37 still need the owner's acceptance.

Closed: state surfaces (failure, data changed, possibly out of date, not available, no department, not in mock, no match, no eligible candidates) as the boards' centred amber or white cards with outline action; the not-available page uses the full width; loading blocks; excluded candidates as flat rows with the reason badge at the right; over-limit red `#b42318` on names, marks, balance and bar; "No shift" hatching; search field spacing and the doubled clear button; view-only notes; quiet empty-group text; 18 px close mark; 12 px status mark in cells; boxed compact summary at short height; the workload failure as a compact banner.

Kept on purpose: every person in a desktop cell with scrolling (SPEC-04 revision 8); looser people lists, the new excluded rows included.

Open for the owner: the choice list given in chat (header Sign out text below 1024; legend against "Tap a shift" at 1024; 768 Week view height and scroll cue; summary loading tiles; gap and covered marks in the summary; search focus ring; read-only note place; "No eligible candidates" explanation line; same-month week range; phone over-limit placement; workload failure content).

Owner additions: a single permitted department is labelled text (SPEC-04 revision 9, AC-367, AC-368); seed V006 (SPEC-01 revision 3.10, AC-501–AC-505): Cardiology week 2026-11-30 with six renamed employees, one of them over the weekly limit by the named exception, and ICU week 2026-12-07. Owner decisions of 2026-12-05: revise SPEC-01, keep 6 Cardiology employees (product scope unchanged), allow the one over-limit exception. Consequence decided in implementation and reported to the owner: the two week 2026-12-07 reads left the live-seed equivalence; examples and mock keep that week empty (SPEC-04-AC-314). Main-session spec edits, no `spec-creator` (single-agent mode). `domain-transaction-reviewer` reviews V006 in S18.

Notion impact: none for requirements; status update after merge as planned.

Owner answers of 2026-12-05 to the choice list, applied: Sign out is an icon below 1024 (SPEC-03 R3, AC-75 replaces AC-70); the calendar takes the left height from 600; summary figures show blocks while pending (region states, not `@defer`, which does not return to a loading block on a later pending read); the focused search field is a two-pixel blue frame; a week within one month names the month once (SPEC-04 revision 10; checked against `Intl` en-GB and de-DE interval formats); the phone's "over limit" stands at the right; name and role in people lists share one baseline. Then decided "as recommended" (2026-12-05): no instruction text (the legend stays at 1024; the 768 scroll cue text is gone, the edge shadow now lies above the cells; SPEC-04 revision 11, AC-369), an explanation line under "No eligible candidates" (AC-76), and the read-only note place, compact-strip marks and workload-failure banner kept as built.

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| SPEC-04-AC-321 on the compose stack | the compose seed is not the 200-employee dataset of AC-316; measured on Testcontainers only | owner accept (non-blocking) |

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

W3 (S9–S13), single-agent. Implemented, with the unit-level behavior asserted in jsdom through the real page over a fake read API and the contract examples; the measured parts (sizes, sticky positions, ellipsis, scroll cue, wrapping) are not asserted yet and stay owed to S14. IDs per step: SPEC-04-AC-44–47, 52–58, 102–106, 109, 129–131, 143, 145–152, 154, 224, 226, 229–233, 236, 237, 297, 301, 302, 327, 337–341, 347 (S9: `coverage-page.spec.ts`, `view-logic.spec.ts`); AC-50–55, 90–93, 128, 155, 156, 158, 160–163, 165, 168, 171, 173, 175–177, 179, 180, 182–186, 240, 279–290, 292, 293, 304–306, 308, 323, 324, 346 and the panel and drawer rules AC-81, 86–89, 126, 127, 134, 136–139, 187–196 (S10: `calendar-panel.spec.ts`, `grid-nav.spec.ts`); AC-63–65, 68–72, 74–76, 79, 201, 202, 207, 208, 210–213, 221, 238, 239, 241, 248–268, 291, 309, 310, 322, 355–358, 365 (S11: `shift-details.spec.ts`, `view-logic.spec.ts`); AC-82–85, 217, 267, 269–278, 328–336, 348–354, 363, 364 (S12: `team-hours.spec.ts`); AC-95, 97–99, 101, 132, 133, 228, 242–246, 294–296, 300, 303, 342–345, 362 (S13: `phone-overview.spec.ts`). Browser-mock verdicts belong to S14; the verdicts per ID are for `plan-verifier` in S18.

W3 deviations and notes: (1) AC-259 (an assigned employee missing from the candidates) reuses the controller's refetch-once-then-data-changed flow, so `versionState` covers both a version mismatch and a missing assigned employee. (2) Team hours refetches both reads once when workload and directory name different people, then shows data-changed (AC-85). (3) The "Berlin time" statement stands in the calendar header in the Week view and in the Day card in the Day view, so it appears once per surface (AC-341). (4) A mock miss on candidates reads "not available in the mock" (AC-116, AC-258). (5) The tablet Week view's "jump to gap" reveals the element without moving focus (AC-185). (6) Announcements (AC-239–241) use the CDK `LiveAnnouncer`; the shift announcement and candidate announcement are asserted, the clear-selection messages are not. (7) `--ctl` lives on `app-coverage-page` because the drawer renders outside the page frame. (8) Owner decision needed: the initial bundle is 527.08 kB against the 500 kB warning (no error); coverage code is lazy and the growth is the shared Angular chunk. Options: accept the warning, raise the warning budget in `angular.json` (integration owner file), or find the APIs behind the growth. Nothing was changed.

W2 lane B notes: `/coverage` renders no region yet (S9). The default mock opens Cardiology first (server order, AC-39), which has no coverage example, so S9 shows the not-in-mock state there. The sign-in artwork inset changed and the brand tag became narrower; at 600x500 the password placeholder is cut off (for the S16 visual check). Sign-in contrast now passes at 1920x1080, which was an accepted finding of UI-SHELL-01.

## W4 part 2: S15 and S16 (2026-12-05)

- S15: the Docker demo build opens week 2026-11-30 through `build:demo`; any other live build opens the current Berlin week (plan, owner decision 2). Live script `test:browser-coverage-live`, not run in CI (needs the demo stack).
- Deviation: a `docker compose --profile demo up` without a service name also recreated the non-demo `postgres` container, which then failed on port 5432; it was restored with `HRM_PG_PORT=55432` and is healthy. No volume was removed. Use `up --build -d web-demo`.

### S16 visual parity gate (manual): partial

Frames fetched and hash prefixes matched (6 of 45): `coverage-1920-assigned`, `1280-candidates`, `1280-team`, `1024-closed`, `768-day`, `phone`. Intercepted captures compared beside them: 1280 candidates and team hours, 1024 closed, 768 Day, phone. Further captures looked at without their frame: 1280x560, 768 drawer, over-limit, candidates failure, open department list. Captures stayed in the session scratchpad. Live differs from the intercepted build only in data source (SPEC-01-AC-500); no separate Live capture was compared.

Closed: department field as Angular Material select with label on the border and the owner's open panel; page background; joined summary strip; Team hours button in the strip (600–1279); calendar card with legend; type column heading and hints; shift element layout, colours and fill bars; segmented Day/Week; day buttons, Day rows and gap list; panel heading, underline tabs with count pills, free-slots row, flat assigned rows, candidate cards; team hours rows; phone cards; end date in the open-gaps list (FD-8).

Owner review of 2026-12-05 (first list P1–P8): P1 (implementation copy) accepted; P7 (phone card names the shift type) and P8 (gold "GM" in the header) to follow the frames; fonts and colours of the panels to follow the frames; P2–P6 questioned. Second pass, measured against the board sources of the canvas (version `1796460850-1df4`, saved to the session scratchpad):

- Closed: board palette and weights; header brand, borders and Sign out (SPEC-03 header, owner request); content padding 14/16; thousands separator in hours; shift details lines and tab colours; assigned hours as "16 h of 40 h" with the meaning kept for assistive technology; candidate hours as "24 h → 32 h of 40 h" with the second bar segment; team hours eyebrow, week title, group headings and rows; compact summary with short labels (one line at 768 and 1024); Day view toolbar, legend, day buttons, rows and gap list columns; "Jump to gap" buttons; phone cards with date and shift type. The 768 Week view scrolls sideways, as `coverage-768-week` does.
- Kept differences: the department name in panel headings (SPEC-04-AC-201, AC-217; the boards omit it, frame defect FD-2); "Ends d MMM" on night rows of the gap list (AC-53, FD-8); implementation copy accepted as P1; the dot before "Week 49" (example of AC-145).
- Compared side by side after the pass: 1280 shift details, candidates and team hours, 768 Day, phone. The other frames are still not compared; owed with SPEC-04-AC-247, NFR-6 and SPEC-03-AC-63, AC-37.

Third pass (owner, 2026-12-05): from 1280 and not short, Week view cells list every assigned person and scroll (SPEC-04 revision 8; the boards still show three names and "+k"). Team hours and Assigned rows are looser than the boards, on the owner's request.

### S16 frame defects FD-1–FD-10 (recorded 2026-12-05 after verify round 1)

| FD | Applied as the spec resolves it; assertion |
| --- | --- |
| 1 | fixture governs: `PreConfirmationFixtureTest`, `SeedExampleEquivalenceTest` (AC-34, -118) |
| 2 | department name kept: AC-63 (`shift-details.spec.ts:29`), AC-201 (`acceptance.mjs:472`) |
| 3 | AC-297 (`acceptance.mjs:119`, `coverage-page.spec.ts:177`) |
| 4 | no Team hours button from 1280: AC-87, -137 (`acceptance.mjs:299`) |
| 5 | AC-152 (`acceptance.mjs:119`) |
| 6 | AC-251 (`shift-details.spec.ts:87`) |
| 7 | AC-106 (`coverage-page.spec.ts:85`), AC-267 (`team-hours.spec.ts:41`) |
| 8 | AC-53 (`view-logic.spec.ts:45`, `acceptance.mjs:148`) |
| 9 | AC-283 (`view-logic.spec.ts:86`) |
| 10 | "Check the spelling or clear the search" (`ui/no-match.ts`), AC-272 (`acceptance.mjs:639`) |

The visual gate still owes the owner's acceptance of SPEC-04-AC-247, NFR-6, SPEC-03-AC-63 and AC-37; the tiles named as captured but not each viewed fall under that acceptance.

## S18 close (2026-12-05)

- Open for the owner at close: see "Owner decisions" below.
- ADR: the application transaction manager is recorded in ADR-0008.
- Notion impact: no requirement change and no change request; status update after merge (requirement revisions, PR #14, checks). Not edited from this session.
- CR-003 stays `Approved` in the register until the owner marks it verified.
- Workflow retro: not run; offered to the owner.

## Owner decisions (2026-12-05, "as recommended")

- The F21 fix is accepted without a further review round.
- F13 is applied before merge; F11 is required in SPEC-05 before its first write; F12, F14–F20 and F22 are deferred.
- ADR-0008 and ADR-0009 are accepted.
- The SPEC-01 "Cross-module operations" wording is corrected in the next spec revision.
- The Testcontainers figure for SPEC-04-AC-321 is accepted (non-blocking).
- Still open: acceptance of SPEC-04-AC-247, NFR-6, SPEC-03-AC-63 and AC-37 (S16).

## Owner review changes (2026-12-06)

After the PR was marked ready the owner asked for six changes, decided in chat: sign-in submit by Enter with a disabled, greyed button while the form is invalid (SPEC-02 R3); the sort note of team hours at the right edge (AC-374); the selected cell keeps its own border style and changes only its colour and thickness (AC-375); the page no longer blanks when the week or department changes, the skeleton shows only on the first display (AC-370–AC-373, ADR-0010 `Proposed`); the `/home` page is removed and `/coverage` is the first screen (SPEC-02 R3, SPEC-03 R4, AC-37 retired); the week controls stand at the right below 1024 CSS px, "Today" instead of "Current week" (AC-376). No `spec-creator` or reviewer round ran for these changes: they are owner-requested and covered by the checks above, and an independent review is owed (the kept-week data flow is the part that warrants it). Mock evidence of the Enter key is the `browser-mock` smoke; the `sign-in.spec.ts` unit tests cover the disabled state.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | security-reviewer F1 (also architecture F6b) | WARNING | `coverage-controller.ts` | a 404 of the directory did not give the not-available state | fixed in round 2: the refusal is kept in the controller across layout changes (check #97) | 2 |
| F2 | domain-transaction F1 | WARNING | `CoverageReadService.java`, `ShiftQueries.java` | the week shift list called an `*Unscoped` read off the allow-list; no AC-257 rule | fixed: scoped query, ArchUnit rule with negative control; closed in review round 2 | 2 |
| F3 | domain-transaction F2 | WARNING | `CoverageReadTest.java` | the following-week side of the candidate window was not proven on PostgreSQL | fixed: new api-live test (behaviour was correct); closed in review round 2 | 2 |
| F4 | architecture F1, code-review 1 | WARNING | `panel-state.ts` | a refetch of the selected shift reset the tab and search | fixed, `review-fixes.spec.ts`; closed in review round 2 | 2 |
| F5 | architecture F2 | WARNING | `coverage-controller.ts`, `summary-model.ts` | AC-293: no single refetch and the tile counted without data | fixed, `review-fixes.spec.ts`; new copy "Over-limit information is not loaded"; closed in review round 2 | 2 |
| F6 | architecture F3, code-review 2 | WARNING | `coverage-page.ts` | page scroll stayed locked after leaving with the drawer open | fixed, `review-fixes.spec.ts`; closed in review round 2 | 2 |
| F7 | architecture F4 | WARNING | `shared/api/coverage-api.spec.ts` | a shared spec imported a feature | fixed: fixtures moved to `shared/api/examples.testing.ts`; closed in review round 2 | 2 |
| F8 | code-review 3 | WARNING | `coverage-page.ts` | "Open the first available department" reused the cached 404 | fixed, `review-fixes.spec.ts`; closed in review round 2 | 2 |
| F9 | plan-verifier round 2 | partial | `acceptance.mjs` | NFR-4: department select and week buttons not operated by keyboard | fixed, check #94 | 1 |
| F10 | plan-verifier round 2 | partial | `TemporaryFailureSetTest.java` | SPEC-01-AC-390: the full temporary-failure test set | fixed in round 2: SQLSTATEs thrown beneath the pool found a 500 on a lost connection; fixed in `TransactionManagerConfiguration` (checks #95, #96) | 2 |
| F11 | security F2 | SUGGESTION | `AccessFilter.java:32` | a percent-encoded path would skip the filter (answers 500, no data) | deferred (owner): required in SPEC-05 before its first write | 1 |
| F12 | domain-transaction F3 | SUGGESTION | `ReadVolumeTest.java` | statement counts do not vary the shift count | deferred (owner) | 1 |
| F13 | domain-transaction F4 | SUGGESTION | `SeedSteppingTest.java` | pin V005 and V006 digests once final | fixed: digests pinned in `SeedSteppingTest` (owner, check #102) | 3 |
| F14 | domain-transaction F5 | SUGGESTION | `SeedSteppingTest.java` | compare Emergency rows, not only their count | deferred (owner) | 1 |
| F15 | architecture F5 | SUGGESTION | `adr/0008`, `WorkforceDirectory.java` | the employee list read does not use `REPEATABLE READ` | deferred (owner) | 1 |
| F16 | architecture F6a | SUGGESTION | `coverage-controller.ts` | a failed departments refetch shows no out-of-date marker | deferred (owner) | 1 |
| F17 | architecture F7 | SUGGESTION | `team-hours-controller.ts` | plain field read inside `computed` | deferred (owner) | 1 |
| F18 | code-review 4 | SUGGESTION | `coverage-page.ts` | drawer close may focus `body` in Safari | deferred (owner) | 1 |
| F19 | code-review 5 | SUGGESTION | `calendar-region.ts` | Day view "today" is computed once | deferred (owner) | 1 |
| F20 | code-review 6 | SUGGESTION | `calendar-region.ts` | `tabpanel` without tabs from 1024 | deferred (owner) | 1 |
| F21 | domain-transaction round 3 (its F11) | WARNING | `TransactionManagerConfiguration.java` | the subclass logger escaped the `JpaTransactionManager: OFF` setting, so exception messages could be logged (SPEC-01-AC-457, AC-397) | fixed in the main session, failing-first (check #99); no further review round; accepted by the owner without one | 3 |
| F22 | domain-transaction round 3 (its F12) | SUGGESTION | `TransactionManagerConfiguration.java` | Boot's `TransactionManagerCustomizers` are not applied; none are configured | deferred (owner) | 3 |
| GAP | round 3 | — | — | the F21 fix has no independent re-review (3 rounds used); a commit failure of a read transaction on a lost connection is not probed; `openFirstDepartment` after a directory refusal and a user switch are not tested | owner | 3 |
| GAP | reviewers, round 1 | — | — | unread: most presentational web components, much of the contract diff and browser scripts; each report lists its scope. SPEC-04 full-read split: domain (API reads, rules, calendar, NFRs), architecture (context, entry, panel, states, mock, presentation to revision 3, interactions, open questions), security (details, team hours, phone, revision 3 to edge cases, mockups to security notes) | recorded | 1 |
