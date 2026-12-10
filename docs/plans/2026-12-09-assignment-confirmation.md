# Plan: Manual confirmation of one assignment (SPEC-05)

Slug: `2026-12-09-assignment-confirmation` · Type: code · Status: approved by the owner 2026-12-09 (planner `implementation-planner` 2026-12-09; checked and edited by the main session, see "Not checked"); W0, W1, W2, W3 done (2026-12-09), W4 done (2026-12-10); W5: S14 to S16 run 2026-12-10, owner decided ledger F6, F8, F25 (done 2026-12-10); open: screen reader pass, frame update, self-review and PR text
Baseline: `docs/product/v0.2.3/`, `docs/product/v0.2.2/` · API design sections: §11 first, then §4, §5
Specs: SPEC-05 (approved 2026-12-09); SPEC-01 sections named under Steps; SPEC-04 AC-79, AC-105, AC-229
Branch and PR: `spec/assignment-confirmation`, draft PR #17 (the spec and its implementation ship together, owner decision 2026-12-09)

## Scope

- In scope:
  - FR-005, FR-006 (post-write refresh), FR-007; BR-001, BR-003 to BR-012.
  - AC-011 to AC-017, AC-018 (write part), AC-021, AC-022 (write flow), AC-020 (write states).
  - SPEC-05-AC-1 to AC-154 except retired AC-46; NFR-1 to NFR-6; CC-1 and CC-2.
  - SPEC-05-AC-151 refines SPEC-04-AC-105 and AC-229 (`RegionState`).
  - SPEC-01 criteria on the manual path. Cited by SPEC-05 and proven through it: SPEC-01-AC-26, 27, 29, 66–68, 71, 72, 78, 80, 82, 132–136, 178, 179, 183, 184, 192, 248–251, 253, 291, 429, 430, 433, 441. Not cited by SPEC-05, planned here (main session, 2026-12-09): SPEC-01-AC-20, 24, 31, 83, 109, 117, 118, 121, 128, 130, 185, 228, 232, 245, 246, 252, 274, 286, 288, 313, 317, 374, 383, 388, 389, 395–397, 405, 406, 422, 445, 455.
- Out of scope (stays in `docs/plans/ac-map.md`):
  - Remove or change an assignment (CR-006); "Next open gap" navigation; editing in the mobile view (D9); the layout of a phone held landscape; CR-005 session time limits and warning; live push (WebSocket, SSE, polling).
  - German localisation; notifying the employee.
  - Timefold: OPT-AC-01 to OPT-AC-07; the SPEC-01 criteria that need an apply, a worker or a job alongside the manual path: SPEC-01-AC-129, 143, 148, 187, 242, 484.
  - SPEC-01-AC-384 and AC-385 (the `READ_UNGRANTED_TABLE` probes of a GET read and of the security layer's caller-snapshot read): read-side and auth criteria, not implemented by the earlier slices (no probe exists in `services/core-api/src`); listed as owed.
  - FR-001 directory parts of AC-001 and AC-020.
  - Optimization states of AC-022.

## Decisions

- D1 The spec and its implementation ship in PR #17, in ordered waves (owner). The next feature starts after this one.
- D2 A gap in business behavior becomes a change request, never a plan workaround (owner).
- D3 After a verified 201 or 200 the client writes the shift and the employee's hours into the cache at once (SPEC-05-AC-152), then refetches the week shifts, the candidates of the shift and the week workload (SPEC-05-AC-45). This is a write after verified success, not an optimistic update (API design §11; owner B11).
- D4 The support reference component with a copy button is built in this slice. It serves the window and the SPEC-04 `RegionState` (SPEC-05-AC-151).
- D5 One write path. The write transaction uses the framework-free `scheduling.domain` eligibility rules that serve the candidate read (SPEC-05-AC-4; ADR-0002 §3). An architecture test forbids a second implementation.
- D6 Backend shape follows ADR-0002 §6 to §8, with no deviation:
  - a non-transactional boundary bean and a transactional service in `scheduling`;
  - a typed outcome, never a business exception across the proxy;
  - SQLSTATEs mapped after rollback;
  - `audit.api` append with propagation MANDATORY, writing only through the new `audit` package (`services/core-api/AGENTS.md:13` already lists it).
- D7 Contract: no change to operations, schemas or codes. `confirmAssignment` already documents 200, 201, 400, 401, 403, 404, 409, 500 and 503, and `getAssignment` documents 200, 400, 401, 404, 500 and 503 (`contracts/openapi.yaml` 369–545). CC-1 (examples and a stateful mock rule) and CC-2 (a never-answers scenario) go through `api-contract-governance` in one serial step, which decides the version step and class. The contract changes first; mock-dependent web steps follow it.
- D8 Timers are named constants (NFR-2, NFR-6): `CONFIRM_TIMEOUT_MS` 15000, `READ_TIMEOUT_MS` 10000, `BUSY_SLOW_NOTICE_MS` 10000, `NOTIFICATION_AUTOCLOSE_MS` 8000, `COPIED_FEEDBACK_MS` 2000. Each is tested with a fake clock.
- D9 `apps/web/AGENTS.md:30` ("No optimistic assignment state or silent retry with a new identity") gets a pointer to SPEC-05-AC-152 at close. The "no silent retry with a new identity" half stays true.
- D10 No new repository module is scaffolded (`audit` is a package inside core-api), so no module-instructions task is owed.
- D11 New web feedback components (inline message, busy layer, support reference, notification region, spinner) live in `apps/web/src/app/features/coverage/ui/`, beside `region-state.ts`, because only the coverage feature uses them; `shared/ui/` does not exist and `shared/**` may not import a feature (`frontend-architecture`). They move to `shared/` only when a second feature needs them. (Main session.)
- D12 Fault injection without test code in production (owner, 2026-12-09, option C). Failing runs and probes replace ordinary write-path components (ports such as the shift lock, the employee lock, the replay lookup, the re-read, the insert) with test variants through Spring test bindings in `src/test`; a pause is a test decorator around a port call; a database failure is a test wrapper of the connection or a test variant that issues the forbidden statement. `src/main` holds no fault-injection interface, hook point or switch. The failing-run rule itself stays: each concurrency criterion has a recorded failing run before its passing run counts (ADR-0002, SPEC-01 NFR-4). If a switch set cannot be expressed as a test binding, the step stops and asks the owner; no hook is added silently.
- ADR tasks (`doc-writer`, status `Proposed` until the owner accepts):
  - ADR-0011 "Post-write cache update and refetch after a confirmed assignment". Trigger: the caching and data-flow approach that ADR-0008 left to this slice (`docs/adr/0008-shift-coverage-read-side.md:23`). Content:
    - the verified-success write set (shift, employee hours; version match only);
    - the refetch set (week shifts, candidates of the shift, week workload);
    - the frozen intent and the conflict refetch as a re-freeze;
    - the unknown-outcome reconcile flow;
    - the memory-only pending command (SPEC-05-AC-65);
    - the notification region as shared UI state.
  - Amend ADR-0008 consequence line 23 by reference to ADR-0011 (status note only).
  - Amend ADR-0002 (Accepted) for D12: the "Failing-run rule" and the §6 probes name test bindings of ordinary ports instead of the `WritePathFaultInjection` seam. With it, SPEC-01 revision 3.11: the "Fault-injection seam" paragraph, NFR-4 wording and SPEC-01-AC-109, struck and replaced by AC-506 in revision 3.11 (production carries no fault-injection code at all). Switch and probe names stay as test vocabulary. The owner approves both texts.
  - No other ADR: the `audit` package is decided in ADR-0002 §7; the timeouts are spec constants; no dependency is added (`crypto.randomUUID` and `navigator.clipboard` are browser APIs).

## Owned paths

- `contracts/openapi.yaml`, `contracts/examples/**`, `contracts/mock/**`, `contracts/test/**`, `contracts/AGENTS.md`: serial contract step S2, read-only afterwards. `contracts/package.json`, `apps/web/package.json`, lockfiles and `.github/workflows/foundation.yml`: integration owner (main session) only.
- `services/core-api/src/**`, `services/core-api/scripts/**`: backend lane (S3 to S5).
- `apps/web/src/app/features/coverage/**` (including the new `confirm/` folder and the feedback components in `ui/`), `apps/web/src/app/shared/api/coverage-api.ts`, `shared/api/auth-session.ts` (a clear hook only), `shared/time/**`, `apps/web/src/mock/**`: web lane (S6 to S11).
- `apps/web/scripts/**`: S12 and S13; the integration owner adds `package.json` script names.
- `docs/**`, `specs/2026-12-03-shift-coverage-read.md` (the note), module `AGENTS.md` and `INSIGHTS.md`, `.claude/**` sweep items: S1 and S15, main checkout.

## Execution mode

Single-agent (owner, 2026-12-09; the token limit matters most, as for SPEC-04 on 2026-12-04): the main session implements every step, one wave per fresh session, loading the skills each step names; `implementer` and `test-writer` are not used, and `doc-writer` is optional for S1 and S15. `plan-verifier` and the reviewers still run in S16. Parallel work would gain little: S6 to S11 share `features/coverage/**` and one data-flow model, and only the backend lane (S3 to S5) is disjoint from them after S2.

## Waves and commits

One commit and push to PR #17 per wave (owner, 2026-12-09).

| Wave | Content | Gate |
| --- | --- | --- |
| W0 | commit this plan | owner approval |
| W1 | S1, S2 | `npm --prefix contracts run check` green |
| W2 | S3, S4, S5 | core-api `verify` green |
| W3 | S6 to S8 | web unit, lint, builds green |
| W4 | S9 to S11, then S12, S13 | browser modes recorded |
| W5 | S14 to S16 | verification, reviews, self-review |

## Steps

### S1 — ADR-0011, ADR-0008 status note, ADR-0002 amendment and SPEC-01 revision 3.11 (`doc-writer`, main checkout)
- files: `docs/adr/0011-post-write-cache-update.md` (new), `docs/adr/0008-shift-coverage-read-side.md` (status note), `docs/adr/0002-transactional-scheduling-consistency.md` (amendment for D12), `specs/2026-11-28-data-model.md` (revision 3.11 for D12), `specs/README.md`, `docs/adr/README.md`
- skills: `frontend-architecture`, `ddd-conventions`
- insights: `apps/web/INSIGHTS.md` 2026-12-06 "Placeholder data shows a cached week..."; 2026-12-01 "`cancelQueries` reverts mounted views to the previous data"; 2026-12-05 "Two effects that refetch the same query start two requests"; 2026-12-01 "Removing the TanStack query an `injectQuery` observer reads leaves its signal stale"
- covers: SPEC-05-AC-45, AC-152, AC-65 (decision record)
- done-when: ADR-0011 is `Proposed`, cites API design §11 and ADR-0008, and lists the write set, the refetch set and the key-reset hazards from the insights above. `docs/adr/README.md` lists it. The ADR-0002 amendment and SPEC-01 revision 3.11 state D12 and change no other rule; the owner has approved both texts. Links resolve by targeted grep.
- evidence: static — targeted grep, diff review

### S2 — Contract step: CC-1 and CC-2 (serial, via `api-contract-governance`)
- files: `contracts/openapi.yaml` (named examples; `info.version` per governance), `contracts/examples/**`, `contracts/mock/**` (`handlers.ts`, `matches.ts`, `config.ts`), `contracts/test/**`, `contracts/AGENTS.md` (mock convention), `contracts/package.json` (integration owner)
- skills: `api-contract-governance`, `ddd-conventions`, `security` (no other-department data in examples)
- insights: `contracts/INSIGHTS.md` 2026-12-04 "A whole Example Object can live in a generated file"; 2026-11-29 Redocly examples on closed schemas, header examples need Ajv, MSW 3 `onUnhandledFrame`; every example ID is an RFC 9562 UUID (`contracts/AGENTS.md`)
- covers: SPEC-05-AC-70; supports SPEC-05-AC-45, AC-51, AC-53, AC-58 to AC-64
- done-when:
  - Named examples exist for: the candidates read after a confirmation; the 409 follow-ups (shift now full; candidate now ineligible; shift changed with the candidate still eligible); and each response of `confirmAssignment` and `getAssignment` that SPEC-05-AC-70 lists (201, the four 409 codes, 400, 401, 403 with both codes, 404, 500, 503; 200 and 404 for `getAssignment`).
  - A mock rule moves the three week reads of the matched department and week from the before-state to the after-state after a mock 201. A per-test reset hook clears it, and it never keys on request bodies for other behaviors.
  - A never-answers scenario exists, separate from `network-error`, so the 15 s client timeout can be shown.
  - Mock tests cover the example matrix, the stateful rule and the scenario, with negative controls, and a zod and Ajv parse of every body.
  - The contract version step and class are recorded with the reason. "Otherwise stateless" in `contracts/AGENTS.md:33` and the ADR-0004 and ADR-0008 mock wording are updated by reference.
  - Web `build` and `build:mock` still pass.
- evidence: contract — `npm --prefix contracts ci`, `npm --prefix contracts audit signatures`, `npm --prefix contracts run check`; web `build` and `build:mock`

### S3 — Backend write core and the first live check
- files: `services/core-api/src/main/java/de/gmhealthcare/hrm/audit/{api,persistence}/**` (new), `scheduling/{api,application,persistence,web}/**` (confirm boundary, transactional service, controller, typed outcome), `shared/web/**` and `access/**` only for problem mapping and scope, `ArchitectureTest.java`, new tests under `src/test/java/.../scheduling/` and `.../audit/`, a response capture file (name `TBD`)
- skills: `ddd-conventions`, `spring-backend-architecture`, `spring-boot-best-practices`, `hrm-postgres`, `security`
- insights: `services/core-api/INSIGHTS.md` 2026-12-05 "A lost connection answered 500 because the rollback failure hid it"; 2026-12-07 "A filter that tests `getRequestURI()` misses percent-encoded paths"; 2026-12-04 "A sole array argument is spread over JdbcTemplate varargs"; 2026-12-04 "Hibernate 7.2 logs JDBC exception messages"
- covers: SPEC-05-AC-1, AC-2, AC-3 (write responses; the read in S4), AC-4 (architecture test), AC-5 to AC-9, AC-13, AC-14, AC-16 to AC-23, AC-27, AC-28; SPEC-01-AC-20, 24, 31, 83, 109, 117, 118, 121, 128, 228, 232, 245, 246, 252, 274, 288, 405, 406, 422, 445. SPEC-01 sections: "Replay identity and the assignment-ID namespace", "Coverage, version and manual write", "Lock coverage", "Audit", "Batch outcome and failure mapping", "Manual confirmation sequence".
- done-when:
  - A command runs in this order (ADR-0002 §3):
    1. scoped shift lookup;
    2. replay by `assignmentId`;
    3. employee filtered by the shift's department;
    4. lock the shift, then the employee, each by one `SELECT id ... WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE`;
    5. fresh re-read;
    6. version, then capacity, then the shared eligibility evaluator;
    7. insert, version + 1, `audit.api` append (MANDATORY), receipt, in one transaction.
  - The SQL log shows the lock clause.
  - 201 carries `Location` for `getAssignment`. An exact replay returns 200 with the stored receipt and writes nothing, even after the version changed or the shift became full.
  - `CANDIDATE_INELIGIBLE` carries `reasonCodes` equal to the candidate read, tested once for each of the nine codes and for a combination. A stale version on a full shift returns `SHIFT_VERSION_CONFLICT`.
  - `ASSIGNMENT_ID_REUSED` has one static body for every cause and no `Location`.
  - An unknown or other-department employee and an out-of-scope shift return the same 404 as a random UUID.
  - 401; 403 `CSRF_INVALID` before role checks; 403 `ACCESS_DENIED` for a department manager, including percent-encoded and dot-segment path variants (AccessFilter decoded path, `0183d8c`).
  - 400 `VALIDATION_FAILED` names the field and never the value.
  - A failing audit insert rolls back the assignment, the version and the audit row.
  - A shift spanning a Berlin clock change and a Sunday 22:00 shift raise the planned minutes in the week the shift starts.
  - The architecture test fails on a test fixture with a second implementation of an eligibility rule in the write path (negative control in test code only).
  - The three week reads after a 201 show one committed state.
  - SPEC-01 criteria not restated by SPEC-05 hold: no `optimization_job` lock (AC-31); shift before employee, `FOR NO KEY UPDATE` only, one `ANY(…) ORDER BY id` statement each, by statement capture (AC-121, 128, 228); 23P01 after a re-read answers the `OVERLAP` 409 (AC-20); 23503 from the composite key answers like a random `employeeId` (AC-274); a random or other-department `employeeId` leaves no row and no `reasonCodes` (AC-117, 118, 252, 405); 403 for `DEPARTMENT_MANAGER`, concealment-equal, also when the use case is called without HTTP (AC-83, 245, 246); the boundary class sits in `scheduling` without a transaction (AC-232); over-long versions as SPEC-01 states (AC-406, 445); a write after logout with a refreshed CSRF token is refused (AC-422); planned minutes are zone-independent (AC-288); the MANUAL row check rejects a missing `confirmed_by_user_id` (AC-24; no existing test found); `src/main` contains no fault-injection code (AC-109, static grep).
- evidence: api-live — `mvn -f services/core-api/pom.xml verify` (Testcontainers `postgres:19.0-alpine3.23`); from `services/core-api/`: `node src/test/contract/validate-responses.mjs target/<new capture file>` (name `TBD`, added to the profile at close); unit — JUnit for the architecture test

### S4 — Reconciliation read, failure mapping, logs
- files: `scheduling/{application,persistence,web}/**` (`getAssignment`), shared problem mapping, test-only failure probes under `src/test/**`
- skills: `spring-backend-architecture`, `spring-boot-best-practices`, `hrm-postgres`, `security`
- insights: as S3
- covers: SPEC-05-AC-3 (read), AC-24 to AC-26, AC-29 to AC-32; NFR-4; SPEC-01-AC-185, 317, 383, 388, 389, 395–397, 455
- done-when:
  - `getAssignment` decides scope before using the lookup. An unknown shift, an out-of-scope shift, no assignment with that ID, and an assignment of another shift give one identical 404.
  - 401 carries no business data.
  - A second connection holding the shift row beyond the lock wait timeout gives 503 `SERVICE_TEMPORARILY_UNAVAILABLE` with a `traceId`. Afterwards `getAssignment` returns 404 and an identical replay returns 201.
  - A real database failure probe gives the static 500 `INTERNAL_ERROR`.
  - The lost-response run (post, discard, read, replay) shows 200 and the same receipt.
  - Captured logs of a success and of each rejection contain no display name, no request body and no problem `detail`.
  - Two identical rejected requests carry different 32-hex `traceId` values.
  - SPEC-01 failure probes on the manual path, each as a test binding (D12): a write to a column the runtime role may not update (`WRITE_UNGRANTED_COLUMN`) answers the static 500 (AC-383, 317); an exception thrown before the transactional service answers the 500 with no marker in body, logs or process output (AC-395, 396); temporary failures of class 08 and 57P01–57P03 (connection wrapper, terminated backend at a pause after the scoped lookup) answer 503 `SERVICE_TEMPORARILY_UNAVAILABLE` and persist nothing (AC-388, 389, 455); the log capture holds exactly the required event (AC-397); a replay by the same user after a service restart returns 200 with the stored receipt (AC-185).
- evidence: api-live — `mvn -f services/core-api/pom.xml verify`; response conformance for the capture file (name `TBD`)

### S5 — Concurrency runs on real PostgreSQL (NFR-1)
- files: `src/test/java/.../scheduling/ConfirmationConcurrencyTest.java` (new; proposed name), `src/test/java/.../support/**`
- skills: `hrm-postgres` (`references/concurrency-tests.md`), `spring-boot-best-practices`
- covers: SPEC-05-AC-10, AC-11, AC-12, AC-15; NFR-1; SPEC-01-AC-130, 132, 134, 135, 178 (cited), 286, 313, 374
- done-when:
  - Each race runs 20 iterations with fresh data. The requests are released together at a barrier, and state is read in a fresh transaction, with a 2 s lock wait and a 15 s per-iteration timeout (ADR-0002 §11). `deadlock_timeout` below the lock wait is asserted before the first race.
  - The last-slot race returns exactly one 201 and one `SHIFT_VERSION_CONFLICT`.
  - The same-employee race returns exactly one 201 and one `CANDIDATE_INELIGIBLE` with `REST_VIOLATION`, `WORKLOAD_LIMIT` and `OVERLAP` respectively.
  - The identical-command race returns 201 and 200 with identical receipts, one assignment row, one audit row and version + 1.
  - After each race the winner has one assignment and one audit row, the loser leaves none and no version change, and no iteration ends in `55P03` or `40P01`.
  - Failing runs (D12): each race has a recorded failing run from its switch set, built as a Spring test binding of the protecting port: `SKIP_SHIFT_LOCK` (SPEC-01-AC-130, 132; both return 201), `SKIP_EMPLOYEE_LOCK` (AC-134, 135; the violation persists), `SKIP_POST_LOCK_REREAD` (AC-178; the loser answers `SHIFT_VERSION_CONFLICT` instead of 200). Each failing outcome appears in at least one iteration and is recorded before the passing run counts.
  - A test decorator pauses a confirmation after its scoped lookup while another commits; the paused one answers as AC-286 states. The effective `lock_timeout` equals the configured value before the first locking statement (AC-374).
- evidence: api-live — `mvn -f services/core-api/pom.xml verify`; the failing negative-control run, the image tag and the exit codes in the evidence file

### S6 — Web feedback components (including the SPEC-04 `RegionState` change)
- files: `apps/web/src/app/features/coverage/ui/**` (inline message, busy layer, support reference, notification region, spinner; D11), `features/coverage/ui/region-state.ts`, timer constants beside their users or in `features/coverage/confirm/`, specs beside each unit, `styles.css` (only if the budget allows)
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`
- insights: `apps/web/INSIGHTS.md` 2026-12-05 "Match frames from the board sources, not from the captures"; "The CDK live announcer keeps principal data after sign-out"; "A scroll list inside a button needs absolute positioning"; "jsdom accepted focus and layout that a browser refuses"; "The initial bundle warning is 560 kB"
- covers: SPEC-05-AC-107 to AC-109, AC-119 to AC-121, AC-124, AC-126, AC-128 to AC-130, AC-132, AC-133, AC-135, AC-136, AC-144, AC-149 to AC-151; NFR-6 (`BUSY_SLOW_NOTICE_MS`, `NOTIFICATION_AUTOCLOSE_MS`, `COPIED_FEEDBACK_MS`)
- done-when:
  - The support reference writes all 32 characters to the clipboard, shows the first 8, swaps the icon for a check for 2 s with "Copied" announced once, and shows no "Copied" when the clipboard fails.
  - `RegionState` uses the same component in the place SPEC-04-AC-229 fixes (a DOM test fails without the change).
  - The inline message has `role=alert` for warning and error and `role=status` for success and information, and never closes by a timer.
  - The notification region is a column with no cap and an 8 s auto-close whose timer pauses on hover or focus. Dismiss removes only its own notification. Focus after removal goes to the neighbour, else the origin, else the page heading. The empty part passes pointer events. A focused control under a notification scrolls into view.
  - The busy layer shows the slow line once after 10 s. Each timer has a fake-clock test. `prefers-reduced-motion` stops the spinner.
  - `npm --prefix apps/web run build` stays within budget; the bundle and style budgets are reported.
- evidence: unit — `npm --prefix apps/web test -- --watch=false`, `run typecheck`, `run lint`, `run build`; browser proof in S12

### S7 — Window and commit pure logic (view models, copy, classification, cache write)
- files: `features/coverage/confirm/**` (new: window state model, copy table, outcome classification, facts, before-and-after table, retry plan, cache-write function), `shared/api/coverage-api.ts` (write and reconciliation reads with `AbortSignal` and the two timeouts), `shared/time/berlin.ts`
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`
- insights: `apps/web/INSIGHTS.md` 2026-12-06 "Placeholder data ... one frame"; 2026-12-05 "A coverage data region is `app-data-region` plus a pure view model"; 2026-12-05 "A test that reads today's date passed in CI on Friday and failed on Saturday"
- covers: SPEC-05-AC-36, AC-41, AC-58, AC-62, AC-63, AC-65 (model), AC-67, AC-89, AC-99, AC-101 to AC-103, AC-131, AC-134, AC-142, AC-145, AC-152; NFR-2, NFR-6 (rest)
- done-when:
  - `assignmentId` is a v4 UUID from `crypto.randomUUID`, created on activation.
  - The classification table is tested: no response, 15 s, 500, 503, and a 2xx body that fails validation or names other IDs are unknown; 400, 401, 403, 404 and 409 are definitive.
  - The reconciliation retry is 3 attempts after 0, 1 s and 3 s, with a fake clock. "Try again" reuses the stored command unchanged.
  - The facts and table derive from one frame, tested with DST-spanning and Sunday-night shifts, a 0 h balance and over-limit values. "Updated" tags mark only changed rows. Shift full wins over ineligible (AC-145).
  - The cache-write function adds the person, +1 headcount, −1 gap (floor 0) and +1 version only when the version on screen matches `expectedShiftVersion`, and writes the workload only when the planned minutes match `currentPlannedMinutes`. It computes no rule (AC-4; `apps/web/AGENTS.md` "The client never derives eligibility, limits or rest").
  - The string table holds the spec's copy verbatim, with none of "notified", "informed", "server" or "database", and no code, status or ID in text.
- evidence: unit — `npm --prefix apps/web test -- --watch=false`, `run typecheck`, `run lint`

### S8 — Confirmation controller and state machine (data flow)
- files: `features/coverage/confirm/confirm-controller.ts` and the mutation and refetch file `confirm-queries.ts` (new), `features/coverage/coverage-controller.ts` (selection clearing, cache-write hook, refetch set; keeps the ADR-0010 `shown*` frames), `shared/api/auth-session.ts` (a principal-clear hook the feature registers; `shared/**` never imports the feature), `features/coverage/coverage-queries.ts`
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`, `security`
- insights: the S1 web insights, plus 2026-12-05 "Every authenticated route must render the failed session read itself"
- covers: SPEC-05-AC-42 (logic), AC-43 (logic), AC-44, AC-45, AC-47, AC-49 to AC-51, AC-53 to AC-56, AC-59, AC-60, AC-61 (logic), AC-64 to AC-66, AC-72 (announcement logic), AC-73, AC-74, AC-137, AC-146, AC-147 (state), AC-148, AC-153 (state), AC-154 (state)
- done-when:
  - A frozen intent holds the shift, employee, department, week and `shiftVersion`; a background refetch cannot change it (the test fails without the freeze).
  - A response of an earlier auth epoch changes nothing (`auth-session.ts:45`).
  - A 201 or 200 with matching IDs closes the window, clears the choice, writes the cache (S7) and refetches shifts, candidates and workload. A refetch failure keeps the written values, marked possibly out of date.
  - A 409 triggers one refetch of the three reads, each limited to 10 s, with no resend and no reuse of the `assignmentId`. It then shows changed (new freeze), shift full, ineligible, no longer in the week, or figures not updated. "Try again" there repeats only the reads.
  - A 404 shows the not-available state at once and refetches in the background.
  - A pending command with an unknown outcome survives a 401 only for the same `userId`, and is discarded for another user, on sign-out or on reload.
  - Principal discard removes every notification.
  - The static check `WebSocket|EventSource` in `apps/web/src` outside generated code returns nothing (AC-74).
- evidence: unit; static — grep (AC-74); browser-mock in S12

### S9 — Panel: "If confirmed" block, review action, Clear choice, chosen card
- files: `features/coverage/shift-details.ts`, `shift-details-controller.ts`, `shift-details-model.ts`, `ui/candidate-list.ts`, `ui/person-entry.ts`, specs
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`
- insights: 2026-12-05 "A template reference variable hides the component member of the same name"; "A scroll list inside a button needs absolute positioning"; "Custom properties for control height must be set above the drawer"
- covers: SPEC-05-AC-33 to AC-35, AC-84 to AC-88, AC-89 (wiring), AC-90, AC-91, AC-123 (panel part); NFR-3 (panel part)
- done-when:
  - The review action shows only for a `STAFFING_MANAGER` at 600 CSS px or wider, with a gap above 0 and one chosen candidate.
  - The block is pinned below the scrolling list and shows four figures and no department figure. A choice change updates it with no request.
  - "Clear choice" calls `selectCandidate(null)` (`coverage-controller.ts:327`), sends no request, makes no announcement, and moves focus to the list entry that is no longer chosen. The list stays a radio group; Escape and a checkbox role do not clear it.
  - The chosen card has a 2 px border and a checked radio mark.
  - Below 600 px, or for another role, or with a gap of 0, nothing is offered.
- evidence: unit; browser-mock in S12

### S10 — Review window: dialog shell, review state, busy layer, focus, navigation block
- files: `features/coverage/confirm/confirm-window.ts`, `.css`, `confirm-table.ts` (new), `coverage-page.ts` (mount, scrim stacking, selector disabling), `shared/layout/viewport.ts` (consumer), specs
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`
- insights: 2026-12-05 "Coverage views switch on one `Viewport` service"; "Headless Chromium fires no tab focus or visibility events"; "After a route change Chromium keeps the sequential focus start..."; "jsdom accepted focus and layout that a browser refuses"
- covers: SPEC-05-AC-37 to AC-40, AC-42, AC-43, AC-68, AC-72, AC-75 to AC-80, AC-82, AC-83, AC-92 to AC-98, AC-100, AC-104 to AC-106, AC-110, AC-124 (use), AC-125, AC-127, AC-138 to AC-141
- done-when:
  - The window is `role=dialog` with `aria-modal`, 520 px wide, and its heading takes focus on opening. Shift+Tab goes to the last control, and Tab from the last goes to the close control. The scrim covers the viewport, the shell header and the drawer at the stated stacking order.
  - Review state: the close control, Cancel, Back and Escape close with zero write requests, and focus returns to the opening action.
  - Sending, checking and updating: one busy layer; both actions disabled; the inactive close control; Escape and an outside click do nothing; selectors disabled; browser back and forward cancelled; a leave-page prompt. Updating has no leave-page prompt (AC-43).
  - A viewport crossing below 600 closes the review state without a request and leaves a command in flight untouched.
  - The static check `@media` in the window stylesheet returns nothing (AC-141).
  - 60-character names wrap everywhere AC-139 lists.
  - The 640×400 layout pins the header and scrolls the body and footer together.
- evidence: unit; static — grep (AC-141); browser-mock in S12

### S11 — Window states and copy: conflict, reasons, unknown outcome, failures
- files: `features/coverage/confirm/confirm-states.ts` (templates), `confirm-window.ts`, specs
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`, `security`
- covers: SPEC-05-AC-48, AC-52, AC-61, AC-66 (display), AC-97, AC-111 to AC-118, AC-122, AC-123 (window part), AC-147 (display), AC-153 (display), AC-154 (display)
- done-when:
  - Each state in the spec's state table renders the title, message, facts, rows and actions exactly as listed.
  - The conflict-changed message disappears on the next confirmation. The dismissing action comes first, and only "Confirm assignment" is emphasized.
  - No Before and After table appears in a reason state.
  - The support reference shows only for 500 or 503 problems that carry a `traceId`, and for the generic failure; not for conflicts, `ACCESS_DENIED`, 404 or a timeout.
  - The not-available (404) state appears at once and claims nothing about the refetch.
  - The panel behind each state follows the B13 rule (SPEC-05-AC-123).
  - The success notification shows "<Name> is assigned" with the Berlin line and each time's own offset.
- evidence: unit; browser-mock in S12

### S12 — Browser-mock acceptance and accessibility scripts (integration owner for scripts and CI)
- files: `apps/web/scripts/coverage/confirm.mjs` (new; name `TBD`), `apps/web/scripts/browser-mock-a11y.mjs` (extend), `apps/web/package.json` (script name `TBD`; integration owner), `.github/workflows/foundation.yml` (only if the new script must run in CI; integration owner)
- skills: `angular-testing`, `security` (workflow change)
- insights: `apps/web/INSIGHTS.md` 2026-12-02 "Local browser tests: port 4200 may belong to the Docker demo"; 2026-12-05 "In the mock dev server `page.goto('/coverage')` is intercepted and answered 500"; "Headless Chromium fires no tab focus or visibility events"; `contracts/INSIGHTS.md` MSW 3 `onUnhandledFrame`
- covers: every `verify: browser-mock` criterion of SPEC-05 (82 criteria; the Traceability table lists them by step); NFR-3
- done-when:
  - Every browser-mock criterion has a named assertion. Computed-style checks read the values of AC-84 to AC-141 with the stated tolerances.
  - At widths 600, 640, 768, 890, 1024, 1280, 1440 and 1920 and heights 400 and 560 (AC-77): no horizontal scroll; the window is no taller than the viewport and scrolls inside itself.
  - Axe at WCAG 2.2 AA reports zero violations in each window state; inactive components are exempt (AC-78). The 200 % zoom is labelled emulated.
  - The never-answers scenario (CC-2) shows the 15 s timeout, the reconciliation attempts and "Try again" sending the stored command with the same `assignmentId`.
  - The mock is stateful: after a mock 201 the week reads show the after-state. SPEC-04 browser scripts still pass with the per-test reset.
  - The mock label is only the header pill. A keyboard-only run covers the whole flow.
- evidence: browser-mock (labelled) — with `start:mock`: `npm --prefix apps/web run test:browser-mock`, `test:browser-mock-a11y`, `test:browser-coverage-mock`, the new script (name `TBD`); intercepted, with `start` on 4201: `test:browser-mock-errors`, `test:browser-coverage`

### S13 — Browser-live flow
- files: `apps/web/scripts/coverage/live.mjs` (extend) or a new confirm live script (name `TBD`); `apps/web/package.json` (integration owner)
- skills: `angular-testing`, `security`
- insights: `apps/web/INSIGHTS.md` "rebuild `web-demo` before `test:browser-live`"; 2026-12-02 port 4200 note
- covers: SPEC-05-AC-57, AC-71
- done-when:
  - Against the Docker demo, a `STAFFING_MANAGER` chooses a candidate, reviews and confirms. The person appears in the Assigned tab, the week summary and workload show the new values, and a second confirmation of the same person for the same shift shows the reason window after the refetch.
  - A 401 mid-flow leads to sign-in with `/coverage` as the return target.
  - The demo database is never reset by `down -v`; a new demo run restores it.
- evidence: browser-live — `docker compose --profile demo up --build -d web-demo`, then `npm --prefix apps/web run test:browser-coverage-live`, and `test:browser-live` with `HRM_LIVE_URL=http://127.0.0.1:4200` (not in CI)

### S14 — Visual parity gate, exploratory pass and manual checks (main session; evidence file only)
- files: `docs/plans/2026-12-09-assignment-confirmation.evidence.md`; fixes go back to the owning step
- skills: `angular-testing`
- covers: SPEC-05-AC-69, AC-81, AC-143; NFR-5
- frames (names only; listed with hashes in `docs/design-frames.md`, fetched from the canvas by the main session):
  - 1280: `confirm-1280-panel-preview`, `-review`, `-review-zero-balance`, `-sending`, `-success`, `-conflict-changed`, `-conflict-reason`, `-conflict-ineligible`, `-unknown-checking`, `-unknown-notfound`, `-failure-support-ref`, `-failure-no-access`
  - 1024: `confirm-1024-review`
  - 768: `confirm-768-review`, `confirm-768-conflict-changed`
  - 640: `confirm-640-review-long-names` (the 1280 layout at 200 % zoom, 640×400)
  - The frames show Live mode; Mock differs only by the header pill.
- done-when:
  - Each capture sits next to its frame at the widths 1280, 1024, 768 and 640, Mock and Live where they differ. Every difference (icons, type, spacing, states) is closed or accepted by the owner. FD-1 to FD-8 are applied as the spec lists them. Mock numbers are illustrative. No capture is committed.
  - Exploratory pass in a real browser on the live seed (retro R1): a 60-character name; a double Enter and a fast double click on "Confirm assignment"; a fast sequence of week and department changes; keyboard only; widths 600, 1024 and 1280; a network drop during sending; Escape and an outside click while sending. Each probe and its result is recorded; a probe not run is reported as not run.
  - Recorded owner walkthroughs: copy review (AC-69, AC-143) and a screen reader pass with the tool and browser named (AC-81).
- evidence: manual (never a substitute for S12 and S13)

### S15 — Documentation and close (`doc-writer`, main checkout)
- files:
  - `specs/2026-12-03-shift-coverage-read.md` (notes: AC-79 per SPEC-05-AC-73; AC-105 and AC-229 per SPEC-05-AC-151)
  - `specs/2026-12-07-assignment-confirmation.md` and `specs/README.md` (status `implemented` when verified)
  - `docs/plans/ac-map.md` rows; `apps/web/AGENTS.md:30` and the coverage Map line; `services/core-api/AGENTS.md` (audit package, confirm, new capture command); `contracts/AGENTS.md` (stateful mock, version)
  - `docs/sdd-profile.md` (new script and capture commands, replacing the `TBD` names)
  - `docs/design-frames.md` (design sync, retro R5); `docs/architecture/overview.md` and `docs/kickoff.md` if their status lines name the milestone
  - ADR-0011 stays `Proposed` until the owner accepts it
  - `.claude/skills/ddd-conventions/references/glossary-and-contexts.md` only if a term is new
  - module `INSIGHTS.md` entries via `engineering-insights`
  - Phase 6 sweep of `docs/harness/**`, `.claude/skills/**`, `.claude/agents/**`, `.agents/skills/**` and `.codex/agents/**` for restated old decisions ("No optimistic", "Invalidation after a write is decided with the confirmation slice")
- skills: `ddd-conventions`, `engineering-insights`, `mermaid-diagram` if a diagram changes
- done-when:
  - Targeted grep finds no restated old decision outside history.
  - `npm --prefix evals ci`, `run typecheck` and `run eval:static` pass.
  - The ac-map rows state verdict, mode, owed check and owner: AC-004, the write-side revalidation of AC-005 to AC-009, AC-011 to AC-017, AC-021, the write part of AC-018, the write states of AC-020 and the write flow of AC-022 move as the evidence supports. Browser-mock-only criteria stay partial where live proof is missing. SPEC-01-AC-484 stays owed to the Timefold slice.
- evidence: static — grep, links, `npm --prefix evals ci`, `run typecheck`, `run eval:static`

### S16 — Integrate, verify, review, close (main session)
- files: `docs/plans/2026-12-09-assignment-confirmation.{evidence,verification,reports}.md`
- skills: `pr-self-review`, `engineering-insights`
- done-when:
  - Full checks rerun on the integrated tree.
  - `plan-verifier` rows owned by this slice are met; the verifier receives both image sets (captures and frames).
  - No open CRITICAL or WARNING finding. A commit after the last review that changes web data flow gets an independent review before the merge (delivery Phase 5).
  - Hosted CI is green on PR #17; the PR is retitled and its description rewritten; Notion impact is recorded.
- evidence: all modes as recorded

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| Contract install and signatures | contract | `npm --prefix contracts ci` · `npm --prefix contracts audit signatures` | static | yes (S2) |
| Contract full | contract | `npm --prefix contracts run check` | contract | yes (S2) |
| core-api full | core-api | `mvn -f services/core-api/pom.xml verify` | unit / api-live | yes (S3 to S5) |
| Response conformance | core-api | from `services/core-api/`: `node src/test/contract/validate-responses.mjs target/<file>`; new capture file name `TBD` | api-live | yes (S3, S4) |
| Seed UUID scan | database | from `services/core-api/`: `node scripts/check-uuids.mjs` | static | yes (S2, if examples add IDs) |
| Compose | database | `docker compose config --quiet` · `docker compose --profile demo config --quiet` | static | yes |
| Web | web | `npm --prefix apps/web ci`; `run typecheck`; `run lint`; `run build`; `run build:mock`; `test -- --watch=false` | unit / static | yes (S6 to S11) |
| Static greps (AC-74, AC-141) | web | targeted grep: `WebSocket\|EventSource` in `apps/web/src`; `@media` in the window stylesheet | static | yes (S8, S10) |
| Browser mock | e2e | with `start:mock`: `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-coverage-mock`; new confirm script `TBD` | browser-mock | yes (S12) |
| Browser intercepted | e2e | with `start` on 4201: `test:browser-mock-errors`, `test:browser-coverage` | browser-mock (intercepted) | yes (S12) |
| Browser live | e2e | demo stack: `test:browser-coverage-live`, `test:browser-live` with `HRM_LIVE_URL` | browser-live | yes (S13) |
| Harness | harness | `npm --prefix evals ci` · `run typecheck` · `run eval:static` | static | yes (S15) |
| Concurrency runs (NFR-1) | core-api | inside `mvn ... verify` | api-live | yes (S5) |

## Review routing

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| plan-verifier | yes | All covered IDs and modes; AC-46 retired; owed rows; both image sets for the visual gate |
| domain-transaction-reviewer | yes | New `audit` package and the write transaction: lock order and clause, re-read after the locks, check order (version before capacity), replay, typed outcome and SQLSTATE mapping after rollback, atomic audit, 503 and 500 paths, the concurrency runs and their failing runs as Spring test bindings (D12; is any switch set unfaithful to the production path?). Brief: ADR-0002 §2 to §8 and §11 with the D12 amendment, SPEC-01 NFR-4 and the SPEC-01 criteria under S3 to S5 |
| architecture-reviewer | yes | Contract examples and the stateful mock, generated client use, Angular data flow and ADR-0011, query keys and the refetch set, frozen intent, state machine, reconciliation, module boundaries (`scheduling.api`, `audit.api`) |
| security-reviewer | yes | Confirmation path, CSRF before role checks, department scope and concealment, `ASSIGNMENT_ID_REUSED` without a leak, `traceId` and clipboard, name rendering, notification removal on principal discard, logs without names |
| /code-review | yes | Full code diff, besides the specialist lanes |

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| SPEC-01-AC-129, 143, 148, 187, 242, 484 | api-live | Timefold slice | They need an apply, a worker or a job beside the manual path |
| SPEC-01-AC-384, 385 | api-live | read-side and auth owners (not this slice) | The GET and security-layer probes were not built by the earlier slices; the D12 test-binding approach applies to them too |
| SPEC-05-AC-69, AC-81, AC-143 | manual (owner walkthrough) | this slice, owner acceptance | Wording, screen reader and visual match are judgments; frames are not committed |
| SPEC-05-AC-14, AC-15 at browser level | not claimed | n/a | Races are proven at `api-live` through HTTP only; browser evidence never cites them |
| Directory parts of AC-001 and AC-020 | browser-live | directory slice | FR-001 not built |
| AC-022 optimization views | browser-mock | Timefold slice | Later workflow |
| Phone held landscape, editing in the mobile view | none | future discussion (owner D9, A9) | Out of scope |
| Reduced motion on a real device | manual | this slice, optional | AC-128 is proven in the browser mock by media-feature emulation only |

## Documentation and Notion impact

- Technical docs, contract and ADR updated in this slice: the contract and mock (S2); ADR-0011 `Proposed` and the ADR-0008 status note (S1); the SPEC-04 note, ac-map, module `AGENTS.md` and `INSIGHTS.md`, SDD profile commands, the design-frames sync and the web `AGENTS.md` line (S15); spec status `implemented` when verified; the API design and the overview only if a status line needs wording.
- Notion impact: status update after merge (SPEC-05, PR #17, verified checks). No change request.

## Risks and open questions

Risks:
- The initial bundle (560 kB warning, `apps/web/INSIGHTS.md` 2026-12-05) and the 8 kB style budget. The window and notification code lives in the lazy `/coverage` chunk. A budget breach stops the step and goes to the owner.
- The stateful mock changes a rule older scripts rely on ("Otherwise stateless", `contracts/AGENTS.md:33`; candidate examples all before the confirmation). S2 and S12 reset the mock between scripts, and the SPEC-04 browser scripts must still pass.
- NFR-1 asks for 20 iterations of each of three races; the runtime is unmeasured. It is reported in the evidence file; the iteration count is not trimmed.

Owner questions (all answered 2026-12-09):
1. Execution mode: answered, single-agent (owner, 2026-12-09).
2. Commit and push cadence: answered, one commit and push per wave (owner, 2026-12-09).
3. NFR-1 negative control (S5): answered, option C (owner, 2026-12-09): failing runs and probes through Spring test bindings of ordinary ports, nothing test-only in `src/main` (D12). The owner first chose a temporary local edit; the main session then found that ADR-0002 "Failing-run rule", SPEC-01 NFR-4 and SPEC-01-AC-109 already required a seam, and offered A (keep the seam), B (local edits) and C.

## Requirements review (planner)

The approved rows in scope are the SPEC-05 header rows (`specs/2026-12-07-assignment-confirmation.md:4`). API design §11, §4 and §5, ADR-0002 §1 to §8, §10 and §11, ADR-0008 (`docs/adr/0008-shift-coverage-read-side.md:23`) and ADR-0010 constrain them. No gap in business behavior and no contradiction between approved sources was found; no change request is needed. Facts checked:
- V001 holds `assignment.source IN ('MANUAL','OPTIMIZATION','SEED')`, and the MANUAL check requires `confirmed_by_user_id` and `expected_shift_version` (`V001__workforce_access_scheduling.sql:109,119`).
- V002 holds `audit_record.action` with `ASSIGNMENT_CONFIRMED` (`V002__optimization_audit.sql:127`).
- No `audit` package exists yet; `services/core-api/AGENTS.md:13` lists it.
- `selectCandidate` exists (`coverage-controller.ts:327`) and is used at `shift-details-controller.ts:64,69`.
- `RegionState` is the only region-error component that shows the support reference.

Suggestions (none changes a requirement):
1. CC-1 makes the mock stateful after a mock 201, against "Otherwise stateless" (`contracts/AGENTS.md:33`) and the precedent plan's D5 (candidate examples belong to the before-state). S2 updates that convention and the ADR-0004 and ADR-0008 mock wording by reference. Editorial, not a business conflict.
2. SPEC-05-AC-65 (command kept across 401 and sign-in, "should") and SPEC-05-AC-144, AC-149, AC-150 (notification focus, scroll and stacking) are of low demo value for their cost. They stay in the plan, in the last web steps (S6, S8), so the demo path does not depend on them.
3. AC-151 is the only criterion that edits a SPEC-04 component (`RegionState`). It is isolated in S6 and can be reviewed alone.

## Not checked

By the planner: no command was run. Not read: `contracts/openapi.yaml` 369–545 and the `AssignmentReceipt` schema (grep of operation names only); the SPEC-01 sections themselves (taken through ADR-0002 and the spec's citations); SPEC-04 beyond AC-77; the API design sections; the existing web specs; `coverage-controller.ts` beyond a grep; the 16 frame images; the full text of the ac-map rows AC-018 and AC-022.

Checked by the main session on 2026-12-09:
- Every SPEC-05-AC-1 to AC-154 except retired AC-46 lands on a step, and each step's evidence mode matches the criterion's `verify:` mode in the spec (31 api-live, 32 unit, 82 browser-mock, 2 browser-live, 3 manual, 1 contract, 2 static).
- The responses D7 names exist in `contracts/openapi.yaml` (369–545); the nine reason codes exist (`openapi.yaml` 1258–1266); `SERVICE_TEMPORARILY_UNAVAILABLE`, `CSRF_INVALID`, `ACCESS_DENIED` and `ASSIGNMENT_ID_REUSED` exist.
- `contracts/AGENTS.md:33`, `V001` lines 109 and 119, `V002` line 127, `coverage-controller.ts:327`, `auth-session.ts:45` (auth epoch), `shared/time/berlin.ts` and `shared/layout/viewport.ts` exist as cited.
- The 16 frames' sha256 prefixes match `docs/design-frames.md`.
- SPEC-01 scope (added after the planner, who did not read SPEC-01): manual-path criteria were found by keyword (`manual`, `confirmAssignment`, `getAssignment`, `assignmentId`, `a confirmation`) plus the NFR-4 table and the DM-22 probe list; 41 of them were not cited by SPEC-05 and were sorted into this slice, the Timefold slice or owed. A criterion that concerns the manual path without those words may be missing; `plan-verifier` re-checks SPEC-01 in S16.
- Edits to the planner's text: D11 and the S6 paths (`features/coverage/ui/`, not a new `shared/ui/`); the S5 negative control left to question 3 with a different recommendation; "Execution mode" and "Waves and commits" moved to their own sections as in the precedent plan.

## Traceability

AC-46 is retired and excluded from every range.

| ID | Step | Check | Evidence mode |
| --- | --- | --- | --- |
| SPEC-05-AC-1, 2, 5 to 9, 13, 14, 16 to 23 | S3 | `mvn ... verify` write tests, capture conformance | api-live |
| SPEC-05-AC-3 | S3 (write), S4 (read) | response conformance, header and body checks | api-live |
| SPEC-05-AC-4 | S3 | architecture test with a negative control | unit |
| SPEC-05-AC-27, 28 | S3 | audit row and rollback tests | api-live |
| SPEC-05-AC-24 to 26, 29 to 32; NFR-4 | S4 | `mvn ... verify`, log capture, lost-response run | api-live |
| SPEC-05-AC-10, 11, 12, 15; NFR-1 | S5 | 20-iteration races; failing runs from Spring test bindings (D12) | api-live |
| SPEC-01-AC-20, 24, 31, 83, 117, 118, 121, 128, 228, 232, 245, 246, 252, 274, 288, 405, 406, 422, 445 | S3 | `mvn ... verify`, statement capture | api-live (232: static) |
| SPEC-01-AC-506 (replaces AC-109) | S3 | grep: no fault-injection code under `src/main` | static |
| SPEC-01-AC-185, 317, 383, 388, 389, 395–397, 455 | S4 | failure probes as test bindings, log and output capture | api-live |
| SPEC-01-AC-130, 132, 134, 135, 178, 286, 313, 374 | S5 | races, failing runs, pause decorator, timeout probes | api-live |
| SPEC-05-AC-45, 65, 152 (decision record) | S1 | targeted grep | static |
| SPEC-05-AC-70 | S2 | `contracts run check` | contract |
| SPEC-05-AC-107 to 109, 119 to 121, 124, 126, 128 to 130, 132, 133, 135, 136, 144, 149 to 151; NFR-6 | S6 (build), S12 (browser proof) | web unit, fake-clock tests, browser script | unit, browser-mock |
| SPEC-05-AC-36, 41, 58, 62, 63, 67, 89, 99, 101 to 103, 131, 134, 142, 145, 152; NFR-2 | S7 | web unit | unit |
| SPEC-05-AC-42, 43, 44, 45, 47, 49, 50, 51, 53 to 56, 59, 60, 64, 65, 66, 72, 73, 137, 146 to 148 | S8 (logic), S12 (browser proof) | web unit, browser script | unit, browser-mock |
| SPEC-05-AC-74 | S8 | grep `WebSocket\|EventSource` | static |
| SPEC-05-AC-33 to 35, 84 to 88, 90, 91; NFR-3 | S9 (build), S12 (proof) | web unit, browser script | unit, browser-mock |
| SPEC-05-AC-37 to 40, 68, 75 to 83, 92 to 98, 100, 104 to 106, 110, 125, 127, 138 to 140 | S10 (build), S12 (proof) | web unit, browser script, axe | unit, browser-mock |
| SPEC-05-AC-141 | S10 | grep `@media` in the window stylesheet | static |
| SPEC-05-AC-48, 52, 61, 97, 111 to 118, 122, 123, 153, 154 | S11 (build), S12 (proof) | web unit, browser script | unit, browser-mock |
| SPEC-05-AC-57, 71 | S13 | `test:browser-coverage-live`, `test:browser-live` | browser-live |
| SPEC-05-AC-69, 81, 143; NFR-5 | S14 | recorded walkthroughs | manual |
| Docs and ADR tasks, SPEC-04 note, ac-map, status | S1, S15 | grep, `eval:static` | static |
| All of the above | S16 | `plan-verifier`, reviewers, `pr-self-review` | as recorded |

Browser-mock evidence is never cited for concurrency, authorization or persistence (SPEC-05-AC-70).
