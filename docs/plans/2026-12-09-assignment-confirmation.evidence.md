# Evidence: Manual confirmation of one assignment (SPEC-05)

Plan: `docs/plans/2026-12-09-assignment-confirmation.md` · Phase: implement (W1, W2, W3 done; next W4, S9 to S13, panel, window and browser)
Verify round: 0/2 · Review round: 0/3 · Extra instructions: `--from implement`

## Environment

- Claude Code (Sonnet 5.5) · macOS (Darwin 27.2.0)
- Runtimes used in W1: Node 24.15.0 (contracts), Angular dev toolchain of `apps/web` (build only).
- Runtimes used in W3: Node 24.15.0; headless Chromium shell 1234 from the Playwright cache through `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (the pinned 1255 build is not installed locally).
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
| `npm --prefix evals ...` | runs in S15 (harness docs sweep) | this slice, S15 |

## AC status

| AC | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-05-AC-45, AC-65, AC-152 (decision record) | met | static | `docs/adr/0011-post-write-cache-update.md` (Proposed), ADR-0008 note, `docs/adr/README.md` |
| SPEC-05-AC-70 | met | contract | check #1: named examples for every `confirmAssignment` and `getAssignment` response already existed (matrix in `test/support/expected.ts`, coverage tests); new: `test/mock.test.ts` "CC-1" (stateful rule, 3 follow-ups, no-decision cases, reset, negative control) and "CC-2" |
| SPEC-01 revision 3.11 (D12) | met (owner approved the texts 2026-12-09) | static | `specs/2026-11-28-data-model.md` header, "Fault-injection by test binding", NFR-4, AC-109 struck, AC-506; ADR-0002 section 12 |
| SPEC-05-AC-1, 2, 5 to 9, 13, 14, 16 to 18, 20 to 23, 27, 28 | met | api-live | `ConfirmationTest` (check #7, 18 tests); captures conform (check #8) |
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
| SPEC-01-AC-288 (JVM zone variation on the write path) | not run | api-live | `TimeZoneIndependenceTest` covers reads only; the write path uses `Instant` and `BerlinWeek` only. Owed to S16 |
| SPEC-01-AC-232 | met | static | `ArchitectureTest`: the boundary class and its methods carry no `@Transactional` |
| SPEC-05-AC-36, 41, 44, 47, 49, 54, 55, 58, 62, 63, 65, 73, 99, 101, 102, 131, 134, 137, 145, 152; NFR-2 | met (logic; not yet reachable in the UI) | unit | `confirm-logic.spec.ts`, `confirm-controller.spec.ts`, `coverage-api.spec.ts` (check #11) |
| SPEC-05-AC-120, 121, 126, 132, 133; NFR-6 | met | unit | `ui/feedback.spec.ts`, fake clock |
| SPEC-05-AC-67, 142 | partial | unit | the string table is checked for the listed words, codes and IDs; verbatim text is spot-checked; rendered states come in S9 to S11 |
| SPEC-05-AC-103, 148 | partial | unit | which rows are tagged and the cleared choice are tested; tag style and focus return come in S10, S11 |
| SPEC-05-AC-74 | met | static | check #16 |
| SPEC-05-AC-42, 43, 45, 50, 51, 53, 59, 60, 64, 66, 72, 146 (logic); AC-107 to 109, 119, 124, 128 to 130, 135, 136, 144, 149 to 151 (components) | partial | unit | owed: browser proof in S12 |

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
