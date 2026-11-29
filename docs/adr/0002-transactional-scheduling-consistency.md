# 0002. Transactional scheduling consistency

Status: Proposed · Date: 2026-11-29 · Deciders: owner
Requirements: BR-001, BR-003, BR-006, BR-007, BR-009, BR-012; AC-013–AC-017, AC-021; OPT-BR-01, OPT-BR-02; OPT-AC-05, OPT-AC-06 · Sources: [API design v0.2](../architecture/api-design-v0.2.md) sections 4, 10.4 and 11; [SPEC-01 Data Model](../../specs/2026-11-28-data-model.md) (approved, revision 3.1); [slice 1 plan](../plans/2026-11-28-foundation-data-model.md) D4 and S5; [slice 1 evidence](../plans/2026-11-28-foundation-data-model.evidence.md), "W1 decisions"; [hrm-postgres skill](../../.claude/skills/hrm-postgres/SKILL.md); [ADR-0001](0001-contract-first-delivery.md)

Nothing in this ADR is implemented. No migration, entity, repository, transaction or test exists yet; `services/core-api/` is scaffolded in slice 3. Values the owner accepted as initial values on 2026-11-29 come from no approved source and are tuned by measurement.

## Context

- BR-009 requires every hard rule to be rechecked on current authoritative state when saving, stale or conflicting requests to be rejected without partial changes, no overfilled shift, no employee double-booked across shifts, and no duplicate assignment from repeated identical requests ([business rules](../product/v0.2/business-rules-v0.2.md), BR-009). BR-012 requires actor, target, timestamp and outcome for every successful live assignment.
- The approved API design selects short READ COMMITTED write transactions, row locks on shifts sorted by ID and then employees sorted by ID, a job-row lock first for batch apply and none for manual writes, a re-read after the locks, and unique IDs, assignment pairs, FK and CHECK constraints. It leaves the exclusion constraint to the Data Model review ([API design](../architecture/api-design-v0.2.md) section 11, "API and consistency").
- `expectedShiftVersion` and `expectedProposalVersion` capture user intent, but neither protects all invariants alone. A shift version does not stop one employee being booked on two different shifts ([API design](../architecture/api-design-v0.2.md) sections 4 and 11).
- An exact replay after authorization returns the stored receipt before any stale-state rejection ([API design](../architecture/api-design-v0.2.md) sections 4, 10.4 and 11).
- At apply, the reviewed planning context (target shift revisions, selected employees' relevant facts and workload, policy values) must be compared under the same write coordination. A relevant change answers 409 `PROPOSAL_STALE`, and all hard rules are recomputed jointly for the batch ([API design](../architecture/api-design-v0.2.md) section 11).
- SPEC-01 fixes the persistence side: tables, keys, the lock-coverage matrix, the check order, the batch failure mapping and decisions DM-1 to DM-19. It defers the lock wait timeout value and the per-iteration concurrency-test timeout to this ADR (OQ-9), together with the database grants and the named `employee` lock column (DM-12, NFR-9).
- The owner chose the hybrid guard for the reviewed planning context (S1 = O3) and the exclusion constraint for overlapping assignments (S2 = O1) ([evidence](../plans/2026-11-28-foundation-data-model.evidence.md), "W1 decisions").

## Decision

### 1. Short READ COMMITTED write transactions

Each write command (manual confirmation, optimization apply) is one top-level READ COMMITTED transaction. It makes no external call, runs no solver and sends no HTTP request ([SPEC-01](../../specs/2026-11-28-data-model.md) NFR-2 and "Cross-module operations and transaction propagation"). An isolation level is declared only on a top-level transaction. Operations that join it (`workforce.api` lock and post-lock reads, `scheduling.api` batch apply, `audit.api` append) have propagation MANDATORY and raise an error before any statement when no transaction is active (SPEC-01-AC-123). The optimization snapshot is read in a separate read-only `REPEATABLE READ` transaction; ADR-0003 records it.

### 2. Lock protocol

Writers take row locks in one partial order: job → shifts → employees (plan D4; SPEC-01 NFR-1 and the "Lock-coverage matrix").

| Writer | 1st | 2nd | 3rd |
| --- | --- | --- | --- |
| Manual confirmation | target shift, `FOR NO KEY UPDATE` | candidate employee, `FOR NO KEY UPDATE`, through `workforce.api` | — |
| Optimization apply | job row, `FOR UPDATE` | all target shifts of the proposal, `FOR NO KEY UPDATE` | all employees in the proposal's changes, deduplicated, `FOR NO KEY UPDATE`, through `workforce.api` |
| Job status writers, restart marking, retention cleanup | job row, `FOR UPDATE` | — | — |

Manual confirmation never locks a job row, and every Optimization writer takes the job lock first, so the two write paths form no lock cycle. The full matrix, including the worker, the queue-timeout writer and the demo seed, stays in SPEC-01 and is not copied here.

**One statement per set.** Each shift set and each employee set is locked by exactly one statement of the form

```sql
SELECT id FROM <shift | employee> WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE
```

PostgreSQL's `uuid` order then fixes the lock order. A Java sort does not decide it, because `java.util.UUID.compareTo` orders IDs differently (SPEC-01 NFR-1, DM-3). The statements return IDs only, so they cannot refresh a managed entity by accident.

**Set semantics.** The lock operation deduplicates the requested IDs. It fails, and rolls back the calling transaction, if the returned IDs differ from the distinct requested IDs. One ID requested twice is locked once without error (SPEC-01 DM-3; SPEC-01-AC-124, SPEC-01-AC-229). Only Scheduling may call the employee lock operation of `workforce.api` (SPEC-01-AC-127).

**Why `FOR NO KEY UPDATE`.** Inserts that reference `shift` or `employee` rows (assignments, the optimization worker's proposal child rows) take implicit `FOR KEY SHARE` locks in an order the writer does not control. `FOR KEY SHARE` is compatible with `FOR NO KEY UPDATE`, so such an insert never waits for a manual confirmation or an apply and cannot join a lock cycle with them. With `FOR UPDATE` it would conflict and could deadlock. `FOR NO KEY UPDATE` still keeps the writers mutually exclusive. No runtime writer issues `FOR UPDATE`, `DELETE` or a key-column `UPDATE` on these tables, because `shift.version` is in no unique constraint. The job row keeps `FOR UPDATE`, because every insert that references a job row runs in a transaction that already holds that job's lock (owner decision OD-2; SPEC-01 DM-14, NFR-1).

**Re-read after the locks.** Checks read state after the locks with fresh reads: DTO projections, native queries or an explicit `refresh`. A check never uses the managed entity instance that a pre-lock lookup loaded, because the persistence context would return its cached state (SPEC-01 "Lock-coverage matrix", post-lock reads; SPEC-01-AC-286). With JPA, the SQL log must show the clause `@Lock` emits for the installed Hibernate dialect; a native query is used if it is not `FOR NO KEY UPDATE` ([hrm-postgres](../../.claude/skills/hrm-postgres/SKILL.md), "Transactions and locking").

### 3. Joint revalidation under the locks

After the re-read, the writer revalidates jointly: department, version or reviewed context, capacity, active qualification, availability, absence, overlap, rest and every affected Berlin week total. Apply evaluates all proposed additions together with existing assignments (BR-009; OPT-BR-01; [API design](../architecture/api-design-v0.2.md) sections 10.4 and 11). The same Scheduling domain functions serve candidate listing, manual confirmation, generation and apply. The joint revalidation, canonical form, fingerprint and affected window each have exactly one implementation (SPEC-01-AC-160).

Check order inside the transaction (SPEC-01 "Check order"):

- Manual confirmation: shift lookup filtered by scope → replay by `assignmentId` → employee filtered by the shift's department → lock shift → lock employee → fresh re-read by `assignmentId` → version (`SHIFT_VERSION_CONFLICT`) → capacity (`SHIFT_FULL`) → eligibility → insert. The version check precedes the capacity check, so the last-slot loser gets `SHIFT_VERSION_CONFLICT` (DM-15).
- Apply: job lookup filtered by owner and scope → lock job → read job, receipt, proposal rows and clock → receipt (replay) → status → `expectedProposalVersion` → expiry and applicability → `context_form_version` → lock target shifts → lock selected employees → post-lock reads → employee department → assignment-ID collisions → target versions, policy values, fingerprints → joint revalidation → inserts.

**Department isolation (DM-8).** `assignment.department_id` is copied from the locked shift row and carries composite FKs to `shift (id, department_id)` and `employee (id, department_id)`. A cross-department assignment therefore cannot persist even if the department check before eligibility were skipped (owner decision OD-1; BR-001). A `23503` from these FKs is a defect path. Manual confirmation answers it with the fixed response for an unknown or other-department employee, concealment-equal for random and other-department UUIDs (SPEC-01-AC-274). Apply answers it like a `23P01` (section 6).

### 4. Unique keys and constraints

- `assignment` primary key (`assignmentId`) is one namespace for manual, optimization and seed rows. `UNIQUE (shift_id, employee_id)` keeps coverage a distinct count (BR-003; SPEC-01 "Scheduling").
- `optimization_job` primary key (`optimizationId`), `optimization_apply_receipt` primary key `job_id` (one application per job), and `audit_record UNIQUE (assignment_id)` (one audit row per assignment) settle concurrent duplicates.
- Rows with client-generated or server-issued identities are written with insert semantics only, never merge or upsert, so an existing ID raises `23505` instead of being overwritten (SPEC-01 NFR-10). Assignments are immutable and insert-only.
- Capacity has no database constraint. It is enforced under the shift row lock, because both writers compare a shift version under that lock (DM-7).
- `shift.version` increments by exactly 1 in each transaction that adds assignments to the shift, through exactly one mechanism chosen in slice 3 (SPEC-01 NFR-10; SPEC-01-AC-26, SPEC-01-AC-106).

### 5. Overlap guard: exclusion constraint (S2 = O1)

Assignment rows carry `shift_starts_at` and `shift_ends_at`, copied from the locked shift row. A composite FK `(shift_id, shift_starts_at, shift_ends_at)` → `shift (id, starts_at, ends_at)` with `ON UPDATE RESTRICT` and `ON DELETE RESTRICT` keeps the copy equal to the shift. The constraint is:

```sql
EXCLUDE USING gist (employee_id WITH =, tstzrange(shift_starts_at, shift_ends_at, '[)') WITH &&)
```

It needs the `btree_gist` extension, created in the first migration. This ADR records that dependency ([plan](../plans/2026-11-28-foundation-data-model.md), Decisions, ADR tasks; SPEC-01 "Overlap guard"). `'[)'` with `&&` lets touching intervals coexist (BR-006).

The constraint makes a double booking of one employee impossible at the database level, even if a writer skips the employee lock. It covers BR-006 and the double-booking part of BR-009 only. Capacity, rest, weekly limit, eligibility and scope stay in the locked joint revalidation, and the domain overlap rule stays the single source for eligibility and reason codes ([evidence](../plans/2026-11-28-foundation-data-model.evidence.md), S2; SPEC-01 "Overlap guard").

### 6. Replay before stale checks, and failure mapping

- **Manual confirmation.** The replay lookup by `assignmentId` runs after the scoped shift lookup and before the locks, and again as a fresh re-read after the locks. An exact replay (same actor, shift, employee and `expectedShiftVersion`) returns 200 with the receipt read from the assignment row, with no write and no audit. Same ID with a different intent, including an `OPTIMIZATION` or `SEED` row, returns 409 `ASSIGNMENT_ID_REUSED` with a static body (SPEC-01 "Replay identity"; SPEC-01-AC-66–SPEC-01-AC-68).
- **Apply.** The receipt is read after the job lock and before every status, version, applicability or stale check. An exact replay returns 200 with the stored receipt, even after expiry or cleanup. Another version returns 409 `PROPOSAL_VERSION_CONFLICT` (SPEC-01-AC-73, SPEC-01-AC-75).
- **Typed outcomes.** Scheduling's batch apply returns a typed outcome, `Applied(assignmentIds)` or `Stale`, and never throws a business rejection across a transactional proxy. A caught exception therefore cannot mark the shared transaction rollback-only and turn a 409 into a 500. Manual confirmation uses the same pattern (SPEC-01 "Batch outcome and failure mapping").
- **Replay before stale, also for typed `Stale` outcomes.** Before the apply boundary answers 409 `PROPOSAL_STALE`, whether from a typed `Stale` outcome or a mapped `23505`, `23P01` or `23503`, it re-reads the receipt by `job_id` in a new transaction. Caller and requested version → 200 with the stored receipt; another version → 409 `PROPOSAL_VERSION_CONFLICT`; none → 409 `PROPOSAL_STALE`. Without this, a concurrent exact replay that waited on the shift locks and then saw raised versions would answer `PROPOSAL_STALE` instead of the receipt (SPEC-01 "Batch outcome and failure mapping"; SPEC-01-AC-182).
- **Database violations.** `23505`, `23P01` and `23503` are not caught inside the transaction. They propagate unmapped to the operation's application boundary, the transaction rolls back, and only then does the boundary re-read in a new transaction. Manual confirmation re-reads by `assignmentId`: replay or `ASSIGNMENT_ID_REUSED` wins, otherwise `23505` on the pair or `23P01` answers the ineligible-candidate 409 with `OVERLAP`. An apply assignment-ID collision, found by the post-lock check or as `23505` on the `assignment` primary key, answers 409 `PROPOSAL_STALE` after the receipt re-read (DM-19). No SQLSTATE, constraint name or database message reaches the response, and the event is logged once as a locking defect (SPEC-01 "Overlap guard", "Response mapping per condition"; SPEC-01-AC-110, SPEC-01-AC-111).

### 7. Atomic insert, version, audit and receipt

In one transaction, a successful write inserts the assignment rows, increments the version of each shift with additions, appends one audit row per assignment and, for apply, inserts the receipt and its assignment list. Any failed check rolls back with no partial write ([API design](../architecture/api-design-v0.2.md) sections 4 and 10.4; BR-012).

- Audit rows are written only through the one `audit.api` append operation, with propagation MANDATORY, inside the owning manual or apply transaction. Scheduling never writes the `audit_record` table directly, and only the `audit` module references its persistence type (SPEC-01 "Audit", "Cross-module operations and transaction propagation"; SPEC-01-AC-188).
- One audit row per committed assignment (DM-5). Apply rows carry the `optimizationId`. `occurred_at`, `confirmed_at` and `applied_at` come from one clock reading (SPEC-01-AC-191, SPEC-01-AC-192).
- Scheduling flushes its inserts, version increments and audit appends before it returns `Applied`, so a constraint violation surfaces inside the call. Optimization then inserts and flushes the receipt (SPEC-01 "Batch outcome and failure mapping").

### 8. Non-transactional application boundary (DM-16)

Each write operation has two application-layer beans in its owning module: a non-transactional boundary and a transactional service. Manual confirmation has both in `scheduling`; start and apply have both in `optimization`. The boundary re-checks the role on the caller snapshot, calls the transactional service, maps SQLSTATEs only after the failed transaction has ended, and runs any re-read in a new transaction. Calls between the two beans cross the transaction proxy; a self-call would neither open nor end a transaction. The `web` controller maps only the typed outcome to a status and problem body and depends on no persistence type, repository or transaction API (SPEC-01 "Application boundary"; SPEC-01-AC-232–SPEC-01-AC-235).

### 9. Reviewed planning context guard (S1 = O3 hybrid)

At apply, under the locks and after the exact-replay check, three recorded parts are compared with current state. Any difference rejects the whole batch with 409 `PROPOSAL_STALE`:

1. Target shifts: the `version` of every department-week shift in the snapshot.
2. Policy values: minimum rest and weekly planned limit recorded at snapshot time, compared with the running configuration.
3. Selected employees (those in `changes[]`): a SHA-256 fingerprint over a versioned canonical form of the employee's assignments, qualifications, availability and absences that intersect the affected window. The window is the Berlin weeks of the proposed shifts, widened by the recorded minimum rest on both sides. The same domain function computes the fingerprint from the snapshot at generation and from the post-lock re-read at apply. A change outside the window does not reject.

Hard rules are still revalidated jointly for the batch. The recorded values are snapshot-time values, so a commit between snapshot capture and COMPLETED is also detected ([evidence](../plans/2026-11-28-foundation-data-model.evidence.md), S1; SPEC-01 "Reviewed planning context guard").

**Phantom rule.** Per-row versions do not cover set membership. P0 has no runtime writer that creates, deletes or re-times shifts or changes workforce facts, and seed migrations never touch shifts or assignments of an existing department-week (OD-3). Every writer that inserts assignments or changes a selected employee's facts holds that employee's lock. Any new writer that creates, deletes or re-times shifts, or changes guarded facts, needs a review of this ADR first ([API design](../architecture/api-design-v0.2.md) section 11; SPEC-01 "Reviewed planning context guard").

### 10. Database roles and column-level grants (DM-12, NFR-9)

Flyway runs as the schema owner. The application connects as a separate role that owns no table (SPEC-01-AC-207). Its grants follow the runtime mutability rule (SPEC-01 NFR-5) at column level:

| Grant | Tables and columns |
| --- | --- |
| `SELECT` | the tables the application reads |
| `INSERT` | the tables the application inserts into |
| `UPDATE` | `shift (version)`; `optimization_job (status, started_at, finished_at, failure_code)`; `optimization_proposal (body_purged_at)`; `employee (display_name)` only for row locking (below) |
| `DELETE` | proposal child tables only (retention cleanup) |
| none | no `UPDATE`, `DELETE` or `TRUNCATE` on `audit_record` and `assignment`; no other `UPDATE` on any Workforce or Access column, or on `shift`, `optimization_job` and `optimization_proposal` |

**Named `employee` lock column: `display_name` (accepted by the owner as an initial value, 2026-11-29; tuned by measurement in the slice that implements it).** PostgreSQL requires an `UPDATE` privilege on at least one column for `FOR NO KEY UPDATE`. `display_name` is in no key, foreign key, rule input or canonical form, and no runtime path issues that `UPDATE` (SPEC-01 NFR-9 recommendation; SPEC-01-AC-107, SPEC-01-AC-262). The grants on `shift` and `optimization_job` already cover their locks. That a single-column grant suffices for the locks, and that FK checks on insert need no `UPDATE` grant on the referenced table, are unverified until slice 3 (SPEC-01 "PostgreSQL feature scope").

### 11. Bounded lock wait, deadlocks and 503 (NFR-3, OQ-9)

- **Lock wait timeout: 2 seconds per lock request (accepted by the owner as an initial value, 2026-11-29; tuned by measurement in the slice that implements it).** Write transactions set it; the mechanism (for example `SET LOCAL lock_timeout` at the start of each write transaction) is chosen and confirmed in slice 3. Rationale: lock holders run short transactions with no external calls (NFR-2), so a legitimate wait is short. An apply issues at most three lock statements, so its worst-case lock wait stays near 6 seconds.
- **Per-iteration timeout for concurrency tests: 15 seconds (accepted by the owner as an initial value, 2026-11-29; tuned by measurement in the slice that implements it).** It must exceed the worst-case lock wait of every writer in the race (about 6 seconds for an apply at the proposed lock timeout), so a blocked writer surfaces as `55P03` or a result instead of a test hang. A hang beyond it fails the iteration (SPEC-01 NFR-1, NFR-4).
- **Mapping.** `40P01` (deadlock detected) and `55P03` (lock not available) roll the transaction back, answer 503 without database detail, persist no row and log exactly one locking-defect event with the `traceId`. The server does not retry; the client reconciles before retrying (SPEC-01 NFR-3; SPEC-01-AC-110, SPEC-01-AC-111, SPEC-01-AC-114). The 503 problem `code` is named in slice 2 (OQ-7; [ADR-0001](0001-contract-first-delivery.md) decision 5).

## Consequences

- One protocol covers every assignment writer. Manual confirmation and apply cannot deadlock with each other or with the optimization worker's inserts, provided every new writer follows the same order and lock modes (SPEC-01 NFR-1).
- Every rejection is all-or-nothing, and every successful write carries its audit and, for apply, its receipt in the same commit (BR-009, BR-012).
- Exact replays stay answerable after concurrent losses, expiry and cleanup. The cost is an extra re-read transaction on every stale or violation path.
- The exclusion constraint adds `btree_gist`, a copied interval and a composite FK. Because it masks the employee lock on the overlap case, the lock protocol's own evidence comes from the rest and weekly-limit races and from AC-014; the AC-242 failing run must also drop the constraint in a test-only migration ([evidence](../plans/2026-11-28-foundation-data-model.evidence.md), S2; SPEC-01 NFR-4).
- The hybrid guard may reject an apply after a relevant but harmless change inside an employee's window. The manager then starts a new optimization and reviews it again, with no silent substitution ([API design](../architecture/api-design-v0.2.md) section 11).
- Column-level grants make the database refuse audit and assignment rewrites even if application code regresses, at the cost of an explicit grant list per migration.
- Lock contention or a deadlock surfaces as 503 rather than a hang. Retry policy stays with the client's reconciliation flow.
- Any new writer of shifts, workforce facts, policy, users or scopes reopens this ADR (phantom rule).

## Alternatives considered

- **SERIALIZABLE with retry.** The API design names it as an alternative "with retry complexity" ([API design](../architecture/api-design-v0.2.md) section 4). Serialization failures would need a server-side retry loop around writes that also append audit and receipts, and replay identity would have to survive retries. It gives no deterministic lock order to test and still needs explicit capacity and joint revalidation. Rejected in favor of explicit locks and READ COMMITTED.
- **Version-only (optimistic) control.** `expectedShiftVersion` alone does not prevent the same employee being booked on two different shifts, and neither version protects all invariants alone ([API design](../architecture/api-design-v0.2.md) sections 4 and 11). Versions stay as intent checks; the locks protect cross-shift invariants (DM-7).
- **`FOR UPDATE` on shift and employee rows.** It conflicts with the implicit `FOR KEY SHARE` of FK inserts taken in an uncontrolled order, for example by the worker saving a proposal, and can deadlock with manual confirmation and apply (review round 1 F2; OD-2; SPEC-01 DM-14).
- **No exclusion constraint (lock protocol only, S2 O0).** Sound if every writer honors the employee lock, but a writer that skips the lock could persist a double booking unnoticed. Also considered: the PostgreSQL 18 `WITHOUT OVERLAPS` temporal key (same guarantee, more moving parts) and a trigger (rejected: no concurrency protection under READ COMMITTED) ([evidence](../plans/2026-11-28-foundation-data-model.evidence.md), S2).
- **Other reviewed-context guards (S1).** O0 nothing (a stale apply passes, contradicting OPT-BR-02); O1 a per-employee revision (false 409s after irrelevant assignments, and every writer must bump it); O2 one context fingerprint (precise but opaque, duplicates shift versions) ([evidence](../plans/2026-11-28-foundation-data-model.evidence.md), S1).
- **A Scheduling-owned employee lock table** instead of locking the `employee` row through `workforce.api` (SPEC-01 DM-3, OQ-8; closed by the owner in favor of DM-3).

## Verification

Evidence mode: `api-live` (Spring Boot on Testcontainers PostgreSQL migrated by Flyway). Concurrency, replay, audit atomicity and authorization claims need it ([SDD profile](../sdd-profile.md), Evidence modes). This ADR provides `static` design evidence only, and no AC verdict changes.

Owed checks:

| AC | Owed check | SPEC-01 criteria (examples) | Owner slice |
| --- | --- | --- | --- |
| AC-014 | `api-live` concurrent: last-slot race | SPEC-01-AC-121, SPEC-01-AC-132, SPEC-01-AC-133 | manual workflow |
| AC-015 | `api-live` concurrent: rest, weekly limit and overlap races, including manual vs apply | SPEC-01-AC-134–SPEC-01-AC-136, SPEC-01-AC-139, SPEC-01-AC-242 | manual workflow |
| AC-016 | `api-live`: exact replay, ID reuse, concurrent duplicates | SPEC-01-AC-66–SPEC-01-AC-68, SPEC-01-AC-178, SPEC-01-AC-179 | manual workflow |
| AC-017 | `api-live`: reconcile by GET, replay after restart | SPEC-01-AC-71, SPEC-01-AC-72, SPEC-01-AC-185 | manual workflow |
| AC-021 | `api-live`: audit row in the write transaction, no PII | SPEC-01-AC-78, SPEC-01-AC-80, SPEC-01-AC-189, SPEC-01-AC-190 | manual workflow |
| OPT-AC-05 | `api-live` concurrent: stale target shift, selected employee inside and outside the window, competing proposals, joint batch revalidation | SPEC-01-AC-141–SPEC-01-AC-151, SPEC-01-AC-227, SPEC-01-AC-231 | Timefold slice |
| OPT-AC-06 | `api-live` concurrent: exact apply replay, concurrent apply, replay before stale, one batch and audit | SPEC-01-AC-73, SPEC-01-AC-79, SPEC-01-AC-180–SPEC-01-AC-182 | Timefold slice |

Also owed in slice 3 (Flyway on the pinned image): `btree_gist` present and the `tstzrange` exclusion expression accepted; the lock clause Hibernate emits; lock order under a sort plan; column-level grants sufficient for the locks (SPEC-01-AC-206, SPEC-01-AC-259–SPEC-01-AC-262); the live `55P03` and `40P01` probes (SPEC-01-AC-110, SPEC-01-AC-114) at the accepted lock timeout.

**Failing-run rule (NFR-4).** Each concurrency criterion runs 20 iterations with fresh data, workers released together at a barrier and outcomes collected with the per-iteration timeout. Each criterion has one switch set of the test-only `WritePathFaultInjection` seam that removes its protecting mechanism, and the evidence file records the failing outcome of that run before the passing run counts. Where another mechanism masks the removed one, the failing run removes it too, as for AC-242 with the exclusion constraint (SPEC-01 NFR-4; [hrm-postgres](../../.claude/skills/hrm-postgres/SKILL.md), "Tests on real PostgreSQL").

Until these checks run, the ACs above keep their current verdicts in [the acceptance map](../plans/ac-map.md).
