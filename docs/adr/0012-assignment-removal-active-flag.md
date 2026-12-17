# 0012. Assignment removal by active-flag columns with partial uniqueness and overlap guards

Status: Accepted (owner, 2026-12-15); Amended 2026-12-15 by the addendum at the end (migration number, active view, CR-008 column deferred) · Date: 2026-12-14 · Deciders: owner (option A chosen 2026-12-14; accepted 2026-12-15)
Requirements: CR-006, CR-008 (draft), FR-008, BR-013 (with BR-003, BR-006, BR-007, BR-009, BR-010, BR-012), AC-023–AC-029, OPT-BR-02 · Sources: [business rules v0.2.4](../product/v0.2.4/business-rules-v0.2.4.md) (BR-013 and the active-assignment interpretation), [feature specification v0.2.4](../product/v0.2.4/feature-specification-v0.2.4.md), [CR-006](../product/change-requests.md), [API design v0.2](../architecture/api-design-v0.2.md) section 11, [ADR-0002](0002-transactional-scheduling-consistency.md), [ADR-0003](0003-async-optimization.md), [SPEC-01 Data Model](../../specs/2026-11-28-data-model.md), migrations `V001`–`V003` under `services/core-api/src/main/resources/db/migration/`, [intake brief](../plans/2026-12-14-assignment-removal.brief.md)

**Conditional on CR-008.** [CR-008](../product/change-requests.md) (draft, decision pending) makes the reason category optional by default and required per department by setting. Every optional-reason part of this ADR (nullable `removal_reason`, nullable audit `reason_category`, `department.removal_reason_required`, server enforcement of the required mode) is conditional on CR-008 being approved as snapshot v0.2.5. Until then v0.2.4 BR-013 (exactly one reason category, required) stays in force, and if CR-008 is rejected these parts revert to a required, NOT NULL reason with no department setting.

Nothing in this ADR is implemented. No migration `V004`, entity, endpoint or test for removal exists. Statements about PostgreSQL behavior (partial exclusion constraints, trigger semantics, column-scoped `UPDATE` grants) are documentation knowledge until the slice that implements removal runs them on the pinned PostgreSQL image.

## Context

- BR-013 (approved in v0.2.4) lets a `STAFFING_MANAGER` remove one active confirmed assignment from a future shift, with exactly one of three reason categories, an explicit confirmation, a recheck of shift version, assignment state and authorization in the same transaction as the removal and its audit, and invalidation of optimization proposals built from the earlier state. A removed assignment no longer counts for coverage, overlap, rest or planned hours; its immutable history is preserved, and "the persistence mechanism belongs in the technical specification and ADR" (business rules v0.2.4, active-assignment interpretation). AC-027 requires that the same employee can be assigned again to the same shift after removal.
- The current schema blocks that. `assignment` is insert-only: the runtime role has `SELECT, INSERT` and no `UPDATE` or `DELETE` on it (`V003`, grants). `V001` declares `UNIQUE (shift_id, employee_id)` and `EXCLUDE USING gist (employee_id WITH =, tstzrange(shift_starts_at, shift_ends_at, '[)') WITH &&)` on every row, so a removed row would keep blocking a re-assignment and any overlapping assignment. `audit_record` has `assignment_id uuid NOT NULL UNIQUE` (one audit row per assignment), an `action` CHECK limited to `ASSIGNMENT_CONFIRMED` and `PROPOSAL_ASSIGNMENT_APPLIED`, an `outcome` CHECK of `'SUCCEEDED'` only, and a CHECK tying `optimization_id` to the action (`V002`).
- Accepted ADR-0002 records these properties as decisions: section 4 ("Assignments are immutable and insert-only"; one audit row per assignment), section 5 (the exclusion constraint, which no production migration or Flyway callback alters, SPEC-01-AC-375), section 10 (grant allow-list: no `UPDATE`, `DELETE` or `TRUNCATE` on `audit_record` and `assignment`). SPEC-01 NFR-10 and the "Assignment rows are immutable and insert-only. There is no status, no undo and no update path" statement carry the same rule. CR-006 names this conflict as the technical refinement it leaves open.
- Removal must follow the existing write discipline: lock order shift then employee with `FOR NO KEY UPDATE`, joint revalidation, version increment, audit in the same transaction (ADR-0002 sections 2, 3, 7). A successful removal must make every optimization proposal built from the earlier state stale (AC-028). ADR-0002 section 9 gives the mechanism: the proposal records target shift versions and per-employee fingerprints over assignments, and a changed version rejects the apply with `PROPOSAL_STALE` ([ADR-0003](0003-async-optimization.md) records the proposal side).
- The owner decided option A on 2026-12-14 among the alternatives below.

## Decision

Removal is recorded on the assignment row itself, as a one-way, column-scoped exception to insert-only. The assignment row is never deleted and keeps its identity.

### 1. Columns on `assignment`

Add three nullable columns:

- `removed_at timestamptz`
- `removed_by_user_id uuid REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT`, with an index (as `assignment_actor_idx` does for `confirmed_by_user_id`, `V001`)
- `removal_reason text`, which stays NULL when no category is given (CR-008)

One CHECK requires `removed_at` and `removed_by_user_id` to be set together or both NULL, `removal_reason` to be NULL when `removed_at` is NULL, and `removal_reason` to be NULL or one of `'UNAVAILABLE'`, `'MISTAKEN_ASSIGNMENT'`, `'OTHER'`. An active assignment is a row with `removed_at IS NULL`. The three categories are the approved BR-013 values (unavailable, mistaken assignment, other); the code spellings above are the technical names proposed here and the spec and contract confirm them.

Add one column on `department` in the same `V004`: `removal_reason_required boolean NOT NULL DEFAULT false`. It is data set by seed or migration; there is no administrator screen or role in this slice, and the application does not audit changes to it. `hrm_runtime` keeps `SELECT` only on `department` (`V003` grants `SELECT` on `department`; no `UPDATE` is added), so the application cannot change the setting. The departments read of the contract exposes it so the client can show the choice as required or optional.

### 2. Partial uniqueness and overlap guards, in forward migration `V004`

- Replace `UNIQUE (shift_id, employee_id)` with a partial unique index on `(shift_id, employee_id) WHERE removed_at IS NULL` (partial uniqueness is an index, not a table constraint).
- Replace the exclusion constraint with the same expression plus `WHERE (removed_at IS NULL)`.
- In one transaction, `V004` creates the new guards first and drops the old ones after, so no committed state exists without a guard. The names of the old unnamed constraints are looked up in `pg_constraint` and are not assumed.
- `V001`–`V003` are applied migrations and are never edited ([intake brief](../plans/2026-12-14-assignment-removal.brief.md) step 3). The production artifact still contains no migration that drops the overlap guard without replacing it (see "Amends" below for the wording change).

### 3. Runtime grants and triggers

- `hrm_runtime` gets `UPDATE (removed_at, removed_by_user_id, removal_reason)` on `assignment` and no other `UPDATE` on that table. `SELECT` and `INSERT` stay as in `V003`; `DELETE` and `TRUNCATE` stay ungranted.
- A `BEFORE UPDATE` trigger on `assignment` accepts only a change in which the three removal columns go from all NULL to all set and every other column is unchanged. Any other change, including editing a removed row, raises an error. Removal is therefore one-way and cannot be undone through the database.
- A `BEFORE DELETE` trigger on `assignment` always raises. The runtime role cannot delete anyway; the trigger also stops the schema owner's accidental `DELETE` (it does not stop `TRUNCATE` or a trigger drop by the owner, which remain operator actions outside the application).
- Defense in depth: the grant limits what the application can write, the trigger limits what any role can change on the row. The effective-privilege catalog test of ADR-0002 section 10 (SPEC-01-AC-327–SPEC-01-AC-330) is updated to the new allow-list.

### 4. `audit_record`

- Add the action `ASSIGNMENT_REMOVED` to the `action` CHECK.
- Replace `UNIQUE (assignment_id)` with `UNIQUE (assignment_id, action)`: an assignment may have one confirmation row (`ASSIGNMENT_CONFIRMED` or `PROPOSAL_ASSIGNMENT_APPLIED`) and one removal row, and no duplicate of either.
- Record the reason category with the removal audit as a nullable `reason_category` (NULL when no category was given; where exactly it is stored is open question 2). It is NULL for every confirmation action, and a CHECK allows only the three category values when set.
- Keep the `outcome` CHECK and the `optimization_id` CHECK exhaustive: the action/`optimization_id` CHECK gets a third branch (`ASSIGNMENT_REMOVED` with `optimization_id IS NULL`), so no action value is left unconstrained. The audit insert-only rule and the `SELECT (id)`-only grant on `audit_record` stay unchanged (`V003`).

### 5. Locking, revalidation and proposal staleness

- Removal takes the ADR-0002 lock order: the shift row `FOR NO KEY UPDATE`, then the employee row `FOR NO KEY UPDATE` through `workforce.api`. It takes no job lock, because no Optimization writer is involved (ADR-0002 section 2: manual writes never lock a job row).
- After the locks it re-reads fresh state and revalidates jointly (ADR-0002 section 3): authorization on the caller snapshot, the assignment is active, the shift version equals the expected one, the shift start is strictly in the future by server time (BR-013), and, when the shift's department has `removal_reason_required = true`, the request carries a reason category (otherwise the server rejects it as a validation failure; the exact error code belongs to the spec and contract). The setting is read in the same transaction, after the locks. With the setting false, a missing category is accepted and stored as NULL. The replay and failure mapping of ADR-0002 sections 6 and 8 apply; the exact replay semantics are open question 1.
- In the same transaction it sets the three removal columns, increments `shift.version` by 1 and appends the audit row. The version increment is what makes optimization proposals stale (AC-028): a proposal records the version of every target shift, and apply compares it under the locks (ADR-0002 section 9, part 1). Reviewing a proposal before apply uses the same recorded versions ([ADR-0003](0003-async-optimization.md)); the spec states how the review path surfaces staleness.
- The `shift.version` grant (`UPDATE (version)`, `V003`) already exists.

### 6. Active-only reads

Every count and rule input over assignments reads active rows only: coverage and staffing gap (BR-003), eligibility, overlap (BR-006), rest and weekly planned hours (BR-007, BR-010), the candidate list, the Assigned tab, the optimization snapshot, and the reviewed-planning-context fingerprint (ADR-0002 section 9, part 3). One mechanism carries this: an `active_assignment` view over `assignment WHERE removed_at IS NULL`, or a single repository entry point that applies the predicate. The slice picks one; the choice is recorded in the spec. Each of BR-003, BR-006, BR-007 and BR-010 gets one test that includes a removed row for the same shift or employee and asserts it is ignored (AC-027). The same Scheduling domain functions keep serving candidate listing, manual confirmation, generation and apply (ADR-0002 section 3).

### 7. One assignment-ID namespace

The assignment-ID collision check (apply post-lock check and the `23505` on the primary key, ADR-0002 section 6) covers all rows, active and removed. A removed assignment's ID is never reusable. Re-assigning the same employee to the same shift creates a new row with a new ID.

### Amends

This ADR amends the accepted ADR-0002 in these places only. It does not rewrite ADR-0002; accepting this ADR carries the amendments, and ADR-0002 gets a pointer line then.

| ADR-0002 / SPEC-01 location | Current statement | Change |
| --- | --- | --- |
| ADR-0002 section 4 | Assignments are immutable and insert-only; `UNIQUE (shift_id, employee_id)`; `audit_record UNIQUE (assignment_id)` | Narrow exception: one-way `UPDATE` of three removal columns; uniqueness is partial over active rows; audit uniqueness is `(assignment_id, action)` |
| ADR-0002 section 5; SPEC-01-AC-375 | The exclusion constraint is created once; no production migration or callback drops or alters it | `V004` replaces it by a partial constraint with the same expression, new before old, in one transaction. The AC-375 intent (no unguarded window, no test-only drop in production) is kept; its wording is revised |
| SPEC-01 NFR-10 | Insert-only persistence; assignments immutable | Assignments are insert-only except the column-scoped removal `UPDATE` |
| ADR-0002 section 10; SPEC-01 NFR-9 allow-list | No `UPDATE` on `assignment` | `UPDATE (removed_at, removed_by_user_id, removal_reason)` on `assignment` |

The exception is deliberately narrow: three columns, one direction, enforced by the grant and the trigger, with no delete path. The test-only `afterMigrate` drop of the exclusion constraint used by the AC-242 failing run (ADR-0002 Verification) must be repointed at the partial constraint.

**Owed follow-up:** a SPEC-01 revision that carries these amendments (NFR-9, NFR-10, the assignment, audit and overlap-guard sections, the department column `removal_reason_required` (CR-008), AC-375, and the grant and catalog-test criteria). Until it lands, SPEC-01 and this ADR disagree and this ADR governs the removal slice once accepted.

## Why a reason category exists, why it is optional by default and configurable per department

Approved v0.2.4 BR-013 requires exactly one reason category on every removal. [CR-008](../product/change-requests.md) (draft; decision pending with the product owner) proposes to make it optional by default and required per department by the setting `department.removal_reason_required`. This section records the rationale for CR-008; it is conditional on CR-008 being approved (see the note at the top).

**Why a category exists.**

- Accountability and audit of a roster change after confirmation. A confirmed assignment is a commitment to the person and to coverage. Taking it back changes that commitment, so the system records who did it and when in the same transaction, and the category when one is given (BR-012, BR-013).
- Later review of why coverage changed. Where a department records categories, a reviewer looking at a shift with a gap can tell sick leave from a swap from a mistaken choice. That the recorded reasons improve staffing efficiency is a hypothesis: no evidence for it was found in the research of 2026-12-14. A department that turns the setting on is a pilot to measure, not a proven benefit.
- Categorical values only, in both modes. The three categories are an enumerated CHECK, and there is no free-text field. This keeps the data explainable, countable and testable.

**Why optional by default.**

- No German rule found. Research on 2026-12-14 found no rule that requires a recorded reason for a Dienstplan change. Confidence is medium; absence of a finding is not proof.
- Market practice. Most vendors make reason capture configurable or absent: the Quinyx audit log has who, when and action only; UKG unassign has no reason step; Parim has an administrator toggle "explanation required on cancellation" for published shifts; Dayforce reason codes tie to premium pay. These points rest on vendor documentation read in that research, are not a feature-by-feature audit, and the Quinyx, UKG and Dayforce points are unverified against current product versions.
- Data protection. A mandatory field on a person's work is personal data, and its necessity under §26 BDSG is stronger when something consumes it. An optional default collects nothing that no one uses.
- Works council. A mandatory reason is behaviour data, so BetrVG §87 Abs. 1 Nr. 6 (technical devices that can monitor behaviour or performance) applies. The scope follows the Betrieb and the system; a Gesamtbetriebsrat is competent under §50. A department-level pilot needs an agreement. Confidence is medium; secondary sources, not a legal opinion and not checked against a specific works agreement.

**Why configurable per department.** The owner wants one department or clinic to be able to record reasons as a pilot while the others do not. Departments are the only unit that exists (there is no clinic or site entity), so the setting is a department column, `removal_reason_required boolean NOT NULL DEFAULT false`. The server enforces the required mode, because the client only mirrors the setting for display (the departments read exposes it). A clinic or site setting is out of scope.

**Data protection in both modes.** A categorical value stops free text from carrying health data. A sickness entry on a roster would put a health datum in the system, a special category under DSGVO Art. 9, with the employment-context basis in §26 BDSG. Research on 2026-12-14 found practitioner and state data-protection-authority sources stating that recording sickness on a roster violates data protection. Confidence is medium; these are secondary sources and the claim is not a legal opinion. This is why the approved rule says "do not collect medical details", why there is no free text in either mode, and why `UNAVAILABLE` is the only category near the topic. It is a reason for no free text, not a finding that the three categories are safe in every setting.

**What is not verified, and real use.** German practice of recording a reason for roster changes is not verified against a specific standard or works agreement (CR-006 research note). Real use of a required mode, and of recording who removed whom, would need a Betriebsvereinbarung (works agreement; BetrVG §87 Abs. 1 Nr. 2 and 3 on working-time arrangement and Nr. 6 on technical monitoring) before it is switched on in any department. This is a demo note only and not a baseline change; all data in this project is synthetic.

## Consequences

- Positive: removed assignments keep their ID, row, confirmation facts and audit history in one place; re-assignment and overlap rules see only active rows; the database still refuses any other rewrite of an assignment, and still refuses `DELETE`.
- The runtime role gains its first `UPDATE` on `assignment`. The "no update path" property now rests on the grant plus the trigger, and both need tests.
- Every reader of `assignment` must apply the active predicate. A missed read is a silent correctness bug (a removed assignment counted as coverage or as an overlap). The single view or entry point, one test per BR, and a static check that no other query reads `assignment` directly keep this bounded. The fingerprint changes meaning: it covers active assignments only, so a removal alters the fingerprint of the employee (open question 3 concerns its form version).
- Partial indexes serve only queries that include the `removed_at IS NULL` predicate. The planner needs the predicate stated, and the view guarantees it.
- A `23505` on the pair and a `23P01` now come from partial guards, and a removed row never raises them. The SQLSTATE mapping of ADR-0002 section 6 is unchanged.
- Audit uniqueness weakens from one row per assignment to one row per assignment and action. Duplicate removals are still impossible (`UNIQUE (assignment_id, action)`), and replay semantics decide what a repeated removal request returns.
- The AC-242 failing-run mechanism and the effective-privilege catalog test change.
- Reversibility: the removal columns, partial guards and triggers can be dropped, and the original full guards restored, only while no removed row exists. Once a removal is committed, restoring `UNIQUE (shift_id, employee_id)` can fail on a re-assigned pair, and dropping the columns would lose history, so rollback after the first removal is a data migration decision, not a revert.
- Optimization proposals prepared before a removal become stale through the existing version mechanism. No new Optimization write path is added.

## Open questions

Decided by the owner on 2026-12-14 and recorded in SPEC-06 (revision 1):

1. **Replay of confirm for an already removed assignment: closed.** 200 with the original receipt; `getAssignment` also answers 200 with `removedAt` (SPEC-06 R1). ADR-0002 section 6 and SPEC-01-AC-66–SPEC-01-AC-68 are updated in the SPEC-01 revision.
2. **Where the reason category is stored: closed.** A nullable `reason_category` column on `audit_record` for the `ASSIGNMENT_REMOVED` row, with the same value on `assignment.removal_reason` (SPEC-06 OQ-2, recommended answer, not objected to).
3. **Fingerprint form version: closed.** No bump; `context_form_version` stays 1. The canonical form hashes the rows it is given, so an active-only read changes the fingerprint (SPEC-06 R7, confirmed by the owner). Timefold's snapshot read and the apply re-read use the same active-only entry point.

## Alternatives considered

- **A (chosen): active-flag columns on `assignment`.** Described above. Keeps one row per assignment, frees uniqueness and overlap by predicate, costs one narrow exception to insert-only.
- **B: a separate insert-only removal table.** It keeps `assignment` insert-only, but the removed row would still occupy `UNIQUE (shift_id, employee_id)` and the exclusion constraint, which cannot see another table. Freeing them needs a flag or a delete on `assignment` anyway. Rejected: it cannot free the guards alone.
- **C: move the row to a history table.** It frees the guards, but needs `DELETE` on `assignment` (not granted) and the RESTRICT foreign keys from `apply_receipt_assignment` and `audit_record` to `assignment` (`V002`) block deletion of referenced rows. Rejected: it widens privileges the most and conflicts with the FKs.
- **E: keep `assignment` insert-only and add a slot table with the guards.** Active slots live in a second table that carries the unique and exclusion constraints; removal deletes or ends the slot. It preserves ADR-0002 section 4 literally but adds a second source of truth and a dual write per assignment. Held as the fallback if the owner rejects relaxing insert-only.
- **D: do nothing.** BR-013 and AC-023–AC-029 could not be delivered; a removed row would keep blocking re-assignment (AC-027). Rejected by the approved baseline.

## Verification

Evidence mode: `api-live` (Spring Boot on Testcontainers PostgreSQL migrated by Flyway) for every claim about constraints, triggers, grants, locking and atomicity ([SDD profile](../sdd-profile.md), Evidence modes). This ADR provides `static` design evidence only, and no AC verdict changes.

Owed checks, assigned by the removal slice plan:

| AC | Owed check |
| --- | --- |
| AC-024, AC-027 | `V004` applies on a database already holding `V001`–`V003` data; old guards are replaced with no unguarded state; the same employee is re-assigned to the same shift after removal; an overlapping assignment is accepted over a removed row and rejected over an active one |
| AC-025, AC-027 | Effective-privilege catalog test with the new allow-list; `42501` on `UPDATE` of any other `assignment` column and on `DELETE`; the `BEFORE UPDATE` trigger rejects un-removal, editing a removed row and a partial set of removal columns; the `BEFORE DELETE` trigger raises for the owner role |
| AC-026, AC-029 | Concurrent PostgreSQL tests: removal vs removal, removal vs confirm, removal vs apply, stale shift version; lock order, `shift.version` +1, one audit row; failing run recorded before the passing run (ADR-0002 failing-run rule) |
| AC-024, AC-027 | One test per BR-003, BR-006, BR-007, BR-010 with a removed row present; a static check that no query reads `assignment` outside the view or the single repository entry point |
| AC-028 | A proposal prepared before a removal answers `PROPOSAL_STALE` at apply; owed to the Timefold slice, partial until Optimization exists |
| AC-024 | Audit row `ASSIGNMENT_REMOVED` with actor, target, timestamp, outcome and reason category (NULL when none given, only under CR-008) in the removal transaction; `UNIQUE (assignment_id, action)` rejects a second removal row |
| AC-023, AC-024 (CR-008) | Owed only if CR-008 is approved: with `removal_reason_required = true` the server rejects a removal without a category and writes nothing; with false the removal succeeds with NULL reason and NULL audit category; the CHECK rejects a category outside the three values and a partial set of removal columns; `hrm_runtime` has no `UPDATE` on `department` |

The AC-242 failing run drops the partial exclusion constraint through its test-only `afterMigrate` callback, as ADR-0002 Verification describes for the full constraint.

## Addendum 2026-12-15 (owner approved with the slice plan `docs/plans/2026-12-14-assignment-removal.md`, decisions D2, D3 and D4)

Decisions taken while planning the implementation. The text above is unchanged; where it differs, this addendum governs.

1. **Migration file name.** The migration is `V007__assignment_removal.sql` in `db/migration/`, not `V004`. `V004` to `V006` are already used by the demo seed in `db/seed/` (`V004__synthetic_demo_week.sql`, `V005__synthetic_icu_demo_state.sql`, `V006__synthetic_cardiology_and_next_week.sql`), and the demo profile and the integration tests load both locations together, so a second version 4 would fail Flyway. Everywhere above, "`V004`" means this migration.
2. **Active-only reads (section 6).** The mechanism is the view `active_assignment` (`SELECT * FROM assignment WHERE removed_at IS NULL`, `security_invoker = true`, `SELECT` granted to `hrm_runtime`). The only direct uses of the `assignment` table by application code are the by-ID lookup (replay and the post-lock ID check, which must see removed rows, section 7), the insert of a confirmation and the removal `UPDATE`, all in `AssignmentStore`. A static check lists exactly these (SPEC-06-AC-45).
3. **CR-008 column deferred (sections 1 and 5).** The department column `removal_reason_required` is not created in this slice. The owner decided on 2026-12-15 that whether the reason is required is to be configured in a place of its own, for all departments or for individual ones, and that the mechanism is rethought later. Until then the reason is required at the application level for every department (v0.2.4 BR-013), while `removal_reason` and the audit `reason_category` stay nullable in the database and `reasonCategory` stays optional in the request schema, so the later change is additive. The paragraph "Conditional on CR-008" stays valid.
4. **Trigger errors.** The update and delete guards raise SQLSTATE `23000` (`integrity_constraint_violation`).
