# 0008. Shift coverage read side

Status: Accepted · Date: 2026-12-05 · Deciders: owner
Requirements: FR-002, FR-003, FR-004, FR-006, FR-007, BR-001–BR-011 (read side), AC-019, AC-022; CR-002, CR-003 · Sources: [SPEC-04](../../specs/2026-12-03-shift-coverage-read.md); [SPEC-01](../../specs/2026-11-28-data-model.md) revision 3.10; [plan](../plans/2026-12-04-shift-coverage-read.md) D2–D7; API design §§2, 3, 11

## Context

The first scheduling screen only reads: a department week with shifts, planned workload, candidates with exclusion reasons and a directory. The contract examples, the mock and the demo database must describe the same ICU state at a scale of 96 employees. No assignment write exists yet, so nothing on the screen can change the data it shows.

## Decision

1. **One committed state per read.** Each coverage read runs in one read-only `REPEATABLE READ` transaction, declared only on the top-level transaction; `workforce.api` reads join it ([ADR-0002](0002-transactional-scheduling-consistency.md) section 1). Assigned lists, counts, candidate facts and the shift version therefore come from one committed state. Writes keep the `READ COMMITTED` locking of ADR-0002.
2. **One rule implementation.** Eligibility, workload and policy live in framework-free `scheduling.domain` and are reached through `scheduling.api`, for the later confirmation and optimization slices. A shift and all its elapsed hours belong to the Berlin week in which it starts (CR-003). The client derives no eligibility, limit or rest.
3. **One source for the synthetic ICU state.** `contracts/fixtures/icu-demo/` declares the dataset and generates both the contract examples (`contracts/examples/icu/`) and the seed `V005`; a drift check fails when the committed output differs. The generator's rules are not evidence: the Java rules and the seed-to-example equivalence test on PostgreSQL are the independent check. `V006` is hand-written and only creates new department-weeks.
4. **Parameter-matched mock.** The coverage reads answer by department, week and shift. A request without an example gets a contract-conformant miss marked `X-HRM-Mock-Miss`, which the shared adapter reports as "not in mock". Features never branch on the build mode. A mock-only `localStorage` switch selects the over-limit examples.
5. **The URL is the selection state.** Department, week and shift are query parameters of `/coverage`. A named shift is requested only after the week contains it.
6. **Principal-scoped queries without retry.** Query keys start with the user ID, retries are off, and every response is zod-validated and checked against the requested IDs and week. A 401 or 403 of an earlier auth epoch is ignored, and a retained internal return target reopens the requested route after sign-in ([ADR-0006](0006-frontend-auth-session.md)).
7. **Native week grid.** The calendar is built with native elements and a roving single tab stop; `@angular/cdk` handles drawer focus. FullCalendar is not added. The department field is an Angular Material select in the lazy coverage chunk (owner, 2026-12-05).

## Consequences

- The application defines its own JPA transaction manager: a rollback that fails on a lost connection keeps the first failure, so a read answers 503 and not 500 (SPEC-01 DM-22, AC-390).
- No invalidation, optimistic state, SignalStore, user sorting or `@boundary` in this slice. Invalidation after a write is decided with the confirmation slice. *Status note (2026-12-09): settled by [ADR-0011](0011-post-write-cache-update.md) (Proposed).*
- `V005` rewrites rows of one populated department-week, a named exception to the seed rule. It is safe only while no runtime writer of assignments or proposals exists, so it must reach `main` before one does (SPEC-01 revision 3.9).
- Once applied, a seed is immutable: a dataset change that alters it needs a new migration.
- Reads are not paginated; the measured targets are non-blocking (SPEC-04-AC-318–321).
- SPEC-01 "Cross-module operations" still describes candidate facts as joining a `READ COMMITTED` GET. Decision 1 follows the approved plan; the wording waits for the next SPEC-01 revision.
- The Material select enlarged the lazy coverage chunk and moved `LiveAnnouncer` into the initial bundle; the warning budget was raised with the owner's consent.

## Alternatives considered

- **`READ COMMITTED` reads.** A commit between two statements gave a body with a new version and a partial assigned list (recorded failing run, SPEC-04-AC-12).
- **Hand-written examples and seed.** Two hand-maintained copies of 96 employees would drift.
- **A stateless mock.** It would show one selection's data under another selection. *(Note 2026-12-09: the mock gained one write-outcome rule for the confirmation slice, see ADR-0004 and ADR-0011; reads are still matched by department, week and shift.)*
- **Selection in a store or component state.** Reload, deep links and sign-in return would lose it.
- **FullCalendar.** A new dependency for a seven-column grid with custom cells and keyboard rules.

## Verification

`unit`: rules including DST and week boundaries, architecture test, URL selection, query keys, response checks. `contract`: generator drift check, examples, mock matching and miss. `api-live`: scope and concealment, the concurrent single-state read, constant statement counts, seed stepping, equivalence with the examples. `browser-mock` and `browser-live`: the screen, the keyboard model and the session boundaries. Results are in the [evidence file](../plans/2026-12-04-shift-coverage-read.evidence.md).
