# Evidence: Manual confirmation of one assignment (SPEC-05)

Plan: `docs/plans/2026-12-09-assignment-confirmation.md` · Phase: verify (W1 to W4 done; W5: S14 and S15 done 2026-12-10, S16 in progress)
Verify round: 2/2 · Review round: 1/3 · Extra instructions: `--from implement`

## Environment

- Claude Code (Sonnet 5.5) · macOS (Darwin 27.2.0)
- Runtimes used in W1: Node 24.15.0 (contracts), Angular dev toolchain of `apps/web` (build only).
- Runtimes used in W3: Node 24.15.0; headless Chromium shell 1234 from the Playwright cache through `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (the pinned 1255 build is not installed locally).
- Runtimes used in W4: Node 24.15.0; headless Chromium shell 1234; dev servers on 4201 (live build) and 4300 (mock build), because the owner's demo holds 4200; throwaway Compose projects `hrm-s13` and `hrm-s13b` (web 4210, PostgreSQL 5443).
- Runtimes used in W2: Temurin 25.0.5.1 and Maven 3.9.11 from `~/.cache/hrm-tools/`, Testcontainers `postgres:19.0-alpine3.23` (Docker running locally); no browser.

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `npm --prefix contracts run check` (fixtures:check → lint → bundle → generate → typecheck → test) | 0 | contract | Node 24.15.0 | 3 test files, 411 tests. Before the change: 400 of 401 passed after adding examples, the failing one was the count of candidate examples (7 → 11), fixed in `test/icu-demo.test.ts`. 2 earlier typecheck errors (`ScenarioKey` lacked `never-answers`) fixed |
| 2 | `npm --prefix contracts audit signatures` | 0 | static | Node 24.15.0 | |
| 3 | `node scripts/check-uuids.mjs` (in `services/core-api/`) | 0 | static | Node 24.15.0 | 1687 UUID literals, negative control passed |
| 4 | `npm --prefix apps/web run build` | 0 | static | Node 24.15.0 | one warning, pre-existing: `sign-in.css` over budget by 918 bytes |
| 5 | `npm --prefix apps/web run build:mock` | 0 | static | Node 24.15.0 | |
| 6 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24.15.0 | 26 files, 291 tests (stateless-mock assumptions of older tests hold) |

| 7 | `mvn -f services/core-api/pom.xml verify` (W2, final run) | 0 | unit / api-live | JDK 25.0.5.1, PostgreSQL 19.0 | 126 tests, 0 failures, 1:19 min. The first full run failed 2 tests (`ConfirmationFailureTest`: after the terminated-backend probe the pool still held dead connections, so the next request answered 503); fixed in the test by evicting the pool after the probe; both passed alone before |
| 8 | `node src/test/contract/validate-responses.mjs target/<file>` for `confirm-write-responses.json` (60 responses), `confirm-failure-responses.json` (28), `live-auth-responses.json`, `contract-spike-responses.json`, `coverage-read-responses.json` | 0 | api-live | Node 24.15.0 | after `npm --prefix contracts run bundle`; new capture file names, to go into the profile at S15 |
| 9 | `node scripts/check-uuids.mjs` | 0 | static | Node 24.15.0 | 1694 UUID literals, negative control passed |
| 10 | `docker compose config --quiet`, `docker compose --profile demo config --quiet` | 0, 0 | static | Docker | |
| 11 | `npm --prefix apps/web test -- --watch=false` (W3) | 0 | unit | Node 24.15.0 | 29 files, 372 tests. Earlier runs: 1 existing test expected the old support reference markup; 1 new controller test lacked a tick between session end and sign-in |
| 12 | `npm --prefix apps/web run typecheck`; `run lint` | 0, 0 | static | Node 24.15.0 | |
| 13 | `npm --prefix apps/web run build`; `run build:mock` | 0, 0 | static | Node 24.15.0 | initial 587.77 kB (584.83 before; warning at 590); coverage chunk 328.88 kB (312.73). Both style budget warnings (`sign-in.css`, `coverage-page.css`) exist on the previous commit too |
| 14 | `npm --prefix apps/web run test:browser-coverage` with `start` on 4201 | 0 | browser-mock (intercepted) | headless Chromium 1234 | 82/82, 5/5, 7/7. First run 79/82: AC-229 and AC-197 selectors updated for the support reference component (its copy button is 24 px by SPEC-05-AC-119); AC-377 failed once, then passed on the previous commit, three times alone with the change and in the full rerun |
| 15 | `npm --prefix apps/web run test:browser-mock-errors` | 0 | browser-mock (intercepted) | headless Chromium 1234 | |
| 16 | `grep -rnE 'WebSocket\|EventSource' apps/web/src --exclude-dir=generated` | no match | static | | SPEC-05-AC-74 |
| 17 | `npm --prefix apps/web test -- --watch=false` (W4) | 0 | unit | Node 24.15.0 | 30 files, 390 tests (16 new in `confirm-window.spec.ts`). One SPEC-03 route test was narrowed first (see Deviations W4) |
| 18 | `npm --prefix apps/web run typecheck`; `run lint`; `run build`; `run build:mock` | 0 | static | Node 24.15.0 | initial 589.07 kB (587.77 before; warning at 590); coverage chunk 355.38 kB; the two style budget warnings are unchanged |
| 19 | `npm --prefix contracts run check` (after the mock fix) | 0 | contract | Node 24.15.0 | 412 tests; the new identity test failed before the fix |
| 20 | `node scripts/coverage/confirm.mjs` with `start` on 4201 | 0 | browser-mock (intercepted) | headless Chromium 1234 | 37/37 named assertions, 82 of 82 browser-mock criteria named; now part of `test:browser-coverage` (and so of CI) |
| 21 | `npm --prefix apps/web run test:browser-coverage`; `test:browser-mock-errors` (4201) | 0 | browser-mock (intercepted) | headless Chromium 1234 | 82/82, 5/5, 7/7, 36/36 (before the notification checks were split into 37); errors script passed |
| 22 | `test:browser-coverage-mock`; `test:browser-mock`; `test:browser-mock-a11y` with `start:mock` on 4300 | 0 | browser-mock | headless Chromium 1234 | 8/8 incl. a mock confirmation to success and the never-answers run with the real 15 s wait; 57 axe scans |
| 23 | `test:browser-coverage-live`; `test:browser-live` against `hrm-s13` | 0 | browser-live | Docker, fresh database | 8/8; auth script passed |
| 24 | `npm --prefix apps/web run test:browser-confirm-live` against a fresh `hrm-s13b` | 0 | browser-live | Docker, fresh database | 2/2 (SPEC-05-AC-71: 201, then 409 from a second tab with the shift-full window; AC-57: real 401 on the POST, sign-in, same URL) |
| 25 | `grep -rnE 'WebSocket\|EventSource' apps/web/src --exclude-dir=generated`; `grep -n '@media' .../confirm-window.css` | no match | static | | SPEC-05-AC-74, AC-141 |
| 27 | S16 on the integrated tree: `npm --prefix contracts run check`; `mvn -f services/core-api/pom.xml verify`; `validate-responses.mjs` for the five capture files; `check-uuids.mjs`; `docker compose config --quiet` (both) | 0 | contract / unit / api-live / static | JDK 25.0.5.1, PostgreSQL 19.0 | 126 core-api tests |
| 28 | S16, web: `typecheck`, `lint`, `build`, `build:mock`, `test -- --watch=false`; `test:browser-coverage`, `test:browser-mock-errors` (4201); `test:browser-coverage-mock`, `test:browser-mock`, `test:browser-mock-a11y` (`start:mock` on 4300) | 0 | static / unit / browser-mock | headless Chromium 1234 | 394 unit tests; 82/82, 5/5, 7/7, 38/38, 8/8; 57 axe scans. `test:browser-confirm-live`, `test:browser-coverage-live` and `test:browser-live` not rerun after the S14 presentation fixes (they need a fresh database); the exploratory pass below ran the confirmation on a live image built with those fixes |
| 29 | `npm --prefix evals ci`, `run typecheck`, `run eval:static` (S15) | 0 | static | Node 24.15.0 | 98 tests |
| 30 | after verify round 1, new tests before the code fix: `mvn ... -Dtest=ConfirmationTest,ConfirmationFailureTest,ConfirmationZoneLimitTest test` | 1 | api-live | JDK 25.0.5.1, PostgreSQL 19.0 | 28 tests, exactly 2 failed: no `locking_defect` event for 55P03 and for 40P01 (SPEC-01-AC-110) |
| 31 | after the fix: `mvn -f services/core-api/pom.xml verify`; `validate-responses.mjs` for the two confirmation capture files | 0 | unit / api-live | as above | 129 tests; 66 and 31 responses conform |
| 32 | `npm --prefix apps/web test -- --watch=false`, `run typecheck`, `run lint`; `node scripts/coverage/confirm.mjs` (4201) | 0 | unit / static / browser-mock | headless Chromium 1234 | 399 tests; 43/43 (axe now over 13 window states at three widths) |
| 33 | on a fresh `hrm-s16` demo stack built from the tree: `test:browser-coverage-live`, `test:browser-live`, `test:browser-confirm-live` | 0 | browser-live | Docker, fresh database | 8/8; auth passed; 2/2. All 16 parity captures retaken afterwards |
| 34 | arch F1, new test before the fix: `npm --prefix apps/web test -- --watch=false` | 1, then 0 | unit | Node 24.15.0 | red: `expected 'changed' to be 'closed'` (1 of 400); green after the fix, 400/400 |
| 35 | after review round 1 and verify round 2: `mvn -f services/core-api/pom.xml verify`; `npm --prefix apps/web run test:browser-coverage` (4201) | 0 | unit / api-live / browser-mock | JDK 25.0.5.1, PostgreSQL 19.0, headless Chromium 1234 | 131 tests (new: the `PRE_LOCK_ENTITY_LOAD` failing run, which answers 201, and the 20-iteration one-ID-two-shifts race); 82/82, 5/5, 7/7, 43/43 |
| 36 | `/code-review` findings, new tests before the fixes: web unit; `mvn ... -Dtest=ConfirmationTest test` | 1 | unit / api-live | | 3 of 405 web tests red (command not checked after sign-in; notification floor 748 and 1068 px); `aRequestThatAcceptsNoJsonWritesNothing` red: the request wrote the assignment |
| 37 | after the fixes: web unit, `typecheck`, `lint`, `build`, `build:mock`; `mvn ... verify`; five response captures; `test:browser-coverage`, `test:browser-mock-errors`, `test:browser-coverage-mock`; `test:browser-confirm-live` on a fresh `hrm-s16b` | 0 | static / unit / api-live / browser-mock / browser-live | JDK 25.0.5.1, PostgreSQL 19.0, headless Chromium 1234 | 405 web tests; 132 core-api tests; 82/82, 5/5, 7/7, 43/43, 8/8, 2/2; initial bundle 589.07 kB. A first live run on the used `hrm-s13` volume failed AC-71 because the shift was already full |
| 38 | owner decisions of 2026-12-10: `mvn -f services/core-api/pom.xml verify`; `npm --prefix contracts run check`; web unit, `typecheck`, `lint`, `build`, `build:mock`; `test:browser-coverage`, `test:browser-mock-errors`, `test:browser-coverage-mock`, `test:browser-mock`, `test:browser-mock-a11y`; `evals run eval:static`; `check-uuids.mjs`; two response captures | 0 | contract / unit / api-live / browser-mock / static | JDK 25.0.5.1, PostgreSQL 19.0, headless Chromium 1234 | 141 core-api, 412 contract, 407 web tests; 82/82, 5/5, 7/7, 44/44, 8/8; initial bundle 589.29 kB (warning at 590). The live browser scripts were not rerun for this change |
| 26 | after F5: `npm --prefix apps/web test -- --watch=false`, `run typecheck`, `run lint`, `run build`; `run test:browser-coverage` (4201) | 0 | unit / static / browser-mock | Node 24.15.0, headless Chromium 1234 | 390 tests; initial 589.07 kB; 82/82, 5/5, 7/7, 38/38. The new placement assertion (1280, 1024, 640 px) failed before the fix. The `start:mock` and live scripts were not rerun |

### NFR-1 races (SPEC-05-AC-10, 11, 12, 15; image `postgres:19.0-alpine3.23`; 20 iterations per run, fresh data, barrier release, lock wait 2 s, 15 s iteration timeout)

Failing runs first (Spring test bindings of the protecting port, `ConfirmationConcurrencyTest.Bindings`; a rendezvous inside the replaced port makes the interleaving certain). The passing runs came after and counted only then.

| Race | Failing run (switch set) | Failing outcome in | Passing run |
| --- | --- | --- | --- |
| last slot, 1 open (SPEC-01-AC-132) | `SKIP_SHIFT_LOCK` | 20 of 20 iterations: both 201 | 20 of 20: one 201, one `SHIFT_VERSION_CONFLICT`; one row, one audit row, version +1 |
| 3 open slots (SPEC-01-AC-130) | `SKIP_SHIFT_LOCK` | 20 of 20: both 201 | 20 of 20 as above |
| rest violation (SPEC-01-AC-134) | `SKIP_EMPLOYEE_LOCK` | 20 of 20: both 201, two rows | 20 of 20: one 201, one `CANDIDATE_INELIGIBLE` with `REST_VIOLATION` |
| workload limit (SPEC-01-AC-135) | `SKIP_EMPLOYEE_LOCK` | 20 of 20: both 201, two rows | 20 of 20 with `WORKLOAD_LIMIT` |
| overlap (SPEC-05-AC-11) | none: the exclusion constraint backstops it, so the failing outcome cannot persist; its mapping (23P01 to `OVERLAP`) is proven by `anExclusionViolationAfterTheReReadAnswersOverlap...` | n/a | 20 of 20 with `OVERLAP` |
| identical commands (SPEC-01-AC-178) | `SKIP_POST_LOCK_REREAD` | 20 of 20: the loser answered `SHIFT_VERSION_CONFLICT` instead of 200 | 20 of 20: one 201, one 200, identical receipts, one row, one audit row, version +1 |

No passing iteration ended in 503 or 500 (no `55P03`, no `40P01`). `deadlock_timeout` (1 s default) is asserted below the 2 s lock wait on a pooled application connection before the passing races. The effective `lock_timeout` read on the transaction's connection before the first locking statement was `2s` in every confirmation of the last-slot run (SPEC-01-AC-374). The pause run (SPEC-01-AC-286) answers `SHIFT_VERSION_CONFLICT` after the other confirmation committed.

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| `docker compose config --quiet` | no compose file change in W1 | n/a |

## AC status

| AC | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-05-AC-45, AC-65, AC-152 (decision record) | met | static | `docs/adr/0011-post-write-cache-update.md` (Proposed), ADR-0008 note, `docs/adr/README.md` |
| SPEC-05-AC-70 | met | contract | check #1: named examples for every `confirmAssignment` and `getAssignment` response already existed (matrix in `test/support/expected.ts`, coverage tests); new: `test/mock.test.ts` "CC-1" (stateful rule, 3 follow-ups, no-decision cases, reset, negative control) and "CC-2" |
| SPEC-01 revision 3.11 (D12) | met (owner approved the texts 2026-12-09) | static | `specs/2026-11-28-data-model.md` header, "Fault-injection by test binding", NFR-4, AC-109 struck, AC-506; ADR-0002 section 12 |
| SPEC-05-AC-1, 2, 5 to 9, 13, 14, 16 to 18, 20 to 23, 27, 28 | met | api-live | `ConfirmationTest` (check #7, 16 tests); captures conform (check #8) |
| SPEC-05-AC-19 | met (reworded 2026-12-09, F2) | api-live | encoded variants (`%61ssignments`, `/%61pi`, `%73hifts`) answer 403 `ACCESS_DENIED`; a literal dot segment (`/x/../`, `/./`) is refused with 400 by the servlet container before routing, and persists nothing (F2) |
| SPEC-05-AC-3 | met (reworded 2026-12-09, F1) | api-live | `Cache-Control: no-store`, contract conformance and no mode label hold; the criterion says `X-HRM-Data-Source: live`, while the contract says the live API never sends that header (F1) |
| SPEC-05-AC-3 (read), 24 to 26 | met | api-live | `theReconciliationReadReturnsTheReceiptAndOneNotFoundForEveryOtherCase` |
| SPEC-05-AC-4 | met | unit | `ArchitectureTest.theWritePathHasNoSecondEligibilityRule` with negative control (`AssignmentConfirmationSecondRule`) |
| SPEC-05-AC-10, 11, 12, 15; NFR-1 | met | api-live | race table above |
| SPEC-05-AC-29, NFR-4 | met | api-live | log capture of a success and of the 409s, 503, 500 (check #7); distinct `traceId` for identical rejected requests |
| SPEC-05-AC-30, 31, 32 | met | api-live | `ConfirmationFailureTest`: 503 after a lock wait of 2 s with `getAssignment` 404 and a 201 replay; static 500 from the ungranted-column binding; lost-response run |
| SPEC-01-AC-20, 24, 31, 83, 117, 118, 121, 128, 185, 228, 232, 245, 246, 252, 274, 286, 288 (DST and Sunday shift only), 313, 317, 374, 383, 388, 389, 405, 406, 422, 445, 455 | met | api-live / unit / static | the tests above. AC-185: a new session of the same user stands for the restart (sessions live in memory), not a process restart. AC-406, 445: `9999999999999999999` |
| SPEC-01-AC-395, 396, 397 | partial | api-live | the non-database failure is raised inside the write path through a binding of the shift lock and answers the static 500 with no marker in body, log or output; Spring's repository translator logs its class as `InvalidDataAccessApiUsageException`. A failure strictly before the transactional service has no hook without production code (F3) |
| SPEC-01-AC-506 (replaces 109) | met | static | `NoFaultInjectionInMainTest`, with a negative control |
| SPEC-01-AC-130, 132, 134, 135, 178 | met | api-live | race table; the failing runs are test bindings, `src/main` has none |
| SPEC-01-AC-288 (JVM zone variation on the write path) | met (S16, 2026-12-10) | api-live | `ConfirmationTest` (16 tests, with the DST and Sunday-night cases) passed with `TZ` and `-DargLine=-Duser.timezone=` set to `Pacific/Kiritimati` and to `America/Los_Angeles`, besides the default run |
| SPEC-01-AC-232 | met | static | `ArchitectureTest`: the boundary class and its methods carry no `@Transactional` |
| SPEC-05-AC-36, 41, 44, 47, 49, 54, 55, 58, 62, 63, 65, 73, 99, 101, 102, 131, 134, 137, 145, 152; NFR-2 | met (logic; not yet reachable in the UI) | unit | `confirm-logic.spec.ts`, `confirm-controller.spec.ts`, `coverage-api.spec.ts` (check #11) |
| SPEC-05-AC-120, 121, 126, 132, 133; NFR-6 | met | unit | `ui/feedback.spec.ts`, fake clock |
| SPEC-05-AC-67, 142 | partial | unit | the string table is checked for the listed words, codes and IDs; verbatim text is spot-checked; rendered states come in S9 to S11 |
| SPEC-05-AC-103, 148 | partial | unit | which rows are tagged and the cleared choice are tested; tag style and focus return come in S10, S11 |
| SPEC-05-AC-74 | met | static | check #16 |
| SPEC-05-AC-42, 43, 45, 50, 51, 53, 59, 60, 64, 66, 72, 146 (logic); AC-107 to 109, 119, 124, 128 to 130, 135, 136, 144, 149 to 151 (components) | partial | unit | owed: browser proof in S12 |

| SPEC-05-AC-33 to 35, 37 to 40, 42, 43, 45, 48, 50 to 53, 56, 59 to 61, 64, 66, 68, 72, 75 to 80, 82 to 88, 90 to 98, 100, 104, 105, 107 to 119, 122 to 125, 127 to 130, 135, 136, 138 to 140, 146, 147, 149 to 151, 153, 154 | met | browser-mock | checks #20, #22 (AC-80 zoom is emulated by a 640 px viewport) |
| SPEC-05-AC-144 | met (after F5) | browser-mock | check #26: a list entry is scrolled clear; the notifications stand above the pinned action |
| SPEC-05-AC-57, 71 | met | browser-live | check #24 |
| SPEC-05-AC-141, AC-74 | met | static | check #25 |
| SPEC-05-AC-69, 81, 143; NFR-5 | owed | manual | S14 |

The earlier "partial" rows of W3 for browser proof are superseded by the rows above.

## S14: visual parity gate (manual, 2026-12-10)

16 captures of the live build with intercepted reads from the contract examples (headless Chromium, 1280×800, 1024×768, 768×1024, 640×400), each viewed next to its frozen frame from `docs/design-frames.md`. Captures are kept outside the repository. Live mode only: Mock differs by the header pill (checks #22).

| Difference | Frames | Result |
| --- | --- | --- |
| Error message showed the warning triangle; the frames draw a circle with "!" | failure-support-ref, failure-no-access | fixed (`ui/icon.ts`, `ui/inline-message.ts`; unit test per tone, red without the change) |
| Busy layer: 10 px between its two text lines instead of 2 px | unknown-checking | fixed (`ui/busy-layer.ts`; unit test of the grouping) |
| "If confirmed" block: the header's 32 px button added height, so the heading sat 10 px higher relative to the figures | panel-preview and every frame with the panel | fixed (`confirm/confirm-preview.ts`, from the board source; browser assertion in `confirm.mjs`) |
| Page behind the window: "Weekly shift plan", tile labels, more names per card, "Intensive Care Unit · Role…" | all | accepted by the main session as the shipped SPEC-04 screen, not part of this slice; named in `docs/design-frames.md`; for the owner to confirm |
| Data values (support reference characters, coverage figures of the ineligible state) | failure-support-ref, conflict-ineligible | mock numbers, illustrative |

All other frames match in layout, type, copy and states.

## S14: exploratory pass on the live seed (manual, 2026-12-10)

Throwaway Compose project `hrm-s13b` (web 4220), image built from the working tree with the S14 fixes; headless Chromium driven by an ad-hoc script. The owner's demo stack was not touched.

| Probe | Result |
| --- | --- |
| 60-character name (injected into the candidates reply), widths 1280, 1024, 600: panel and window | wraps; no horizontal page scroll; the only element wider than its box is the screen-reader-only span |
| 6 fast week changes with a chosen candidate | ends on the starting week with no choice, no window, no write, no page error |
| Fast department changes | not possible with the live account (one department); run on the intercepted build instead: same clean result |
| Keyboard only: 3 Tabs to the radio, Space, 2 Tabs to the review action, Enter twice | the window opens with focus on the heading, no write; Shift+Tab reaches "Confirm assignment"; Escape returns focus to the review action |
| Escape and an outside click while sending | the window stays |
| Request dropped before the server | "The assignment was not found yet", one POST |
| Reply dropped after the server answered 201 | reconciled to "Clara Schulz is assigned", one POST, panel 32 / 32 |
| Double click on "Confirm assignment" plus two Enter presses | one POST, panel 24 / 24 |
| Widths 600, 1024, 1280 | covered by the first probe |

Not run (owed to the owner): the copy review (SPEC-05-AC-69, AC-143) and the screen reader pass (SPEC-05-AC-81; tool and browser to be named); reduced motion on a real device (optional).

## Verify round 1 (2026-12-10): what changed

The report is `2026-12-09-assignment-confirmation.verification.md`. This table supersedes the earlier AC status rows where they differ.

| Rows | Now | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-01-AC-110, 114 | met (code fix in `AssignmentConfirmation`) | api-live | `ConfirmationFailureTest`: one `locking_defect` event with the `traceId` for 55P03 and 40P01; checks #30, #31 |
| SPEC-01-AC-288 | met | api-live | `ConfirmationZoneLimitTest`: JVM `America/New_York`, session `Asia/Kathmandu`, limit 500, `WORKLOAD_LIMIT` |
| SPEC-01-AC-24, 118, 245, 246, 247, 250, 252, 313, 376, 383, 433, 458; SPEC-05-AC-22, 29 | met | api-live | added assertions in `ConfirmationTest`, `ConfirmationFailureTest`, `ConfirmationConcurrencyTest` (`@Order(0)`) |
| SPEC-05-AC-40, 43, 56, 72, 78, 123 | met | browser-mock | new checks in `confirm.mjs`; AC-78 covers axe rules, not a separate non-text contrast measurement |
| SPEC-05-AC-65, 89, 106, 114, 118 | met | unit | new cases in `confirm-controller.spec.ts`, `confirm-window.spec.ts`, `confirm-logic.spec.ts` |
| SPEC-05-AC-148 | partial | unit + browser-mock | choice cleared and focus kept in the page; the out-of-date marks are not asserted |
| SPEC-05-AC-57 | partial | browser-live + unit | a 401 on the reconciliation read is proven at unit only |
| SPEC-05-AC-142 | partial | unit | spot checks and a read of the table; no full-table assertion |
| SPEC-01-AC-185 | partial | api-live | a new session stands for the restart |
| SPEC-01-AC-236, 398 | partial | api-live | not every ordering pair; message absence asserted for the lock, permission and temporary cases |
| SPEC-01-AC-388, 455, 395 to 397 | partial | api-live | no `EXHAUST_POOL` run; the AC-455 failing runs are not recorded; ledger F3 |
| SPEC-01-AC-123, 124, 126, 190, 229, 230, 231, 234, 235, 244, 258, 431, 436, 456 | not verified | api-live | manual-path criteria the plan missed (found by the verifier); owner decides: this PR or a follow-up (ledger F6) |

## Verify round 2 (2026-12-10)

Not closed by the verifier: 23 of 28 rows confirmed, 5 weaker than claimed. Fixed afterwards in the main session (check #35, no third verifier round): SPEC-01-AC-24 (the optimization row now passes a null version), AC-383 (bodies compared across causes), AC-398 (the assertion now names the marker the fault throws), AC-458 (member list for every temporary state), SPEC-05-AC-43 (an in-app history move while updating). SPEC-05-AC-78 stays **partial**: no measurement of non-text contrast or of an unobscured focus indicator in the window states, and not every SPEC-04 viewport is scanned.

## Owner decisions of 2026-12-10 (after review)

- Copy of the confirmation texts: the owner read them in chat and has no remarks (SPEC-05-AC-69, AC-143 text review: met, manual).
- F6, F8, F25: fixed in this PR (ledger). `ConfirmationBoundaryTest` covers SPEC-01-AC-123, 124, 126, 190, 229, 230, 231, 258, 431, 436, 456 and `ConfirmationFailureTest` AC-234, 235 (api-live). AC-244 is partial: asserted on the confirmation flows, not as a rule over every api-live test. The start and apply boundaries of AC-456 do not exist yet (Timefold).
- A shift the week does not hold: SPEC-04 revision 13 (AC-119, AC-80), unit and browser-mock.
- The page drawn behind the window in the SPEC-05 frames is to be brought in line with the built screen, in a separate session (design only).
- Still owed: the screen reader pass (SPEC-05-AC-81) and the owner's side-by-side look (AC-143, after the frames are updated).

## Deviations (W5)

- `docs/product/change-requests.md` (CR-004 addition, CR-005 and CR-006 drafts) is in the branch from the spec phase, on the owner's instruction; no plan step names it.
- Canvas design sync for F5 was not drawn: the difference is named in `docs/design-frames.md` instead (retro R5 allows that).
- `README.md` status text was updated although S15 did not list it (it said nothing can be assigned).
- The live stack of the exploratory pass reused the `hrm-s13b` volume, so no new volume was created.

## Deviations (W4)

- Contract mock changed after S2: a 200/201 receipt now carries the command's IDs (`contracts/mock/handlers.ts`). The example's fixed `assignmentId` made every mock confirmation end as "could not be checked". No contract or version change.
- `apps/web/src/mock/bootstrap.ts` reads `hrm.mockScenarios` from local storage (mock build only, as `hrm.mockExampleSet` does), so a browser script can select `never-answers`.
- The navigation block is a route guard (`shared/layout/navigation-lock.ts`) on the coverage route; the SPEC-03 route test now asserts that no child holds the authentication guard, not that no child holds any guard.
- AC-40 also closes the conflict-changed state below 600 px (it offers a confirmation, which AC-34 excludes there).
- While the drawer is open the notification region is rendered inside it, so that the drawer's focus trap reaches "Dismiss". Moving it restarts a notification's 8 s.
- Accessibility checks of the new states are in `confirm.mjs`; `browser-mock-a11y.mjs` was not extended. The live confirmation is its own script (`confirm-live.mjs`), because it writes and needs a fresh database.
- The two throwaway volumes `hrm-s13_hrm-demo-pgdata` and `hrm-s13b_hrm-demo-pgdata` remain (removal was not permitted). The owner's demo stack and volumes were not touched.
- Owed to S15: the new script names in `docs/sdd-profile.md` and `apps/web/AGENTS.md`.

## Deviations (W3)

- `shared/api/auth-boundary-interceptor.ts`: a 403 on a write no longer reaches the session (SPEC-05-AC-56); the plan allowed only a clear hook in `shared/api`. `auth-session.ts` got that hook (`onPrincipalDiscard`) and `refreshCsrf()`.
- `shared/api/read-failure.ts` keeps the whole `traceId` and the status, so the shared support reference can copy it (SPEC-05-AC-151).
- `coverage-page.ts` already provides `ConfirmController` and `ConfirmQueries`. S10 must inject the controller (the check of a kept command after sign-in, AC-65, runs when it is created) and mount `app-notification-region`.
- Left to S10: closing below 600 px (AC-40), the navigation block and leave prompt (AC-43), focus handling.

## Contract governance report (S2)

| Operation / area | Change | Class | Consumer impact |
| --- | --- | --- | --- |
| `GET /departments/{departmentId}/shifts` 200 | 3 named examples (`icuWeekShiftFull`, `icuWeekShiftChanged`, `icuWeekCandidateIneligible`) | editorial | none; generated client unchanged except version comment |
| `GET /departments/{departmentId}/workload` 200 | 3 named examples, same names | editorial | none |
| `GET /shifts/{shiftId}/candidates` 200 | 4 named examples (`icuNightAfterConfirmation`, `icuNightShiftFull`, `icuNightShiftChanged`, `icuNightCandidateIneligible`) | editorial | none |
| `confirmAssignment`, `getAssignment` | none: all documented responses and codes already have named examples | none | none |
| mock | write-outcome state, `resetMockState()`, `never-answers` | internal (mock only) | `apps/web/src/mock` and browser scripts must call the reset between runs (S12) |

`info.version` 1.1.0 → 1.1.1 (patch, editorial examples; no schema, path, status or code change). Verdict: step matches. Examples are synthetic and carry no other-department data.

## Log

- 2026-12-09 W1 start: S1 drafts, owner approved ADR-0002 section 12 and SPEC-01 revision 3.11 in chat.
- 2026-12-09 S2: examples generated from `fixtures/icu-demo/examples.ts` (`followUpShifts`); in the candidate-ineligible state the Monday early shift (full 28/28) gets required headcount 29 so the generated state keeps every hard rule on that shift; the night shift is unchanged (version 3, Anna REST_VIOLATION). In the shift-changed state the night shift requires 4 (version 4, 2/4).
- 2026-12-09 Plan reference updated: SPEC-01-AC-109 is struck and replaced by AC-506 (revision 3.11); S3 greps for AC-506.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | main session, W2 | WARNING | `specs/2026-12-07-assignment-confirmation.md` SPEC-05-AC-3 vs `contracts/openapi.yaml` `DataSource` header | AC-3 says every live response carries `X-HRM-Data-Source: live`; the contract says the header is sent only by the mock and never by the live API, and `validate-responses.mjs` fails a live response that has it. The implementation follows the contract. The spec text owner decided 2026-12-09: correct the spec text to the contract | closed (SPEC-05-AC-3 reworded) | W2 |
| F2 | main session, W2 | WARNING | SPEC-05-AC-19, `ConfirmationTest.authenticationCsrfRoleAndScopeAreCheckedInOrder` | A literal dot-segment path (`/x/../...`, `/./`) is refused with 400 by the servlet container before the access filter, and the body is Spring Boot's default error JSON (`timestamp`, `status`, `error`, `path`), not the closed Problem. Nothing is written. The AC says 403. The default error body on that path is not in this slice's scope. Owner decided 2026-12-09: accept the 400, reword AC-19 | closed (SPEC-05-AC-19 reworded) | W2 |
| F3 | main session, W2 | SUGGESTION | SPEC-01-AC-395, 396 | no test hook exists for an exception strictly before the transactional service without production code (D12) | open, owner | W2 |
| F4 | main session, W3 | WARNING | SPEC-05-AC-58, `confirm/confirm-outcome.ts` | AC-58 makes the outcome unknown "only" for no response, 15 s, 500, 503 and a bad 2xx body. Any other status, for example 502 or 504 from the demo's proxy, is therefore handled as a definitive failure, and the window says the person was not assigned although the write may have committed. Implemented as the spec says | fixed 2026-12-10: the owner decided that 502 and 504 are unknown; AC-58 and AC-62 reworded, `UNKNOWN_STATUSES` in `confirm-outcome.ts`, two unit cases (red, then green: 374/374) | W3 |
| F6 | plan-verifier, round 1 | WARNING | SPEC-01 criteria of the manual path | 14 criteria were missing from the plan and have no test (list in "Verify round 1") | fixed 2026-12-10 (owner: in this PR): tests for all 14; SPEC-01-AC-244 stays partial (check #38) | V1 |
| F7 | architecture-reviewer F1 | WARNING | `confirm/confirm-controller.ts` | a conflict answered after narrowing below 600 px offered a new confirmation | fixed (check #34) | R1 |
| F8 | architecture-reviewer F2 | WARNING | `confirm/committed-write.ts:31`, `coverage-controller.ts:199` vs `contracts/openapi.yaml` `ShiftVersion` | the client adds 1 to the shift version (SPEC-05-AC-152, ADR-0011); the contract and API design say versions are compared for equality only | fixed 2026-12-10 (owner): `ShiftVersion` and the API design say one committed assignment raises the version by 1; contract 1.1.2 | R1 |
| F9 | domain-transaction-reviewer F1 | WARNING | `ConfirmationConcurrencyTest` | SPEC-01-AC-286 had no failing run | fixed (check #35) | R1 |
| F10 | domain-transaction-reviewer F2 | WARNING | `AssignmentConfirmation` 23505 path | no test of one ID sent at once for two shifts | fixed (check #35) | R1 |
| F11 | domain-transaction-reviewer F3 | SUGGESTION | `AssignmentConfirmation` | 23505/23503 are mapped by SQLSTATE, not by constraint name | open, owner | R1 |
| F12 | domain-transaction-reviewer F4 | SUGGESTION | `AssignmentConfirmation` | the one-ID race logs `locking_defect` although no lock covers it | open, owner | R1 |
| F13 | domain-transaction-reviewer F5 | SUGGESTION | `AssignmentConfirmationTransaction:86` | the comment overstates: shift requirement columns come from the pre-lock read | open, owner | R1 |
| F14 | domain-transaction-reviewer F6 | SUGGESTION | `ConfirmationConcurrencyTest` | the overlap race cannot detect a missing employee lock | open, owner | R1 |
| F15 | architecture-reviewer F3 | SUGGESTION | ADR-0011 decisions 5, 7; notification region | ADR omits 502/504 and says one app-level region; the 8 s restarts when the drawer toggles | open, owner | R1 |
| F16 | architecture-reviewer F4 | SUGGESTION | `confirm-queries.ts` | cached candidate lists of other shifts stay until refetched | open, owner | R1 |
| F17 | architecture-reviewer F5 | SUGGESTION | `confirm-controller.ts` | SPEC-05-AC-73 clearing runs only for the review states | open, owner | R1 |
| F18 | architecture-reviewer F6 | SUGGESTION | `confirm-controller.ts`, `refreshCsrf` | no timeout while the window is busy | open, owner | R1 |
| F19 | architecture-reviewer F7 | SUGGESTION | `contracts/mock` | a mock 201 for any shift switches the reads to the fixture night | open, owner | R1 |
| F20 | architecture-reviewer F8 | SUGGESTION | `ArchitectureTest` | no rule that contexts reach each other only through `api` | open, owner | R1 |
| F21 | security-reviewer F1 | SUGGESTION | `confirm-controller.spec.ts` | sign-out and user replacement are not tested through `logout()` / `revalidate()` | open, owner | R1 |
| F22 | /code-review | WARNING | `confirm/confirm-controller.ts` | a session ending while the POST was in flight forgot the command (SPEC-05-AC-65) | fixed (checks #36, #37) | R1 |
| F23 | /code-review | WARNING | `scheduling/web/AssignmentController.java` | a request accepting no JSON committed the assignment and answered 500 | fixed with `produces` (checks #36, #37); such a request still answers 500, now without a write | R1 |
| F24 | /code-review | WARNING | `confirm/confirm-preview.ts` | notifications pushed off screen when the preview block sits high | fixed (checks #36, #37) | R1 |
| F25 | /code-review | WARNING | `shared/layout/navigation-lock.ts` | the lock also refuses the page's own URL corrections during a write, and nothing retries them (a shift that vanished stays in the URL) | fixed 2026-12-10 (owner): SPEC-04 revision 13; the URL correction runs when the write ends, with a warning notification | R1 |
| F26 | /code-review | SUGGESTION | `confirm-controller.ts`, no-access branch | after 403 `ACCESS_DENIED` the session is not re-read, so the action is still offered | open, owner | R1 |
| F5 | main session, W4 | WARNING | SPEC-05-AC-144 vs AC-129, `ui/notification-region.ts` | At 1280×800 the success notification covers the pinned "Review assignment of {name}" action when the next candidate is chosen before it closes; the action cannot scroll, so a keyboard focus on it is entirely hidden (WCAG 2.2 SC 2.4.11). A fix changes the frozen position (AC-129) or timing (AC-132) | fixed 2026-12-10: the owner chose to move the notifications above the "If confirmed" block while it is shown; AC-129 and AC-150 reworded; `Notifications.floor`, measured by `confirm-preview.ts`. The canvas design sync is owed to S15 | W4 |
