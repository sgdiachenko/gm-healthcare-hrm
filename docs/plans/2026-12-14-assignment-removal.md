# Plan: Controlled removal of one assignment (CR-006)

Slug: `2026-12-14-assignment-removal` · Type: code · Status: approved by the owner 2026-12-15; implemented, verified and reviewed 2026-12-16, awaiting the owner's decision on merge (approval included D2 migration V007, D3 view `active_assignment`, AC-51 to the Timefold slice, SPEC-01 revision as S6 in this slice)
Baseline: the folder in the "Approved baseline" row of `docs/sdd-profile.md` (v0.2.4 at the time of writing) · API design sections: §11 (replay before rejection, lock order, version), §4 (frozen intent, identities)

Inputs: SPEC-06 (`specs/2026-12-14-assignment-removal.md`, approved 2026-12-15), ADR-0012 (accepted 2026-12-15), intake brief `docs/plans/2026-12-14-assignment-removal.brief.md`, frames `docs/design-frames.md` ("Assignment removal design frames"). Plan drafted by `implementation-planner` on 2026-12-15 and saved by the main session.

## Findings from the requirements review (nothing changed; owner decisions marked)

1. **Migration number collision (blocks S3).** SPEC-06, ADR-0012 and the brief say "forward migration V004". `services/core-api/src/main/resources/db/seed/` already holds `V004__synthetic_demo_week.sql`, `V005__synthetic_icu_demo_state.sql` and `V006__synthetic_cardiology_and_next_week.sql`, and `application-demo.yaml` loads `classpath:db/migration,classpath:db/seed` together (the tests do too). A second version 4 fails Flyway. The plan uses `V007__assignment_removal.sql`. SPEC-06-AC-40 and ADR-0012 name V004 as a working name; the ADR addendum in S0 records the real number. Owner confirms in chat.
2. **SPEC-06-AC-51 has no code to test.** No canonical-form or fingerprint code exists in `src/main` (only `V002__optimization_audit.sql` mentions it). AC-51 moves to the Timefold slice with AC-28, -49, -52, -53. This slice proves the version bump (AC-50) and the single active-only entry point (AC-45, AC-48).
3. **AC-45 "single active-only entry point".** `AssignmentStore` by-ID lookup (replay and `findAfterLocks`) must see removed rows. The plan reads active rows through a view `active_assignment`; the static check allow-lists the by-ID lookup, the insert and the removal update in `AssignmentStore`. The four rule and count reads in `ShiftQueries` move to the view. (ADR-0012 section 6 leaves view versus repository method to the slice.)
4. **AC-44** is an `api-live` test per rule (BR-003, 006, 007, 010) through the entry point, not a pure unit, plus a unit test if S4 adds a pure `active(...)` filter.
5. **CR-007.** Not built: no `department.removal_reason_required` column, no `removalReasonRequired` contract field (CC-R4). The reason is required at the application level for every department (v0.2.4 BR-013) through one function `reasonRequired(department)`; `removal_reason` and audit `reason_category` stay nullable in the database; `reasonCategory` is optional in the request schema, so CR-007 later adds nothing breaking. Deferred: SPEC-06-AC-14, -15, -16, -61 and the optional part of -119.
6. **AC-028 stays partial** (design only) with owed checks AC-28, -49, -51, -52, -53 for the Timefold slice.
7. **Contract classification.** Additive operation and optional response field: minor step 1.1.2 to 1.2.0. `SHIFT_STARTED` in the closed `ProblemCode` enum breaks a client built without the operation; accepted in R8 because the same release adds the operation. `contracts/AGENTS.md` operation count 15 becomes 16.
8. **Controllable Clock** for AC-8 (start minus 1 ms, at start, plus 1 ms): whether a mutable Clock test binding exists was not verified; if not, it is added as a Spring test binding in test code (no test-only code in `src/main`).
9. **Not drawn by owner decision:** SPEC-06-AC-131 to -133 (1024, 768, 640, Sunday night) are verified against the SPEC-05 `confirm-*` frames.
10. **Manual evidence:** AC-100 and AC-116 (VoiceOver) and AC-105 (visual comparison) are manual by their own text.

## Scope

- In scope: FR-008; BR-013 (with BR-001, 003, 006, 007, 008, 009, 010, 012); AC-023, 024, 025, 026, 027, 029; AC-028 partial (design only). SPEC-06-AC-1..159 except the retired (55, 56, 59, 60, 78, 81, 94, 106, 107, 111, 112) and the deferred (14, 15, 16, 61, optional part of 119): 148 live criteria; NFR-1..7; ADR-0012 sections 1 to 7 and its Verification table.
- Out of scope (stays in `docs/plans/ac-map.md`): AC-028 owed checks (SPEC-06-AC-28, 49, 51, 52, 53; Timefold slice); CR-007 optional mode (slice that lands CR-007; `remove-1280-review-optional` not drawn); CR-008 (removal from started or ended shifts, deferred); CR-004 (headcount editing); employee notification (D5); mobile view below 600 CSS px (view-only).

### AC coverage (AC to step to evidence mode)

| ID / criteria group | Steps | Evidence mode |
| --- | --- | --- |
| AC-023: SPEC-06-AC-13, 57, 62, 63, 65, 108-110, 114, 117-121, 125-132, 140, 143-145, 157, 158 | S2, S4, S7, S8, S9 | api-live (13), browser-mock, unit, static (62, 130) |
| AC-024: AC-1, 2, 34, 35, 39, 40, 41, 43, 50, 66, 68-72, 85, 154 | S2, S3, S4, S7, S8, S9; AC-104 in S11 | api-live, browser-mock, unit, browser-live (104) |
| AC-025: AC-3-8, 19, 24, 76, 77, 114, 122-124, 149, 150, 155, 159 | S2, S4, S7, S8, S9 | api-live (server), browser-mock (client) |
| AC-026: AC-23, 24-27, 33, 74-76, 79, 80, 113, 147, 151 | S2, S4, S7, S8, S9 | api-live, browser-mock, unit; AC-28 owed to Timefold |
| AC-027: AC-22, 38, 40-48, 104 | S2, S3, S4, S11 | api-live, unit (44 if a pure filter exists), static (45); AC-51 owed |
| AC-028 partial: AC-28, 49-54 | AC-50 in S2 and S4; AC-54 in S12 | api-live (50), manual (54); owed 28, 49, 51, 52, 53 |
| AC-029: AC-17-19, 29-32, 34-36, 66, 67, 83-90, 146, 148, 157 | S2, S4, S7, S8, S9 | api-live, browser-mock, unit |
| NFR-1, 4, 6 | S2, S4 | api-live |
| NFR-2, 3 | S7, S9 | unit, browser-mock |
| NFR-5, 7 | S12 | manual |
| Backend AC-1..13, 17-22, 29-48 | S2, S3, S4 | api-live, static (45), unit (44) |
| Client AC-57-58, 63-90 | S7, S8, S9 | unit, browser-mock |
| Accessibility AC-91-99, 117-129, 134-139 | S8, S9 | browser-mock (axe, focus, targets, no-scroll) |
| AC-100, 116 | S12 | manual |
| AC-101, 102 | S1, S9 | contract, browser-mock |
| AC-103, 156 | S7 | unit |
| AC-104 | S11 | browser-live |
| AC-105 | S12 | manual |
| AC-130 | S8 | static |
| AC-131-133, 140-153 | S8, S9, S12 | browser-mock, manual parity gate |

## Decisions

- D1 Persistence is ADR-0012 option A: three nullable removal columns on `assignment`, partial UNIQUE and EXCLUDE, column-scoped `UPDATE` grant plus `BEFORE UPDATE` and `BEFORE DELETE` triggers, audit action `ASSIGNMENT_REMOVED` with `UNIQUE (assignment_id, action)`, `shift.version` +1. Accepted by the owner 2026-12-15.
- D2 The migration file is `V007__assignment_removal.sql` in `db/migration/`, not V004 (seed V004 to V006 exist). Needs the owner's yes; the ADR addendum in S0 records it.
- D3 Active-only reads through a view `active_assignment` (`removed_at IS NULL`) for coverage count, candidates, overlap, rest, weekly hours and the future snapshot. Direct table uses: the by-ID lookup, the insert and the removal update in `AssignmentStore` only (AC-45 static allow-list).
- D4 CR-007: reason required at application level for every department; no department column, no contract field; nullable database columns; `reasonCategory` optional in the request schema; 400 naming `reasonCategory` when missing.
- D5 Contract step is additive minor 1.1.2 to 1.2.0: operation `removeAssignment` (`POST /shifts/{shiftId}/assignments/{assignmentId}/removal`; 201 and 200 `AssignmentRemovalReceipt`; 400, 401, 403, 404, 409, 500, 503), `ProblemCode.SHIFT_STARTED`, optional `removedAt` in the `getAssignment` body, named examples for every response, mock handler and `afterWrite` state; The API design document is an approved snapshot that no agent may edit, so no section 11 subsection is written; the rationale lives in SPEC-06, ADR-0012 and the operation description.
- D6 Lock order: shift row then employee row, both `FOR NO KEY UPDATE`; no job lock. The employee ID comes from a pre-lock read of the immutable assignment row. Post-lock checks in order: replay, assignment active (404), shift start in the future (`SHIFT_STARTED`), version. One `Clock` reading after the locks.
- D7 Client: `reasonRequired` is one constant (true) until CR-007; the reason selector renders from a value list.
- D8 Execution: single agent in the main session; `test-writer` writes tests first (S2, S7 specs, S9 browser script); `doc-writer` writes the ADR addendum and docs.
- D9 SPEC-01 revision is step S6 of this slice, after the backend is green and before verification, written by `spec-creator`, and stops for the owner's approval. If the owner defers it, it becomes an owed follow-up in the PR description and ADR-0012 keeps governing.
- D10 The ADR-0002 pointer line to ADR-0012 was added on 2026-12-15 (status line of ADR-0002); S0 re-checks it.
- ADR tasks: ADR-0012 is accepted; S0 adds an addendum for D2 and D3 (it stays `Proposed` until the owner accepts it). No new dependency, no further ADR.

## Owned paths

- `contracts/openapi.yaml`, `contracts/examples/**`, `contracts/mock/**`, `contracts/test/**`, `contracts/AGENTS.md`, `contracts/INSIGHTS.md`: contract, mock and tests (S1).
- `services/core-api/src/main/resources/db/migration/V007__assignment_removal.sql`: new forward migration (S3).
- `services/core-api/src/main/java/de/gmhealthcare/hrm/scheduling/**` (persistence, application, web, api); `audit/api` (new action, reason category); `shared` problem mapping and the access filter path; `workforce/api` only if the employee lock call needs a new method.
- `services/core-api/src/test/**` (tests, controllable Clock binding, grant-catalog allow-list, the AC-242 callback repoint), `src/test/contract/validate-responses.mjs` file list.
- `apps/web/src/app/features/coverage/remove/**` (new), the Assigned-tab entry wiring, notification region, shared parts of `confirm/**` only where the window reuses them, `apps/web/src/app/shared/api/**`, `apps/web/scripts/coverage/remove*.mjs`, `apps/web/package.json` scripts, `apps/web/AGENTS.md`, `apps/web/INSIGHTS.md`.
- `docs/adr/0012-...` (addendum), `docs/architecture/api-design-v0.2.md` section 11, `specs/2026-11-28-data-model.md` (revision), `docs/plans/**`, `docs/design-frames.md`, `docs/sdd-profile.md` (commands), `.claude/skills/ddd-conventions/references/glossary-and-contexts.md` (term "removed assignment").
- Not touched: `V001` to `V003` and seed `V004` to `V006`, `contracts/generated`, `contracts/dist`, `hrm-pgdata`, `hrm-demo-pgdata`, `.env`.

## Steps

### S0 Addendum to ADR-0012 and plan-time doc checks (doc-writer)
- files: `docs/adr/0012-assignment-removal-active-flag.md` (addendum), `docs/adr/README.md`
- skills: `hrm-postgres`
- covers: D2, D3; AC-45 setup
- done-when: the addendum states migration `V007` and why, the view `active_assignment`, the list of direct-table uses; the ADR-0002 pointer line is confirmed; links resolve.
- evidence: static (targeted grep, diff review). The owner's yes on D2 and D3 is a precondition for S3.

### S1 Contract: operation, problem code, `removedAt`, `assignmentId` on assigned entries (CC-R6), examples, mock, generation
- files: `contracts/openapi.yaml` (bump to 1.2.0), `contracts/examples/**`, `contracts/mock/{handlers,matches,config}.ts`, `contracts/test/**`, `contracts/AGENTS.md`, `docs/architecture/api-design-v0.2.md` section 11
- skills: `api-contract-governance`, `security`, `ddd-conventions`
- covers: AC-102 and the mock part of AC-101; CC-R1, R2, R3, R5; AC-10; AC-20 body shape
- done-when: `AssignedEmployee` carries a required `assignmentId` (CC-R6, owner approved 2026-12-15; generated ICU examples use the deterministic seed IDs); `AssignmentRemovalCommand` (`expectedShiftVersion` required; `reasonCategory` optional enum `UNAVAILABLE`, `MISTAKEN_ASSIGNMENT`, `OTHER`; closed) and `AssignmentRemovalReceipt` (`assignmentId`, `shiftId`, `employeeId`, `removedAt`) exist; every response has a named example (201, 200 replay, 400, 401, 403 `ACCESS_DENIED` and `CSRF_INVALID`, 404, 409 `SHIFT_VERSION_CONFLICT` and `SHIFT_STARTED`, 500, 503) and `getAssignment` has examples with and without `removedAt`; the mock changes the matched reads after a mock 201; `npm --prefix contracts run check` exits 0 with a negative control for each new structural check; the governance note records class and version step; operation count 16.
- evidence: contract and static (`npm --prefix contracts ci`, `audit signatures`, `run check`)

### S2 Failing tests first on live PostgreSQL (test-writer)
- files: `services/core-api/src/test/java/de/gmhealthcare/hrm/scheduling/Removal*Test.java` (authorization and scope, time boundary, validation, replay and reuse, concurrency, atomicity and failure, active-only reads, reassignment, DST and week boundary), schema and grant tests next to `SchemaIntegrationTest`, `Scene.java` helpers, controllable Clock binding in test code, catalog allow-list update, `validate-responses.mjs` file list
- skills: `hrm-postgres`, `spring-boot-best-practices`, `ddd-conventions`
- covers: AC-1..13, 17-27, 29-43, 46-48, 50 (AC-14, 15, 16 deferred); NFR-1, 4, 6; ADR-0012 Verification rows 1 to 4 and 6
- done-when: all tests compile without new production classes and fail for the right reason (missing endpoint or columns); the failing run is recorded before S3. Concurrency cases (20 iterations, barrier, fresh-transaction reads, 2 s lock wait, 15 s per-iteration timeout): same request twice; two managers with different identities; removal versus confirm of another employee into the freed slot; two removals; removal versus confirm for an overlapping shift (never two active overlapping rows). Boundary: start minus 1 ms succeeds, at start and plus 1 ms refused; Sunday 22:00 shift and the DST-change shift leave the shift-start Berlin week. Grants and triggers: `42501` for any other `UPDATE` or any `DELETE` as runtime role; the trigger refuses un-removal, editing a removed row, a partial set of the three columns, `DELETE` by owner. Atomicity: injected audit failure through a Spring test binding leaves `removed_at` NULL, version unchanged, no audit row; logs contain no names, body, detail or category (AC-37). Reassignment: new ID succeeds, two rows for the pair, one active, three audit rows. Confirm replay of a removed assignment returns 200 with the original receipt; reuse with another intent returns `ASSIGNMENT_ID_REUSED`. Removed-row cases are named with rule IDs (AC-44).
- evidence: api-live, `mvn -f services/core-api/pom.xml -Dtest='Removal*Test' test` (red run recorded; Docker needed)

### S3 Migration V007: grants, triggers, active view
- files: `services/core-api/src/main/resources/db/migration/V007__assignment_removal.sql`, schema tests
- skills: `hrm-postgres`
- covers: AC-2 (columns), 34-36, 38-40, 45 (view), 47; ADR-0012 sections 1 to 4
- done-when: one transaction creates the partial unique index and the partial exclusion constraint first and drops the old guards after (names looked up in `pg_constraint`); three nullable columns with a CHECK (set together, category in the three values, reason NULL when `removed_at` NULL) and an index on `removed_by_user_id`; `audit_record` action CHECK gets `ASSIGNMENT_REMOVED`, `UNIQUE (assignment_id, action)` replaces `UNIQUE (assignment_id)`, nullable `reason_category` with a CHECK, third branch of the `optimization_id` CHECK; `GRANT UPDATE (removed_at, removed_by_user_id, removal_reason)` to `hrm_runtime`, the two triggers, the view with `SELECT` granted, no `UPDATE` on `department`; V007 applies on a database with V001 to V003 and data and on a demo database holding seed V004 to V006; `V001` to `V003` and the seed files are unchanged (`git diff --stat`); the AC-242 failing-run callback is repointed to the partial constraint.
- evidence: api-live (`mvn -f services/core-api/pom.xml -Dtest=SchemaIntegrationTest test`), `node scripts/check-uuids.mjs`, `docker compose config --quiet`

### S4 Backend removal use case, active-only reads, `getAssignment` removedAt, `assignmentId` on assigned entries
- files: `scheduling/application/AssignmentRemoval*.java` (boundary and transaction, typed outcome, like confirmation), `scheduling/persistence/{AssignmentStore,ShiftQueries}.java`, the assignment controller and read service, `audit/api` (action and reason category), `shared` problem mapping (`SHIFT_STARTED`), the access filter path match, `reasonRequired` function
- skills: `spring-backend-architecture`, `spring-boot-best-practices`, `hrm-postgres`, `ddd-conventions`, `security`
- covers: AC-1..13, 17-37, 41-48, 50
- done-when: every S2 test passes; a pure domain function for "shift start strictly in the future" and for category validation sits in `scheduling.domain` (no Spring imports); the four `ShiftQueries` reads and the capacity check in confirm read the view; the static grep (AC-45) is recorded with pattern and result and matches only the allow-listed `AssignmentStore` methods; a department manager gets 403; out-of-scope and unknown shift or assignment give the one static 404; an already removed assignment (not an exact replay) gives 404; replay returns 200 with the stored receipt before every other check; one `Clock` reading serves `removed_at`, `occurred_at` and the future-start decision; `getAssignment` returns `removedAt` only when removed; logs carry no names or category; no fault-injection code in `src/main`.
- evidence: api-live and unit (`mvn -f services/core-api/pom.xml verify`)

### S5 Backend full checks and response conformance
- files: `services/core-api/src/test/contract/validate-responses.mjs` file list, new `removal-write-responses.json` and `removal-failure-responses.json` outputs, `services/core-api/AGENTS.md`, `services/core-api/INSIGHTS.md`, `docs/sdd-profile.md` core-api row
- skills: `spring-boot-best-practices`, `hrm-postgres`, `engineering-insights`
- covers: AC-102, NFR-1, 4, 6
- done-when: `verify` exits 0 with the PostgreSQL image tag recorded; the new response files pass the validator after `npm --prefix contracts ci` and `run bundle`; the failing run from S2 and the passing run are both in the evidence file.
- evidence: api-live and contract (`mvn -f services/core-api/pom.xml verify`, then `node src/test/contract/validate-responses.mjs target/<file>` for the five existing files plus the two new ones)

### S6 SPEC-01 revision and follow-up notes (gate: owner approval)
- files: `specs/2026-11-28-data-model.md`, notes in SPEC-04 and SPEC-05 (SPEC-06 "Owed follow-ups"), `docs/adr/0012-...` (open questions closed), `docs/architecture/api-design-v0.2.md` section 11
- skills: `spec-creator` (specs lane), `hrm-postgres`
- covers: SPEC-06 "Owed follow-ups"; NFR-9, NFR-10, AC-375, AC-206, AC-327 to AC-330, AC-66 to AC-68, AC-71, AC-72, AC-242, fingerprint canonical form ("active only"), department and `audit_record` sections
- done-when: the revised SPEC-01 describes what S3 and S4 built with the migration number V007; the owner approves it.
- evidence: static (grep for the changed IDs, diff review); stops for the owner (D9)

### S7 Web data layer, logic and copy (tests first by test-writer)
- files: `apps/web/src/app/features/coverage/remove/{remove-controller,remove-queries,remove-model,remove-outcome,remove-copy,remove-states,pending-removal}.ts` and specs, `apps/web/src/app/shared/api/coverage-api.ts` (validation of the new response), `committed-write.ts` reuse
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`, `api-contract-governance`
- covers: AC-57, 58, 66, 68-71, 73, 74, 79, 80, 82-90, 103, 113, 133, 141, 142, 154, 156, 157, 159; NFR-2, 3
- done-when: state machine with a frozen command (department, week, shift, assignment, employee, shift version, mode); exactly one POST per confirmation; no new identity on retry; named constants for the 15 s write and 10 s read timeouts, 3 reconciliation attempts, 10 s slow notice and the 20 s warning auto-close; outcome classification (unknown only for no response, timeout, 500/502/503/504 or an invalid 2xx body; 400/401/403/404/409 definitive; 409 version conflict triggers one refetch without resend; 404 closes with the "Shift not available" path; 403 re-reads the session after Close); cache write only when the version on screen equals the expected version, then refetch of week, candidates and workload; planned hours "after" is current minus elapsed minutes, floor 0; the choice-cleared rule (AC-157) is one pure function; the string table has none of the forbidden strings and all drawn copy verbatim. Specs fail first, then pass.
- evidence: unit (`npm --prefix apps/web test -- --watch=false`; `typecheck`; `lint`)

### S8 Web UI: radio list, card, window, selector, notifications
- files: `apps/web/src/app/features/coverage/remove/{remove-card,remove-window,reason-select}.ts` and CSS, the Assigned-tab wiring, the notification region (warning auto-close), `confirm-table`, `busy-layer` reuse, a shared window frame only if needed
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`
- covers: AC-63-65, 67, 72, 91-93, 95-99, 108-110, 114, 115, 117-132, 134-153, 155, 158
- done-when: Assigned entries are a `radiogroup` "Assigned people" for `STAFFING_MANAGER` from 600 CSS px (view-only otherwise); the chosen card opens with "Clear choice" and "Review removal"; the reason is a select-only combobox with a listbox from a value list; window states follow the state table; no `textarea`, text input or danger style (static pattern recorded); the window follows the SPEC-05 layout (520 px) at 600 to 1920; existing `confirm-*` specs still pass after any shared-component change.
- evidence: unit and browser-mock (web checks as in S7, then `npm --prefix apps/web run build:mock`)

### S9 Browser-mock scripts and accessibility
- files: `apps/web/scripts/coverage/remove.mjs` (new), `apps/web/scripts/browser-mock-a11y.mjs` (state coverage added), `apps/web/package.json` (new script, name proposed), `docs/sdd-profile.md` e2e row
- skills: `angular-testing`, `frontend-architecture`
- covers: AC-57, 63, 64, 67, 72, 74-77, 79, 91, 92, 95-99, 101, 108-110, 114, 115, 117-132, 134-153, 155, 157, 158; NFR-3
- done-when: with `start:mock` running the new script passes; axe WCAG 2.2 AA zero violations across every window state at 600, 640, 768, 890, 1024, 1280, 1440, 1920 and heights 400 and 560; no horizontal scroll; 200 % zoom wrap; computed-style checks of the pass 2 values (plus or minus 1 px, exact fonts and colours); reduced motion; focus order; target sizes; the frames' copy equals the string table; the mock is never cited for AC-025, 026, 029 server claims.
- evidence: browser-mock (`test:browser-mock`, `test:browser-mock-a11y`, `test:browser-coverage-mock`, the new script; with `start` on 4201: `test:browser-mock-errors`, `test:browser-coverage`)

### S10 Owner look (mock build)
- covers: remarks on AC-117 to AC-158 behavior and look
- done-when: the owner has seen the built screens (mock) for the card, the window states and the reason selector; remarks are recorded in the evidence file before verification and review.
- evidence: manual walkthrough, labelled `browser-mock`

### S11 Live browser run against the demo stack
- files: `apps/web/scripts/coverage/remove-live.mjs` (new), `apps/web/package.json` script, `docs/sdd-profile.md`
- skills: `angular-testing`, `hrm-postgres`
- covers: AC-104 (and AC-24, 27 in the browser)
- done-when: with a demo stack of its own (`HRM_WEB_PORT=4210 HRM_DEMO_PG_PORT=5443 docker compose -p <new name> --profile demo up --build -d web-demo`, fresh database, as `confirm-live.mjs` does) a person is removed, the Assigned list, headcount, gap and week workload update, the person appears in Candidates, a second removal shows the not-available state, re-assigning shows the person again. No `docker compose down -v`.
- evidence: browser-live (script run, not in CI; skipped with reason if Docker is unavailable)

### S12 Docs, visual parity gate, exploratory pass
- files: `docs/plans/ac-map.md` (AC-023 to AC-029), `docs/design-frames.md` (frozen entries and PNG asset ids if the owner freezes), `docs/sdd-profile.md`, `docs/architecture/api-design-v0.2.md`, module `AGENTS.md` and `INSIGHTS.md` for contracts, core-api and web, glossary term "removed assignment", `docs/plans/2026-12-14-assignment-removal.evidence.md`
- skills: `engineering-insights`, `ddd-conventions`
- covers: AC-54, 100, 105, 116, NFR-5, 7; AC-131 to 133 (visual part)
- done-when: parity gate: the running app (mock and live where they differ) is captured and compared with the 17 `remove-1280-*` frames at 1280 and with the SPEC-05 frames `confirm-1024-review`, `confirm-768-review`, `confirm-768-conflict-changed`, `confirm-640-review-long-names` and `confirm-1280-review-zero-balance` at 1024, 768 and 640; each difference is closed or accepted in the evidence file; no screenshot is committed. Exploratory pass on the live seed: long name, Enter with focus on the selector, quick department and week changes, keyboard only, widths 600, 1024, 1280; each probe and result recorded. VoiceOver walkthrough (AC-100, 116) recorded or listed as not run. `ac-map.md`: AC-023, 024, 025, 026, 027, 029 with verdict, mode and owed checks; AC-028 `partial` with the five owed checks named.
- evidence: manual (labelled) and static

### S13 Full checks
- done-when: every command in the Checks table that can run has run with its exit code recorded (JDK, PostgreSQL image tag, browser); skipped items name the reason.

### S14 Verify, review, close
- files: `docs/plans/2026-12-14-assignment-removal.{evidence,verification,reports}.md`
- done-when: `plan-verifier` (at most 2 rounds) has a row for every in-scope FR, BR and AC quoting its baseline row; reviewers per Review routing (at most 3 rounds); findings triaged. The two-sided pre-merge check of Phase 6 is in the evidence file and the PR description: side 1, the verifier matrix and independent review of the final diff; side 2, for each of Notion impact, `change-requests.md`, spec status and owed follow-ups, ADR statuses (ADR-0012 and its addendum), `contracts/openapi.yaml` and API design section 11, SPEC-01 and other specs changed, `ac-map.md`, `design-frames.md`, `docs/kickoff.md`, glossary and module `INSIGHTS.md`: `updated`, `already correct` or `not applicable` with a reason; plus `npm --prefix evals run typecheck` and `eval:static`. Phase 6 search of `docs/harness/**`, `.claude/skills/**`, `.claude/agents/**`, `.agents/skills/**` and `.codex/agents/**` for restated "assignments are insert-only" and "UNIQUE (shift_id, employee_id)" decisions (for example `.claude/skills/hrm-postgres/SKILL.md`); design sync of canvas boards; `pr-self-review`; Notion impact recorded. Commit only when the owner authorizes it.

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| Install and signatures | contract | `npm --prefix contracts ci`; `npm --prefix contracts audit signatures` | contract | yes (S1) |
| Contract check chain | contract | `npm --prefix contracts run check` | contract | yes (S1, S13) |
| Targeted contract test | contract | `npm --prefix contracts test -- <file>` after `run bundle` (and `run generate` for the mock) | contract | yes (S1) |
| Red run of removal tests | core-api | `mvn -f services/core-api/pom.xml -Dtest='Removal*Test' test` | api-live | yes (S2), only when Docker is available |
| Schema tests | core-api, database | `mvn -f services/core-api/pom.xml -Dtest=SchemaIntegrationTest test` | api-live | yes (S3) |
| Full backend verify | core-api | `mvn -f services/core-api/pom.xml verify` | unit and api-live | yes (S4, S5, S13); without Docker the ACs stay unmet |
| Response conformance | core-api | from `services/core-api/`: `node src/test/contract/validate-responses.mjs target/<file>` for the five existing files and the two new ones | contract | yes (S5) |
| UUID check | database | from `services/core-api/`: `node scripts/check-uuids.mjs` | static | yes (S3) |
| Compose syntax | database | `docker compose config --quiet`; `docker compose --profile demo config --quiet` | static | yes (S3); never `down -v`; migrations never applied by hand |
| Web install and static | web | `npm --prefix apps/web ci`; `typecheck`; `lint` | static | yes (S7 on) |
| Web build live and mock | web | `npm --prefix apps/web run build`; `run build:mock` | static | yes (S8, S13) |
| Web unit | web | `npm --prefix apps/web test -- --watch=false` | unit | yes (S7, S8, S13) |
| Browser-mock suite | e2e | with `start:mock` on 4200: `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-coverage-mock`, the new remove script | browser-mock | yes (S9, S13) |
| Intercepted browser suite | e2e | with `start` on 4201: `test:browser-mock-errors`, `test:browser-coverage` | browser-mock | yes (S9, S13) |
| Live browser | e2e | demo stack with its own project name and ports: the new remove-live script; `test:browser-coverage-live` and `test:browser-live` with `HRM_LIVE_URL` if the stack is up | browser-live | yes (S11), not in CI |
| Harness | harness | `npm --prefix evals ci`; `typecheck`; `eval:static` | static | yes (S14) |

Maven must live outside `/private/tmp`. New npm script names and the removal response files are not in the profile yet; they stay `TBD` until they exist and are verified.

## Review routing

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| plan-verifier | yes | A row for every in-scope FR, BR and AC quoting the baseline row; verdict and mode per AC; AC-028 partial with five owed checks; unplanned changes (V007 name); deferred CR-007 criteria listed as such |
| domain-transaction-reviewer | yes | V007, new SQL, the transactional removal, locking, PostgreSQL tests: lock order shift then employee, no job lock; post-lock re-read; check order replay, active, started, version; replay identity; atomic audit and receipt; new-before-old guards in one transaction; trigger and grant correctness; view predicate coverage; ID namespace; real concurrency tests with a recorded failing run; DST and week boundary |
| architecture-reviewer | yes | Changed contract and generated client; Angular data flow: additive minor step and the closed-enum break accepted in R8; examples and mock conformance; query keys and invalidation, frozen intent, no optimistic update before 200 or 201, unknown-outcome reconcile; module boundaries; no entity leakage; the static AC-45 check |
| security-reviewer | yes | Role and department scope, CSRF before scope, 404 concealment equality, no disclosure in problem bodies and logs, access filter path incl. percent-encoded variants, column-only `UPDATE` grants, no `UPDATE` on `department`, client never renders `detail` or `title` |
| /code-review | yes | Slice diff for correctness bugs outside the specialist lanes (record a GAP if unavailable) |

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| AC-028 (SPEC-06-AC-28, 49, 52, 53) | api-live (apply, review surface) | Timefold | No apply or review surface exists |
| AC-028 (SPEC-06-AC-51) | unit | Timefold | No fingerprint or canonical-form code exists |
| AC-023, AC-024 (SPEC-06-AC-14, 15, 16, 61, optional part of 119) | api-live, browser-mock | the slice that lands CR-007 | Optional mode needs the CR-007 decision |
| AC-100, AC-116 (VoiceOver) | manual | this slice if the walkthrough runs, else carried from SPEC-05 | Live-region behavior is not provable by axe |
| AC-104 | browser-live | this slice (S11); skipped if Docker is unavailable | Needs the demo stack with a fresh database |
| AC-131 to 133 narrow widths | manual parity gate | this slice (S12) | No removal frames at these widths by owner decision |
| SPEC-06-AC-7 against CR-008 | n/a | CR-008 (draft, deferred) | `SHIFT_STARTED` may change if CR-008 is approved |

## Documentation and Notion impact

- Updated in this slice: `contracts/openapi.yaml` (1.2.0) and `contracts/AGENTS.md`; the ADR-0012 addendum; API design section 11; the SPEC-01 revision (S6, owner approval); notes in SPEC-04 and SPEC-05; `docs/sdd-profile.md` commands; `docs/plans/ac-map.md`; `docs/design-frames.md`; module `AGENTS.md` and `INSIGHTS.md` for contracts, core-api and web; the glossary term. No new module.
- Notion impact: status update after merge (CR-006 evidence index, AC-023 to AC-029 verdicts). CR-007 stays a change request owned by the owner; no approved row is changed.

## Risks and open questions

- R1 Migration number collision (finding 1): blocks S3 until the owner agrees on V007.
- R2 A missed `FROM assignment` read is a silent correctness bug. Mitigation: the view, the static allow-list, a removed-row test per BR-003, 006, 007, 010.
- R3 Window reuse: `confirm-window.ts` may need a shared frame extraction. Guard: the existing `confirm-*` specs and `test:browser-mock*` stay green; if the extraction grows beyond a small parametrization, stop and re-plan.
- R4 Docker availability decides whether S2 to S5 and S11 produce api-live evidence (Docker was up on 2026-12-15).
- R5 The controllable Clock binding may not exist; it must stay in test code.
- R6 The closed zod enum: `SHIFT_STARTED` breaks a client built from the old contract; web is regenerated in the same release (R8).
- R7 S4 and S8 are large; split by AC group if either exceeds one verification span.
- R8 Review loops are bounded (verify 2, review 3); a web data-flow fix after the last review round needs an independent review or an explicit "not independently reviewed" note.
- R9 CR-007 later adds the department column, grants and the contract field; nullable columns and the optional request member make that additive.
- R10 The SPEC-01 revision needs owner approval; if deferred, ADR-0012 governs and the PR lists it as owed.

## Not checked by the planner

SPEC-01, SPEC-04, SPEC-05 and API design section 11 were not read (criteria known through SPEC-06 and ADR-0012); `V001` to `V003` SQL, `AssignmentStore` and `ShiftQueries` bodies (Grep lines only), the controllers and read services, `contracts/openapi.yaml` bodies, `contracts/mock/*` and `apps/web` sources (names only); the `remove-*` and `confirm-*` board sources were not opened; unverified: that `contracts/test` accepts 1.2.0 (stated in `contracts/AGENTS.md`), the mutable test Clock binding, current line numbers of the four `ShiftQueries` reads, PostgreSQL behavior of partial exclusion constraints, triggers and column grants.

## Traceability

| ID | Step | Check | Evidence mode |
| --- | --- | --- | --- |
| FR-008, BR-013 | S2 to S4, S7 to S9, S11 | removal tests, `verify`, remove browser scripts | api-live, browser-mock, browser-live |
| AC-023 | S2, S4, S7 to S9 | AC-13 test; window and selector scripts; axe | api-live, browser-mock, static |
| AC-024 | S2 to S4, S7 to S9, S11 | AC-1, 2, 34, 35 tests; cache write and refetch specs; live script | api-live, unit, browser-mock, browser-live |
| AC-025 | S2, S4, S7 to S9 | AC-3 to 8, 19, 24 tests; 404, 403, 409 window states | api-live, browser-mock |
| AC-026 | S2, S4, S7 to S9 | AC-23 to 27 concurrency runs (20 iterations); conflict window | api-live, unit, browser-mock |
| AC-027 | S2, S3, S4, S11 | AC-41 to 48 tests; view and static AC-45; reassignment | api-live, static, browser-live |
| AC-028 (partial) | S2 and S4 (AC-50); S12 (AC-54) | version +1 test; `ac-map.md` | api-live, manual; owed 28, 49, 51, 52, 53 |
| AC-029 | S2, S4, S7 to S9 | replay, lost-response and concurrent duplicate tests; unknown-outcome specs | api-live, unit, browser-mock |
| BR-001, BR-009, BR-012 | S2, S4 | scope, version, audit tests | api-live |
| BR-003, BR-006, BR-007, BR-010 | S2, S4 | removed-row-ignored test per rule; DST and Sunday cases | api-live, unit |
| BR-008, FR-007 | S7 to S9 | frozen intent, keyboard, axe, focus | browser-mock, unit |
| FR-003 to FR-006 | S4, S7, S9 | refreshed list, gap, hours, candidates | api-live, browser-mock |
| ADR-0012 Verification rows 1 to 4 and 6 | S2, S3, S4 | schema, grant, trigger, concurrency, audit tests | api-live |
| ADR-0012 row 5 (AC-028), row 7 (CR-007) | owed | Timefold slice; CR-007 slice | owed |
