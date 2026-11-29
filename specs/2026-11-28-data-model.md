# Spec: Data Model

Spec ID: SPEC-01 · Status: approved (owner, 2026-11-28, revision 3.1; revision 3.2 and 3.3 changes approved 2026-11-29; revision 3.4 changes approved 2026-11-29) · Supersedes: none
Covers approved IDs: BR-001–BR-012, OPT-BR-01, OPT-BR-02, OPT-FR-01–OPT-FR-03, AC-003, AC-007, AC-013–AC-019, AC-021, OPT-AC-01, OPT-AC-02, OPT-AC-03, OPT-AC-05, OPT-AC-06

Revision 3.4 (2026-11-29, owner-approved change after approval; [extra delta review](../docs/plans/2026-11-28-foundation-data-model.review-extra.md) WARNINGs E1–E13 and SUGGESTIONs S-1–S-18, owner decisions OD-11–OD-14; OD-8 from ADR-0003 section 9). Mapping: E1 effective-privilege catalog test, role attributes, memberships, schema and sequence privileges, `PUBLIC` negative run (AC-327–AC-330 replace AC-320; NFR-9, DM-12). E2 DM-22 extended to reads, the HTTP security layer and the login user lookup (AC-331–AC-336 replace AC-318 and AC-319; DM-22, "Batch outcome and failure mapping", Check order). E3 other database errors and uncaught exceptions outside HTTP, process output capture (AC-337–AC-343; AC-344 replaces AC-325; lifecycle item 9, DM-24, NFR-8). E4 concealment in every job state (AC-345). E5 login CSRF and cookie-less headers (AC-346–AC-350; Check order). E6 read step before the permit (AC-351 replaces AC-60; lifecycle item 2, Check order Start row). E7 OD-8 startup ordering (AC-352–AC-354; lifecycle item 10, restart lock-matrix row, DM-23; OQ-11 stays open for lock waits). E8 per OD-14 permit count derived only, E9 retention period and cleanup interval validated (AC-355–AC-357 replace AC-310 and AC-311; Optimization properties, DM-20). E10 and E11: SPEC-01 names no owner slice, so only the AC-322 list changes, through S-1. E12 failing runs of AC-298 and AC-307 no longer masked (AC-358 replaces AC-298; NFR-4 intro and AC-307 row, pause point `PAUSE_WRITER_BEFORE_UPDATE`). E13 a skipped job is changed only if still due (AC-359 and AC-360 replace AC-316). S-1 `no-store` on every API response, no `ETag` (AC-361–AC-363 replace AC-322 and AC-323). S-2 transitive type closure, `String` allow-list, snapshot statements (AC-364–AC-366 replace AC-324). S-4 separate transactions and a `NOWAIT` proof (AC-367 and AC-368 replace AC-301). S-6 per OD-13 `worker.hung` means "execution timeout reached with no worker status write" (AC-369 replaces AC-303; AC-370, AC-382; lifecycle items 6 and 9). S-7 queue-timeout rule is a lower bound (Optimization properties, text only). S-8 fixed-delay triggers and a scheduler pool of at least 3 threads (AC-371, DM-26). S-9 added to OQ-7, not decided. S-10 lock wait timeout properties type in `shared` (AC-372, AC-373, DM-25, NFR-3). S-11 start insert and runtime transactions in the lock-timeout probe (AC-374 replaces AC-312). S-12 test-only `afterMigrate` callback (AC-375–AC-377 replace AC-295 and AC-296; Evidence probes, NFR-4 AC-242 row). S-15 deadlock check timing (AC-378; NFR-1, NFR-3, Live 40P01 probe). S-16 `SKIP LOCKED` for every scheduled writer (AC-379 replaces AC-314; AC-380; lifecycle item 8, DM-21). S-17 worker RUNNING → FAILED added (AC-381 and AC-382 replace AC-315). S-18 named key column of the audit insert (NFR-9, text only). Documentation-only facts behind E1, E2, E3, E7, S-1, S-8, S-15 and S-18 are in the unverified list. S-3, S-5, S-13 and S-14 are ADR-only and not applied here. New criteria AC-327–AC-382; AC-60, AC-295, AC-296, AC-298, AC-301, AC-303, AC-310–AC-312, AC-314–AC-316, AC-318–AC-320 and AC-322–AC-325 struck. OQ-7 and OQ-11 extended.

Revision 3.3 (2026-11-29, owner-approved change after approval; [W4 fix list](../docs/plans/2026-11-28-foundation-data-model.review-w4.md) items 1–12, owner decisions OD-5–OD-7): `employee.lock_anchor` replaces `display_name` as the lock-grant column (OD-5); `worker.hung` event and hung-worker consequence (OD-6); execution-timeout writer interval 30 s, AC-297 bound and its race with the worker (OD-7, D2); executor core size = maximum size (D4); validated Optimization properties type (A6); per-attempt lock timeout, `deadlock_timeout` assertion and lock-wait handling outside HTTP (D1); 500 catch-all for unmapped SQLSTATEs (S3); catalog grant test with an exact allow-list (S2); `Cache-Control: no-store` (S5); display-name-free snapshot types and worker log minimization (S4); stale references fixed (verifier X1–X4); start-overload 503 in OQ-7 (A2). New criteria AC-299–AC-326; AC-111, AC-262 and AC-297 struck. New OQ-11.

Revision 3.2 (2026-11-29, owner-approved change after approval): execution-timeout writer for a hung worker (lifecycle item 6, lock matrix row, AC-297, AC-298); initial numbers accepted in ADR-0002 and ADR-0003.

Revision 3.1 (2026-11-28): review round 3 findings applied by the main session (AC-292–AC-296; AC-222 and AC-239 struck).

Revision 2 (2026-11-28): review round 1 applied ([fix list](../docs/plans/2026-11-28-foundation-data-model.review-round1.md): owner decisions OD-1–OD-4, fixes F1–F24, suggestions 1–27). New criteria started at SPEC-01-AC-94.

Revision 3 (2026-11-28): review round 2 applied ([fix list](../docs/plans/2026-11-28-foundation-data-model.review-round2.md): WARNINGs W1–W5, suggestions 1–29; OD-4 still holds). New criteria are SPEC-01-AC-222 to SPEC-01-AC-291. "Round 2 W*n*" and "round 2 suggestion *n*" below refer to that fix list.

Criterion IDs are stable. A changed criterion is struck through and names its replacement.

Plan step: S3 of [foundation slice 1](../docs/plans/2026-11-28-foundation-data-model.md). Owner decisions applied: plan D3–D7; W1 S1 = O3 hybrid guard and S2 = O1 exclusion constraint ([evidence, "W1 decisions"](../docs/plans/2026-11-28-foundation-data-model.evidence.md)); review round 1 OD-1 (department guard as a criterion and in the schema), OD-2 (`FOR NO KEY UPDATE`), OD-3 (separate demo database, strict seed rule), OD-4 (apply all suggestions). This document's evidence is `static` (document review). Each `verify:` mode below names the check that later slices owe. Nothing in this spec has been implemented, migrated or tested. All data is synthetic.

## Context and covered requirements

This spec fixes the persistence boundary for the approved v0.2 baseline. It refines the following rows technically and does not reword them (sources: [business rules](../docs/product/v0.2/business-rules-v0.2.md), [feature specification](../docs/product/v0.2/feature-specification-v0.2.md), [product scope](../docs/product/v0.2/product-scope-v0.2.md), [API design v0.2](../docs/architecture/api-design-v0.2.md) sections 2–5, 10.2–10.5 and 11).

| Approved ID | What this spec decides for it |
| --- | --- |
| BR-001, AC-018 | Department scope and role tables; `assignment.department_id` with composite FKs (OD-1); department check before eligibility; owner-scoped jobs; check order (CSRF before authentication on mutating requests); scoped queries with a typed `PermittedDepartments` value; concealment-equal responses; one caller snapshot read from Access per request; column-level database grants |
| BR-002, AC-003 | Shift columns, `NOT NULL` + `CHECK` on interval and headcount; minute alignment (OQ-5) |
| BR-003 | Coverage as the assignment row count; `UNIQUE (shift_id, employee_id)`; capacity under the shift lock |
| BR-004, BR-005 | Qualification validity (merged rows), availability and absence storage |
| BR-006, AC-007, AC-015 | Copied interval, composite FK and exclusion constraint (S2 = O1); employee lock `FOR NO KEY UPDATE` |
| BR-007, BR-010, AC-019 | Instants, half-open intervals, Berlin week conversion, policy values (D6), live DST and week-boundary evidence |
| BR-008 | Roles (D3), assignment source, no automatic writes, insert-only assignments |
| BR-009, AC-013, AC-014, AC-016, AC-017 | Shift `version`, lock-coverage matrix and lock modes, post-lock reads, replay identity and receipts, insert-only persistence |
| BR-011 | No exclusion details stored; no `reasonCodes` for another department's employee; overlap violation mapped to the stable reason code; log minimization |
| BR-012, AC-021 | Audit table, `audit.api` append inside the write transaction, server trace ID, runtime role without update or delete |
| OPT-FR-01–03, OPT-AC-01, OPT-AC-02, OPT-AC-03 | Job, proposal and receipt tables; executor permit as the only bound, and queue timeout; status transitions; restart marking and startup ordering (OD-8); database errors outside HTTP; applicability; generation-time revalidation; one UUID comparator for stored ordinals |
| OPT-BR-01, OPT-BR-02, OPT-AC-05, OPT-AC-06 | Reviewed planning context guard (S1 = O3) compared with snapshot-time values, joint revalidation, apply replay before rejection, retention |

No new user story, rule or acceptance criterion is introduced. Where an approved source leaves a choice open, the choice is listed under [Open questions](#open-questions).

## Goals / Non-goals

Goals:

- Tables, columns, types, keys and constraints per bounded context (Workforce, Scheduling, Optimization, Access, Audit), in prose and tables.
- Time storage (plan D5, review item 12), policy values (D6) and the S1 and S2 outcomes as stored fields.
- A lock-coverage matrix for every writer, including job status changes, the queue-timeout writer, restart FAILED marking and retention cleanup (review item 8).
- Replay identity, receipts and the shared assignment-ID namespace (review item 7); audit (item 11); seed data (item 14); access (D3, D7).
- Cross-module operations with their transaction propagation, the check order, scoped reads and the batch failure mapping (review round 1).
- Glossary deltas as input for plan step S8.
- EARS criteria with the evidence mode each one owes.

Non-goals:

- SQL DDL, Flyway files, JPA mappings, OpenAPI (slices 2 and 3). Constraint expressions appear only where the plan, the W1 decisions or the review round 1 fix list name them.
- Values of executor size, queue capacity, solver budget, queue and execution timeouts, the two timeout-writer intervals and the cleanup schedule (ADR-0003); lock wait timeout value (ADR-0002). This spec fixes only the relations these values must satisfy (Optimization properties, revisions 3.3 and 3.4) and names the accepted initial values where a criterion needs them.
- Error code names and problem payloads beyond the codes approved in API design sections 4, 5 and 10.5 (slice 2, OQ-7).
- Job cancellation, durable queue, sessions table, write paths for workforce facts, shifts, users or scopes (none exist in P0).
- P1 copilot, generative UI, A2UI.

## Data model

### Conventions

- One application schema; lowercase `snake_case` identifiers; no quoted names.
- Exposed identities are `uuid`. Client-generated: manual `assignment.id` (`assignmentId`) and `optimization_job.id` (`optimizationId`). Server-generated (random UUID in the application): proposal assignment IDs, `proposal_version`. Seed rows carry fixed UUIDs in the seed files. Audit rows use `bigint` generated identity (internal only).
- Every column is `NOT NULL` unless the tables below list it as nullable with its meaning. `NULL` passes `CHECK`, so each checked column is also `NOT NULL`.
- Every foreign key is `ON DELETE RESTRICT` and `ON UPDATE RESTRICT`; P0 has no cascades. Every foreign key has an index on the referencing side. An index counts if its leading columns are the referencing columns. It also counts if its leading column is a referencing column that alone identifies the parent row (the parent's primary key), as for the composite FKs that start with `shift_id` or `employee_id`.
- Enumerations are `text` with a `CHECK` list. Values exposed by the contract are pinned with the OpenAPI enums in slice 2.
- Foreign keys across contexts are allowed for referential integrity. In JPA, a column that points into another context is a plain `uuid` attribute, never an association to that context's entity (ddd-conventions rule 3).
- Rows with a client-generated or server-issued identity are written with insert semantics only (NFR-10).
- Instants are `timestamptz`; intervals are half-open `[starts_at, ends_at)`. No SQL expression converts to Europe/Berlin. Week bounds are computed in the domain (`BerlinWeek` in `shared`) and passed to queries as instants. The JVM time-zone data is therefore the single source of Berlin calendar logic.

### Diagram

Design / Planned, synthetic data. Not an implemented schema.

```mermaid
---
title: SPEC-01 Data Model (Design / Planned, synthetic data)
---
erDiagram
  department ||--o{ employee : employs
  department ||--o{ shift : schedules
  job_role ||--o{ employee : "job role of"
  job_role ||--o{ shift : "required by"
  qualification ||--o{ employee_qualification : "held as"
  qualification ||--o{ shift : "required by"
  employee ||--o{ employee_qualification : holds
  employee ||--o{ employee_availability : "available in"
  employee ||--o{ employee_absence : "absent in"
  employee ||--o{ assignment : "assigned in (id, department_id)"
  shift ||--o{ assignment : "covered by (id, department_id) and (id, interval)"
  app_user ||--o{ user_department_scope : "scoped to"
  department ||--o{ user_department_scope : "visible to"
  app_user ||--o{ assignment : confirms
  app_user ||--o{ optimization_job : owns
  department ||--o{ optimization_job : "optimized in"
  optimization_job ||--o| optimization_proposal : produces
  optimization_proposal ||--o{ proposal_target_shift : "reviews shift"
  optimization_proposal ||--o{ proposal_employee_context : "reviews employee"
  shift ||--o{ proposal_target_shift : "reviewed as"
  employee ||--o{ proposal_employee_context : "reviewed as"
  proposal_target_shift ||--o{ proposal_change : "adds to"
  proposal_employee_context ||--o{ proposal_change : assigns
  proposal_target_shift ||--o{ proposal_remaining_gap : leaves
  proposal_employee_context ||--o{ proposal_workload_change : changes
  optimization_proposal ||--o| optimization_apply_receipt : "applied as"
  optimization_apply_receipt ||--|{ apply_receipt_assignment : lists
  assignment ||--o| apply_receipt_assignment : "created by apply"
  assignment ||--o| audit_record : "audited by"
  app_user ||--o{ audit_record : acts
  optimization_job ||--o{ audit_record : correlates

  department {
    uuid id PK
    text code UK
    text name
  }
  employee {
    uuid id PK "UK (id, department_id)"
    uuid department_id FK
    text display_name
    text job_role_code FK
    boolean active
    smallint lock_anchor "always 0; lock grant only"
  }
  employee_qualification {
    uuid id PK
    uuid employee_id FK
    text qualification_code FK
    timestamptz valid_from
    timestamptz valid_until "nullable: open-ended"
  }
  employee_availability {
    uuid id PK
    uuid employee_id FK
    timestamptz starts_at
    timestamptz ends_at
  }
  employee_absence {
    uuid id PK
    uuid employee_id FK
    timestamptz starts_at
    timestamptz ends_at
  }
  shift {
    uuid id PK "UK (id, department_id), UK (id, starts_at, ends_at)"
    uuid department_id FK
    timestamptz starts_at
    timestamptz ends_at
    text shift_type
    text required_role_code FK
    text required_qualification_code FK
    int required_headcount
    bigint version "in no unique constraint"
  }
  assignment {
    uuid id PK "assignmentId"
    uuid shift_id FK "UK (shift_id, employee_id)"
    uuid department_id FK "copied, in both department FKs"
    timestamptz shift_starts_at FK "copied"
    timestamptz shift_ends_at FK "copied"
    uuid employee_id FK
    text source
    timestamptz confirmed_at
    uuid confirmed_by_user_id FK "nullable: seed"
    bigint expected_shift_version "nullable"
  }
  app_user {
    uuid id PK
    text username UK
    text display_name
    text password_hash
    text role
    boolean enabled
  }
  optimization_job {
    uuid id PK "optimizationId"
    uuid owner_user_id FK
    uuid department_id FK
    date week_start "Berlin Monday"
    text status
    text failure_code "nullable, CHECK list"
    timestamptz created_at
  }
  optimization_proposal {
    uuid job_id PK, FK
    uuid proposal_version "UK (job_id, proposal_version)"
    text feasibility
    boolean can_apply
    int minimum_rest_minutes
    int weekly_planned_limit_minutes
    smallint context_form_version
    timestamptz expires_at
  }
  proposal_target_shift {
    uuid job_id PK, FK
    uuid shift_id PK, FK
    bigint shift_version
  }
  proposal_employee_context {
    uuid job_id PK, FK
    uuid employee_id PK, FK
    timestamptz window_starts_at
    timestamptz window_ends_at
    bytea context_fingerprint "SHA-256"
  }
  proposal_change {
    uuid assignment_id PK "server-issued"
    uuid job_id FK
    uuid shift_id FK
    uuid employee_id FK
    int ordinal "UK (job_id, ordinal)"
  }
  optimization_apply_receipt {
    uuid job_id PK, FK
    uuid proposal_version FK
    uuid applied_by_user_id FK
    timestamptz applied_at
    int applied_count
  }
  audit_record {
    bigint id PK
    timestamptz occurred_at
    uuid actor_user_id FK
    text action
    text outcome
    uuid assignment_id FK, UK
    uuid optimization_id FK "nullable"
    text trace_id "32 lowercase hex"
  }
```

Lookup tables (`job_role`, `qualification`), `user_department_scope`, `proposal_remaining_gap`, `proposal_workload_change` and `apply_receipt_assignment` appear as relationships only. Their columns, including the `ordinal` columns, are in the tables below.

### Workforce (P0 seed facts, no runtime writer)

Departments are owned by Workforce (review item 2). An employee's job role (`job_role_code`, for example nurse) is a workforce fact and is distinct from a user's access role (`app_user.role`).

| Table | Column | Type | Constraint and meaning |
| --- | --- | --- | --- |
| `department` | `id` | `uuid` | PK |
| | `code` | `text` | UNIQUE; short synthetic code |
| | `name` | `text` | display name |
| `job_role` | `code` | `text` | PK; for example `NURSE` |
| | `name` | `text` | display name |
| `qualification` | `code` | `text` | PK; for example `ICU` |
| | `name` | `text` | display name |
| `employee` | `id` | `uuid` | PK; also the employee lock target (DM-3) |
| | `department_id` | `uuid` | FK → `department`; index; one department per employee (BR-001, same department only) |
| | | | UNIQUE `(id, department_id)`: target of the assignment department FK (OD-1) |
| | `display_name` | `text` | synthetic name; the only personal attribute stored; the runtime role has no `UPDATE` on it (OD-5, AC-300) |
| | `job_role_code` | `text` | FK → `job_role`; index |
| | `active` | `boolean` | BR-004 |
| | `lock_anchor` | `smallint` | `NOT NULL DEFAULT 0`, `CHECK (lock_anchor = 0)` (OD-5). It carries no data and exists only because PostgreSQL requires an `UPDATE` privilege on at least one column for `FOR NO KEY UPDATE`: it is the one `employee` column the runtime role may update (NFR-9). It is in no key, foreign key, rule input, canonical form, DTO or log. No runtime path updates it (AC-107), and the `CHECK` makes any update that changes it fail (AC-302) |
| `employee_qualification` | `id` | `uuid` | PK |
| | `employee_id` | `uuid` | FK → `employee` |
| | `qualification_code` | `text` | FK → `qualification`; index |
| | `valid_from` | `timestamptz` | start of validity, inclusive |
| | `valid_until` | `timestamptz` | nullable: `NULL` means no end; otherwise exclusive end; `CHECK (valid_until IS NULL OR valid_until > valid_from)` |
| | | | UNIQUE `(employee_id, qualification_code, valid_from)` (serves the employee FK index) |
| `employee_availability` | `id` | `uuid` | PK |
| | `employee_id` | `uuid` | FK → `employee`; index `(employee_id, starts_at)` |
| | `starts_at`, `ends_at` | `timestamptz` | `CHECK (ends_at > starts_at)`; rows may touch or overlap; the domain merges them (BR-005) |
| `employee_absence` | `id` | `uuid` | PK |
| | `employee_id` | `uuid` | FK → `employee`; index `(employee_id, starts_at)` |
| | `starts_at`, `ends_at` | `timestamptz` | `CHECK (ends_at > starts_at)` |

`employee_absence` has no reason, type or note column. The only stored fact is the interval, so no sensitive absence detail can leak through any read path (BR-011, AC-021 "no real PII").

Qualification validity (review item 12, suggestion 25, DM-13): a row covers `[valid_from, valid_until)`, or `[valid_from, ∞)` when `valid_until` is `NULL`. Rows of one employee and one qualification code may touch or overlap. The domain merges them as it merges availability (BR-005). The qualification is valid for a shift `[s, e)` when the merged coverage contains `[s, e)`. Expiry means the merged coverage ends before `e`. No separate expired flag exists.

### Scheduling

| Table | Column | Type | Constraint and meaning |
| --- | --- | --- | --- |
| `shift` | `id` | `uuid` | PK |
| | `department_id` | `uuid` | FK → `department`; index `(department_id, starts_at)` for week queries |
| | | | UNIQUE `(id, department_id)`: target of the assignment department FK (OD-1) |
| | `starts_at`, `ends_at` | `timestamptz` | `CHECK (ends_at > starts_at)` (AC-003) |
| | | | UNIQUE `(id, starts_at, ends_at)`: target of the assignment interval FK (S2) |
| | `shift_type` | `text` | display category; `CHECK` list pinned with the contract enum (slice 2) |
| | `required_role_code` | `text` | FK → `job_role`; index |
| | `required_qualification_code` | `text` | FK → `qualification`; index |
| | `required_headcount` | `integer` | `CHECK (required_headcount > 0)` (AC-003) |
| | `version` | `bigint` | `CHECK (version >= 1)`; seed value 1; exposed as an opaque decimal string `shiftVersion`. It is the only shift column a runtime writer changes, and exactly one mechanism changes it (NFR-10). It is in no unique constraint, so its `UPDATE` takes only `FOR NO KEY UPDATE` (OD-2, NFR-1) |
| `assignment` | `id` | `uuid` | PK; `assignmentId`; shared namespace for manual, optimization and seed rows (review item 7) |
| | `shift_id` | `uuid` | part of the composite FKs below |
| | `department_id` | `uuid` | copied from the locked shift row (OD-1) |
| | | | composite FK `(shift_id, department_id)` → `shift (id, department_id)` and composite FK `(employee_id, department_id)` → `employee (id, department_id)`: a cross-department assignment cannot persist (BR-001) |
| | `shift_starts_at`, `shift_ends_at` | `timestamptz` | copied from the locked shift row; `CHECK (shift_ends_at > shift_starts_at)` |
| | | | composite FK `(shift_id, shift_starts_at, shift_ends_at)` → `shift (id, starts_at, ends_at)` |
| | `employee_id` | `uuid` | part of the department FK; index `(employee_id, shift_starts_at)` for overlap, rest and weekly reads (serves the department FK) |
| | `source` | `text` | `CHECK (source IN ('MANUAL', 'OPTIMIZATION', 'SEED'))` |
| | `confirmed_at` | `timestamptz` | server-assigned instant from the application clock in the write transaction; `confirmedAt` of the receipt |
| | `confirmed_by_user_id` | `uuid` | nullable: `NULL` only for `SEED`; FK → `app_user`; index |
| | `expected_shift_version` | `bigint` | nullable: the manual command's `expectedShiftVersion`; `NULL` for `OPTIMIZATION` and `SEED` |
| | | | `CHECK`: `MANUAL` ⇒ actor and expected version not null; `OPTIMIZATION` ⇒ actor not null, expected version null; `SEED` ⇒ both null |
| | | | UNIQUE `(shift_id, employee_id)` (BR-003, BR-009; serves the shift FKs) |
| | | | EXCLUDE `USING gist (employee_id WITH =, tstzrange(shift_starts_at, shift_ends_at, '[)') WITH &&)` (S2 = O1; needs `btree_gist`) |

Assignment rows are immutable and insert-only. There is no status, no undo and no update path (review item 6, NFR-10). Coverage of a shift is the number of its assignment rows, and `UNIQUE (shift_id, employee_id)` makes them distinct (BR-003). Capacity has no database constraint. It is enforced under the shift row lock by the shared domain rule (DM-7) and proven by the AC-014 concurrent tests.

The copied interval also serves the read paths (S2 open item). Eligibility (overlap, rest) and planned-minutes queries read `shift_starts_at`/`shift_ends_at` from `assignment` by `employee_id` without joining `shift`. The composite FKs guarantee that the copied interval and `department_id` equal the shift's values at all times. They also guarantee that `department_id` equals the employee's department.

Policy values (D6, suggestion 13): minimum rest and weekly planned limit are bound by one validated configuration properties type owned by Scheduling: `minimumRestMinutes`, demo 660, and `weeklyPlannedLimitMinutes`, demo 2400. These are the approved 11 h and 40 h expressed in minutes. Scheduling reads them at each evaluation. Optimization reads them only through `scheduling.api`. They are not stored for Scheduling and are recorded only inside a proposal (below).

### Access (P0 seed facts, no runtime writer)

| Table | Column | Type | Constraint and meaning |
| --- | --- | --- | --- |
| `app_user` | `id` | `uuid` | PK; `userId` |
| | `username` | `text` | UNIQUE; synthetic login name |
| | `display_name` | `text` | synthetic |
| | `password_hash` | `text` | Spring Security `DelegatingPasswordEncoder` format with an allow-listed adaptive `{id}` prefix (P0: `{bcrypt}`). The runtime encoder's id map contains only `bcrypt`, so any other prefix fails the login (AC-265). `{noop}` and legacy prefixes also fail the seed validation test (AC-198). No source file contains `{noop}` or references `NoOpPasswordEncoder` (AC-263, AC-264). Optional (round 2 suggestion 9): `CHECK` that the value starts with `{bcrypt}` (AC-266). No plaintext column exists |
| | `role` | `text` | `CHECK (role IN ('STAFFING_MANAGER', 'DEPARTMENT_MANAGER'))` (D3); `Session.roles` is the one-element list of this value |
| | `enabled` | `boolean` | a disabled user cannot authenticate. Login evaluates `enabled` only after the password comparison, so every failure path runs one comparison (DM-18, AC-268), and every failure gives one 401 body (AC-267). A user disabled during a session gets 401 on the next request (AC-269) |
| `user_department_scope` | `user_id` | `uuid` | FK → `app_user` |
| | `department_id` | `uuid` | FK → `department`; index |
| | | | PK `(user_id, department_id)` |

D3 as data: `STAFFING_MANAGER` may read, confirm assignments, start and apply optimization in the departments listed in `user_department_scope`. `DEPARTMENT_MANAGER` may only read in those departments. The role is global for the user; scope is per department. Sessions are in-memory `HttpSession` on the single instance (D7). There is no sessions table, and a restart invalidates every session. The session holds the authenticated user ID. Role, `enabled` and scope are read from Access on every request (DM-4, AC-204). They are read once per request into one caller snapshot (user ID, role, `enabled`, `PermittedDepartments`), and every check of that request uses that snapshot (AC-272). Revocation during a session (round 2 suggestion 11): if the snapshot shows `enabled = false`, the request gets the 401 of AC-241 and the session is invalidated (AC-269, AC-270). If a department has left the scope, a request for that department's resources gets the unknown-ID 404 (AC-271). P0 has no Access writer, so tests change these rows directly as the schema owner. No `UserDetailsPasswordService` is registered, so login never rewrites `app_user` (AC-209, AC-210).

Login failures (round 2 suggestion 10): one authentication failure handler maps every `AuthenticationException` to one 401 problem body (AC-267). The framework's default checks `enabled` before the password, which would make a disabled user's failure measurably faster. Instead, the account-status check runs after the password comparison (DM-18). The remaining timing residual is listed under Untrusted inputs.

### Optimization

| Table | Column | Type | Constraint and meaning |
| --- | --- | --- | --- |
| `optimization_job` | `id` | `uuid` | PK; client `optimizationId`; never deleted, so an ID is never recycled |
| | `owner_user_id` | `uuid` | FK → `app_user`; index; owner scoping |
| | `department_id` | `uuid` | FK → `department`; index `(department_id, week_start)` |
| | `week_start` | `date` | Berlin Monday; `CHECK` ISO day of week = 1 |
| | `status` | `text` | `CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'))` |
| | `created_at` | `timestamptz` | accepted instant |
| | `started_at` | `timestamptz` | nullable: `NULL` while QUEUED, and for a job failed before it ran |
| | `finished_at` | `timestamptz` | nullable: `NULL` while QUEUED or RUNNING |
| | `failure_code` | `text` | nullable: set only when FAILED; `CHECK (failure_code IN ('SERVICE_RESTARTED', 'QUEUE_TIMEOUT', 'EXECUTION_TIMEOUT', 'SOLVER_ERROR'))` (suggestion 4). A solver exception, or a database error in the worker's snapshot capture or RUNNING → COMPLETED transaction (revision 3.4, E3), stores only `SOLVER_ERROR`, never exception text. Contract names: OQ-7 |
| | | | `CHECK` per status: QUEUED ⇒ `started_at`, `finished_at`, `failure_code` null; RUNNING ⇒ `started_at` set, `finished_at` and `failure_code` null; COMPLETED ⇒ both instants set, `failure_code` null; FAILED ⇒ `finished_at` and `failure_code` set. `CHECK` instants ordered `created_at <= started_at <= finished_at` where present |
| `optimization_proposal` | `job_id` | `uuid` | PK; FK → `optimization_job`; at most one proposal per job, written once |
| | `proposal_version` | `uuid` | server-issued once; exposed as opaque string; UNIQUE `(job_id, proposal_version)` |
| | `feasibility` | `text` | `CHECK IN ('FEASIBLE', 'INFEASIBLE')` |
| | `can_apply` | `boolean` | derived at generation (below); `CHECK (NOT can_apply OR (feasibility = 'FEASIBLE' AND score_hard = 0 AND proposed_assigned_slots > baseline_assigned_slots))` (suggestion 19) |
| | `score_hard`, `score_soft` | `integer` | demo score values |
| | `termination_reason` | `text` | `CHECK IN ('TIME_LIMIT', 'COMPLETED', 'NO_FEASIBLE_SOLUTION')` |
| | `baseline_required_slots`, `baseline_assigned_slots`, `baseline_uncovered_slots` | `integer` | each `>= 0`; `CHECK (assigned + uncovered = required)` |
| | `proposed_required_slots`, `proposed_assigned_slots`, `proposed_uncovered_slots` | `integer` | as baseline; `CHECK (proposed_required_slots = baseline_required_slots AND proposed_assigned_slots >= baseline_assigned_slots)` |
| | `minimum_rest_minutes` | `integer` | `CHECK > 0`; policy value read when the snapshot was captured (S1 part 2, D6) |
| | `weekly_planned_limit_minutes` | `integer` | `CHECK > 0`; policy value read when the snapshot was captured |
| | `context_form_version` | `smallint` | `CHECK > 0`; version of the canonical form behind every fingerprint of this proposal; an unsupported value at apply answers `PROPOSAL_STALE` (AC-155) |
| | `generated_at` | `timestamptz` | |
| | `expires_at` | `timestamptz` | `generated_at` + the retention period of the Optimization properties (initial 7 days, API design 11; positive by AC-357); `CHECK (expires_at > generated_at)` |
| | `body_purged_at` | `timestamptz` | nullable: set by retention cleanup when the child rows below are deleted |
| `proposal_target_shift` | `job_id`, `shift_id` | `uuid` | PK `(job_id, shift_id)`; FK `job_id` → `optimization_proposal`; FK `shift_id` → `shift`, index |
| | `shift_version` | `bigint` | `CHECK >= 1`; shift version in the snapshot (S1 part 1) |
| `proposal_employee_context` | `job_id`, `employee_id` | `uuid` | PK `(job_id, employee_id)`; FK `job_id` → `optimization_proposal`; FK `employee_id` → `employee`, index |
| | `window_starts_at`, `window_ends_at` | `timestamptz` | affected window (S1 part 3); `CHECK (window_ends_at > window_starts_at)` |
| | `context_fingerprint` | `bytea` | SHA-256 of the canonical form; `CHECK (octet_length(context_fingerprint) = 32)` |
| `proposal_change` | `assignment_id` | `uuid` | PK; server-issued `assignmentId`, generated once, never regenerated |
| | `job_id`, `shift_id`, `employee_id` | `uuid` | UNIQUE `(job_id, shift_id, employee_id)`; FK `(job_id, shift_id)` → `proposal_target_shift`; FK `(job_id, employee_id)` → `proposal_employee_context`, index |
| | `ordinal` | `integer` | `CHECK (ordinal >= 0)`; UNIQUE `(job_id, ordinal)`; position in `changes[]` (DM-11) |
| `proposal_remaining_gap` | `job_id`, `shift_id` | `uuid` | PK; FK `(job_id, shift_id)` → `proposal_target_shift` |
| | `missing_headcount` | `integer` | `CHECK > 0` |
| | `ordinal` | `integer` | `CHECK (ordinal >= 0)`; UNIQUE `(job_id, ordinal)`; position in `remainingGaps[]` |
| `proposal_workload_change` | `job_id`, `employee_id` | `uuid` | FK `(job_id, employee_id)` → `proposal_employee_context` |
| | `week_start` | `date` | Berlin Monday label; `CHECK` ISO day of week = 1; PK `(job_id, employee_id, week_start)` |
| | `before_planned_minutes`, `after_planned_minutes` | `integer` | `CHECK (before_planned_minutes >= 0 AND after_planned_minutes >= before_planned_minutes)` (additions only) |
| | `ordinal` | `integer` | `CHECK (ordinal >= 0)`; UNIQUE `(job_id, ordinal)`; position in `workloadChanges[]` |
| `optimization_apply_receipt` | `job_id` | `uuid` | PK: one application per job and proposal; composite FK `(job_id, proposal_version)` → `optimization_proposal` |
| | `proposal_version` | `uuid` | the applied version |
| | `applied_by_user_id` | `uuid` | FK → `app_user`; index |
| | `applied_at` | `timestamptz` | the single clock reading of the apply (suggestion 12) |
| | `applied_count` | `integer` | `CHECK > 0` |
| `apply_receipt_assignment` | `assignment_id` | `uuid` | PK; FK → `assignment` |
| | `job_id` | `uuid` | FK → `optimization_apply_receipt`; index |
| | `ordinal` | `integer` | `CHECK (ordinal >= 0)`; UNIQUE `(job_id, ordinal)`; position in `assignmentIds[]` |

The composite FKs make three proposal invariants structural. Every addition targets a reviewed target shift. Every selected employee has a fingerprint row. Every remaining gap and workload change refers to reviewed rows. The apply receipt lists its assignment IDs in `apply_receipt_assignment`. The receipt therefore survives retention cleanup of the proposal body, and the dependency points from Optimization to Scheduling, not back.

A job is "applied" when its receipt row exists; `status` stays COMPLETED (API design 10.3: status tracks computation, the receipt tracks the committed mutation).

#### Job start, executor permit and queue timeout (F3, DM-10, round 2 W1)

1. Only the permit bounds the work. The permit count equals the configured worker threads plus the configured queue capacity (ADR-0003). It is derived only: no permit-count property exists or is bound (OD-14, AC-356). The executor's internal work queue holds at least the permit count, so the executor never rejects a submission while the submitter holds a permit. This includes the moment when a finished task has released its permit but its thread has not yet returned to the pool (AC-223, AC-226). The executor's core pool size and maximum pool size both equal the configured worker threads (D4, AC-308). A pool whose core size is below its maximum adds a thread only when its work queue is full, and under the permit bound the queue never fills, so the pool would run fewer tasks at once than configured (AC-309).
2. After CSRF, authentication, role, request syntax and the role re-check (Check order), the start boundary runs its read step: the department lookup filtered by scope and the replay read by `optimizationId`, in one read-only transaction (revision 3.4, E6). A miss answers 404, an exact replay 200 and a reuse 409 `OPTIMIZATION_ID_REUSED`, all without touching a permit, so an exact replay answers 200 also while every permit is held (AC-351). Only then does the start reserve one permit, before it inserts the job row. If no permit is free, the start returns 503 and no row is written (AC-59).
3. The job row is inserted as QUEUED. The task is submitted with the reserved permit only after the insert transaction commits. The permit is released in exactly three cases:
   - the insert transaction rolls back, for example on a 23505 from a concurrent duplicate start (AC-164);
   - the task ends, whatever its outcome (AC-294, AC-224);
   - the submission fails after commit (AC-225). The job row then stays QUEUED until the queue-timeout writer marks it (AC-166). The start still answers 202 with the job `Location`, because the job row exists (AC-59 forbids a 503 that leaves a row), and logs exactly one `executor.submit.failed` event with the job ID and `traceId` (AC-293).

   The loser of a duplicate start re-reads by `optimizationId` in a new transaction and answers replay or `OPTIMIZATION_ID_REUSED`.
4. A worker whose QUEUED → RUNNING compare-and-set fails does not solve, and its task ends (AC-169).
5. The queue-timeout writer is a scheduled writer and runs one job per transaction. It locks the job row `FOR UPDATE SKIP LOCKED` (revision 3.4, S-16; AC-380) and sets QUEUED → FAILED with `QUEUE_TIMEOUT` only if the status is still QUEUED and `created_at` is older than the queue timeout (AC-167). It cleans up jobs whose submission failed after commit (AC-166) and races the worker's QUEUED → RUNNING (AC-168). Jobs are never deleted.
6. The execution-timeout writer (revision 3.2) is a scheduled writer, one job per transaction, run every execution-timeout writer interval (initial value 30 s, OD-7, ADR-0003). It locks the job row `FOR UPDATE SKIP LOCKED` (revision 3.4, S-16; AC-380) and sets RUNNING → FAILED with `EXECUTION_TIMEOUT` only if the status is still RUNNING and `started_at` is older than the execution timeout. A hung job is therefore FAILED at the latest at `started_at` + execution timeout + writer interval, measured on the controllable Clock of the tests (AC-306); in production the bound also contains the duration of the writer's runs (Scheduled-writer triggers, below). A worker that returns later loses its RUNNING → COMPLETED compare-and-set and writes nothing (AC-358, AC-307). For each job it marks, the writer logs exactly one `worker.hung` defect event carrying the job ID and `traceId`, with no exception text (OD-6, AC-369). `worker.hung` means that the execution timeout was reached with no worker status write (OD-13). It makes no claim that a thread is still held: the worker task may already have ended, for example after a 55P03 (AC-381, AC-382) or after a failed RUNNING → FAILED write (item 9). A job that the worker itself set to FAILED never gets a `worker.hung` event (AC-370). The permit stays held until the worker thread actually ends, so the executor bound stays truthful.

   Hung-worker consequence (OD-6, D3): a hung thread keeps its thread and permit until it ends or the service restarts. While every worker thread is hung, a start with a free permit still answers 202 (no admission rule refuses starts because workers are hung), its job stays QUEUED and ends FAILED `QUEUE_TIMEOUT` (AC-304, AC-305). Such a queued task keeps its permit too, so once the queue capacity is used up, further starts answer 503 until restart. The queue-timeout bound of the Optimization properties (below) holds only for workers that return within the execution timeout (revision 3.4, S-7).
7. Every job status change is an `UPDATE` whose predicate includes the expected prior status. The affected-row count decides the winner, so the predicate alone settles the worker vs queue-timeout race and the worker vs execution-timeout race. The job lock additionally serializes status changes with apply and cleanup (AC-54, AC-168, AC-307, NFR-4).
8. Lock waits outside HTTP (D1, DM-21): the worker's status transactions, the queue-timeout writer, the execution-timeout writer and retention cleanup set the lock wait timeout like every runtime read-write transaction (NFR-3). The three scheduled writers lock the job row `FOR UPDATE SKIP LOCKED` (revision 3.4, S-16; AC-380), so they never wait for a job lock: a locked job is skipped in that run, and the writer's first run after the lock is released re-reads it under the lock and changes it only if it is still due (AC-359, AC-360). If a worker status transaction ends with 55P03 or 40P01, PostgreSQL has aborted it and it rolls back. The service logs exactly one locking-defect event with the job ID, the SQLSTATE and `traceId` (AC-379). The worker does not retry inside the task: the task ends and releases its permit, and the job keeps its prior status until the queue-timeout writer (from QUEUED) or the execution-timeout writer (from RUNNING) marks it FAILED (AC-381); from RUNNING that mark logs `worker.hung` (AC-382). No lock wait is expected in a scheduled writer; if one still ends with 55P03 or 40P01, item 9 applies. Restart marking: OQ-11.
9. Other database errors and uncaught exceptions outside HTTP (revision 3.4, E3, DM-24):
   - Worker. If the snapshot capture or the RUNNING → COMPLETED transaction ends with a SQLSTATE other than 55P03 and 40P01, or with a `DataAccessException` without a SQLSTATE, that transaction has rolled back. The worker then sets RUNNING → FAILED with `SOLVER_ERROR` in a new transaction, with the compare-and-set on RUNNING, and stores no proposal (AC-337). If the QUEUED → RUNNING transaction fails this way, the worker does not solve, its task ends, and the job stays QUEUED until the queue-timeout writer marks it (AC-338). If the new RUNNING → FAILED transaction fails too, the job stays RUNNING until the execution-timeout writer marks it and logs `worker.hung` (OD-13). Each such failure logs exactly one event with the job ID, the SQLSTATE (or the exception class name) and `traceId`, with no message and no throwable (AC-339).
   - Scheduled writers. Any database error in a writer's transaction for one job rolls that transaction back. The writer logs exactly one event with the job ID, the SQLSTATE (or the exception class name) and `traceId`, with no throwable (AC-340), goes on with the next due job, and processes the failed job again on a later run if it is still due when re-read under the lock (AC-341).
   - Last-resort handlers. Every entry point outside a request, the worker task and each scheduled-writer trigger, ends in a handler that logs exactly one NFR-8 event with the exception class name, the `traceId` and, when known, the job ID, with no message and no throwable: the task scheduler's error handler and the uncaught-exception handler of the executor's and the scheduler's thread factories (AC-342, AC-343). The framework defaults, which log or print the full exception text (unverified until slice 3), never run for these threads. Restart marking at startup: OQ-11.
10. Startup ordering (revision 3.4, E7; owner decision OD-8, DM-23; ADR-0003 section 9): restart marking runs to completion before the queue-timeout writer, the execution-timeout writer and retention cleanup start, before HTTP serves requests and before the executor accepts a task. A stale RUNNING or QUEUED job therefore ends `SERVICE_RESTARTED`, never `EXECUTION_TIMEOUT` or `QUEUE_TIMEOUT`, even when both timeout writers would find it due at once (AC-57, AC-352–AC-354). No other transaction of this service instance can hold a job lock while restart marking runs; a session outside the instance (an operator or a test connection) still can, and that case is OQ-11. ADR-0003 section 9 names the startup hook. It must run before the web server accepts connections and before the scheduled triggers start, so `ApplicationRunner` beans and `ApplicationReadyEvent` listeners are too late (unverified until slice 3).

Events outside a request (worker, scheduled writers, restart marking) carry a server-generated `traceId` for that run, in the same 32-hex form as a request `traceId`. No job row stores a request trace ID.

Scheduled-writer triggers (revision 3.4, S-8, DM-26): each of the three scheduled writers runs with a fixed delay equal to its interval, measured from the end of its previous run, so runs of one writer never overlap. Their task scheduler has at least 3 threads (AC-371), so a long run of one writer does not delay another writer's trigger; the framework default is one thread (unverified until slice 3). The bounds "timeout + writer interval" of AC-305 and AC-306 are measured on the controllable Clock with one trigger per writer interval (Evidence probes, Clock). In production they also contain the duration of the writer's own runs and assume a free scheduler thread at the trigger time.

Worker logs (S4): a worker failure is logged as exactly one event carrying the job ID, the failure code and the exception class name (AC-326). The event contains no exception message, of the exception or of any cause, and attaches no throwable, because the appender would print its message (AC-344). Snapshot and planning types carry IDs and rule facts only (Reviewed planning context guard, AC-364–AC-366).

Optimization properties (A6, DM-20; revision 3.4 E8 per OD-14, E9): one validated configuration properties type owned by Optimization binds the worker threads, queue capacity, executor internal work-queue capacity, solver budget, execution timeout, queue timeout, the queue-timeout and execution-timeout writer intervals, the proposal retention period and the retention cleanup interval (AC-355). Values are set in ADR-0003. The permit count is derived as worker threads + queue capacity; the type declares no permit-count property, and none is bound (OD-14, AC-356). The application context refuses to start unless all of the following hold (AC-357):

- worker threads ≥ 1, queue capacity ≥ 0, and every duration is positive, including the retention period and the cleanup interval. Without the retention check, a non-positive retention would fail only at the RUNNING → COMPLETED transaction, with 23514 from `CHECK (expires_at > generated_at)` (E9);
- the executor internal work-queue capacity is at least the permit count;
- the execution timeout is greater than the solver budget;
- the queue timeout is greater than ⌈queue capacity ÷ worker threads⌉ × execution timeout. This is a lower bound, not a guarantee (revision 3.4, S-7). A queued task at position k starts after at most ⌈k ÷ worker threads⌉ rounds of the tasks ahead of it, provided those are workers that return within the execution timeout. The rule counts only the time from each task's `started_at` to its return. Thread time before `started_at` is written and after a task's last status write is not counted, and a late or hung worker is not bounded at all (Hung-worker consequence). The ADR-0003 margin covers the uncounted thread time. With the ADR-0003 values (2 threads, queue 2, 30 s, 120 s) the bound is 30 s.

#### Generation and `can_apply` (F13)

Generation runs Scheduling's joint revalidation over the snapshot plus all proposed additions. The revalidation is a pure function reached through `scheduling.api`. `can_apply` is true only if feasibility is `FEASIBLE`, the hard score is 0, proposed assigned slots exceed the baseline (database `CHECK`) and the joint revalidation passes. If the solver reports a feasible result that fails the revalidation, the proposal is stored with `can_apply = false` and one solver-defect event is logged (AC-152, AC-153).

#### Array order (suggestion 14, DM-11, round 2 suggestion 15)

Generation assigns ordinals once, and the API returns arrays in ordinal order, also on replay (AC-187). `changes[]` is ordered by target shift `starts_at`, then `shift_id`, then `employee_id`. `remainingGaps[]` is ordered by shift `starts_at`, then `shift_id`. `workloadChanges[]` is ordered by `employee_id`, then `week_start`. Ordinals avoid an `ORDER BY` over columns that other modules own.

One pinned comparator orders UUIDs in every domain sort, here and in the canonical form: unsigned byte order of the 16 bytes, most significant byte first. This equals the order of the lowercase canonical strings and PostgreSQL's `uuid` order. `java.util.UUID.compareTo` is not used. It compares the two 64-bit halves as signed numbers and so puts an ID whose first hex digit is `8`–`f` before one starting with `0`–`7` (AC-275, AC-276).

The receipt's `assignmentIds[]` follows the order of `changes[]`: receipt ordinal i lists the assignment of change ordinal i (AC-277).

### Audit

Shape per DM-5: one row per committed assignment (OQ-4 closed 2026-11-28, O1; review item 11):

| Table | Column | Type | Constraint and meaning |
| --- | --- | --- | --- |
| `audit_record` | `id` | `bigint` | PK, generated identity |
| | `occurred_at` | `timestamptz` | equals `assignment.confirmed_at` (manual) or the receipt `applied_at` (apply) |
| | `actor_user_id` | `uuid` | FK → `app_user`; index |
| | `action` | `text` | `CHECK (action IN ('ASSIGNMENT_CONFIRMED', 'PROPOSAL_ASSIGNMENT_APPLIED'))` |
| | `outcome` | `text` | `CHECK (outcome = 'SUCCEEDED')`; only successful live writes are audited (BR-012) |
| | `assignment_id` | `uuid` | target; FK → `assignment`; UNIQUE: at most one audit row per assignment |
| | `optimization_id` | `uuid` | nullable: set only for apply; FK → `optimization_job`; index |
| | `trace_id` | `text` | the server-generated trace ID of the request, in the W3C trace-id form; `CHECK (trace_id ~ '^[0-9a-f]{32}$')` (suggestion 3). A client trace header never becomes `trace_id` (AC-190) |
| | | | `CHECK`: `ASSIGNMENT_CONFIRMED` ⇒ `optimization_id` null; `PROPOSAL_ASSIGNMENT_APPLIED` ⇒ not null |

Audit stores no name, free text, request body, reason code or absence data. Shift, employee and department of the target are read through `assignment_id`. Rows are written only through the one `audit.api` append operation, inside the owning write transaction (F9). The table is append-only. No application path updates or deletes it, and the runtime database role has no `UPDATE`, `DELETE` or `TRUNCATE` on it (NFR-9, AC-206). Seed assignments have no audit row because they are not live writes.

### Time storage (D5, review items 12 and 15)

- Every instant is `timestamptz` and is compared as a UTC instant. Intervals are half-open, and touching intervals do not overlap (BR-006).
- Berlin calendar dates are stored in two columns only, both Monday labels: `optimization_job.week_start` (D5) and `proposal_workload_change.week_start`. The second refines D5: the immutable proposal must keep its reviewed per-week figures, and a `date` label is the approved `weekStart` shape. No rule compares an instant with a stored date directly; both go through `BerlinWeek`.
- `BerlinWeek(weekStart)` returns `[weekStart 00:00 Europe/Berlin, weekStart + 7 days 00:00 Europe/Berlin)` as UTC instants. It is not `weekStart + 168 h`: the week of 2026-10-19 lasts 169 h and the week of 2027-03-22 lasts 167 h. `BerlinWeek` and the half-open interval value object live in `shared` (F12).
- A shift belongs to a department-week when `starts_at < week end` and `ends_at > week start` (intersection, API design 2).
- An employee's planned minutes in a week are a sum over the employee's assignments that intersect the week. Each contributes the minutes in `[max(shift_starts_at, week start), min(shift_ends_at, week end))` (BR-010, AC-019). Results do not depend on the JVM default zone or the PostgreSQL session `TimeZone` (NFR-11).
- Stored instants are minute-aligned (OQ-5 closed 2026-11-28: O1, with O2's seed validation test as fallback). The integer-minute contract (API design 3) relies on it. The instant columns of `shift`, `employee_availability`, `employee_absence` and `employee_qualification` carry `CHECK (date_trunc('minute', x AT TIME ZONE 'UTC') = x AT TIME ZONE 'UTC')`, which does not depend on the session `TimeZone` (suggestion 18, AC-96). The assignment copy inherits alignment through the composite FK.

### Reviewed planning context guard (S1 = O3 hybrid)

The proposal records three parts, all captured when the snapshot was captured (F21). Apply compares all three under the locks, after the exact-replay check, and any difference rejects the whole batch with 409 `PROPOSAL_STALE`. A commit made between snapshot capture and COMPLETED is detected because the recorded values are snapshot-time values.

1. Target shifts: one `proposal_target_shift` row with `shift_version` for every shift of the job's department that intersects the job week in the snapshot (review item 3; boundary membership is OQ-1).
2. Policy values: `minimum_rest_minutes` and `weekly_planned_limit_minutes` read from the Scheduling properties type during the snapshot capture and compared at apply with the running values (D6).
3. Selected employees (every employee in `proposal_change`): one `proposal_employee_context` row with the affected window and a SHA-256 fingerprint computed from the snapshot.

Affected window of employee E: `[start of the earliest Berlin week intersected by any of E's proposed shifts − minimum rest, end of the latest such week + minimum rest)`. It uses the recorded minimum rest and is stored as UTC instants. It contains every assignment that can overlap a proposed shift, violate rest next to it, or count toward an affected week. An assignment that ends exactly at the window start leaves exactly the minimum rest before the week, so it cannot violate rest and stays outside (AC-158).

Canonical form, version `context_form_version` = 1, computed by one framework-free function in Scheduling's domain, exposed through `scheduling.api` as a pure function (F12). Its inputs are Scheduling-owned value types declared in `scheduling.api` (round 2 suggestion 19): employee context, qualification row, interval and assignment row. The function takes no Workforce type (AC-280). Optimization maps the Workforce snapshot values it reads through `workforce.api` into these types. Scheduling maps its post-lock re-read into the same types. The affected window and the joint revalidation take the same types. The form is computed from the snapshot at generation and from the post-lock re-read at apply:

| Part | Content (only rows intersecting the window) | Order |
| --- | --- | --- |
| Employee | `id`, `department_id`, `job_role_code`, `active` | — |
| Qualifications | `qualification_code`, `valid_from`, `valid_until` (explicit null marker), raw rows, not merged | code, `valid_from`, `valid_until` with null last (round 2 suggestion 22, AC-285) |
| Availability | `starts_at`, `ends_at` | `starts_at`, `ends_at` |
| Absences | `starts_at`, `ends_at` | `starts_at`, `ends_at` |
| Assignments | `id`, `shift_id`, `shift_starts_at`, `shift_ends_at`, all sources, read by `employee_id`; the composite FKs keep them in the employee's department | `shift_starts_at`, `id` |

The encoding is unambiguous (part tags, counts and length prefixes). Instants keep `timestamptz` microsecond precision as UTC. Ties in the order columns are broken as the table states, IDs use the pinned UUID comparator (Array order), and the result does not depend on input order. One golden-vector unit test in Scheduling fixes the byte layout (AC-159). The affected window and the joint revalidation are Scheduling domain functions exposed the same way, and each has exactly one implementation (AC-160). Fingerprints, windows, `context_form_version` and stored target versions never appear in a DTO or a log (AC-211, AC-244).

Snapshot load window: for every employee of the department, the snapshot transaction loads the facts intersecting `[start of the earliest Berlin week intersected by any target shift − minimum rest, end of the latest such week + minimum rest)`. Every employee window lies inside it, so fingerprints are computed from the snapshot without a second read. All snapshot reads join the one read-only `REPEATABLE READ` transaction (AC-53, AC-163). Each snapshot read operation checks that the current transaction is `REPEATABLE READ` and read-only, and raises an error before any statement otherwise (round 2 suggestion 16, AC-278, AC-279).

Snapshot and planning types (S4): the snapshot read results of `workforce.api` and `scheduling.api`, the `scheduling.api` input types and Optimization's planning model carry IDs and rule facts only. None of them has a display-name field, so a solver exception or a log statement in the worker cannot carry a name from these types. The rule covers the transitive closure of their field types, every `String` field in that closure is on an allow-list of code and enumeration fields, and the snapshot statements select no `display_name` (revision 3.4, S-2; AC-364–AC-366). A UI that shows names reads them through the scoped Workforce reads.

Phantom rule: per-row versions do not cover set membership. P0 has no runtime writer that creates, deletes or re-times shifts, or changes workforce facts. Seed migrations never insert, update or delete shifts or assignments in an existing department-week (OD-3, AC-283). Any new writer of that kind needs a review of this guard first (API design 11).

### Overlap guard (S2 = O1 exclusion constraint)

The copied interval, the composite FK with `ON UPDATE RESTRICT` and the `EXCLUDE` constraint make a double booking of one employee impossible at the database level, even if a writer skips the employee lock. The domain overlap rule stays the single source for eligibility and reason codes. The constraint covers BR-006 and the double-booking part of BR-009 only. Capacity, rest, weekly limit, eligibility and scope stay in the locked revalidation. `btree_gist` is created in the first migration and recorded in ADR-0002.

Violation handling (F11, F19, round 2 W3): a `23P01`, or a `23505` on `(shift_id, employee_id)`, is not caught inside the transaction. It propagates unmapped out of the transactional bean to the operation's application boundary bean (DM-16), and the transaction rolls back. Only then does the boundary re-read in a new transaction. Manual confirmation re-reads by `assignmentId`: a replay or `ASSIGNMENT_ID_REUSED` wins; otherwise it answers the ineligible-candidate 409 with reason `OVERLAP`. Apply re-reads the receipt by `job_id`: an exact match returns 200 with the stored receipt, a receipt for another version returns 409 `PROPOSAL_VERSION_CONFLICT`, and no receipt returns 409 `PROPOSAL_STALE`. A `23503` from an `assignment` composite FK takes the same path. For manual confirmation it answers the fixed response for an unknown or other-department employee, concealment-equal for random and other-department UUIDs (round 2 suggestion 14, AC-274). For apply it answers like a `23P01`. The event is logged once as a locking defect (AC-110). Any other SQLSTATE, and any `DataAccessException` without a mapped SQLSTATE, answers 500 with one static problem body and the `traceId`, logged once with the SQLSTATE only (S3, DM-22, AC-331, AC-335). No SQLSTATE, database message, constraint name or other record reaches any response (AC-317). The api-live tests produce a real `23P01` and a real `23503` with the test-only fault-injection seam (Evidence probes).

### Replay identity and the assignment-ID namespace (review item 7)

| Operation | Stored identity | Exact replay | Same ID, different intent |
| --- | --- | --- | --- |
| Manual confirmation | `assignment.id`, `confirmed_by_user_id`, `shift_id`, `employee_id`, `expected_shift_version`, `source = MANUAL` | 200 with the receipt read from the row (`id`, `shift_id`, `employee_id`, `confirmed_at`); no write, no audit; checked before the locks and re-read after them | 409 `ASSIGNMENT_ID_REUSED` with one static `title` and `detail` for every mismatch cause, no field of the stored row, no `Location` (suggestion 1) |
| Start optimization | `optimization_job.id`, `owner_user_id`, `department_id`, `week_start` | 200 with the existing job | 409 `OPTIMIZATION_ID_REUSED`, same static rule |
| Apply | `optimization_apply_receipt.job_id`, `applied_by_user_id` (= owner), `proposal_version` | 200 with the stored receipt and its `apply_receipt_assignment` IDs, even after expiry or cleanup; checked after the job lock and again by the boundary before any `PROPOSAL_STALE` | 409 `PROPOSAL_VERSION_CONFLICT` |

Manual IDs (client-generated), proposal IDs (server-issued) and seed IDs share the `assignment` primary key. A manual request whose ID belongs to an `OPTIMIZATION` or `SEED` row can never be an exact replay and returns `ASSIGNMENT_ID_REUSED`. If an ID listed in `proposal_change` already exists in `assignment` at apply, the apply is rejected with full rollback and 409 `PROPOSAL_STALE` (round 2 suggestion 26, DM-19). This holds both when the post-lock collision check finds the ID (AC-289) and when the insert fails with `23505` on the `assignment` primary key and the receipt re-read finds no receipt (AC-290). The receipt of a manual assignment is a projection of the immutable assignment row, so no separate manual receipt table exists.

Accepted residual (round 2 suggestion 1): a 409 `ASSIGNMENT_ID_REUSED` or `OPTIMIZATION_ID_REUSED` tells the caller only that a UUID the caller already holds exists. It carries no field of the stored row and no `Location` (AC-67, AC-77, AC-183, AC-184). Random UUIDs cannot be guessed, so the 409 does not help enumerate records. A start with a reused ID stays 409, not 404. A client that lost its own response must be able to tell "this ID is taken by a different intent" from "not found yet" to reconcile (API design 4).

After a restart (D7) the client re-authenticates. The same user replaying the original command gets 200 with the stored receipt (AC-185, AC-186). A different user gets `ASSIGNMENT_ID_REUSED` (AC-67) or the unknown-ID response (AC-253). The client-side conflict between the 401 handling and the pending command is OQ-10.

### Retention (API design 11; review item 10)

- Never deleted: `optimization_job`, `optimization_proposal` header, `optimization_apply_receipt`, `apply_receipt_assignment`, `assignment`, `audit_record`. IDs are never recycled.
- Cleanup runs every retention cleanup interval of the Optimization properties (positive by AC-357) and handles one unapplied proposal per transaction. It locks the job row `FOR UPDATE SKIP LOCKED` (revision 3.4, S-16) and then re-reads receipt existence and `expires_at` in a separate statement (suggestion 17, AC-177). If the proposal has expired and has no receipt, cleanup deletes its child rows (`proposal_change`, `proposal_remaining_gap`, `proposal_workload_change`, `proposal_employee_context`, `proposal_target_shift`) and sets `body_purged_at`.
- Apply reads the clock, `body_purged_at` and the proposal rows after the job lock (suggestion 17). It refuses an expired proposal by `expires_at` whether or not cleanup has run (409 `PROPOSAL_NOT_APPLICABLE`), so correctness does not depend on the cleanup schedule (AC-64, AC-176).
- Result availability (F16) is decided by `expires_at` at read time, as for apply, never by whether cleanup has run. An unapplied result whose `expires_at` has passed is unavailable (API design 11 "expired result unavailable") and returns the same response before and after cleanup (AC-174, AC-175). OQ-7 names only its code and body.
- Applied proposal bodies, including their fingerprints, windows and target versions, are kept indefinitely in P0 (OQ-3 closed 2026-11-28, O1). Unapplied ones are purged with the body.

### Seed data (review item 14, OD-3)

- Schema migrations live in `services/core-api/src/main/resources/db/migration/`. The demo seed lives in a separate location (recommended `db/seed/`), which only the `demo` Spring profile adds to the Flyway locations. The `demo` profile uses its own database and volume, so profiles never share a Flyway history (DM-9, AC-219). Seed files are versioned migrations in the shared version sequence: each takes the next free number when written, never repeatable migrations, no `outOfOrder`. Flyway applies schema and seed migrations in one version order (AC-216).
- A seed migration never inserts, updates or deletes shifts or assignments in a department-week that an earlier migration already populated. The seed validation test enforces this (AC-283). Seed migrations therefore never act as unguarded writers on rows a live proposal reviewed. A new seed row inside an earlier proposal's window changes that proposal's fingerprint and makes its apply stale.
- Seed validation method (round 2 suggestion 21): on a fresh demo database, the test steps Flyway `target` through each seed version in order. Before each step it records the shift and assignment rows of every department-week populated so far; after the step it compares them. Any inserted, updated or deleted row in such a department-week fails the test. A negative case adds a test-only seed migration that inserts one assignment into an already populated department-week and expects the test to fail (AC-284).
- Behavior tests do not depend on the demo seed. Each one migrates the schema on Testcontainers and inserts its own synthetic fixtures. Fixture users mirror the seed users below. Seed validation tests (AC-91, AC-92, AC-198, AC-218, AC-220, AC-283, AC-284) are the only tests that apply the seed location, each in its own fresh database.
- Seed content follows product scope and business rules: 3 departments including ICU, 20 employees, shifts on the 7 Berlin days of week 2026-11-30, and the business-rules fixture. The fixture is the ICU night shift 30 Nov 2026 22:00 → 1 Dec 2026 06:00 Europe/Berlin (role nurse, qualification ICU, headcount 3, two seed assignments) with candidates Anna, Ben, Clara, David, Eva and Felix and their stated facts.
- Seed users (F8, suggestion 8), six in total:

  | # | Role | Scope | `enabled` | Purpose |
  | --- | --- | --- | --- | --- |
  | 1 | `STAFFING_MANAGER` | ICU | true | demo job owner |
  | 2 | `STAFFING_MANAGER` | ICU | true | same-department non-owner (AC-253) |
  | 3 | `DEPARTMENT_MANAGER` | ICU | true | read-only role (AC-83, AC-245, AC-253) |
  | 4 | `STAFFING_MANAGER` | one other department only | true | out-of-scope caller (AC-250, AC-251) |
  | 5 | `STAFFING_MANAGER` | ICU and one other department | true | multi-department scope (AC-252) |
  | 6 | `STAFFING_MANAGER` | ICU | false | disabled login (AC-267) |

- The `demo` profile is for local use only, and its passwords are published synthetic values (suggestion 11, AC-221). Its compose file publishes the application port and the demo database port on `127.0.0.1` only (round 2 suggestion 13, AC-273).
- Why published passwords are acceptable (corrected rationale, round 2 suggestion 13): the demo is reachable only from the local machine, and every user and record is synthetic. The earlier reason, "an override would add a runtime writer to `app_user`", was not the real constraint. An override could supply a hash to the seed migration without any runtime writer. P0 has no password override because a local-only demo with synthetic users does not need one. Adding one later needs a review of this section.
- Workforce and Access rows have no runtime write path. The only runtime writes to seed tables are `shift.version` increments.
- DST and week-boundary cases use test fixtures, not the seed.

### PostgreSQL feature scope (review item 13)

Only features available in PostgreSQL 18 are used, so the schema runs on the 18 fallback and on the 19 target. The features are: `timestamptz`, `date`, `uuid`, `bytea`, identity columns, `tstzrange` in an index expression, `EXCLUDE USING gist` with the `btree_gist` contrib extension, composite foreign keys, `CHECK` including a regular-expression match, row locks `FOR NO KEY UPDATE`, `FOR UPDATE`, `SKIP LOCKED` and, in tests only, `NOWAIT`, roles with table and column privileges, the privilege inquiry functions and `pg_locks.waitstart` (tests only), and `date_trunc` on `timestamp` (OQ-5). Not used: `WITHOUT OVERLAPS` temporal keys (S2 O2, rejected), `uuidv7()` (IDs come from the client or the application), virtual generated columns, JSONB, partitioning, row-level security.

The PostgreSQL row-level lock conflict table documents that `FOR KEY SHARE` is compatible with `FOR NO KEY UPDATE`. The documentation also says that an `UPDATE` touching no column of a unique index takes `FOR NO KEY UPDATE`. This repository has not exercised either yet.

Unverified until the slice 3 run on the pinned image and the pinned Spring Boot, Hibernate and PgJDBC versions (revision 3.4 adds the privilege, deadlock-timing, PgJDBC and Spring items below; all are documentation knowledge only):

- `btree_gist` is present.
- The `tstzrange(...)` exclusion expression, the ISO day-of-week `CHECK` and the `date_trunc` alignment `CHECK` are accepted.
- Which violation PostgreSQL reports first on a concurrent duplicate insert.
- The lock clause Hibernate's PostgreSQL dialect emits for the chosen lock mode (OD-2, AC-128).
- The effect of PgJDBC `logServerErrorDetail=false` on the pinned driver.
- That `SELECT id … WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE` acquires its row locks in `ORDER BY` order also under a sort plan (`enable_indexscan = off`). The PostgreSQL documentation states that the locking clause is applied after `ORDER BY` (AC-230, AC-231).
- That a column-level `UPDATE` grant on one column (`employee.lock_anchor`) suffices for `FOR NO KEY UPDATE` and `FOR UPDATE` on the table (AC-367, AC-368). It also needs confirming that foreign-key checks on insert need no `UPDATE` grant on the referenced table (NFR-9, AC-259–AC-261, AC-299).
- That an insert into `audit_record` with its generated identity needs no privilege on the identity sequence (AC-329).
- Privilege inquiry (revision 3.4, E1): that `has_table_privilege` answers true only for a table-level privilege; that `has_column_privilege` answers true for every column of a table on which the role holds the table-level privilege; that both include privileges held through `PUBLIC` and through role membership; that `information_schema.role_table_grants` omits grants to `PUBLIC`; and that membership in `pg_read_all_data` or `pg_write_all_data` gives data access without any table grant (AC-327–AC-330).
- Deadlock timing (revision 3.4, S-15): that a waiting session runs its deadlock check once, `deadlock_timeout` after its wait began, so a lock cycle that closes later than lock wait timeout − `deadlock_timeout` after the first wait began ends with 55P03 instead of 40P01; and that `pg_locks.waitstart` reports when a wait began (NFR-3, AC-378, Live 40P01).
- Which session is aborted with 40P01 in the live deadlock probes, given the `deadlock_timeout` settings of the two sessions (Evidence probes, AC-379).
- PgJDBC generated keys (revision 3.4, S-18): that PgJDBC appends `RETURNING *` when generated keys are requested without column names, and that the identity insert of the pinned Hibernate version names the key column instead (NFR-9).
- Spring Security (revision 3.4, E2, S-1): that a non-authentication exception from the user lookup reaches the authentication failure handler wrapped in `InternalAuthenticationServiceException` (AC-334); that an exception escaping a filter reaches the servlet container, which logs it with its message and answers with the framework error body (AC-333, AC-336); and that the cache-control header writer writes nothing when the response already carries `Cache-Control`, `Expires` or `Pragma`, or has status 304 (AC-361–AC-363).
- Spring Framework and Spring Boot (revision 3.4, E3, E7, S-8): that the task scheduler's default error handler logs a failed run with the full exception and a thread's default uncaught-exception handler prints the stack trace to standard error (AC-342, AC-343); that Spring Boot starts the embedded web server and the scheduled triggers before it calls `ApplicationRunner` beans and publishes `ApplicationReadyEvent`, and logs a failed startup with the exception text (lifecycle item 10, OQ-11); and that the default task scheduler has one thread and a fixed-delay trigger measures its delay from the end of the previous run (AC-371, DM-26).

### Decisions recorded by this spec

| ID | Decision | Alternative considered | Status |
| --- | --- | --- | --- |
| DM-1 | Time storage as above; D5 refined with a second Monday label column in `proposal_workload_change` | store the label as the Monday 00:00 Berlin instant | accepted (owner, 2026-11-28) |
| DM-2 | Policy values in one validated Scheduling properties type, read by Optimization through `scheduling.api`, recorded per proposal in minutes at snapshot time, no table, no lock (D6, suggestion 13) | versioned policy table with a lock | accepted (owner, 2026-11-28) |
| DM-3 | Employee lock target is the `employee` row, locked `FOR NO KEY UPDATE` through one `workforce.api` operation (F14, round 2 W2). The operation deduplicates the requested IDs and issues one statement `SELECT id FROM employee WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE`, so PostgreSQL's `uuid` order fixes the lock order, not a Java sort. It fails if the returned IDs differ from the distinct requested IDs. It has propagation MANDATORY, may be called only by Scheduling, and returns IDs only. Scheduling locks shift rows with the same statement form on `shift` | a Scheduling-owned one-row-per-employee lock table | accepted (owner, 2026-11-28) |
| DM-4 | In-memory `HttpSession` holding the user ID; role, `enabled` and scope re-read from Access per request (D7, F7) | JDBC session table; authorities cached in the session with session invalidation by every future Access writer | accepted (owner, 2026-11-28) |
| DM-5 | One audit row per committed assignment via `audit.api` append (OQ-4 closed, O1) | one row per batch; both | accepted (owner, 2026-11-28) |
| DM-6 | Shared assignment-ID namespace; manual receipt is the assignment row | separate receipt table | accepted (owner, 2026-11-28) |
| DM-7 | No database capacity constraint; capacity under the shift lock. Capacity and overlap differ. Capacity concerns one shift row: both writers compare a shift version under that row's lock (manual `expectedShiftVersion`, apply the recorded target version), so every concurrent addition to the shift is serialized and detected. A double booking spans two shift rows that no single version covers, so the employee lock is its only protocol guard, and S2 backs that lock with a constraint (suggestion 27) | denormalized `assigned_headcount` with `CHECK (assigned_headcount <= required_headcount)` | accepted (owner, 2026-11-28) |
| DM-8 | `assignment.department_id` with composite FKs to `shift (id, department_id)` and `employee (id, department_id)`; department check before eligibility evaluation | no database constraint (former OQ-2 O1) | accepted (owner, 2026-11-28) |
| DM-9 | `demo` profile with its own database and volume; seed migrations in the shared version sequence, never touching an existing department-week | one database for all profiles | accepted (owner, 2026-11-28) |
| DM-10 | Executor permit as the only bound, with the executor's internal queue at least the permit count. The permit is reserved before the job insert, the task is submitted after commit, and the permit is released on rollback, on task end and on a failed submission. A queue-timeout writer marks orphans FAILED (round 2 W1). The executor's core pool size equals its maximum pool size, both the worker threads (revision 3.3, D4) | submit inside the insert transaction; insert after submit; executor rejection as the bound; core size below maximum size | accepted (owner, 2026-11-28; core = maximum 2026-11-29) |
| DM-11 | Stored ordinals for `changes[]`, `remainingGaps[]`, `workloadChanges[]`, `assignmentIds[]`, sorted with one pinned unsigned-byte UUID comparator (round 2 suggestion 15) | pinned `ORDER BY` on natural keys owned by other modules | accepted (owner, 2026-11-28) |
| DM-12 | Runtime database role separate from the Flyway owner, with effective privileges exactly as the NFR-9 allow-list lists them, no role attribute or membership beyond its login and no schema `CREATE` or sequence privilege (catalog grant test AC-327–AC-330, revision 3.4 E1), column-level `UPDATE` grants only, and no `UPDATE`, `DELETE` or `TRUNCATE` on `audit_record` and `assignment`. The `employee` lock grant is `UPDATE (lock_anchor)` on a dedicated data-free column, not `display_name` (OD-5, revision 3.3); recorded in ADR-0002 (suggestion 9, round 2 suggestion 8) | application-only discipline; table-level `UPDATE` grants; `UPDATE (display_name)` as the lock grant | accepted (owner, 2026-11-28; `lock_anchor` 2026-11-29) |
| DM-13 | Qualification rows of one code merged like availability before evaluation (suggestion 25) | forbid touching and overlapping rows by constraint | accepted (owner, 2026-11-28) |
| DM-14 | Lock modes: `FOR NO KEY UPDATE` on shift and employee rows, `FOR UPDATE` on job rows | `FOR UPDATE` on all rows | accepted (owner, 2026-11-28) |
| DM-15 | Version before capacity in manual confirmation. Two confirmations with the same `expectedShiftVersion` give the loser `SHIFT_VERSION_CONFLICT`, also for the last slot. `SHIFT_FULL` answers only a request with the current version on a full shift (AC-130, AC-132, AC-291). Follow-up for slice 2 and the frontend: the last-slot loser sees `SHIFT_VERSION_CONFLICT`, refreshes, and may then see the shift as full (round 2 suggestion 27) | capacity before version, so the last-slot loser gets `SHIFT_FULL` | accepted (owner, 2026-11-28) |
| DM-16 | Each write operation has a non-transactional application boundary bean in its owning module (Scheduling for manual confirmation; Optimization for start and apply), separate from the transactional bean it calls. The boundary re-checks the role, maps SQLSTATEs and runs re-reads in a new transaction. The `web` controller only maps the typed outcome to a status and problem body (round 2 W3) | the controller as the boundary; catching database exceptions inside the transactional bean | accepted (owner, 2026-11-28) |
| DM-17 | Mutating requests check CSRF before authentication (the framework's default filter order), with `CookieCsrfTokenRepository` (`XSRF-TOKEN` cookie, `X-XSRF-TOKEN` header). The token survives a restart, so a POST with a pre-restart session gets 401, not 403 (round 2 W4) | a session-stored CSRF token, which answers 403 after a restart and hides the need to re-authenticate | accepted (owner, 2026-11-28) |
| DM-18 | Login: one failure handler for every `AuthenticationException`; `enabled` evaluated after the password comparison (round 2 suggestion 10) | the framework's default pre-authentication `enabled` check, with the timing residual recorded | accepted (owner, 2026-11-28) |
| DM-19 | Apply assignment-ID collision, found by the post-lock check or as `23505` on the `assignment` primary key, answers 409 `PROPOSAL_STALE` after the receipt re-read (round 2 suggestion 26) | a dedicated collision code (former OQ-7 item) | accepted (owner, 2026-11-28) |
| DM-20 | One validated Optimization properties type for executor, timeout, retention and cleanup settings. The permit count is derived as threads + queue capacity and has no property (OD-14). The context refuses to start unless internal queue ≥ permits, execution timeout > solver budget, queue timeout > ⌈queue capacity ÷ threads⌉ × execution timeout (a lower bound, S-7) and every duration, including the retention period and the cleanup interval, is positive (A6; revision 3.4 E8, E9) | unchecked settings spread over several beans; a configured permit count checked against the derived one (dropped by OD-14) | accepted (owner, 2026-11-29, revision 3.3; OD-14 and E9 2026-11-29, revision 3.4) |
| DM-21 | Lock waits outside HTTP: the worker does not retry a 55P03 or 40P01, leaves the job to the matching timeout writer and logs one locking-defect event (D1). The three scheduled writers lock the job row `FOR UPDATE SKIP LOCKED`, so they never wait; a skipped job is re-read under the lock on a later run and changed only if still due (revision 3.4, S-16, E13) | in-task retry loop in the worker; scheduled writers that wait up to the lock wait timeout and log a locking defect for ordinary contention | accepted (owner, 2026-11-29, revision 3.3; `SKIP LOCKED` 2026-11-29, revision 3.4) |
| DM-22 | Every SQLSTATE or `DataAccessException` without a mapped outcome answers 500 with one static problem body and the `traceId`, logged once with the SQLSTATE only and no throwable (S3). Revision 3.4 (E2): this holds in the write boundaries, in reads through one web-edge handler and in the HTTP security layer through one filter-level handler; a failure of the login user lookup answers the AC-267 401 through the DM-18 failure handler | framework default error body | accepted (owner, 2026-11-29, revision 3.3; extended 2026-11-29, revision 3.4) |
| DM-23 | Startup ordering (owner decision OD-8): restart marking runs to completion before the queue-timeout writer, the execution-timeout writer and retention cleanup start, before HTTP serves requests and before the executor accepts a task. The hook is named in ADR-0003 section 9; the guarantee covers transactions of this service instance only (revision 3.4, E7) | restart marking in an `ApplicationRunner` or on `ApplicationReadyEvent`, which run after the web server and the scheduled triggers have started | accepted (owner, 2026-11-29, OD-8; in this spec since revision 3.4) |
| DM-24 | Other database errors and uncaught exceptions outside HTTP (E3): after a rollback of the worker's snapshot or RUNNING → COMPLETED transaction, the worker writes RUNNING → FAILED `SOLVER_ERROR` in a new transaction; a failed QUEUED → RUNNING leaves the job to the queue-timeout writer; scheduled writers log the job and process it again on a later run if still due; the scheduler's error handler and the executor's and scheduler's thread-factory uncaught-exception handlers log one NFR-8 event without a throwable | leave the job RUNNING until the execution-timeout writer marks it `EXECUTION_TIMEOUT`; the framework default handlers, which log the full exception text | accepted (owner, 2026-11-29, revision 3.4) |
| DM-25 | Lock wait timeout bound by one validated configuration properties type in `shared`, outside every `domain` package; the context refuses to start unless it is positive (S-10) | the value read separately by each transaction owner | accepted (owner, 2026-11-29, revision 3.4) |
| DM-26 | Scheduled-writer triggers (S-8): each of the three scheduled writers runs with a fixed delay equal to its interval, measured from the end of its previous run; their task scheduler has at least 3 threads | fixed-rate triggers; the framework's default one-thread scheduler shared by the three writers | accepted (owner, 2026-11-29, revision 3.4) |

## Technical acceptance criteria (EARS)

`api-live` here means Spring Boot or a repository test on Testcontainers PostgreSQL migrated by Flyway. "Persist no row" is checked in a fresh transaction after the request. `static` (SDD profile) covers grep checks and architecture rules, run with ArchUnit or Spring Modulith verification per D8. Error codes are the approved names from API design sections 4, 5 and 10.5. The ineligible-candidate code and the other open names are settled in slice 2 (OQ-7). Each struck criterion keeps its ID and names its replacement.

Terms used by the criteria (revision 3):

- Concealment-equal (round 2 suggestion 5): two responses are concealment-equal when their status codes are equal, their problem bodies are equal after removing `traceId` and `instance`, and their sets of response header names are equal.
- Mutating request: `POST` (all P0 writes, login and logout). Safe request: `GET`.
- Structural criteria that issue SQL directly and expect a constraint SQLSTATE (AC-3, AC-4, AC-5, AC-7, AC-11, AC-15–AC-19, AC-23, AC-24, AC-81, AC-96, AC-103, AC-154, AC-170, AC-189, AC-266) run as the schema owner. The constraint then answers, not a missing grant: AC-17 and AC-23 would otherwise meet 42501. Privilege criteria (AC-206, AC-259–AC-261, AC-299, AC-300, AC-302, AC-321, AC-327–AC-330, AC-367; AC-330 first issues its test-only grant as the schema owner), application-level persistence criteria (AC-104, AC-105) and every request-level test run as the runtime role (AC-207).

### Evidence probes (suggestion 16, F24, round 2)

- Statement capture: a test-only JDBC listener records, per connection and in order, the SQL text of every statement and each commit and rollback. It records no bind values and writes nothing to the application log. It serves AC-106, AC-107, AC-121, AC-125, AC-128, AC-177, AC-227, AC-228, AC-235, AC-246, AC-354, AC-366 and AC-380.
- Lock inspection: `pg_locks` joined with `pg_stat_activity`, queried from a separate connection while a barrier or a seam pause holds a writer.
- Transaction scope:
  - While a blocking test solver runs, `TransactionSynchronizationManager.isActualTransactionActive()` is false in the solver thread. `pg_stat_activity` shows no application connection `idle in transaction` and no open `xact_start` for the job (AC-52).
  - In GET handlers, `isCurrentTransactionReadOnly()` and `SHOW transaction_read_only` confirm a read-only transaction (AC-208).
  - When the application boundary starts a post-failure re-read, `isActualTransactionActive()` is false (AC-234).
- Snapshot consistency: the seam switch `COMMIT_BETWEEN_SNAPSHOT_READS` commits an assignment from another connection between two snapshot queries (AC-53, AC-163).
- Clock: a controllable `Clock` bean drives expiry, queue timeout, execution timeout and the expiry race (AC-62, AC-64, AC-166, AC-167, AC-174–AC-176, AC-305–AC-307, AC-337, AC-338, AC-341, AC-345, AC-352, AC-358–AC-360, AC-369, AC-381, AC-382). In these tests the queue-timeout and execution-timeout writers are triggered once per writer interval of controllable-clock time, so "timeout + writer interval" is measured on that clock (revision 3.3).
- Log capture: an in-memory appender records every log event of a test. The test runs with the log levels of the production configuration, so a test-only level can neither hide nor add an event (round 2 suggestion 2; AC-110, AC-153, AC-223, AC-244, AC-326, AC-335, AC-336, AC-339, AC-340, AC-342–AC-344, AC-369, AC-370, AC-379, AC-382).
- Process output capture (revision 3.4, E3): the test also captures the JVM's standard output and standard error for the duration of the request or run. Text written outside the logging framework, by a default uncaught-exception handler, a scheduler or container default or a direct print, is then checked like the log capture (AC-336, AC-343, AC-344).
- Lock-timeout probe (revision 3.3; revision 3.4, S-11): the test binding of the fault-injection seam reads `current_setting('lock_timeout')` on the transaction's own connection immediately before the first locking statement of each runtime transaction listed in NFR-3, and before the `INSERT` of the start insert, which issues no locking statement (AC-374). It runs only on the application's runtime connections, never on Flyway or fixture connections. The concurrency suite reads `deadlock_timeout` on a pooled application connection before its first race (AC-313).
- Catalog grant test (revision 3.3, S2; revision 3.4, E1): connected as the runtime role, the test reads effective privileges, not grant rows. It calls `has_table_privilege` for `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES` and `TRIGGER` on every table of the application schema and `flyway_schema_history`, and `has_column_privilege` for `SELECT`, `INSERT`, `UPDATE` and `REFERENCES` on every column of those tables. Effective privileges include those held through `PUBLIC` and through role membership, which `information_schema.role_table_grants` omits. The expected set expands each table-level privilege of the NFR-9 allow-list to every column of its table, because a table-level privilege also answers true for each column. A column-only grant (`SELECT (id)` on `audit_record`, the `UPDATE` columns) answers true for its columns and false at table level. The test compares both results with the expanded allow-list as sets (AC-327). It also reads the role's attributes in `pg_roles` and its memberships in `pg_auth_members` (AC-328), and `has_schema_privilege(…, 'CREATE')` for every schema and `has_sequence_privilege` for every sequence of the application schema (AC-329). Negative run: on its own fresh database, a test-only statement run as the schema owner grants `SELECT` on `flyway_schema_history` to `PUBLIC`, and the test must fail there (AC-330).
- Time-zone probe (round 2 suggestion 25): the test starts the JVM with default zone `America/New_York` and sets the session `TimeZone` `Asia/Kathmandu` on every pooled connection after connect (for example the pool's connection init SQL). Before the measured requests it asserts `ZoneId.systemDefault()` and `SHOW TimeZone` on a pooled connection (AC-287, AC-288).
- Call spies (test-only): count, per request, the Access caller lookups (AC-272), the invocations of `*Unscoped` read methods (AC-258) and the password encoder comparisons (AC-268).
- Executor probes (test-only): a task-end latch, a free-permit gauge and a solver-entered latch per job (AC-223–AC-226, AC-294, AC-304, AC-309, AC-351).
- Constraint-drop callback (round 3; revision 3.4, S-12): the AC-242 failing run drops the `assignment` exclusion constraint with a Flyway `afterMigrate` SQL callback that lives only under test resources, in a Flyway location enabled only for that run, applied to its own fresh Testcontainers database. A callback takes no version number, so it never takes or shifts a number in the version sequence of the schema and seed migrations; a repeatable `R__` migration was the alternative considered. The failing run asserts the constraint's absence before its iterations (AC-377). No other test shares that database, and every test that relies on a real 23P01 first asserts the constraint's presence (AC-376), so that evidence never depends on test order (AC-375).
- Direct-write proposal fixture (round 2 suggestion 24): for AC-70's replacement AC-289, AC-120, AC-150, AC-151, AC-155 and AC-290, the test inserts a COMPLETED job and its proposal rows directly. Target versions come from the current shift rows, policy values from the running properties, and fingerprints and windows are computed through `scheduling.api` from current state. Before the apply under test, the test first recomputes each fixture fingerprint with the apply-time inputs and asserts equality. A rejection then comes from the case under test and not from fixture drift.
- Live 55P03 (round 2 suggestion 29): a test connection holds the target shift row lock. The writer runs with a lock wait timeout shorter than the per-iteration test timeout (the ADR-0002 value or a test override). Its lock request then ends with 55P03 (AC-110, AC-114, AC-317).
- Live 40P01 (round 2 suggestion 29): a test connection locks the employee row. The manual confirmation locks the shift row and blocks on the employee row. When `pg_locks` shows the writer waiting, the test connection requests the writer's shift row. The test connection's session uses a `deadlock_timeout` longer than the writer's, so the writer's deadlock check runs first and the writer receives 40P01 (design intent, confirmed in slice 3; AC-110, AC-114, AC-317). This needs the writer's `deadlock_timeout` below its lock wait timeout (AC-313). Timing condition (revision 3.4, S-15): a waiting session runs its deadlock check once, `deadlock_timeout` after its wait began. The test connection therefore closes the cycle before the writer's `pg_locks.waitstart` + the writer's `deadlock_timeout`, and the probe asserts this before it evaluates the outcome; an iteration that misses the condition fails. The worker variant of AC-379 uses the same condition.
- Fault-injection seam `WritePathFaultInjection`, not shipped (F24): a hook inside the Scheduling and Optimization write paths and, since revision 3.4, at the probe points of the DM-22 and E3 criteria (one GET read, the Access caller-snapshot read and login user lookup, the worker, the scheduled writers and restart marking). Its production binding does nothing, and only the test sources contain the switching implementation (AC-109). The switches are:
  - `SKIP_OVERLAP_CHECK`, `SKIP_SHIFT_LOCK`, `SKIP_EMPLOYEE_LOCK`, `SKIP_JOB_LOCK`, `SKIP_DEPARTMENT_CHECK` (the employee lookup is no longer filtered by the shift's department).
  - `LOCK_FOR_UPDATE`: shift and employee locks in the pre-OD-2 mode.
  - `LOCK_PER_ID_IN_INPUT_ORDER`: the shift and employee batch locks issue one statement per ID in the caller's input order.
  - `PRE_LOCK_ENTITY_LOAD`: checks use a shift entity loaded before the lock.
  - `SKIP_POST_LOCK_REREAD`, `SKIP_POST_FAILURE_REREAD` (the boundary maps a SQLSTATE without the new-transaction re-read), `SKIP_REPLAY_BEFORE_STALE`, `FAIL_TASK_SUBMIT`, `COMMIT_BETWEEN_SNAPSHOT_READS`.
  - `WRITE_UNGRANTED_COLUMN` (revision 3.3, S3): the manual confirmation transaction also issues an `UPDATE` of `shift.required_headcount`, which the runtime role may not update, so the request meets a real 42501 (AC-331, AC-335).
  - `READ_UNGRANTED_TABLE` (revision 3.4, E2, E3): at its probe point the test binding issues `SELECT 1 FROM flyway_schema_history LIMIT 1` on the current connection. The runtime role has no privilege on that table, so the read meets a real 42501. Probe points: the read of `GET /departments/{departmentId}/shifts` (AC-332), the caller-snapshot read (AC-333), the login user lookup (AC-334) and the worker's snapshot capture (AC-337).
  - `NON_REQUEST_UNGRANTED_WRITE` (revision 3.4, E3): the worker's QUEUED → RUNNING or RUNNING → COMPLETED transaction, or one run of the queue-timeout writer, the execution-timeout writer or retention cleanup, also issues `UPDATE optimization_job SET owner_user_id = owner_user_id WHERE id = ?`, which the runtime role may not update, so that transaction meets a real 42501 (AC-337, AC-338, AC-340, AC-341).
  - `THROW_OUTSIDE_TRANSACTION` (revision 3.4, E3): the worker task or a scheduled-writer trigger throws an unchecked exception whose message carries a marker string, outside every transaction (AC-342, AC-343).
  - Pause points, each released by the test: `PAUSE_AFTER_SCOPED_LOOKUP` (manual confirmation, after the scoped shift lookup), `PAUSE_AFTER_POST_LOCK_READS` (apply, after its post-lock reads and clock read), `PAUSE_BETWEEN_CHILD_INSERTS` (worker RUNNING → COMPLETED, after its first child insert that references a `shift` or `employee` row), `PAUSE_BEFORE_COMPLETED` (revision 3.3: worker, after the solver returned and the worker's own execution-deadline check passed, before its RUNNING → COMPLETED transaction begins; AC-307), `PAUSE_IN_RESTART_MARKING` (revision 3.4, E7: restart marking, after its first job-row lock and before its last commit; AC-353, AC-354), `PAUSE_WRITER_BEFORE_UPDATE` (revision 3.4, E12: the execution-timeout writer, after its candidate read and before its `UPDATE`; NFR-4 AC-307 row).

  Tests also use a blocking test solver with scripted output. A real `23P01` (AC-20, AC-110, AC-113) comes from `SKIP_OVERLAP_CHECK` in a sequential test or from `SKIP_EMPLOYEE_LOCK` in a concurrent one. A real `23503` (AC-274) comes from `SKIP_DEPARTMENT_CHECK` with an other-department employee. A real `23505` on the `assignment` primary key at apply (AC-290) comes from `PAUSE_AFTER_POST_LOCK_READS`: while the apply is paused, a manual confirmation commits one of the proposal's assignment IDs on a non-target shift for an employee the proposal does not select. NFR-4 maps each concurrency criterion to its switch set.

### Time storage and row constraints

- SPEC-01-AC-1 [Ubiquitous, must, verify: api-live; refines BR-010, AC-019] The schema shall store every instant column as `timestamptz`.
- SPEC-01-AC-2 [Ubiquitous, must, verify: api-live; refines BR-010] The schema shall contain no `date` column other than `optimization_job.week_start` and `proposal_workload_change.week_start`.
- SPEC-01-AC-3 [Unwanted behavior, must, verify: api-live; refines AC-003, BR-002] IF a `shift` row is inserted with `ends_at` not after `starts_at`, THEN the database shall reject it with SQLSTATE 23514.
- SPEC-01-AC-4 [Unwanted behavior, must, verify: api-live; refines AC-003, BR-002] IF a `shift` row is inserted with `required_headcount` below 1, THEN the database shall reject it with SQLSTATE 23514.
- SPEC-01-AC-5 [Unwanted behavior, must, verify: api-live; refines AC-003] IF a column this spec does not list as nullable receives `NULL`, THEN the database shall reject the row with SQLSTATE 23502.
- SPEC-01-AC-6 [Unwanted behavior, must, verify: unit; refines AC-003, BR-002] IF the `Shift` domain factory receives an end not after its start or a headcount below 1, THEN it shall reject the input before any repository call.
- SPEC-01-AC-7 [Unwanted behavior, must, verify: api-live; refines BR-004, BR-005, BR-006] IF an `employee_availability`, `employee_absence`, `assignment` or bounded `employee_qualification` row is inserted with its end not after its start, THEN the database shall reject it with SQLSTATE 23514.
- SPEC-01-AC-8 [Event-driven, must, verify: unit; refines BR-010, AC-019] WHEN `BerlinWeek` is evaluated for 2026-10-19 and for 2027-03-22, it shall return intervals of 169 h and 167 h bounded by Monday 00:00 Europe/Berlin as UTC instants.
- SPEC-01-AC-9 [Event-driven, must, verify: unit; refines BR-010, AC-019] WHEN planned minutes are computed for the assignment 2026-12-06 22:00 → 2026-12-07 06:00 Europe/Berlin, the domain shall count 120 min in week 2026-11-30 and 360 min in week 2026-12-07.
- SPEC-01-AC-10 [Event-driven, must, verify: api-live; refines BR-010] WHEN the shifts of a department-week are read, the API shall return exactly the department's shifts with `starts_at` before the week end and `ends_at` after the week start.
- SPEC-01-AC-11 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01] IF an `optimization_job` row is inserted with a `week_start` that is not a Monday, THEN the database shall reject it with SQLSTATE 23514.
- ~~SPEC-01-AC-12 [Event-driven, must, verify: unit; refines BR-004] WHEN qualification validity is evaluated for a shift `[s, e)`, the domain shall accept a row only if `valid_from <= s` and `valid_until` is `NULL` or not before `e`.~~ Replaced by AC-94 (suggestion 25).
- SPEC-01-AC-13 [Event-driven, must, verify: unit; refines BR-005] WHEN availability rows `[a, b)` and `[b, c)` exist and a shift lies within `[a, c)`, the domain shall report the availability rule as satisfied.
- SPEC-01-AC-14 [Unwanted behavior, must, verify: api-live; refines BR-007] IF the configured minimum rest or weekly planned limit is missing or not positive, THEN the service shall fail at startup.
- SPEC-01-AC-94 [Event-driven, must, verify: unit; refines BR-004] WHEN qualification validity is evaluated for a shift `[s, e)`, the domain shall accept it only if the union of the employee's rows for the required qualification, with touching and overlapping rows merged, contains `[s, e)`.
- SPEC-01-AC-95 [Event-driven, must, verify: unit; refines BR-004] WHEN the employee's rows for the required qualification are `[a, b)` and `[b, open end)` and the shift starts before `b` and ends after `b`, the domain shall report the qualification rule as satisfied.
- SPEC-01-AC-96 [Unwanted behavior, must, verify: api-live; refines BR-002, BR-010; OQ-5 closed, O1] IF an instant with non-zero seconds or microseconds is inserted into an instant column of `shift`, `employee_availability`, `employee_absence` or `employee_qualification`, THEN the database shall reject the row with SQLSTATE 23514 under session `TimeZone` `UTC` and under `Asia/Kathmandu`.
- SPEC-01-AC-97 [Ubiquitous, must, verify: static; refines BR-007] The minimum rest and weekly planned limit shall be bound by exactly one validated configuration properties type, owned by Scheduling.
- SPEC-01-AC-98 [Event-driven, must, verify: api-live; refines AC-019, BR-010] WHEN the workload of week 2026-10-19 is read for an employee whose only assignment is 2026-10-24 22:00 → 2026-10-25 06:00 Europe/Berlin, the API shall return 540 planned minutes.
- SPEC-01-AC-99 [Event-driven, must, verify: api-live; refines AC-019, BR-010] WHEN the workload of week 2027-03-22 is read for an employee whose only assignment is 2027-03-27 22:00 → 2027-03-28 06:00 Europe/Berlin, the API shall return 420 planned minutes.
- SPEC-01-AC-100 [Event-driven, must, verify: api-live; refines AC-019, BR-010] WHEN the workload of week 2026-11-30 is read for an employee whose only assignment is 2026-12-06 22:00 → 2026-12-07 06:00 Europe/Berlin, the API shall return 120 planned minutes.
- SPEC-01-AC-101 [Event-driven, must, verify: api-live; refines AC-019, BR-010] WHEN the workload of week 2026-12-07 is read for the employee of AC-100, the API shall return 360 planned minutes, so the two weeks sum to the 480 elapsed minutes.
- ~~SPEC-01-AC-102 [State-driven, must, verify: api-live; refines AC-019, BR-010] WHILE the JVM default time zone is `America/New_York` and the PostgreSQL session `TimeZone` is `Asia/Kathmandu`, the API shall return the planned minutes of AC-98 to AC-101.~~ Replaced by AC-287 and AC-288 (round 2 suggestion 25).
- SPEC-01-AC-287 [State-driven, must, verify: api-live; refines AC-019, BR-010] WHILE the JVM default time zone is `America/New_York` and every pooled database connection has session `TimeZone` `Asia/Kathmandu` set after connect, as the time-zone probe asserts, the API shall return the planned minutes of AC-98 to AC-101.
- SPEC-01-AC-288 [Complex, must, verify: api-live; refines AC-019, BR-010, BR-007] WHILE the zones of AC-287 hold and the weekly planned limit is configured to 500 minutes, WHEN a manual confirmation adds an employee with no other assignment in week 2026-10-19 to the shift 2026-10-24 22:00 → 2026-10-25 06:00 Europe/Berlin, the API shall return the ineligible-candidate 409 with `WORKLOAD_LIMIT` in `reasonCodes`.

### Keys and the overlap guard

- SPEC-01-AC-15 [Unwanted behavior, must, verify: api-live; refines BR-003, BR-009] IF a second `assignment` row with an existing `(shift_id, employee_id)` is inserted, THEN the database shall reject it with SQLSTATE 23505.
- SPEC-01-AC-16 [Unwanted behavior, must, verify: api-live; refines BR-006] IF an `assignment` row is inserted whose copied interval differs from its shift's interval, THEN the database shall reject it with SQLSTATE 23503.
- SPEC-01-AC-17 [Unwanted behavior, must, verify: api-live; refines BR-006, BR-009] IF an update changes `starts_at` or `ends_at` of a shift that has an assignment, THEN the database shall reject it with SQLSTATE 23503.
- SPEC-01-AC-18 [Unwanted behavior, must, verify: api-live; refines BR-006, AC-007] IF two `assignment` rows for one employee with intersecting half-open intervals are inserted, THEN the database shall reject the second with SQLSTATE 23P01.
- SPEC-01-AC-19 [Event-driven, must, verify: api-live; refines BR-006, AC-007] WHEN two `assignment` rows for one employee touch (the first ends at the instant the second starts), the database shall accept both.
- SPEC-01-AC-20 [Unwanted behavior, must, verify: api-live; refines BR-006, BR-011] IF a manual confirmation fails with SQLSTATE 23P01 and the re-read finds no row with its `assignmentId`, THEN the API shall return the ineligible-candidate 409 with reason code `OVERLAP` and no database detail.
- ~~SPEC-01-AC-21 [Unwanted behavior, should, verify: api-live; refines BR-009] IF a writer receives SQLSTATE 23P01, THEN the service shall log one locking-defect event carrying the trace ID.~~ Replaced by AC-110 (F24, suggestion 22).
- ~~SPEC-01-AC-22 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, BR-009] IF an apply fails with SQLSTATE 23P01 or with 23505 on `(shift_id, employee_id)`, THEN the API shall return 409 `PROPOSAL_STALE` and persist no row of the batch.~~ Replaced by AC-112 and AC-113 (F11, F19).
- SPEC-01-AC-23 [Unwanted behavior, must, verify: api-live; refines BR-009, BR-012] IF a delete targets a `department`, `employee`, `shift`, `app_user`, `assignment` or `optimization_job` row that another row references, THEN the database shall reject it with SQLSTATE 23503.
- SPEC-01-AC-24 [Unwanted behavior, must, verify: api-live; refines BR-008] IF an `assignment` row with source `MANUAL` or `OPTIMIZATION` is inserted without `confirmed_by_user_id`, THEN the database shall reject it with SQLSTATE 23514.
- SPEC-01-AC-103 [Unwanted behavior, must, verify: api-live; refines BR-001] IF an `assignment` row is inserted whose `department_id` differs from the department of its shift or of its employee, THEN the database shall reject it with SQLSTATE 23503.
- SPEC-01-AC-104 [Unwanted behavior, must, verify: api-live; refines BR-009, AC-016, OPT-AC-06] IF the application persists an `assignment`, `optimization_job`, `optimization_proposal`, `proposal_change`, `optimization_apply_receipt` or `apply_receipt_assignment` row whose primary key already exists, THEN the database shall reject the statement with SQLSTATE 23505.
- SPEC-01-AC-105 [Unwanted behavior, must, verify: api-live; refines BR-009, AC-016] IF an insert of AC-104 is rejected, THEN the stored row with that key shall be unchanged.
- SPEC-01-AC-106 [Event-driven, must, verify: api-live; refines BR-009, AC-013] WHEN a transaction commits additions to a shift, its statement capture shall contain exactly one `UPDATE` of that shift row.
- SPEC-01-AC-107 [Ubiquitous, must, verify: api-live; refines BR-008, BR-009] The statement capture of every api-live write test shall contain no `UPDATE` or `DELETE` statement other than those NFR-5 lists.
- SPEC-01-AC-108 [Ubiquitous, must, verify: static; refines BR-008, BR-009] The assignment persistence type shall be immutable, with no setter and no participation in dirty checking.
- SPEC-01-AC-109 [Ubiquitous, must, verify: static; refines BR-009] The production artifact shall contain no implementation of the fault-injection seam that skips a check, a lock or a re-read.
- SPEC-01-AC-110 [Unwanted behavior, must, verify: api-live; refines BR-009] IF a writer receives SQLSTATE 23P01, 40P01 or 55P03, THEN the service shall log exactly one locking-defect event carrying the request's `traceId`.
- ~~SPEC-01-AC-111 [Unwanted behavior, must, verify: api-live; refines BR-011, BR-001] IF a write fails with SQLSTATE 23505, 23P01, 23503, 40P01 or 55P03, THEN the problem body shall contain no SQLSTATE, constraint, table or column name and no database message.~~ Replaced by AC-317 (revision 3.3, S3: every SQLSTATE).
- SPEC-01-AC-112 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06, OPT-BR-02, BR-009] IF an apply transaction fails with SQLSTATE 23505 or 23P01 and the receipt re-read by `job_id` in a new transaction finds a receipt with the caller and the requested `proposal_version`, THEN the API shall return 200 with that stored receipt.
- SPEC-01-AC-113 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, BR-009] IF an apply transaction fails with SQLSTATE 23505 or 23P01 and the receipt re-read finds no receipt, THEN the API shall return 409 `PROPOSAL_STALE` and persist no row of the batch.
- SPEC-01-AC-114 [Unwanted behavior, must, verify: api-live; refines BR-009, BR-012] IF a write transaction ends with SQLSTATE 40P01 or 55P03, THEN the API shall return 503 and persist no row from that transaction.
- SPEC-01-AC-290 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, OPT-AC-06, BR-009] IF an apply transaction fails with SQLSTATE 23505 on the `assignment` primary key and the receipt re-read finds no receipt, THEN the API shall return 409 `PROPOSAL_STALE` and persist no row of the batch.
- SPEC-01-AC-317 [Unwanted behavior, must, verify: api-live; refines BR-011, BR-001] IF a request fails with any SQLSTATE or with any `DataAccessException`, THEN the problem body shall contain no SQLSTATE, constraint, table or column name and no database message. Test: the SQLSTATEs of AC-20, AC-112–AC-114, AC-274 and AC-290, plus 42501 from `WRITE_UNGRANTED_COLUMN`.
- ~~SPEC-01-AC-318 [Unwanted behavior, must, verify: api-live; refines BR-011, BR-001] IF a request fails with a SQLSTATE that the Response mapping table does not list, or with a `DataAccessException` that carries no listed SQLSTATE, THEN the API shall return 500 with a problem body that carries the request's `traceId` and is otherwise equal for every such cause. Probe: `WRITE_UNGRANTED_COLUMN` (42501).~~ Replaced by AC-331 (revision 3.4, E2: login answers under DM-18, and reads and the HTTP security layer get their own probes, AC-332–AC-334).
- ~~SPEC-01-AC-319 [Unwanted behavior, must, verify: api-live; refines BR-011] IF the API returns the 500 of AC-318, THEN the log capture shall contain exactly one event for that request, carrying the SQLSTATE (the exception class name when there is none) and the `traceId`, and no database message.~~ Replaced by AC-335 and AC-336 (revision 3.4, E2 and E3: every DM-22 path, no throwable, process output captured).

DM-22 on every path (revision 3.4, E2):

- SPEC-01-AC-331 [Unwanted behavior, must, verify: api-live; refines BR-011, BR-001] IF a request other than login fails with a SQLSTATE that the Response mapping table does not list, or with a `DataAccessException` that carries no listed SQLSTATE, in a write boundary, a read or the HTTP security layer, THEN the API shall return 500 with a problem body that carries the request's `traceId` and is otherwise equal for every such cause. Probe: `WRITE_UNGRANTED_COLUMN` (42501).
- SPEC-01-AC-332 [Unwanted behavior, must, verify: api-live; refines BR-011, BR-001] IF the read of a GET handler fails with a SQLSTATE or a `DataAccessException`, THEN the API shall return the 500 of AC-331. Probe: `READ_UNGRANTED_TABLE` in the read of `GET /departments/{departmentId}/shifts`.
- SPEC-01-AC-333 [Unwanted behavior, must, verify: api-live; refines BR-011, BR-001, AC-018] IF the caller-snapshot read of the HTTP security layer fails with a SQLSTATE or a `DataAccessException`, THEN the API shall return the 500 of AC-331. Probe: `READ_UNGRANTED_TABLE` in the caller-snapshot read, once for a GET and once for a POST with a valid CSRF token.
- SPEC-01-AC-334 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018, BR-011] IF the user lookup of a login fails with a SQLSTATE or a `DataAccessException`, THEN the API shall return a 401 response concealment-equal to those of AC-267. Probe: `READ_UNGRANTED_TABLE` in the login user lookup.
- SPEC-01-AC-335 [Unwanted behavior, must, verify: api-live; refines BR-011] IF the API answers a request under DM-22 (AC-331–AC-334), THEN the log capture shall contain exactly one event for that request, carrying the SQLSTATE (the exception class name when there is none) and the `traceId`, with no throwable attached.
- SPEC-01-AC-336 [Unwanted behavior, must, verify: api-live; refines BR-011, AC-021] IF the API answers a request under DM-22 (AC-331–AC-334), THEN neither the log capture nor the captured process output shall contain the database message.

### Department isolation (OD-1)

- ~~SPEC-01-AC-115 [Unwanted behavior, must, verify: api-live; refines BR-001, BR-011] IF a manual confirmation on a shift in the caller's scope names the `employeeId` of an employee in another department, THEN the API shall return a response equal in status, `code`, `title` and `detail` to the response for a random UUID `employeeId`.~~ Replaced by AC-251 (round 2 suggestion 5).
- ~~SPEC-01-AC-116 [Complex, must, verify: api-live; refines BR-001, BR-011] WHILE the caller is scoped to both the shift's department and the employee's department, WHEN a manual confirmation names an employee of the other department, the API shall return the response of AC-115.~~ Replaced by AC-252.
- SPEC-01-AC-251 [Unwanted behavior, must, verify: api-live; refines BR-001, BR-011] IF a manual confirmation on a shift in the caller's scope names the `employeeId` of an employee in another department, THEN the API shall return a response concealment-equal to the response for a random UUID `employeeId`.
- SPEC-01-AC-252 [Complex, must, verify: api-live; refines BR-001, BR-011] WHILE the caller is scoped to both the shift's department and the employee's department, WHEN a manual confirmation names an employee of the other department, the API shall return a response concealment-equal to the response of AC-251.
- SPEC-01-AC-117 [Unwanted behavior, must, verify: api-live; refines BR-001, BR-011] IF a manual confirmation names an unknown or other-department `employeeId`, THEN the response shall contain no `reasonCodes` member.
- SPEC-01-AC-118 [Unwanted behavior, must, verify: api-live; refines BR-001, BR-012] IF a manual confirmation names an unknown or other-department `employeeId`, THEN no assignment row, no audit row and no shift version change shall persist.
- SPEC-01-AC-119 [Event-driven, must, verify: api-live; refines BR-001, BR-011] WHEN candidates are listed for a shift, the API shall return only employees whose `department_id` equals the shift's `department_id`.
- SPEC-01-AC-120 [Unwanted behavior, must, verify: api-live; refines BR-001, OPT-BR-01, OPT-AC-05] IF a stored proposal change names an employee whose department differs from the job's department, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.
- SPEC-01-AC-274 [Unwanted behavior, must, verify: api-live; refines BR-001, BR-011] IF a manual confirmation transaction fails with SQLSTATE 23503 from an `assignment` composite foreign key, THEN the API shall return a response concealment-equal to the response for a random UUID `employeeId`.

### Coverage, version and manual write

- SPEC-01-AC-25 [Ubiquitous, must, verify: api-live; refines BR-003] The API shall report a shift's `assignedHeadcount` as the count of its `assignment` rows.
- SPEC-01-AC-26 [Event-driven, must, verify: api-live; refines BR-009, AC-013] WHEN a transaction commits one or more new assignments for a shift, the shift's `version` shall be exactly 1 higher than before that transaction.
- SPEC-01-AC-27 [Unwanted behavior, must, verify: api-live; refines AC-013, BR-009] IF `expectedShiftVersion` differs from the locked shift's `version`, THEN the API shall return 409 `SHIFT_VERSION_CONFLICT` and persist no row.
- ~~SPEC-01-AC-28 [Unwanted behavior, must, verify: api-live; refines BR-003, AC-013] IF the locked shift already has `required_headcount` assignments, THEN the API shall return 409 `SHIFT_FULL` and persist no row.~~ Replaced by AC-291 (round 2 suggestion 27, DM-15).
- SPEC-01-AC-29 [Event-driven, must, verify: api-live; refines BR-001, BR-008, BR-012] WHEN a staffing manager in scope confirms an eligible candidate with the current version, the API shall return 201 and persist one `MANUAL` assignment row whose `confirmed_by_user_id` is the caller.
- SPEC-01-AC-291 [Unwanted behavior, must, verify: api-live; refines BR-003, AC-013] IF a manual confirmation carries the current `expectedShiftVersion` and the locked shift already has `required_headcount` assignments, THEN the API shall return 409 `SHIFT_FULL` and persist no row.
- ~~SPEC-01-AC-295 [Ubiquitous, must, verify: static; refines BR-006, BR-009] The production artifact shall contain no migration that drops or alters the `assignment` exclusion constraint; the test-only migration used by the AC-242 failing run lives only under test resources.~~ Replaced by AC-375 (revision 3.4, S-12: the drop is a test-only `afterMigrate` callback, not a versioned migration).
- ~~SPEC-01-AC-296 [Event-driven, must, verify: api-live; refines BR-006, BR-009] WHEN a test that relies on a real 23P01 (AC-20, AC-110, AC-113) starts, it shall first assert in `pg_constraint` that the `assignment` exclusion constraint exists (`contype = 'x'`).~~ Replaced by AC-376 (revision 3.4, S-12: AC-112 and AC-317 added).
- SPEC-01-AC-375 [Ubiquitous, must, verify: static; refines BR-006, BR-009] The production artifact shall contain no migration and no Flyway callback that drops or alters the `assignment` exclusion constraint.
- SPEC-01-AC-376 [Event-driven, must, verify: api-live; refines BR-006, BR-009] WHEN a test that relies on a real 23P01 (AC-20, AC-110, AC-112, AC-113, AC-317) starts, it shall first assert in `pg_constraint` that the `assignment` exclusion constraint exists (`contype = 'x'`).
- SPEC-01-AC-377 [Event-driven, must, verify: api-live; refines BR-006, BR-009] WHEN the AC-242 failing run starts, it shall first assert in `pg_constraint` that the `assignment` exclusion constraint is absent from its database.

### Lock coverage

- ~~SPEC-01-AC-30 [Event-driven, must, verify: api-live; refines AC-014, AC-015, BR-009] WHEN a manual confirmation enters its write phase, the API shall lock the shift row `FOR UPDATE` before the employee row.~~ Replaced by AC-121 (OD-2).
- SPEC-01-AC-31 [Ubiquitous, must, verify: api-live; refines BR-009] The manual confirmation shall acquire no lock on an `optimization_job` row.
- ~~SPEC-01-AC-32 [Event-driven, must, verify: api-live; refines OPT-FR-03, OPT-AC-05, BR-009] WHEN an apply enters its write phase, the API shall lock the job row, then every target shift row in ascending ID order, then every selected employee row in ascending ID order, before reading any revalidation input.~~ Replaced by AC-122 (OD-2).
- ~~SPEC-01-AC-33 [Unwanted behavior, must, verify: api-live; refines AC-014, BR-003] IF two manual confirmations for different employees claim the last open slot concurrently, THEN the shift shall hold exactly `required_headcount` assignments after both finish.~~ Replaced by AC-132 and AC-133 (F20).
- ~~SPEC-01-AC-34 [Unwanted behavior, must, verify: api-live; refines AC-015, BR-007] IF two manual confirmations concurrently assign one employee to two non-overlapping shifts less than the minimum rest apart, THEN the database shall persist at most one of them.~~ Replaced by AC-134 and AC-136 (F20).
- ~~SPEC-01-AC-35 [Unwanted behavior, must, verify: api-live; refines AC-015, BR-007] IF two manual confirmations concurrently assign one employee to two shifts whose combined planned minutes exceed the weekly limit in one Berlin week, THEN the database shall persist at most one of them.~~ Replaced by AC-135 and AC-136 (F20).
- ~~SPEC-01-AC-36 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, BR-006] IF a manual confirmation and an apply concurrently add one employee to overlapping shifts, THEN the database shall persist at most one of those assignments.~~ Replaced by AC-137 and AC-138 (F20).
- SPEC-01-AC-121 [Event-driven, must, verify: api-live; refines AC-014, AC-015, BR-009] WHEN a manual confirmation enters its write phase, the API shall lock the shift row `FOR NO KEY UPDATE` before it locks the employee row `FOR NO KEY UPDATE`.
- ~~SPEC-01-AC-122 [Event-driven, must, verify: api-live; refines OPT-FR-03, OPT-AC-05, BR-009] WHEN an apply enters its write phase, the API shall lock the job row `FOR UPDATE`, then every target shift row `FOR NO KEY UPDATE` in ascending ID order, then every selected employee row `FOR NO KEY UPDATE` in ascending ID order, before reading any revalidation input.~~ Replaced by AC-227 (round 2 W2: "ascending ID order" did not say whose order).
- SPEC-01-AC-123 [Unwanted behavior, must, verify: api-live; refines BR-009, BR-012] IF an operation that the propagation table marks MANDATORY is called without an active transaction, THEN it shall raise an error before issuing any statement.
- SPEC-01-AC-124 [Unwanted behavior, must, verify: api-live; refines BR-009] IF the employee lock operation receives an ID that has no `employee` row, THEN it shall raise an error that rolls back the calling transaction.
- SPEC-01-AC-125 [Event-driven, must, verify: api-live; refines BR-009] WHEN the employee lock operation is called, it shall issue exactly one locking statement for all requested IDs.
- SPEC-01-AC-126 [Unwanted behavior, must, verify: api-live; refines BR-009] IF two transactions call the employee lock operation concurrently with the same IDs in opposite input orders, THEN neither shall end with SQLSTATE 40P01.
- SPEC-01-AC-127 [Ubiquitous, must, verify: static; refines BR-009] Only classes of the `scheduling` module shall call the employee lock operation of `workforce.api`.
- SPEC-01-AC-128 [Ubiquitous, must, verify: api-live; refines BR-009] The statement capture of the manual confirmation and apply write paths shall show `FOR NO KEY UPDATE` on every `shift` and `employee` locking statement and no `FOR UPDATE` on those tables.
- SPEC-01-AC-129 [Unwanted behavior, must, verify: api-live; refines BR-009, OPT-AC-02, OPT-AC-05] IF a worker's RUNNING → COMPLETED transaction that inserts proposal rows referencing at least 2 shifts and 2 employees in unsorted order runs concurrently with a manual confirmation and an apply that lock the same shift and employee rows, THEN no transaction shall end with SQLSTATE 40P01.
- SPEC-01-AC-130 [Unwanted behavior, must, verify: api-live; refines AC-013, BR-009] IF two manual confirmations for different employees with `expectedShiftVersion` v run concurrently on a shift with at least 2 open slots, THEN exactly one shall return 201 and the other 409 `SHIFT_VERSION_CONFLICT`.
- SPEC-01-AC-131 [Event-driven, must, verify: api-live; refines AC-013, BR-009, BR-012] WHEN the race of AC-130 has finished, the shift shall have version v + 1, exactly one new assignment row and exactly one new audit row.
- SPEC-01-AC-132 [Unwanted behavior, must, verify: api-live; refines AC-014, BR-003] IF two manual confirmations for different employees with `expectedShiftVersion` v claim the last open slot concurrently, THEN exactly one shall return 201 and the other 409 `SHIFT_VERSION_CONFLICT`.
- SPEC-01-AC-133 [Event-driven, must, verify: api-live; refines AC-014, BR-003, BR-012] WHEN the race of AC-132 has finished, the shift shall hold exactly `required_headcount` assignments and version v + 1, with one new audit row and no row from the rejected request.
- SPEC-01-AC-134 [Unwanted behavior, must, verify: api-live; refines AC-015, BR-007] IF two manual confirmations concurrently assign one employee to two non-overlapping shifts less than the minimum rest apart, THEN exactly one shall return 201 and the other the ineligible-candidate 409 with `REST_VIOLATION` in `reasonCodes`.
- SPEC-01-AC-135 [Unwanted behavior, must, verify: api-live; refines AC-015, BR-007] IF two manual confirmations concurrently assign one employee to two shifts whose combined planned minutes exceed the weekly limit in one Berlin week, THEN exactly one shall return 201 and the other the ineligible-candidate 409 with `WORKLOAD_LIMIT` in `reasonCodes`.
- SPEC-01-AC-136 [Event-driven, must, verify: api-live; refines AC-015, BR-007, BR-012] WHEN the race of AC-134 or AC-135 has finished, the employee shall have exactly one new assignment and one new audit row, and the rejected shift's version shall be unchanged.
- ~~SPEC-01-AC-137 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, AC-015, BR-006] IF a manual confirmation and an apply concurrently add one employee to overlapping shifts, THEN exactly one shall succeed and the other shall return 409 (the ineligible-candidate code with `OVERLAP` for the manual request, `PROPOSAL_STALE` for the apply).~~ Replaced by AC-242 (round 2 W5: fixture pinned so that only the employee lock serializes the two writers).
- ~~SPEC-01-AC-138 [Event-driven, must, verify: api-live; refines OPT-AC-05, BR-006, BR-012] WHEN the race of AC-137 has finished, the employee shall hold exactly one of the two assignments, and the rejected request shall have left no assignment, audit or receipt row.~~ Replaced by AC-243.
- SPEC-01-AC-139 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, AC-015, BR-007] IF a manual confirmation on a shift outside the job's target shifts and an apply that selects the same employee run concurrently, and the two assignments are less than the minimum rest apart or together exceed the weekly limit of a Berlin week both intersect, THEN exactly one shall succeed and the other shall return 409 (`REST_VIOLATION` or `WORKLOAD_LIMIT` for the manual request, `PROPOSAL_STALE` for the apply).
- SPEC-01-AC-140 [Event-driven, must, verify: api-live; refines OPT-AC-05, BR-007, BR-012] WHEN the race of AC-139 has finished, the rejected request shall have left no assignment, audit or receipt row and no shift version change.
- SPEC-01-AC-141 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, OPT-BR-02] IF two COMPLETED proposals of different jobs for one department-week with shared target shifts are applied concurrently by their owners, THEN exactly one apply shall return 200 and the other 409 `PROPOSAL_STALE`.
- SPEC-01-AC-142 [Event-driven, must, verify: api-live; refines OPT-AC-05, OPT-AC-06, BR-012] WHEN the race of AC-141 has finished, exactly one of the two jobs shall have a receipt, all new assignment and audit rows shall belong to that job, and each target shift with additions shall have its version raised by exactly 1.
- SPEC-01-AC-227 [Event-driven, must, verify: api-live; refines OPT-FR-03, OPT-AC-05, BR-009] WHEN an apply enters its write phase, the API shall lock the job row `FOR UPDATE`, then all target shift rows `FOR NO KEY UPDATE` in one statement ordered by `id`, then all selected employee rows `FOR NO KEY UPDATE` in one statement ordered by `id`, before reading any revalidation input.
- SPEC-01-AC-228 [Ubiquitous, must, verify: api-live; refines BR-009] The statement capture of the manual confirmation and apply write paths shall show every `shift` and `employee` locking statement in the form `SELECT id … WHERE id = ANY(…) ORDER BY id FOR NO KEY UPDATE`.
- SPEC-01-AC-229 [Unwanted behavior, must, verify: api-live; refines BR-009] IF the employee lock operation receives one existing ID more than once, THEN it shall lock that row and return without error.
- SPEC-01-AC-230 [Unwanted behavior, must, verify: api-live; refines BR-009] IF two transactions call the employee lock operation concurrently with overlapping ID sets of different sizes in opposite input orders, one of them in a session with `enable_indexscan = off`, THEN neither shall end with SQLSTATE 40P01.
- SPEC-01-AC-231 [Unwanted behavior, must, verify: api-live; refines BR-009, OPT-AC-05] IF two transactions lock overlapping sets of shift rows of different sizes concurrently through the batch shift lock in opposite input orders, one of them in a session with `enable_indexscan = off`, THEN neither shall end with SQLSTATE 40P01.
- SPEC-01-AC-242 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, AC-015, BR-006] IF an apply for week 2026-11-30 that adds employee E to its target shift 2026-12-06 22:00 → 2026-12-07 06:00 Europe/Berlin and a manual confirmation that adds E to the shift 2026-12-07 00:00 → 08:00 Europe/Berlin of the same department, which is not a target shift of the job, run concurrently, THEN exactly one shall succeed and the other shall return 409 (the ineligible-candidate code with `OVERLAP` for the manual request, `PROPOSAL_STALE` for the apply).
- SPEC-01-AC-243 [Event-driven, must, verify: api-live; refines OPT-AC-05, BR-006, BR-012] WHEN the race of AC-242 has finished, E shall hold exactly one of the two assignments, and the rejected request shall have left no assignment, audit or receipt row.
- SPEC-01-AC-286 [Complex, must, verify: api-live; refines AC-013, BR-009] WHILE the seam pause `PAUSE_AFTER_SCOPED_LOOKUP` holds a manual confirmation with `expectedShiftVersion` v, WHEN another manual confirmation on that shift commits, the paused confirmation shall return 409 `SHIFT_VERSION_CONFLICT` after it resumes.

Lock wait timeout and deadlock timing (revision 3.4, S-10, S-15):

- SPEC-01-AC-372 [Ubiquitous, must, verify: static; refines BR-009] The lock wait timeout shall be bound by exactly one validated configuration properties type, located in `shared` and outside every `domain` package.
- SPEC-01-AC-373 [Unwanted behavior, must, verify: api-live; refines BR-009] IF the configured lock wait timeout is missing or not positive, THEN the application context shall fail to start.
- SPEC-01-AC-378 [Ubiquitous, must, verify: api-live; refines BR-009] No transaction in the runs of AC-126, AC-129, AC-230, AC-231 or of an NFR-4 race in its passing configuration shall end with SQLSTATE 55P03.

### Reviewed planning context at apply (S1)

- ~~SPEC-01-AC-37 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05] IF a manual confirmation committed on a target shift after the proposal was generated, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.~~ Replaced by AC-143 (F21).
- ~~SPEC-01-AC-38 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05] IF a competing proposal applied after generation added an assignment to a target shift, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.~~ Replaced by AC-144 (F21).
- SPEC-01-AC-39 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, OPT-BR-02] IF any target shift's current `version` differs from its `proposal_target_shift.shift_version`, THEN the apply shall return 409 `PROPOSAL_STALE`.
- ~~SPEC-01-AC-40 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, OPT-BR-02] IF a selected employee received an assignment intersecting the stored window in any department after generation, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.~~ Replaced by AC-145 (F21, OD-1).
- ~~SPEC-01-AC-41 [Event-driven, must, verify: api-live; refines OPT-FR-03, OPT-AC-05, OPT-BR-02] WHEN the only change since generation is an assignment of a selected employee entirely outside the stored window and the joint revalidation passes, the apply shall commit the batch.~~ Replaced by AC-146 (F21).
- SPEC-01-AC-42 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, OPT-BR-02] IF the running minimum rest or weekly planned limit differs from the value recorded in the proposal, THEN the apply shall return 409 `PROPOSAL_STALE`.
- SPEC-01-AC-43 [Unwanted behavior, must, verify: unit; refines OPT-BR-01, OPT-AC-05] IF two additions of one batch for one employee are each valid alone but together exceed the weekly limit or violate minimum rest, THEN the shared revalidation function shall reject the batch.
- SPEC-01-AC-44 [Event-driven, must, verify: api-live; refines OPT-BR-01, OPT-FR-02] WHEN an apply commits, every assignment row that existed before it shall be unchanged.
- SPEC-01-AC-45 [Event-driven, must, verify: api-live; refines OPT-BR-02] WHEN a proposal is saved, the service shall store one `proposal_target_shift` row with the snapshot version for every department shift intersecting the job week.
- ~~SPEC-01-AC-46 [Event-driven, must, verify: api-live; refines OPT-BR-02, BR-007] WHEN a proposal is saved, the service shall store the running minimum rest and weekly planned limit in minutes.~~ Replaced by AC-147 (F21).
- SPEC-01-AC-47 [Event-driven, must, verify: api-live; refines OPT-BR-02] WHEN a proposal is saved, the service shall store one `proposal_employee_context` row with window and 32-byte fingerprint for every employee in its changes.
- SPEC-01-AC-48 [Event-driven, must, verify: unit; refines OPT-BR-02, BR-007] WHEN the affected window is computed for proposed shifts inside week 2026-11-30 with a minimum rest of 660 min, the domain shall return `[2026-11-29T12:00Z, 2026-12-07T10:00Z)`.
- SPEC-01-AC-49 [Event-driven, must, verify: unit; refines OPT-BR-02] WHEN the fingerprint function receives the same facts in a different order, it shall return the same 32 bytes.
- SPEC-01-AC-50 [Unwanted behavior, must, verify: unit; refines OPT-BR-02] IF any canonical-form field of a row inside the window changes, THEN the fingerprint function shall return a different value.
- SPEC-01-AC-143 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05] IF a manual confirmation committed on a target shift after the snapshot was captured, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.
- SPEC-01-AC-144 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05] IF a competing proposal applied after the snapshot was captured added an assignment to a target shift, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.
- SPEC-01-AC-145 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, OPT-BR-02] IF a selected employee received an assignment intersecting the stored window after the snapshot was captured, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.
- SPEC-01-AC-146 [Event-driven, must, verify: api-live; refines OPT-FR-03, OPT-AC-05, OPT-BR-02] WHEN the only change since the snapshot was captured is an assignment of a selected employee entirely outside the stored window and the joint revalidation passes, the apply shall commit the batch.
- SPEC-01-AC-147 [Event-driven, must, verify: api-live; refines OPT-BR-02, BR-007] WHEN a proposal is saved, the service shall store, in minutes, the minimum rest and weekly planned limit read when the snapshot was captured.
- SPEC-01-AC-148 [Complex, must, verify: api-live; refines OPT-AC-05, OPT-BR-02] WHILE a blocking test solver holds a job RUNNING, WHEN a manual assignment commits on one of the job's target shifts, the apply of the later COMPLETED proposal shall return 409 `PROPOSAL_STALE`.
- SPEC-01-AC-149 [Complex, must, verify: api-live; refines OPT-AC-05, OPT-BR-02] WHILE a blocking test solver holds a job RUNNING, WHEN an assignment commits inside the window of an employee whom the solver output then selects, the apply of the later COMPLETED proposal shall return 409 `PROPOSAL_STALE`.
- SPEC-01-AC-150 [Unwanted behavior, must, verify: api-live; refines OPT-BR-01, OPT-AC-05] IF a stored proposal whose target versions, policy values and fingerprints all match current state contains two additions for one employee that together violate minimum rest or the weekly limit of an affected week, THEN the apply shall return 409 `PROPOSAL_STALE`.
- SPEC-01-AC-151 [Event-driven, must, verify: api-live; refines OPT-AC-05, BR-009] WHEN the apply of AC-150 has returned, no row shall have been persisted and every target shift version shall be unchanged.
- SPEC-01-AC-152 [Unwanted behavior, must, verify: unit; refines OPT-BR-01, OPT-BR-02, OPT-AC-03] IF the solver output joined with the snapshot fails Scheduling's joint revalidation, THEN the generation step shall derive `can_apply = false`.
- SPEC-01-AC-153 [Unwanted behavior, should, verify: unit; refines OPT-BR-01] IF the generation step derives `can_apply = false` because the joint revalidation failed, THEN it shall log one solver-defect event carrying the `optimizationId`.
- SPEC-01-AC-154 [Unwanted behavior, must, verify: api-live; refines OPT-BR-02, OPT-AC-03] IF an `optimization_proposal` row is inserted with `can_apply` true and `proposed_assigned_slots` not greater than `baseline_assigned_slots`, THEN the database shall reject it with SQLSTATE 23514.
- SPEC-01-AC-155 [Unwanted behavior, must, verify: api-live; refines OPT-BR-02, OPT-AC-05] IF the stored `context_form_version` is not supported by the running canonical-form function, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.
- SPEC-01-AC-156 [Event-driven, must, verify: unit; refines OPT-BR-02] WHEN a fact row intersecting the window is added to the input, the fingerprint function shall return a different value.
- SPEC-01-AC-157 [Event-driven, must, verify: unit; refines OPT-BR-02] WHEN a fact row entirely outside the window is added to the input, the fingerprint function shall return the same value.
- SPEC-01-AC-158 [Event-driven, must, verify: unit; refines OPT-BR-02, BR-007] WHEN an assignment that ends exactly at `window_starts_at` is added to the input, the fingerprint function shall return the same value.
- SPEC-01-AC-159 [Event-driven, must, verify: unit; refines OPT-BR-02] WHEN the fingerprint function receives the golden-vector input recorded in the Scheduling test sources, it shall return the recorded 32 bytes.
- SPEC-01-AC-160 [Ubiquitous, must, verify: static; refines OPT-BR-01, OPT-BR-02] The canonical form, the fingerprint, the affected window and the joint revalidation shall each have exactly one implementation, in Scheduling's domain, exposed through `scheduling.api`.
- SPEC-01-AC-161 [Ubiquitous, must, verify: static; refines OPT-BR-01] The `optimization` module shall depend on other modules only through their `api` packages.
- SPEC-01-AC-162 [Ubiquitous, must, verify: static; refines BR-010] `BerlinWeek` and the half-open interval value object shall each have exactly one implementation, in `shared`.
- SPEC-01-AC-163 [Unwanted behavior, must, verify: api-live; refines OPT-FR-01] IF another transaction commits an assignment between two read calls of one snapshot capture, THEN the captured snapshot shall not contain that assignment.
- SPEC-01-AC-280 [Ubiquitous, must, verify: static; refines OPT-BR-01, OPT-BR-02] The canonical form, fingerprint, affected window and joint revalidation functions of `scheduling.api` shall take parameters only of types declared in `scheduling.api` or `shared`.
- SPEC-01-AC-285 [Event-driven, must, verify: unit; refines OPT-BR-02] WHEN the fingerprint function receives two qualification rows with equal `qualification_code` and `valid_from`, one with `valid_until` null and one bounded, in either input order, it shall return the same 32 bytes.

### Job lifecycle (OPT-FR-01, OPT-FR-02)

- SPEC-01-AC-51 [State-driven, must, verify: api-live; refines OPT-AC-02] WHILE a job is QUEUED or RUNNING, the API shall answer its result request with 409 `OPTIMIZATION_NOT_READY`.
- SPEC-01-AC-52 [State-driven, must, verify: api-live; refines OPT-FR-01, OPT-AC-02] WHILE the solver runs for a job, the service shall hold no open database transaction for that job.
- SPEC-01-AC-53 [Event-driven, must, verify: api-live; refines OPT-FR-01] WHEN the snapshot is captured, the service shall read all snapshot rows in one read-only `REPEATABLE READ` transaction.
- SPEC-01-AC-54 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN a worker changes a job's status, the service shall write the new status under the job row lock only if the current status equals the expected prior status.
- SPEC-01-AC-55 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF a worker finishes a job whose status is no longer RUNNING, THEN the service shall persist no proposal row for it.
- SPEC-01-AC-56 [Event-driven, must, verify: api-live; refines OPT-FR-02, OPT-AC-02] WHEN a worker completes a job, the service shall insert the proposal header with all child rows and set COMPLETED in one transaction.
- SPEC-01-AC-57 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN the service starts, it shall set every QUEUED or RUNNING job to FAILED with `failure_code` and `finished_at` under each job row lock before the executor accepts a task.
- SPEC-01-AC-58 [Event-driven, must, verify: api-live; refines OPT-AC-02, BR-008] WHEN restart marking runs, the `assignment` table shall be unchanged.
- SPEC-01-AC-59 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01] IF a start is rejected with 503 because the executor is full, THEN no `optimization_job` row with that `optimizationId` shall persist.
- ~~SPEC-01-AC-60 [Unwanted behavior, should, verify: api-live; refines OPT-AC-01] IF an exact start replay arrives while the executor is full, THEN the API shall return 200 with the existing job.~~ Replaced by AC-351 (revision 3.4, E6: "full" defined as every permit held, with the read step before the permit).
- SPEC-01-AC-351 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01] IF an exact start replay arrives while every executor permit is held, THEN the API shall return 200 with the existing job. Test: an executor with 2 worker threads and queue capacity 2, four accepted starts whose blocking test solvers wait for release, the free-permit gauge at 0, then an exact replay of one of the four starts.
- SPEC-01-AC-164 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] IF a start's job insert transaction rolls back after the executor permit was reserved, THEN the permit shall be released, so that a following start on an otherwise idle executor of size 1 with queue 0 returns 202.
- ~~SPEC-01-AC-165 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN 20 starts are accepted with a worker that runs each task immediately and a solver that returns at once, every job shall reach COMPLETED or FAILED and none shall remain QUEUED.~~ Replaced by AC-222–AC-224 (round 2 W1: FAILED would hide an executor rejection).
- SPEC-01-AC-166 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF task submission fails after the job insert committed, THEN the job shall be FAILED with `failure_code = QUEUE_TIMEOUT` once the queue-timeout writer has run after the queue timeout elapsed.
- SPEC-01-AC-167 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN the queue-timeout writer runs, it shall set to FAILED, under each job's row lock and only if the status is still QUEUED, every job whose `created_at` is older than the queue timeout.
- SPEC-01-AC-168 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF the worker's QUEUED → RUNNING and the queue-timeout writer's QUEUED → FAILED run concurrently for one job, THEN exactly one of the two status changes shall persist.
- SPEC-01-AC-169 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF the worker's QUEUED → RUNNING compare-and-set finds a status other than QUEUED, THEN the worker shall not start the solver for that job.
- SPEC-01-AC-170 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF an `optimization_job` row is written with a `failure_code` other than `SERVICE_RESTARTED`, `QUEUE_TIMEOUT`, `EXECUTION_TIMEOUT` or `SOLVER_ERROR`, THEN the database shall reject it with SQLSTATE 23514.
- SPEC-01-AC-171 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF the solver throws for a RUNNING job, THEN the job shall become FAILED with `failure_code = SOLVER_ERROR`.
- ~~SPEC-01-AC-172 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01] IF two starts with one `optimizationId` and a different department or week run concurrently, THEN exactly one shall return 202 and the other 409 `OPTIMIZATION_ID_REUSED`.~~ Replaced by AC-281 (round 2 suggestion 20).
- ~~SPEC-01-AC-173 [Event-driven, must, verify: api-live; refines OPT-AC-01] WHEN the race of AC-172 has finished, exactly one job row shall exist, carrying the department and week of the request that returned 202.~~ Replaced by AC-282.
- ~~SPEC-01-AC-222 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN 20 starts are accepted one after another on an executor configured with 1 worker thread and queue capacity 0, each start issued once the previous job's test solver has returned and repeated after a 503 until it returns 202, every accepted job shall reach COMPLETED.~~ Replaced by AC-294 (round 3).
- SPEC-01-AC-223 [Event-driven, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] WHEN the run of AC-294 has finished, the log capture shall contain no task-rejection event from the executor.
- SPEC-01-AC-224 [Event-driven, must, verify: api-live; refines OPT-AC-01] WHEN the run of AC-294 has finished and the task-end latch shows the last task ended, a further start shall return 202.
- SPEC-01-AC-225 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] IF task submission fails once after the job insert committed (`FAIL_TASK_SUBMIT`), THEN a following start on the otherwise idle executor of AC-294 shall return 202.
- SPEC-01-AC-226 [Ubiquitous, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] The executor's internal work-queue capacity shall be at least the executor permit count.
- SPEC-01-AC-278 [Unwanted behavior, must, verify: api-live; refines OPT-FR-01] IF a snapshot read operation is called inside a READ COMMITTED transaction, THEN it shall raise an error before issuing any statement.
- SPEC-01-AC-279 [Unwanted behavior, must, verify: api-live; refines OPT-FR-01] IF a snapshot read operation is called inside a read-write transaction, THEN it shall raise an error before issuing any statement.
- SPEC-01-AC-281 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01] IF two starts with one `optimizationId` and a different department or week run concurrently while at least two executor permits are free, THEN exactly one shall return 202 and the other 409 `OPTIMIZATION_ID_REUSED`.
- SPEC-01-AC-282 [Event-driven, must, verify: api-live; refines OPT-AC-01] WHEN the race of AC-281 has finished, exactly one job row shall exist, carrying the department and week of the request that returned 202.
- SPEC-01-AC-293 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] IF the task submission fails after the job row was committed, THEN the start shall return 202 with the job `Location`, release the permit and log exactly one `executor.submit.failed` event carrying the job ID and `traceId`.
- SPEC-01-AC-294 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN 20 starts are accepted one after another on an executor configured with 1 worker thread and queue capacity 0, each start issued once the previous job's test solver has returned and repeated with the same `optimizationId` after a 503 until it returns 202, the number of `optimization_job` rows shall equal the number of 202 responses and every one of those jobs shall reach COMPLETED. Failing run: an executor whose internal queue is a `SynchronousQueue` with rejection mapped to 503 makes this criterion fail (a retry then returns 200 for a row that never ran, or the row count exceeds the 202 count).
- ~~SPEC-01-AC-297 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN a job has been RUNNING for longer than the execution timeout because its worker has not returned, the execution-timeout writer shall set it to FAILED with `failure_code = EXECUTION_TIMEOUT` and `finished_at`, and GET status shall report FAILED. Test: blocking test solver that never returns, controllable `Clock`.~~ Replaced by AC-306 (revision 3.3, OD-7: bound by execution timeout + writer interval).
- ~~SPEC-01-AC-298 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, OPT-BR-02] IF a worker reaches its RUNNING → COMPLETED step after the execution-timeout writer has marked the job FAILED, THEN the worker shall write no proposal row and leave the job FAILED, and the permit shall be released when the worker thread ends. Failing run: `SKIP_JOB_LOCK` with the compare-and-set predicate removed in a test-only variant.~~ Replaced by AC-358 (revision 3.4, E12: the status `CHECK` masked the failing run).
- SPEC-01-AC-358 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, OPT-BR-02] IF a worker reaches its RUNNING → COMPLETED step after the execution-timeout writer has marked the job FAILED, THEN the worker shall write no proposal row and leave the job FAILED, and the permit shall be released when the worker thread ends. Failing run: the worker's RUNNING → COMPLETED `UPDATE` without its compare-and-set predicate, in a test-only variant that also sets `failure_code` to `NULL`, because the status `CHECK` (COMPLETED ⇒ `failure_code` null) would otherwise reject the overwrite with 23514 and mask the missing predicate. The case is sequential, so no lock switch is needed. Recorded failing outcome: the job ends COMPLETED with an `optimization_proposal` row after the writer had marked it FAILED.

Startup ordering (revision 3.4, E7, OD-8, DM-23):

- SPEC-01-AC-352 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN the service starts on a database that holds a RUNNING job whose `started_at` is older than the execution timeout and a QUEUED job whose `created_at` is older than the queue timeout, with the initial delay of both timeout writers set to 0, both jobs shall end FAILED with `failure_code = SERVICE_RESTARTED`.
- SPEC-01-AC-353 [State-driven, must, verify: api-live; refines OPT-AC-02] WHILE restart marking is held at `PAUSE_IN_RESTART_MARKING`, the service shall answer no HTTP request. Test: a `GET /auth/csrf` sent while marking is held receives no response before the pause is released.
- SPEC-01-AC-354 [State-driven, must, verify: api-live; refines OPT-AC-02] WHILE restart marking is held at `PAUSE_IN_RESTART_MARKING`, the statement capture shall show no transaction of the queue-timeout writer, the execution-timeout writer or retention cleanup.

Hung workers, execution timeout and executor (revision 3.3; OD-6, OD-7, D2, D3, D4, A6):

- ~~SPEC-01-AC-303 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN the execution-timeout writer sets a job to FAILED with `EXECUTION_TIMEOUT`, the log capture shall contain exactly one `worker.hung` event for that job, carrying the job ID and a `traceId` and no exception text.~~ Replaced by AC-369 (revision 3.4, S-6 per OD-13: `worker.hung` means "execution timeout reached with no worker status write").
- SPEC-01-AC-369 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN the execution-timeout writer sets a job to FAILED with `EXECUTION_TIMEOUT`, which means that the execution timeout was reached with no worker status write (OD-13), the log capture shall contain exactly one `worker.hung` event for that job, carrying the job ID and a `traceId` and no exception text, whether the job's worker thread is still held or has already ended. Test: a test solver that never returns (thread held); the ended-thread case is AC-382.
- SPEC-01-AC-370 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN the worker itself sets a job from RUNNING to FAILED (AC-171, AC-337), the log capture shall contain no `worker.hung` event for that job.
- SPEC-01-AC-304 [Complex, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] WHILE both worker threads of an executor configured with 2 worker threads and queue capacity 2 are held by test solvers that never return, WHEN a third start arrives, the API shall return 202.
- SPEC-01-AC-305 [Complex, must, verify: api-live; refines OPT-AC-02] WHILE the hung workers of AC-304 still hold both threads, WHEN the controllable Clock has passed the third job's `created_at` + queue timeout + queue-timeout writer interval, the third job shall be FAILED with `failure_code = QUEUE_TIMEOUT`.
- SPEC-01-AC-306 [Complex, must, verify: api-live; refines OPT-AC-02] WHILE a job's worker is held by a test solver that never returns, WHEN the controllable Clock has passed the job's `started_at` + execution timeout + execution-timeout writer interval, the job shall be FAILED with `failure_code = EXECUTION_TIMEOUT` and `finished_at` set, in the database and in GET status.
- SPEC-01-AC-307 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, OPT-BR-02] IF the worker's RUNNING → COMPLETED transaction and the execution-timeout writer's RUNNING → FAILED transaction run concurrently for one job, THEN the end state shall be either COMPLETED with exactly one `optimization_proposal` row or FAILED with `failure_code = EXECUTION_TIMEOUT` and no `optimization_proposal` row. Test (NFR-4): the worker is held at `PAUSE_BEFORE_COMPLETED`, the controllable Clock is moved past `started_at` + execution timeout, then the worker and one writer run are released together at a barrier, 20 iterations.
- SPEC-01-AC-308 [Ubiquitous, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] The optimization executor's core pool size and maximum pool size shall each equal the configured worker-thread count.
- SPEC-01-AC-309 [Event-driven, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] WHEN two starts are accepted on an executor configured with 2 worker threads and queue capacity 2 and each job's blocking test solver waits for release, both jobs shall be RUNNING at the same time, with both solver-entered latches open before either solver is released. Failing run: core size 1 and maximum size 2 with an internal queue of 4 leave the second job QUEUED.
- ~~SPEC-01-AC-310 [Ubiquitous, must, verify: static; refines OPT-AC-01, OPT-AC-02] The worker-thread count, queue capacity, executor internal work-queue capacity, solver budget, execution timeout, queue timeout and the two timeout-writer intervals shall be bound by exactly one validated configuration properties type, owned by Optimization.~~ Replaced by AC-355 and AC-356 (revision 3.4, E8 per OD-14: no permit-count property; E9: retention period and cleanup interval added).
- ~~SPEC-01-AC-311 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01, OPT-AC-02] IF the Optimization properties break any startup rule listed under "Optimization properties" (worker threads below 1, queue capacity below 0, a non-positive duration, a configured permit count other than worker threads + queue capacity, an internal work-queue capacity below the permit count, an execution timeout not greater than the solver budget, or a queue timeout not greater than ⌈queue capacity ÷ worker threads⌉ × execution timeout), THEN the application context shall fail to start. Test: one context start per rule.~~ Replaced by AC-357 (revision 3.4, E8 per OD-14: the configured-permit-count case is dropped; E9: retention period and cleanup interval cases added).
- SPEC-01-AC-355 [Ubiquitous, must, verify: static; refines OPT-AC-01, OPT-AC-02, OPT-AC-06] The worker-thread count, queue capacity, executor internal work-queue capacity, solver budget, execution timeout, queue timeout, the two timeout-writer intervals, the proposal retention period and the retention cleanup interval shall be bound by exactly one validated configuration properties type, owned by Optimization.
- SPEC-01-AC-356 [Ubiquitous, must, verify: static; refines OPT-AC-01, OPT-AC-02] The Optimization properties type shall declare no permit-count property, and the executor permit count shall be computed only as worker threads + queue capacity.
- SPEC-01-AC-357 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01, OPT-AC-02, OPT-AC-06] IF the Optimization properties break any startup rule listed under "Optimization properties" (worker threads below 1, queue capacity below 0, a non-positive duration, an internal work-queue capacity below the permit count, an execution timeout not greater than the solver budget, or a queue timeout not greater than ⌈queue capacity ÷ worker threads⌉ × execution timeout), THEN the application context shall fail to start. Test: one context start per rule, with separate cases for a non-positive retention period and a non-positive retention cleanup interval.
- SPEC-01-AC-371 [Ubiquitous, must, verify: api-live; refines OPT-AC-02, OPT-AC-06] The task scheduler that triggers the queue-timeout writer, the execution-timeout writer and retention cleanup shall have a pool of at least 3 threads.

Lock waits outside HTTP (revision 3.3, D1):

- ~~SPEC-01-AC-312 [Event-driven, must, verify: api-live; refines BR-009, OPT-AC-02] WHEN a transaction listed in NFR-3 issues its first locking statement, the effective `lock_timeout` of its connection shall equal the configured lock wait timeout (lock-timeout probe).~~ Replaced by AC-374 (revision 3.4, S-11: the start insert issues no locking statement, and only runtime transactions are probed).
- SPEC-01-AC-374 [Event-driven, must, verify: api-live; refines BR-009, OPT-AC-02] WHEN a runtime read-write transaction listed in NFR-3 issues its first locking statement, or, for the start insert, its `INSERT`, the effective `lock_timeout` of its connection shall equal the configured lock wait timeout (lock-timeout probe).
- SPEC-01-AC-313 [Event-driven, must, verify: api-live; refines BR-009] WHEN the concurrency suite starts, it shall first assert that `deadlock_timeout` on a pooled application connection is less than the configured lock wait timeout.
- ~~SPEC-01-AC-314 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, BR-009] IF a transaction of the worker, the queue-timeout writer, the execution-timeout writer or retention cleanup ends with SQLSTATE 55P03 or 40P01, THEN the log capture shall contain exactly one locking-defect event carrying the job ID, the SQLSTATE and a `traceId`.~~ Replaced by AC-379 (revision 3.4, S-16: the scheduled writers skip locked job rows, so their branch had no real trigger; their database errors are covered by AC-340).
- SPEC-01-AC-379 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, BR-009] IF a worker status transaction ends with SQLSTATE 55P03 or 40P01, THEN the log capture shall contain exactly one locking-defect event carrying the job ID, the SQLSTATE and a `traceId`. Test: 55P03 while a test connection holds the job row `FOR UPDATE`; 40P01 while the worker's RUNNING → COMPLETED transaction, released from `PAUSE_BETWEEN_CHILD_INSERTS`, waits on a selected employee row that a test connection holds `FOR UPDATE`, and that test connection then requests the job row (timing condition of the Live 40P01 probe).
- SPEC-01-AC-380 [Event-driven, must, verify: api-live; refines OPT-AC-02, OPT-AC-06] WHEN the queue-timeout writer, the execution-timeout writer or retention cleanup locks a job row, the statement capture shall show `FOR UPDATE SKIP LOCKED` on that locking statement.
- ~~SPEC-01-AC-315 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF the worker's QUEUED → RUNNING or RUNNING → COMPLETED transaction ends with SQLSTATE 55P03, THEN the job shall end FAILED with `QUEUE_TIMEOUT` (from QUEUED) or `EXECUTION_TIMEOUT` (from RUNNING) and no `optimization_proposal` row once the matching timeout writer has run after its timeout. Test: a test connection holds the job row `FOR UPDATE` until the worker's 55P03.~~ Replaced by AC-381 and AC-382 (revision 3.4, S-17: the worker's RUNNING → FAILED transaction added; S-6 per OD-13: the `worker.hung` event of this path asserted).
- SPEC-01-AC-381 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF the worker's QUEUED → RUNNING, RUNNING → COMPLETED or RUNNING → FAILED transaction ends with SQLSTATE 55P03, THEN the job shall end FAILED with `QUEUE_TIMEOUT` (from QUEUED) or `EXECUTION_TIMEOUT` (from RUNNING) and no `optimization_proposal` row once the matching timeout writer has run after its timeout. Test: a test connection holds the job row `FOR UPDATE` until the worker's 55P03 and then releases it; the RUNNING → FAILED case uses a test solver that throws.
- SPEC-01-AC-382 [Event-driven, must, verify: api-live; refines OPT-AC-02] WHEN a job of AC-381 ends FAILED with `EXECUTION_TIMEOUT`, the log capture shall contain exactly one `worker.hung` event for that job, although its worker task has already ended (OD-13).
- ~~SPEC-01-AC-316 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, OPT-AC-06] IF the queue-timeout writer, the execution-timeout writer or retention cleanup cannot change a due job in one run because another transaction holds that job's row lock, THEN its first run after the lock is released shall change that job.~~ Replaced by AC-359 and AC-360 (revision 3.4, E13: the next run changes the job only if it is still due; S-16: the writers skip locked rows).
- SPEC-01-AC-359 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, OPT-AC-06] IF the queue-timeout writer, the execution-timeout writer or retention cleanup skips a due job in one run because another transaction holds that job's row lock, and the holder releases the lock without changing the job, THEN the writer's first run after the release shall change that job. Test: per writer, a test connection holds the job row `FOR UPDATE` during one run and then rolls back.
- SPEC-01-AC-360 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, OPT-AC-06] IF the holder of AC-359 makes the job no longer due before it releases the lock, THEN the writer's first run after the release shall leave that job unchanged. Test: per writer, the holder commits a change that ends the due state, and the controllable Clock passes the writer's timeout or `expires_at` while the holder is paused: a test connection that sets the job RUNNING (queue-timeout writer), the worker's RUNNING → COMPLETED held at `PAUSE_BETWEEN_CHILD_INSERTS` (execution-timeout writer), an apply held at `PAUSE_AFTER_POST_LOCK_READS` that then commits its receipt (retention cleanup).

Other database errors and uncaught exceptions outside HTTP (revision 3.4, E3, DM-24):

- SPEC-01-AC-337 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF the worker's snapshot capture or RUNNING → COMPLETED transaction ends with a SQLSTATE other than 55P03 and 40P01, or with a `DataAccessException` that carries no SQLSTATE, THEN the job shall be FAILED with `failure_code = SOLVER_ERROR` and no `optimization_proposal` row before the controllable Clock reaches `started_at` + execution timeout. Probes: `READ_UNGRANTED_TABLE` in the snapshot capture; `NON_REQUEST_UNGRANTED_WRITE` in RUNNING → COMPLETED.
- SPEC-01-AC-338 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF the worker's QUEUED → RUNNING transaction ends with a SQLSTATE other than 55P03 and 40P01, THEN the job shall end FAILED with `failure_code = QUEUE_TIMEOUT` once the queue-timeout writer has run after the queue timeout. Probe: `NON_REQUEST_UNGRANTED_WRITE` in QUEUED → RUNNING.
- SPEC-01-AC-339 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, BR-011] IF a worker transaction ends with a SQLSTATE other than 55P03 and 40P01, or with a `DataAccessException` that carries no SQLSTATE, THEN the log capture shall contain exactly one event for that job, carrying the job ID, the SQLSTATE (the exception class name when there is none) and a `traceId`, with no throwable attached. Tests: those of AC-337 and AC-338.
- SPEC-01-AC-340 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, OPT-AC-06, BR-011] IF a transaction of the queue-timeout writer, the execution-timeout writer or retention cleanup ends with any SQLSTATE or `DataAccessException`, THEN the log capture shall contain exactly one event for that job, carrying the job ID, the SQLSTATE (the exception class name when there is none) and a `traceId`, with no throwable attached. Probe: `NON_REQUEST_UNGRANTED_WRITE` in one run of each writer.
- SPEC-01-AC-341 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, OPT-AC-06] IF a scheduled-writer transaction failed as in AC-340, THEN the writer's first run after the fault is removed shall change that job if it is still due when re-read under the lock.
- SPEC-01-AC-342 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, BR-011] IF an unchecked exception escapes a worker task or a scheduled-writer trigger, THEN the log capture shall contain exactly one event for it, carrying the exception class name, a `traceId` and, when known, the job ID, with no throwable attached. Probe: `THROW_OUTSIDE_TRANSACTION`.
- SPEC-01-AC-343 [Unwanted behavior, must, verify: api-live; refines BR-011, AC-021] IF the exception of AC-342 escapes, THEN neither the log capture nor the captured process output shall contain its marker string.

Worker logs and snapshot types (revision 3.3, S4):

- ~~SPEC-01-AC-324 [Ubiquitous, must, verify: static; refines BR-011, AC-021] No snapshot read result type of `workforce.api` or `scheduling.api`, no input type of `scheduling.api` and no type of Optimization's planning model shall declare a field named `displayName` or `display_name`.~~ Replaced by AC-364–AC-366 (revision 3.4, S-2: field names alone missed nested types and renamed fields).
- SPEC-01-AC-364 [Ubiquitous, must, verify: static; refines BR-011, AC-021] No type in the transitive closure of field types of the snapshot read result types of `workforce.api` and `scheduling.api`, the input types of `scheduling.api` and the types of Optimization's planning model shall declare a field named `displayName` or `display_name`.
- SPEC-01-AC-365 [Ubiquitous, must, verify: static; refines BR-011, AC-021] Every `String`-typed field in the closure of AC-364 shall be on the allow-list recorded in the static test, which lists code and enumeration fields only.
- SPEC-01-AC-366 [Event-driven, must, verify: api-live; refines BR-011, AC-021] WHEN the snapshot capture runs, no statement in its statement capture shall contain the identifier `display_name` or a `*` select list.
- ~~SPEC-01-AC-325 [Unwanted behavior, must, verify: api-live; refines BR-011, AC-021] IF the test solver throws an exception whose message contains a fixture employee's display name, THEN the log capture shall not contain that display name.~~ Replaced by AC-344 (revision 3.4, E3: process output captured too).
- SPEC-01-AC-344 [Unwanted behavior, must, verify: api-live; refines BR-011, AC-021] IF the test solver throws an exception whose message contains a fixture employee's display name, THEN neither the log capture nor the captured process output shall contain that display name.
- SPEC-01-AC-326 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02, BR-011] IF the solver throws for a RUNNING job, THEN the log capture shall contain exactly one worker-failure event carrying the job ID, `SOLVER_ERROR` and the exception class name.

### Retention and applicability

- SPEC-01-AC-61 [Event-driven, must, verify: api-live; refines OPT-AC-06] WHEN retention cleanup processes a job, the service shall delete its proposal child rows under the job row lock only if no apply receipt exists and `expires_at` has passed.
- SPEC-01-AC-62 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05, OPT-AC-06] IF cleanup and apply run concurrently for one job, THEN the end state shall be either a receipt with intact proposal rows or purged proposal rows without a receipt.
- SPEC-01-AC-63 [Ubiquitous, must, verify: api-live; refines OPT-AC-06] Retention cleanup shall delete no row of `optimization_job`, `optimization_proposal`, `optimization_apply_receipt`, `apply_receipt_assignment`, `assignment` or `audit_record`.
- SPEC-01-AC-64 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06] IF the proposal's `expires_at` has passed and no receipt exists, THEN the apply shall return 409 `PROPOSAL_NOT_APPLICABLE` and persist no row.
- SPEC-01-AC-65 [Unwanted behavior, must, verify: api-live; refines OPT-BR-02, OPT-AC-03] IF the proposal has `can_apply` false or no changes, THEN the apply shall return 409 `PROPOSAL_NOT_APPLICABLE` and persist no row.
- SPEC-01-AC-174 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06] IF a proposal's `expires_at` has passed and no receipt exists, THEN the result request shall return no proposal content, also before retention cleanup has run.
- SPEC-01-AC-175 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06] IF a proposal's `expires_at` has passed and no receipt exists, THEN the result request shall return the same status and `code` before and after retention cleanup.
- SPEC-01-AC-176 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06, OPT-AC-05] IF the controllable clock passes `expires_at` after an apply request arrived and before the apply acquired the job lock, THEN the apply shall return 409 `PROPOSAL_NOT_APPLICABLE`.
- SPEC-01-AC-177 [Event-driven, must, verify: api-live; refines OPT-AC-06] WHEN cleanup has locked a job row, it shall re-read receipt existence and `expires_at` in a statement issued after the locking statement.

### Replay identity

- SPEC-01-AC-66 [Event-driven, must, verify: api-live; refines AC-016, BR-009] WHEN a manual request repeats a stored `assignmentId` with the same actor, shift, employee and `expectedShiftVersion`, the API shall return 200 with the stored receipt and write no row.
- SPEC-01-AC-67 [Unwanted behavior, must, verify: api-live; refines AC-016] IF a manual request reuses a stored `assignmentId` with a different actor, shift, employee or expected version, THEN the API shall return 409 `ASSIGNMENT_ID_REUSED` without any field of the stored row.
- SPEC-01-AC-68 [Unwanted behavior, must, verify: api-live; refines AC-016] IF a manual request uses the `assignmentId` of an `OPTIMIZATION` or `SEED` row, THEN the API shall return 409 `ASSIGNMENT_ID_REUSED`.
- ~~SPEC-01-AC-69 [Unwanted behavior, must, verify: api-live; refines AC-016, BR-009] IF two identical manual requests run concurrently, THEN exactly one assignment row and one audit row shall persist.~~ Replaced by AC-178 and AC-179 (F20).
- ~~SPEC-01-AC-70 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05] IF an `assignment_id` of the proposal already exists in `assignment` at apply, THEN the apply shall return 409 and persist no row.~~ Replaced by AC-289 (round 2 suggestion 26, DM-19).
- SPEC-01-AC-71 [Event-driven, must, verify: api-live; refines AC-017, BR-001] WHEN an in-scope reader requests an existing assignment by shift ID and assignment ID, the API shall return 200 with `assignmentId`, `shiftId`, `employeeId` and `confirmedAt` from that row.
- SPEC-01-AC-72 [Unwanted behavior, must, verify: api-live; refines AC-017] IF no assignment row has the requested ID for the requested shift, THEN the API shall return 404.
- SPEC-01-AC-73 [Event-driven, must, verify: api-live; refines OPT-FR-03, OPT-AC-06] WHEN the job owner repeats an apply with the applied `proposal_version`, the API shall return 200 with the stored receipt and write no row, also after expiry or cleanup.
- ~~SPEC-01-AC-74 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06] IF two applies for one job run concurrently, THEN exactly one receipt row and one set of batch assignment rows shall persist.~~ Replaced by AC-180 and AC-181 (F19, F20).
- SPEC-01-AC-75 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06] IF `expectedProposalVersion` differs from the stored `proposal_version`, THEN the API shall return 409 `PROPOSAL_VERSION_CONFLICT` and persist no row.
- SPEC-01-AC-76 [Event-driven, must, verify: api-live; refines OPT-AC-01] WHEN a start repeats a stored `optimizationId` with the same owner, department and week, the API shall return 200 with the existing job and insert no row.
- SPEC-01-AC-77 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01] IF a start reuses a stored `optimizationId` with a different owner, department or week, THEN the API shall return 409 `OPTIMIZATION_ID_REUSED` without any field of the stored job.
- SPEC-01-AC-178 [Unwanted behavior, must, verify: api-live; refines AC-016, BR-009] IF two identical manual requests run concurrently, THEN one shall return 201 and the other 200 with an identical receipt.
- SPEC-01-AC-179 [Event-driven, must, verify: api-live; refines AC-016, BR-009, BR-012] WHEN the race of AC-178 has finished, exactly one assignment row and one audit row shall exist and the shift version shall be v + 1.
- SPEC-01-AC-180 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06, OPT-BR-02] IF two applies for one job with the same `expectedProposalVersion` run concurrently, THEN both shall return 200 with identical receipts.
- SPEC-01-AC-181 [Event-driven, must, verify: api-live; refines OPT-AC-06, BR-012] WHEN the race of AC-180 has finished, exactly one receipt row, n assignment rows and n audit rows shall exist for the job.
- SPEC-01-AC-182 [Complex, must, verify: api-live; refines OPT-AC-06, OPT-BR-02] WHILE the test seam skips the job lock, WHEN two applies for one job with the same `expectedProposalVersion` run concurrently, the API shall return 200 with identical receipts to both.
- SPEC-01-AC-183 [Unwanted behavior, must, verify: api-live; refines AC-016, OPT-AC-01] IF a manual request or a start reuses a stored ID with a different intent, THEN the 409 response shall carry the same `title` and `detail` for every mismatch cause.
- SPEC-01-AC-184 [Unwanted behavior, must, verify: api-live; refines AC-016, OPT-AC-01] IF a manual request or a start reuses a stored ID with a different intent, THEN the 409 response shall carry no `Location` header.
- SPEC-01-AC-185 [Event-driven, must, verify: api-live; refines AC-017, BR-012] WHEN the same user re-authenticates after a service restart and replays a committed manual command with its original payload, the API shall return 200 with the stored receipt.
- SPEC-01-AC-186 [Event-driven, must, verify: api-live; refines OPT-AC-06, OPT-FR-03] WHEN the job owner re-authenticates after a service restart and replays a committed apply, the API shall return 200 with the stored receipt.
- SPEC-01-AC-187 [Event-driven, must, verify: api-live; refines OPT-FR-02, OPT-AC-06] WHEN a result or receipt is read more than once, including through a replay, the API shall return `changes[]`, `remainingGaps[]`, `workloadChanges[]` and `assignmentIds[]` in the order of their stored ordinals.
- SPEC-01-AC-275 [Event-driven, must, verify: unit; refines OPT-FR-02, OPT-AC-06] WHEN generation orders two changes whose target shifts have equal `starts_at` and whose `shift_id` values start with `7f` and `80`, the domain shall give the change with the `7f…` shift the lower ordinal.
- SPEC-01-AC-276 [Event-driven, must, verify: unit; refines OPT-FR-02, OPT-AC-06] WHEN generation orders two changes for one target shift whose `employee_id` values start with `7f` and `80`, the domain shall give the change with the `7f…` employee the lower ordinal.
- SPEC-01-AC-277 [Event-driven, must, verify: unit; refines OPT-FR-03, OPT-AC-06] WHEN an apply receipt is built from an `Applied` outcome, the assignment at receipt ordinal i shall be the assignment of change ordinal i for every i.
- SPEC-01-AC-289 [Unwanted behavior, must, verify: api-live; refines OPT-AC-05] IF an `assignment_id` of the proposal already exists in `assignment` when the apply runs its post-lock checks, THEN the apply shall return 409 `PROPOSAL_STALE` and persist no row.

### Application boundary (round 2 W3)

- SPEC-01-AC-232 [Ubiquitous, must, verify: static; refines BR-009, OPT-AC-06] The non-transactional boundary of manual confirmation shall be an application-layer class in `scheduling`, and those of start and apply application-layer classes in `optimization`, each without a transaction declaration and separate from the transactional class it calls.
- SPEC-01-AC-233 [Ubiquitous, must, verify: static; refines BR-009, BR-011] No class in a `web` package shall depend on a persistence type, a repository or a transaction API.
- SPEC-01-AC-234 [Event-driven, must, verify: api-live; refines BR-009, OPT-AC-06] WHEN the application boundary starts the post-failure re-read in the tests of AC-20, AC-112, AC-113, AC-281 and AC-290, `TransactionSynchronizationManager.isActualTransactionActive()` shall be false.
- SPEC-01-AC-235 [Event-driven, must, verify: api-live; refines BR-009, OPT-AC-06] WHEN a post-failure re-read runs, the statement capture shall show its statements after the rollback of the failed transaction, inside a new transaction.

### Audit

- SPEC-01-AC-78 [Event-driven, must, verify: api-live; refines AC-021, BR-012] WHEN a manual confirmation commits, its transaction shall contain exactly one `audit_record` row with actor, assignment, `occurred_at`, `action = ASSIGNMENT_CONFIRMED` and `outcome = SUCCEEDED`.
- SPEC-01-AC-79 [Event-driven, must, verify: api-live; refines OPT-AC-06, BR-012] WHEN an apply commits n additions, its transaction shall contain exactly n `audit_record` rows carrying its `optimization_id` (DM-5; OQ-4 closed, O1).
- SPEC-01-AC-80 [Unwanted behavior, must, verify: api-live; refines BR-012, AC-013] IF a write transaction rolls back, THEN no `audit_record` row from it shall persist.
- SPEC-01-AC-81 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06, AC-016] IF a second `audit_record` row for one `assignment_id` is inserted, THEN the database shall reject it with SQLSTATE 23505.
- SPEC-01-AC-82 [Ubiquitous, must, verify: api-live; refines AC-021, BR-011] The `audit_record` and `employee_absence` tables shall have no column for names, free text, request payloads, reason codes or absence reasons.
- SPEC-01-AC-188 [Ubiquitous, must, verify: static; refines BR-012] Only the `audit` module shall reference the `audit_record` persistence type.
- SPEC-01-AC-189 [Unwanted behavior, must, verify: api-live; refines BR-012, AC-021] IF an `audit_record` row is inserted with a `trace_id` that is not 32 lowercase hexadecimal characters, THEN the database shall reject it with SQLSTATE 23514.
- SPEC-01-AC-190 [Event-driven, must, verify: api-live; refines BR-012, AC-021] WHEN an audited write commits, its `audit_record.trace_id` shall equal the `traceId` the server generated for that request, also when the client sent a trace header.
- SPEC-01-AC-191 [Event-driven, must, verify: api-live; refines BR-012, OPT-AC-06] WHEN an apply commits, every `assignment.confirmed_at` and every `audit_record.occurred_at` of that apply shall equal the receipt's `applied_at`.
- SPEC-01-AC-192 [Event-driven, must, verify: api-live; refines BR-012, AC-021] WHEN a manual confirmation commits, its `audit_record.occurred_at` shall equal the `assignment.confirmed_at`.

### Access

- SPEC-01-AC-83 [Unwanted behavior, must, verify: api-live; refines BR-008, AC-018] IF a `DEPARTMENT_MANAGER` calls manual confirmation, start or apply, THEN the API shall return 403 and persist no row.
- ~~SPEC-01-AC-84 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF the target's department has no `user_department_scope` row for the caller, THEN the API shall return no field of the target and persist no row.~~ Replaced by AC-193 and AC-194 (F5).
- ~~SPEC-01-AC-85 [Unwanted behavior, must, verify: api-live; refines BR-001, OPT-AC-06] IF a caller other than `owner_user_id` requests a job's status, result or apply, THEN the API shall return the same response as for an unknown `optimizationId`.~~ Replaced by AC-197 (F5, F8).
- ~~SPEC-01-AC-86 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN the service has restarted, the API shall answer a request carrying a session cookie issued before the restart with 401.~~ Replaced by AC-241 (safe requests) and AC-238 (POST) (round 2 W4: with CSRF first, a POST without a token gets 403).
- SPEC-01-AC-241 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN the service has restarted, the API shall answer a safe request carrying a session cookie issued before the restart with 401.
- ~~SPEC-01-AC-87 [Unwanted behavior, must, verify: api-live; refines BR-001] IF an `app_user.password_hash` lacks an encoder `{id}` prefix or equals the user's synthetic plaintext password, THEN the seed validation test shall fail.~~ Replaced by AC-198 and AC-199 (F6).
- SPEC-01-AC-88 [Ubiquitous, must, verify: contract; refines OPT-BR-02, BR-009] The contract shall contain no operation that writes `department`, `job_role`, `qualification`, `employee`, `employee_qualification`, `employee_availability`, `employee_absence`, shift intervals, `app_user` or `user_department_scope`.
- ~~SPEC-01-AC-193 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a caller addresses a department, shift, assignment or job outside the caller's scope by an existing ID, THEN the API shall return 404 with `code`, `title` and `detail` equal to the response for a random UUID.~~ Replaced by AC-250 (round 2 suggestion 5).
- SPEC-01-AC-250 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a caller addresses a department, shift, assignment or job outside the caller's scope by an existing ID through any operation that takes a scoped ID, including the GET of an assignment by shift ID and assignment ID with the out-of-scope ID in either path position, THEN the API shall return a 404 response concealment-equal to the response for a random UUID.
- SPEC-01-AC-194 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a write addresses an existing ID outside the caller's scope, THEN no row shall persist.
- ~~SPEC-01-AC-195 [Event-driven, must, verify: api-live; refines BR-001, BR-008, AC-018] WHEN a request fails more than one check, the API shall answer with the first failing check in the order authentication (401), CSRF (403), role (403), request syntax (400), scoped lookup (404), replay, business checks.~~ Replaced by AC-236 and AC-237 (round 2 W4).
- SPEC-01-AC-236 [Event-driven, must, verify: api-live; refines BR-001, BR-008, AC-018] WHEN a mutating request fails more than one check, the API shall answer with the first failing check in the order CSRF (403), authentication (401), role (403), request syntax (400), scoped lookup (404), replay, business checks.
- SPEC-01-AC-237 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN a safe request fails more than one check, the API shall answer with the first failing check in the order authentication (401), role (403), request syntax (400), scoped lookup (404).
- ~~SPEC-01-AC-196 [Unwanted behavior, must, verify: api-live; refines BR-008, AC-018] IF a `DEPARTMENT_MANAGER` calls manual confirmation, start or apply, THEN the 403 response shall be equal in `code`, `title` and `detail` for an in-scope ID, an out-of-scope ID and a random UUID.~~ Replaced by AC-245 (round 2 suggestions 3 and 5).
- SPEC-01-AC-245 [Unwanted behavior, must, verify: api-live; refines BR-008, AC-018] IF a `DEPARTMENT_MANAGER` calls manual confirmation, start or apply, THEN the 403 responses shall be concealment-equal for an in-scope ID, an out-of-scope ID, a random UUID, a malformed path ID and a malformed body.
- ~~SPEC-01-AC-197 [Unwanted behavior, must, verify: api-live; refines BR-001, OPT-AC-06] IF a job's status, result or apply is requested, before or after the job was applied, by either the same-department staffing manager who is not the owner or the department manager of the job's department, THEN the API shall return the response that caller receives for a random `optimizationId`, equal in status, `code`, `title` and `detail`.~~ Replaced by AC-253 (round 2 suggestion 5).
- SPEC-01-AC-253 [Unwanted behavior, must, verify: api-live; refines BR-001, OPT-AC-06] IF a job's status, result or apply is requested, before or after the job was applied, by either the same-department staffing manager who is not the owner or the department manager of the job's department, THEN the API shall return a response concealment-equal to the response that caller receives for a random `optimizationId`.
- SPEC-01-AC-345 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018, OPT-AC-06] IF a job's status, result or apply is requested by a same-department staffing manager who is not the owner, by the department manager of the job's department, by a staffing manager whose scope lacks the job's department, or by the owner after the job's department was removed from the owner's scope, THEN in each job state QUEUED, RUNNING, FAILED, COMPLETED without receipt, COMPLETED with receipt and COMPLETED with passed `expires_at` and no receipt, the API shall return a response concealment-equal to the response that caller receives for a random `optimizationId`. Test: the 4 callers × 6 states × 3 operations matrix (revision 3.4, E4); it extends AC-250, AC-253 and AC-271, whose tests used COMPLETED jobs.
- SPEC-01-AC-198 [Unwanted behavior, must, verify: api-live; refines BR-001] IF any of the following holds for a seed user, THEN the seed validation test shall fail: `app_user.password_hash` lacks an allow-listed adaptive prefix (P0: `{bcrypt}`), `matches(syntheticPassword, password_hash)` is false, or `upgradeEncoding(password_hash)` is true.
- ~~SPEC-01-AC-199 [Ubiquitous, must, verify: static; refines BR-001] The seed and test source files shall contain no `{noop}` string.~~ Replaced by AC-263 (round 2 suggestion 9: wider path).
- SPEC-01-AC-263 [Ubiquitous, must, verify: static; refines BR-001] The files under `services/core-api/src/**` shall contain no `{noop}` string.
- ~~SPEC-01-AC-200 [Ubiquitous, must, verify: static; refines BR-001, AC-018] Every scoped read method of the Workforce, Scheduling and Optimization modules shall take the caller's permitted department IDs as a parameter, and job reads shall also take the caller's user ID.~~ Replaced by AC-254 (round 2 suggestion 6).
- SPEC-01-AC-254 [Ubiquitous, must, verify: static; refines BR-001, AC-018] Every scoped read method of the Workforce, Scheduling and Optimization modules shall take the caller's scope as a `PermittedDepartments` value, and job reads shall also take the caller's user ID.
- SPEC-01-AC-201 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN a scoped query runs against a fixture that contains a matching row outside the passed department IDs, it shall not return that row.
- SPEC-01-AC-202 [Ubiquitous, must, verify: static; refines BR-001] No class in a `web` package shall call a read method whose name ends in `Unscoped`.
- SPEC-01-AC-203 [Ubiquitous, must, verify: static; refines BR-001] The SQL and JPQL of each module shall name no table owned by another module.
- SPEC-01-AC-204 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN an authenticated request arrives, the API shall authorize it with the role, `enabled` flag and department scope read from Access during that request.
- ~~SPEC-01-AC-205 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a login fails for an unknown username, a wrong password or a disabled user, THEN the three 401 responses shall be equal in `code`, `title` and `detail`.~~ Replaced by AC-267 (round 2 suggestions 5 and 10).
- SPEC-01-AC-267 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a login fails for an unknown username, a wrong password, a disabled user with the correct password or a disabled user with a wrong password, THEN the four 401 responses shall be concealment-equal.
- SPEC-01-AC-206 [Unwanted behavior, must, verify: api-live; refines BR-012, BR-009] IF the runtime database role issues `UPDATE`, `DELETE` or `TRUNCATE` on `audit_record` or `assignment`, THEN the database shall reject it with SQLSTATE 42501.
- SPEC-01-AC-207 [Ubiquitous, must, verify: api-live; refines BR-012] The application shall connect with a database role that is not the Flyway migration role and owns no table.
- SPEC-01-AC-208 [Event-driven, must, verify: api-live; refines BR-008, BR-009] WHEN a GET handler runs, its database transaction shall be read-only.
- SPEC-01-AC-209 [Ubiquitous, must, verify: api-live; refines BR-001] The application context shall contain no `UserDetailsPasswordService` bean.
- SPEC-01-AC-210 [Event-driven, must, verify: api-live; refines BR-001] WHEN a user logs in, the user's `app_user` row shall be unchanged.
- SPEC-01-AC-211 [Ubiquitous, must, verify: contract; refines OPT-BR-02, BR-001] No response schema shall contain a field for a context fingerprint, an affected window, `context_form_version` or a proposal target-shift version.
- ~~SPEC-01-AC-212 [Ubiquitous, must, verify: api-live; refines BR-011, AC-021, OPT-BR-02] The log capture of every api-live test shall contain no display name, failed-login username, password, request body, bind value, PostgreSQL `DETAIL` text, fingerprint, window instant or proposal target-shift version.~~ Replaced by AC-244 (round 2 suggestion 2).
- SPEC-01-AC-244 [Ubiquitous, must, verify: api-live; refines BR-011, AC-021, OPT-BR-02] The log capture of every api-live test, run with the log levels of the production configuration, shall contain no display name, failed-login username, password, request body, bind value, PostgreSQL `DETAIL` text, fingerprint, window instant or proposal target-shift version.
- SPEC-01-AC-213 [Optional feature, must, verify: contract; refines OPT-BR-02, BR-001] WHERE `PROPOSAL_STALE` carries a category, the category shall be one of `SHIFT`, `EMPLOYEE` or `POLICY`.
- SPEC-01-AC-214 [Ubiquitous, must, verify: contract; refines OPT-BR-02, BR-001] The `PROPOSAL_STALE` problem shall contain no ID, instant or department other than the request's own `optimizationId`.
- SPEC-01-AC-215 [Ubiquitous, must, verify: api-live; refines BR-011] The JDBC connection shall run with `logServerErrorDetail=false`.

CSRF and authentication (round 2 W4):

- SPEC-01-AC-238 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN the service has restarted, the API shall answer a POST that carries a session cookie issued before the restart, the `XSRF-TOKEN` cookie and a matching `X-XSRF-TOKEN` header with 401.
- ~~SPEC-01-AC-239 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a mutating request carries no CSRF token, THEN the API shall return 403, with or without a valid session.~~ Replaced by AC-292 (round 3).
- SPEC-01-AC-292 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a mutating request (confirm, start, apply, login, logout) carries a valid session and an `XSRF-TOKEN` cookie but no `X-XSRF-TOKEN` header, or a header that differs from the cookie, THEN the API shall return 403 and persist no row; the test runs both cases for all five operations, and AC-240 applies to both.
- SPEC-01-AC-240 [Unwanted behavior, must, verify: api-live; refines BR-001, BR-012] IF a mutating request is rejected for its CSRF token, THEN no row shall persist.

Login CSRF and cookie-less headers (revision 3.4, E5):

- SPEC-01-AC-346 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a login with valid credentials carries no session cookie, no `XSRF-TOKEN` cookie and no `X-XSRF-TOKEN` header, THEN the API shall return 403.
- SPEC-01-AC-347 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a login from a client without an authenticated session is rejected with 403 for its CSRF token, THEN a following `GET /auth/session` from that client shall return 401.
- SPEC-01-AC-348 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a mutating request (confirm, start, apply, login, logout) carries an `X-XSRF-TOKEN` header but no `XSRF-TOKEN` cookie, THEN the API shall return 403. Test: all five operations, confirm, start, apply and logout with a valid session, login with valid credentials; AC-240 applies.
- SPEC-01-AC-349 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a logout is rejected with 403 for its CSRF token, THEN a following `GET /auth/session` with the same session cookie shall return 200 with the same `userId`.
- SPEC-01-AC-350 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a login with the valid credentials of user B is rejected with 403 for its CSRF token while the client holds an authenticated session of user A, THEN a following `GET /auth/session` with that session cookie shall return 200 with user A's `userId`.

Role, syntax and scope types (round 2 suggestions 3, 4, 6, 7):

- SPEC-01-AC-246 [Unwanted behavior, must, verify: api-live; refines BR-008, AC-018] IF the manual confirmation, start or apply use case is invoked directly, without the HTTP layer, for a caller whose role is `DEPARTMENT_MANAGER`, THEN it shall return the role-rejection outcome before issuing any statement.
- SPEC-01-AC-247 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a staffing manager sends a mutating request with a malformed body to an in-scope, an out-of-scope or a random path ID, THEN the three 400 responses shall be concealment-equal.
- SPEC-01-AC-248 [Unwanted behavior, must, verify: api-live; refines OPT-AC-01, AC-018] IF the API answers 400 for an invalid request field, THEN the problem `detail` shall name that field.
- SPEC-01-AC-249 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF the API answers 400 for an invalid request field, THEN the problem body shall not contain the submitted value.
- SPEC-01-AC-255 [Ubiquitous, must, verify: static; refines BR-001] Only classes of the `access` module shall construct a `PermittedDepartments` value.
- SPEC-01-AC-256 [Ubiquitous, must, verify: static; refines BR-001, AC-018] No read method of the Workforce, Scheduling or Optimization modules shall take a collection of department IDs as a parameter.
- SPEC-01-AC-257 [Ubiquitous, must, verify: static; refines BR-001] Only the classes on the `*Unscoped` allow-list (Module interactions, Scoped reads) shall call a read method whose name ends in `Unscoped`.
- SPEC-01-AC-258 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a request's scoped lookup misses, THEN that request shall invoke no read method whose name ends in `Unscoped`.

Column-level grants (round 2 suggestion 8):

- SPEC-01-AC-259 [Unwanted behavior, must, verify: api-live; refines BR-009, OPT-BR-02] IF the runtime database role issues an `UPDATE` of a `shift` column other than `version`, THEN the database shall reject it with SQLSTATE 42501.
- SPEC-01-AC-260 [Unwanted behavior, must, verify: api-live; refines OPT-AC-02] IF the runtime database role issues an `UPDATE` of an `optimization_job` column other than `status`, `started_at`, `finished_at` and `failure_code`, THEN the database shall reject it with SQLSTATE 42501.
- SPEC-01-AC-261 [Unwanted behavior, must, verify: api-live; refines OPT-AC-06, OPT-BR-02] IF the runtime database role issues an `UPDATE` of an `optimization_proposal` column other than `body_purged_at`, THEN the database shall reject it with SQLSTATE 42501.
- ~~SPEC-01-AC-262 [Unwanted behavior, must, verify: api-live; refines BR-001, BR-009] IF the runtime database role issues an `UPDATE` of any column of a Workforce or Access table other than the one `employee` column that ADR-0002 grants for row locking, THEN the database shall reject it with SQLSTATE 42501.~~ Replaced by AC-299 (revision 3.3, OD-5: the column is named).
- SPEC-01-AC-299 [Unwanted behavior, must, verify: api-live; refines BR-001, BR-009] IF the runtime database role issues an `UPDATE` of any column of a Workforce or Access table other than `employee.lock_anchor`, THEN the database shall reject it with SQLSTATE 42501.
- SPEC-01-AC-300 [Unwanted behavior, must, verify: api-live; refines BR-009, AC-021] IF the runtime database role issues `UPDATE employee SET display_name = …`, THEN the database shall reject it with SQLSTATE 42501.
- ~~SPEC-01-AC-301 [Event-driven, must, verify: api-live; refines BR-009, AC-015] WHEN the runtime database role issues `SELECT id FROM employee WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE` inside a transaction, in the same test as AC-300, the database shall return the requested IDs without error.~~ Replaced by AC-367 and AC-368 (revision 3.4, S-4: AC-300's 42501 aborts its transaction, and returned IDs did not prove the lock).
- SPEC-01-AC-367 [Event-driven, must, verify: api-live; refines BR-009, AC-015] WHEN the runtime database role issues `SELECT id FROM employee WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE` in a transaction separate from the one in which the `UPDATE` of AC-300 failed, in the same test, the database shall return the requested IDs without error.
- SPEC-01-AC-368 [Complex, must, verify: api-live; refines BR-009, AC-015] WHILE the transaction of AC-367 is open, WHEN a second connection issues `SELECT id FROM employee WHERE id = ? FOR NO KEY UPDATE NOWAIT` for one of its IDs, the database shall reject it with SQLSTATE 55P03.
- SPEC-01-AC-302 [Unwanted behavior, must, verify: api-live; refines BR-009] IF the runtime database role issues an `UPDATE` that sets `employee.lock_anchor` to a value other than 0, THEN the database shall reject it with SQLSTATE 23514.
- ~~SPEC-01-AC-320 [Event-driven, must, verify: api-live; refines BR-009, BR-012] WHEN the catalog grant test runs as the runtime database role, the table privileges from `information_schema.role_table_grants`, the column privileges from `information_schema.column_privileges` and the result of `has_table_privilege(…, 'TRUNCATE')` for every table of the application schema and `flyway_schema_history` shall equal the NFR-9 allow-list exactly.~~ Replaced by AC-327–AC-330 (revision 3.4, E1: `role_table_grants` omits `PUBLIC` grants, and role attributes, memberships, schema and sequence privileges were unchecked).
- SPEC-01-AC-327 [Event-driven, must, verify: api-live; refines BR-009, BR-012] WHEN the catalog grant test runs, the effective privileges of the runtime database role, read with `has_table_privilege` for `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES` and `TRIGGER` on every table of the application schema and `flyway_schema_history` and with `has_column_privilege` for `SELECT`, `INSERT`, `UPDATE` and `REFERENCES` on every column of those tables, shall equal the NFR-9 allow-list with each table-level privilege expanded to every column of its table.
- SPEC-01-AC-328 [Event-driven, must, verify: api-live; refines BR-009, BR-012] WHEN the catalog grant test runs, `pg_roles` shall show `rolsuper`, `rolcreaterole`, `rolcreatedb`, `rolreplication` and `rolbypassrls` false for the runtime database role, and `pg_auth_members` shall show it as a member of no role, including the Flyway owner role, `pg_read_all_data` and `pg_write_all_data`.
- SPEC-01-AC-329 [Event-driven, must, verify: api-live; refines BR-009, BR-012] WHEN the catalog grant test runs, `has_schema_privilege` shall report no `CREATE` for the runtime database role on any schema of the database, and `has_sequence_privilege` shall report no `USAGE`, `SELECT` or `UPDATE` for it on any sequence of the application schema.
- SPEC-01-AC-330 [Unwanted behavior, must, verify: api-live; refines BR-009, BR-012] IF a test-only statement, run as the schema owner on a fresh database, grants `SELECT` on `flyway_schema_history` to `PUBLIC`, THEN the catalog grant test shall fail on that database.
- SPEC-01-AC-321 [Unwanted behavior, must, verify: api-live; refines OPT-BR-02, OPT-AC-05] IF the runtime database role issues an `UPDATE` of any column of `proposal_change`, THEN the database shall reject it with SQLSTATE 42501.

Response caching (revision 3.3, S5; revision 3.4, S-1):

- ~~SPEC-01-AC-322 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN the API answers an authenticated GET of job status, job result, an assignment receipt (`/shifts/{shiftId}/assignments/{assignmentId}`) or shift candidates, with 200 and with 404, the response shall carry a `Cache-Control` header that contains `no-store`.~~ Replaced by AC-361 (revision 3.4, S-1: every API response).
- ~~SPEC-01-AC-323 [Ubiquitous, must, verify: static; refines BR-001, AC-018] No class in a `web` package shall set, add or override the `Cache-Control` header.~~ Replaced by AC-362 (revision 3.4, S-1: all main sources and configuration; `Expires`, `Pragma` and ETag filters included).
- SPEC-01-AC-361 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN the API answers any request under `/api/v1`, the response shall carry a `Cache-Control` header that contains `no-store`. Test: every operation of API design sections 2 and 10.2, including `GET /auth/csrf` (204), `POST /auth/login` and `POST /auth/logout` (204), `GET /auth/session`, `GET /departments` and the employee directory, each GET that takes an ID with 200 and with 404, and responses with status 400, 401, 403, 409, 500 and 503 produced by the probes of this spec.
- SPEC-01-AC-362 [Ubiquitous, must, verify: static; refines BR-001, AC-018] No source or configuration file under `services/core-api/src/main`, other than the HTTP security layer's header configuration, shall set, add or override `Cache-Control`, `Expires` or `Pragma`, register an ETag-generating filter, or disable the security layer's cache-control header writer.
- SPEC-01-AC-363 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN the API answers a request of the AC-361 test, the response shall carry no `ETag` and no `Last-Modified` header.

Passwords and login (round 2 suggestions 9, 10):

- SPEC-01-AC-264 [Ubiquitous, must, verify: static; refines BR-001] No class under `services/core-api/src/**` shall reference `NoOpPasswordEncoder`.
- SPEC-01-AC-265 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a user's stored `password_hash` carries an `{id}` prefix other than `{bcrypt}`, THEN a login with the matching password shall fail with a 401 response concealment-equal to those of AC-267.
- SPEC-01-AC-266 [Optional feature, could, verify: api-live; refines BR-001] WHERE the hash-prefix `CHECK` on `app_user.password_hash` is adopted, the database shall reject a row whose `password_hash` does not start with `{bcrypt}` with SQLSTATE 23514.
- SPEC-01-AC-268 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN a login attempt fails for any cause listed in AC-267, the password encoder shall have run exactly one comparison for that attempt.

Revocation during a session and the caller snapshot (round 2 suggestion 11):

- SPEC-01-AC-269 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a user's `enabled` is set to false while the user holds a session, THEN the user's next request shall return a 401 response concealment-equal to that of AC-241.
- SPEC-01-AC-270 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a request was answered 401 because the user was disabled, THEN the session shall be invalidated, so that the same session cookie still gets 401 after the user is enabled again.
- SPEC-01-AC-271 [Unwanted behavior, must, verify: api-live; refines BR-001, AC-018] IF a department is removed from a user's scope while the user holds a session, THEN the user's next request for a resource of that department shall return a 404 response concealment-equal to the response for a random UUID.
- SPEC-01-AC-272 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN a request is processed, the Access caller lookup shall run exactly once for that request.

### Seed and platform

- ~~SPEC-01-AC-89 [Optional feature, must, verify: api-live; refines OPT-FR-01] WHERE the `demo` profile is active, Flyway shall apply the seed location after the schema migrations.~~ Replaced by AC-216: seed files share the version sequence, so seed and schema migrations interleave.
- SPEC-01-AC-90 [State-driven, must, verify: api-live; refines BR-009] WHILE the `demo` profile is inactive, Flyway shall apply schema migrations only and leave every Workforce, Scheduling, Access, Optimization and Audit table empty.
- SPEC-01-AC-91 [Event-driven, must, verify: api-live; refines OPT-FR-01, BR-002, BR-003] WHEN the demo seed is applied, the database shall contain 3 departments, 20 employees, shifts on 7 Berlin days of week 2026-11-30 and the ICU night shift with headcount 3 and 2 assignments.
- SPEC-01-AC-92 [Unwanted behavior, should, verify: api-live; refines OPT-BR-01] IF a seed assignment violates a hard rule (department, qualification, availability, absence, overlap, rest, weekly limit or capacity), THEN the seed validation test shall fail.
- SPEC-01-AC-93 [Ubiquitous, must, verify: api-live; refines BR-009] The schema migrations shall complete without error on PostgreSQL 18.
- SPEC-01-AC-216 [Optional feature, must, verify: api-live; refines OPT-FR-01] WHERE the `demo` profile is active, Flyway shall resolve the seed location together with the schema location and apply both in one version order.
- ~~SPEC-01-AC-217 [Unwanted behavior, must, verify: api-live; refines BR-009, OPT-BR-02] IF a seed migration inserts or changes a shift or assignment in a department-week that an earlier migration already populated, THEN the seed validation test shall fail.~~ Replaced by AC-283 (round 2 suggestion 21: deletes included).
- SPEC-01-AC-283 [Unwanted behavior, must, verify: api-live; refines BR-009, OPT-BR-02] IF a seed migration inserts, updates or deletes a shift or assignment in a department-week that an earlier migration already populated, THEN the seed validation test shall fail.
- SPEC-01-AC-284 [Event-driven, must, verify: api-live; refines BR-009, OPT-BR-02] WHEN the seed validation test runs on the seed location plus a test-only seed migration that inserts one assignment into an already populated department-week, the test shall fail.
- SPEC-01-AC-218 [Event-driven, must, verify: api-live; refines BR-009] WHEN Flyway migrates a fresh non-demo database and a fresh demo database, `validate` shall pass on both.
- SPEC-01-AC-219 [Ubiquitous, must, verify: static; refines BR-009] The `demo` profile shall use a database and a volume that no other profile uses.
- SPEC-01-AC-220 [Event-driven, must, verify: api-live; refines BR-001, AC-018] WHEN the demo seed is applied, Access shall contain exactly the six seed users listed under Seed data, with their roles, scopes and `enabled` values.
- SPEC-01-AC-221 [Ubiquitous, should, verify: static; refines BR-001] The run documentation of the `demo` profile shall state that it is for local use only and that its passwords are published synthetic values.
- SPEC-01-AC-273 [Ubiquitous, must, verify: static; refines BR-001] The compose file of the `demo` profile shall publish the application port and the demo database port bound to `127.0.0.1` only.

## Edge cases

| Case | Handling in this model |
| --- | --- |
| Shift crossing a Berlin week boundary | Returned for both weeks (intersection). Planned minutes split per AC-9 and AC-100/AC-101. Can be a target shift of jobs for both weeks (OQ-1); the shift version catches a second apply |
| DST nights | 2026-10-24 22:00 → 2026-10-25 06:00 Berlin lasts 9 h and 2027-03-27 22:00 → 2027-03-28 06:00 lasts 7 h (AC-98, AC-99). Elapsed minutes come from instants. Uses test fixtures, not seed |
| Non-UTC JVM or database session zone | Results unchanged (AC-287, AC-96). The DST night counts 540 minutes also on the write path (AC-288) |
| Touching assignments | Accepted by the constraint (AC-19); the rest rule may still reject them in the domain |
| Candidate already on the shift | `UNIQUE (shift_id, employee_id)`; the domain reports `OVERLAP` because the existing assignment intersects the shift |
| Unknown or other-department `employeeId` | One fixed response for both cases, no `reasonCodes`, no row (AC-251, AC-117, AC-118). The composite FKs reject a crafted insert (AC-103), and a `23503` that reaches the boundary gets the same fixed response (AC-274) |
| Manager scoped to two departments posts department A's employee to a department B shift | Same fixed response (AC-252): scope does not make a cross-department assignment valid (BR-001) |
| Manual request uses a not yet applied proposal ID | Accepted as a new manual assignment because the ID is free; the later apply returns `PROPOSAL_STALE` (AC-289, AC-290) |
| Replay after its own commit changed the version | Exact replay compares the stored `expected_shift_version`, not the current version (AC-66) |
| Two confirmations with one version race for the last slot | The loser gets `SHIFT_VERSION_CONFLICT`, not `SHIFT_FULL` (DM-15, AC-132). `SHIFT_FULL` needs the current version (AC-291) |
| Duplicate IDs passed to a lock operation | Deduplicated before the statement; no error (AC-229) |
| Concurrent duplicate start or manual request with one ID | The primary key settles it. The loser re-reads in a new transaction and answers replay or `*_ID_REUSED` (AC-281, AC-178) |
| Concurrent duplicate start while only one permit is free | The loser may get 503 although the winner was accepted. The client reconciles with GET status, and an exact replay then returns 200 (AC-351). AC-281 therefore requires two free permits |
| Exact start replay while every permit is held | The read step (scope lookup and replay read) runs before the permit, so the replay answers 200 (AC-351) |
| Finished task has released its permit, its thread is still busy | The executor queues the next submission instead of rejecting it (AC-223, AC-226) |
| Task submission fails after the job committed | The permit is released at once (AC-225). The job stays QUEUED until the queue-timeout writer sets FAILED `QUEUE_TIMEOUT` (AC-166) |
| Worker and queue-timeout writer race | Compare-and-set predicate on the expected prior status; exactly one wins, with or without the job lock (AC-168, AC-169) |
| Worker never returns | The execution-timeout writer sets FAILED `EXECUTION_TIMEOUT` by `started_at` + execution timeout + writer interval and logs one `worker.hung` event (AC-306, AC-369). The thread and permit stay held |
| Execution timeout reached after the worker task already ended (55P03, failed RUNNING → FAILED write) | The execution-timeout writer still marks the job and logs `worker.hung`, which means "no worker status write", not "thread held" (OD-13; AC-369, AC-382) |
| Worker's own RUNNING → FAILED write | No `worker.hung` event for that job (AC-370) |
| Two hung workers on 2 threads (OD-6) | A third start with a free permit answers 202 and its job ends FAILED `QUEUE_TIMEOUT` (AC-304, AC-305). Later starts do the same until the queue permits are used up, then answer 503 until restart. No admission rule |
| Worker reaches COMPLETED while the execution-timeout writer marks the job | Compare-and-set on RUNNING: COMPLETED with one proposal, or FAILED `EXECUTION_TIMEOUT` with none (AC-307, AC-358) |
| Two starts on 2 idle threads | Both run at once; core pool size equals maximum size (AC-308, AC-309) |
| Inconsistent Optimization properties, including a non-positive retention period or cleanup interval | The application context does not start (AC-357). No permit-count property exists to be inconsistent (OD-14, AC-356) |
| Lock timeout or deadlock in a worker status transaction | Rollback and one locking-defect event (AC-379). The worker does not retry, and the timeout writer settles the job (AC-381); from RUNNING it logs `worker.hung` (AC-382). Restart marking: OQ-11 |
| Scheduled writer meets a locked job | `SKIP LOCKED` skips it without waiting (AC-380). The first run after the release changes it if still due (AC-359) and leaves it unchanged if the holder made it not due (AC-360) |
| Other database error in the worker | Snapshot or COMPLETED transaction: FAILED `SOLVER_ERROR` written by the worker in a new transaction (AC-337). QUEUED → RUNNING: the queue-timeout writer settles the job (AC-338). One event with the SQLSTATE, no throwable (AC-339) |
| Database error in a scheduled writer | Rollback, one event with the job ID and SQLSTATE (AC-340), retried on a later run if still due (AC-341) |
| Unchecked exception escapes a worker task or scheduler trigger | One event with the class name and `traceId`, no message in the log or in standard output and error (AC-342, AC-343) |
| Unmapped SQLSTATE or `DataAccessException` in a request | Write boundary, GET read or caller-snapshot read: 500 with one static problem body and the `traceId` (AC-331–AC-333, AC-317). Login user lookup: the AC-267 401 (AC-334). One event with the SQLSTATE only, no throwable, no database message in the log or process output (AC-335, AC-336). 503 for temporary failures: OQ-7 |
| Solver exception message contains a name | The worker logs job ID, `SOLVER_ERROR` and exception class only; neither the log nor the process output contains the name (AC-326, AC-344) |
| Restart while a RUNNING and a QUEUED job are past their timeouts | Restart marking completes first (OD-8), so both end `SERVICE_RESTARTED`, not `EXECUTION_TIMEOUT` or `QUEUE_TIMEOUT` (AC-352); no HTTP request is answered and no scheduled writer runs meanwhile (AC-353, AC-354) |
| Job status, result or apply by a non-owner, a department manager, an out-of-scope caller or after scope removal, in any job state | Concealment-equal to a random ID in QUEUED, RUNNING, FAILED and every COMPLETED variant (AC-345) |
| Login or logout without a CSRF cookie, or rejected for its token | 403; the session is unchanged: no session stays 401, an existing session keeps its user (AC-346–AC-350) |
| POST with a pre-restart session and a valid `XSRF-TOKEN` | CSRF passes because the token lives in the cookie, then authentication answers 401 (AC-238) |
| User disabled during a session | 401 on the next request and the session is invalidated (AC-269, AC-270) |
| Department removed from a user's scope during a session | Unknown-ID 404 for that department's resources (AC-271) |
| Two changes with equal `starts_at` and UUIDs on both sides of `80…` | Pinned unsigned-byte comparator; the `7f…` ID first (AC-275, AC-276) |
| Lost response, row in flight | GET returns 404 until commit; 404 is not proof of failure (API design 4); a same-ID replay reconciles |
| Apply loser while the job lock is missing (defect) | The replay-before-stale receipt re-read returns the stored receipt (AC-182) |
| Service restart during apply | The transaction either committed (receipt exists, replay returns it) or rolled back (no rows). Restart marking touches QUEUED/RUNNING jobs only |
| Service restart during solve | Job marked FAILED `SERVICE_RESTARTED` before any scheduled writer, HTTP request or executor task (AC-57, AC-352; OD-8). Sessions are lost (D7), so the client re-authenticates and replays as the same user (AC-185, AC-186). The 401 vs pending-command question is OQ-10 |
| Configuration change between snapshot and apply | Needs a restart. The recorded policy differs, so apply returns `PROPOSAL_STALE` (AC-42) |
| Canonical form changed in a release | Older proposals carry an unsupported `context_form_version`, so apply returns `PROPOSAL_STALE` (AC-155) |
| Department-week without shifts, or no feasible addition | Proposal with zero changes, `can_apply` false (AC-65, AC-154) |
| Solver output violates a hard rule | `can_apply` false at generation and a solver defect is logged (AC-152, AC-153) |
| Apply revalidation fails although all three guard parts match | 409 `PROPOSAL_STALE` with full rollback (AC-150, AC-151), logged as a solver or guard defect |
| Two jobs for one week applied together | One 200, the other `PROPOSAL_STALE` (AC-141, AC-142) |
| Cleanup meets a locked job | Skips it (`SKIP LOCKED`, AC-380) and re-reads it under the lock on a later run; purges it only if still expired and without receipt (AC-359, AC-360) |
| Expired, unapplied result before cleanup | Unavailable by `expires_at` (AC-174, AC-175) |
| Clock passes `expires_at` while an apply waits for the job lock | The clock is read after the lock, so the apply returns `PROPOSAL_NOT_APPLICABLE` (AC-176) |
| Expired proposal with committed receipt | Replay still returns the receipt (AC-73) |
| New seed migration on an existing demo volume | May only create new department-weeks (AC-283). A new row inside an earlier proposal's window changes its fingerprint, so that apply returns `PROPOSAL_STALE` |
| Switching between demo and non-demo profiles | Separate databases (AC-219); Flyway histories never mix |
| Login of a disabled user | Same 401 as for an unknown user or a wrong password, with or without the correct password (AC-267) |

## Non-functional requirements

- NFR-1 Deadlock freedom (OD-2, DM-14, round 2 W2): writers take row locks in the partial order job (`FOR UPDATE`) → shift (`FOR NO KEY UPDATE`) → employee (`FOR NO KEY UPDATE`). Each set is locked in one statement of the form `SELECT id FROM <shift | employee> WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE`. PostgreSQL's `uuid` order therefore fixes the lock order. No Java sort determines it, because `java.util.UUID.compareTo` differs from that order for IDs at or above `80…` in either half. The requested IDs are deduplicated first, and the distinct requested IDs are compared with the returned IDs (set semantics; AC-124, AC-229). Inserts that reference shift or employee rows (assignment, proposal children) take implicit `FOR KEY SHARE` locks. These are compatible with `FOR NO KEY UPDATE` and never wait for a writer, in any order. They conflict only with `FOR UPDATE`, `DELETE` or a key-column `UPDATE`, and no runtime writer issues those on these tables (`shift.version` is in no unique constraint). The job lock stays `FOR UPDATE` because every insert that references a job row runs in a transaction that already holds that job's lock. Evidence: AC-126, AC-128, AC-129, AC-228, AC-230, AC-231 and the races of NFR-4 end without SQLSTATE 40P01 or 55P03 (AC-378; revision 3.4, S-15: a lock cycle that closes late ends with 55P03, NFR-3) and without a hang beyond the per-iteration test timeout (OQ-9).
- NFR-2 Bounded lock scope: no external call, solver run or HTTP request inside a write transaction. An apply locks at most the department-week target shifts and at most 20 employees on the seed dataset.
- NFR-3 Bounded lock wait (revision 3.3, D1): every runtime read-write transaction sets the lock wait timeout, 2 s per lock attempt (accepted initial value, ADR-0002; OQ-9 closed). The value is bound by one validated configuration properties type in `shared`, and the context refuses to start unless it is positive (revision 3.4, S-10, DM-25; AC-372, AC-373). These transactions are manual confirmation, the start insert, apply, the worker's QUEUED → RUNNING, RUNNING → COMPLETED and RUNNING → FAILED transactions, the queue-timeout writer, the execution-timeout writer, restart marking and retention cleanup (AC-374; the start insert issues no locking statement, so its probe point is the `INSERT`). Read-only transactions (GET handlers, snapshot capture) and the post-failure re-reads take no row lock. PostgreSQL applies `lock_timeout` to each lock acquisition attempt separately, not to a statement or a transaction. A statement that locks several rows can wait once per row, so no per-apply or per-transaction bound on the total lock wait is derived from the timeout. `deadlock_timeout` stays below the lock wait timeout, and the concurrency suite asserts this before its first race (AC-313). This lets the deadlock check report a cycle as 40P01 before a 55P03 hides it, but does not guarantee it (revision 3.4, S-15): a waiting session runs its deadlock check once, `deadlock_timeout` after its wait began, so a cycle that closes later than lock wait timeout − `deadlock_timeout` after the first wait began ends with 55P03 (unverified until slice 3). The deadlock-freedom evidence therefore fails on a 55P03 as on a 40P01 (NFR-1, AC-378), and the live 40P01 probes assert their timing condition (Evidence probes). In a request, expiry (55P03) or a detected deadlock (40P01) rolls the transaction back, answers 503 without database detail per API design 5, and logs one locking-defect event (AC-110, AC-114, AC-317). The client reconciles before retrying. Outside a request, the worker and the scheduled writers follow lifecycle items 8 and 9 (AC-337–AC-341, AC-359, AC-360, AC-379–AC-382).
- NFR-4 Concurrency evidence (round 2 W5): every criterion in the table below runs 20 iterations with fresh data. Two workers (three for AC-129) are released together at a barrier, and outcomes are collected with a timeout (`.claude/skills/hrm-postgres/references/concurrency-tests.md`). State is read in a fresh transaction. Each criterion maps to exactly one switch set: the one that removes the mechanism that protects it. A switch set is one switch, or one switch plus the removal of a second mechanism that would mask it. The evidence file names, per criterion, the switch set and the recorded failing outcome. If another mechanism turns out to mask the removed one, the failing run also removes it in a test-only variant and the evidence records this, as the table already does for AC-242. This applies, for example, if the slice 3 version-increment mechanism compares the old version in its `UPDATE`. The status `CHECK` of `optimization_job` is such a masking mechanism: COMPLETED ⇒ `failure_code` null rejects a worker overwrite of a FAILED job with 23514 and so hides a missing worker predicate; AC-358's failing run neutralizes it (revision 3.4, E12). A failing run counts only if at least one of its iterations records the failing outcome. Where that outcome needs one interleaving that a barrier does not force, a test-only pause forces it, as in the AC-307 row. The end-state criteria AC-131, AC-133, AC-136, AC-140, AC-142, AC-179, AC-181, AC-243 and AC-282 share the switch set of their race.

  | Criterion | Protecting mechanism | Switch set for the failing run | Recorded failing outcome |
  | --- | --- | --- | --- |
  | AC-62 | job lock shared by apply and cleanup | `SKIP_JOB_LOCK` in the apply. With `PAUSE_AFTER_POST_LOCK_READS`, the clock passes `expires_at`, cleanup runs and commits, then the apply resumes | a receipt and purged proposal child rows both persist |
  | AC-126, AC-230 | employee lock in one statement ordered by `id` | `LOCK_PER_ID_IN_INPUT_ORDER` | 40P01 or 55P03 in at least one iteration (S-15) |
  | AC-231 | shift lock in one statement ordered by `id` | `LOCK_PER_ID_IN_INPUT_ORDER` | 40P01 or 55P03 in at least one iteration (S-15) |
  | AC-129 | `FOR NO KEY UPDATE` is compatible with the worker's implicit `FOR KEY SHARE` | `LOCK_FOR_UPDATE`. `PAUSE_BETWEEN_CHILD_INSERTS` holds the worker after its first child insert that references a `shift` or `employee` row. A writer then locks a row the worker has not yet referenced and requests one it has. The pause is released when `pg_locks` shows that writer waiting (round 2 suggestion 28) | 40P01 or 55P03 in at least one iteration (S-15) |
  | AC-130 | shift lock | `SKIP_SHIFT_LOCK` | both requests return 201 |
  | AC-132 | shift lock | `SKIP_SHIFT_LOCK` | both requests return 201; the shift holds `required_headcount` + 1 assignments |
  | AC-134 | employee lock | `SKIP_EMPLOYEE_LOCK` | both requests return 201; the rest violation persists |
  | AC-135 | employee lock | `SKIP_EMPLOYEE_LOCK` | both requests return 201; the weekly limit is exceeded |
  | AC-139 | employee lock | `SKIP_EMPLOYEE_LOCK` | both requests succeed; the rest or weekly-limit violation persists |
  | AC-242 | employee lock; the exclusion constraint masks its absence (F20) | `SKIP_EMPLOYEE_LOCK` plus a test-only Flyway `afterMigrate` callback that drops the exclusion constraint (test resources only, in a Flyway location used only by this failing run, on its own fresh database; the run first asserts the constraint's absence; AC-375–AC-377, S-12). The pinned fixture keeps the two writers on different shift rows, so no shift lock serializes them | two overlapping assignment rows for E |
  | AC-141 | shift lock | `SKIP_SHIFT_LOCK`. Fixture: the two proposals fill the same last open slot of a shared target shift with different employees and share no selected employee | both applies return 200; the shared shift holds `required_headcount` + 1 assignments |
  | AC-168 | compare-and-set predicate on the expected prior status | none. The predicate protects the race without the job lock, so no failing run is required | — |
  | AC-307 | compare-and-set predicate on RUNNING, serialized by the job lock (revision 3.3, D2) | Revision 3.4, E12: `SKIP_JOB_LOCK`, plus the compare-and-set predicate removed from the execution-timeout writer's `UPDATE` in a test-only variant, plus `PAUSE_WRITER_BEFORE_UPDATE`. `PAUSE_BEFORE_COMPLETED` and the clock move as in AC-307. Forced order: the writer reads the job as a candidate and pauses, the worker is released and commits COMPLETED with its proposal, then the writer is released. In this order the status `CHECK` cannot mask the defect, because FAILED with `failure_code` and `finished_at` is a valid row; the opposite order is AC-358's failing run | a FAILED `EXECUTION_TIMEOUT` job with an `optimization_proposal` row, in at least one iteration |
  | AC-281 | post-failure re-read by `optimizationId` | `SKIP_POST_FAILURE_REREAD` | the loser does not return 409 `OPTIMIZATION_ID_REUSED` |
  | AC-178 | post-lock re-read by `assignmentId` | `SKIP_POST_LOCK_REREAD` | the loser returns 409 `SHIFT_VERSION_CONFLICT` instead of 200 |
  | AC-180 | job lock, backed by replay before rejection | `SKIP_JOB_LOCK` + `SKIP_REPLAY_BEFORE_STALE` | the loser returns 409 `PROPOSAL_STALE` |
  | AC-182 | replay before rejection (the criterion's state already skips the job lock) | `SKIP_REPLAY_BEFORE_STALE` | the loser returns 409 `PROPOSAL_STALE` |

  Outside the table, `PRE_LOCK_ENTITY_LOAD` (F18, formerly listed for AC-130 and AC-132) backs AC-286. That is a paused, deterministic test, and its failing run shows the paused confirmation not returning `SHIFT_VERSION_CONFLICT` (round 2 suggestion 23).
- NFR-5 Runtime mutability: P0 runtime `UPDATE` statements touch only `shift.version`, the status columns of `optimization_job` (`status`, `started_at`, `finished_at`, `failure_code`) and `optimization_proposal.body_purged_at`. Runtime `DELETE` statements touch only proposal child rows during cleanup. Each of these writes can be reached only from a POST handler, the worker, startup restart marking or a scheduled writer (cleanup, queue timeout, execution timeout). No runtime statement updates `employee.lock_anchor`; its grant serves the employee lock only (NFR-9). GET handlers run read-only transactions (AC-107, AC-208).
- NFR-6 Data minimization: the only personal attribute is a synthetic `display_name`; no email, birth date, address, absence reason or free-text column exists in any table.
- NFR-7 Index coverage: every foreign key, including the three composite FKs of `assignment`, has an index per the Conventions rule. The two hot reads (shifts by `(department_id, starts_at)`, assignments by `(employee_id, shift_starts_at)`) have an index. No performance figure is claimed before a measured run (OPT-AC-07).
- NFR-8 Log minimization (suggestion 2, revision 3.3 S4): log events carry only actor user ID, target IDs (including the job ID), SQLSTATE, failure code, exception class name, outcome and `traceId`. They never contain display names, failed-login usernames, passwords, request bodies, bind values, PostgreSQL `DETAIL`, database or exception messages, fingerprints, windows or proposal target-shift versions. PgJDBC runs with `logServerErrorDetail=false`. No event attaches a throwable, because the appender would print its message (revision 3.4, E2, E3). Every entry point outside a request, the worker task and each scheduled-writer trigger, ends in a last-resort handler that logs one such event, so no framework default handler prints exception text (lifecycle item 9, DM-24). Evidence: log capture in every api-live test at the production log levels, and process output capture where a default handler or the container could write outside the logging framework (AC-244, AC-215, AC-326, AC-335, AC-336, AC-339, AC-340, AC-342–AC-344, AC-369).
- NFR-9 Database privileges (suggestion 9, DM-12, round 2 suggestion 8, revision 3.3 OD-5 and S2): Flyway runs as the schema owner. The application connects as a separate role that owns no table (AC-207). Its grants follow NFR-5 at column level, are recorded in ADR-0002, and its effective privileges equal this allow-list exactly (catalog grant test, AC-327–AC-330):

  | Table | `SELECT` | `INSERT` | `UPDATE` (columns) | `DELETE` |
  | --- | --- | --- | --- | --- |
  | `department`, `job_role`, `qualification`, `employee_qualification`, `employee_availability`, `employee_absence`, `app_user`, `user_department_scope` | yes | no | none | no |
  | `employee` | yes | no | `lock_anchor` only (OD-5) | no |
  | `shift` | yes | no | `version` | no |
  | `assignment`, `optimization_apply_receipt`, `apply_receipt_assignment` | yes | yes | none | no |
  | `audit_record` | `id` only | yes | none | no |
  | `optimization_job` | yes | yes | `status`, `started_at`, `finished_at`, `failure_code` | no |
  | `optimization_proposal` | yes | yes | `body_purged_at` | no |
  | `proposal_target_shift`, `proposal_employee_context`, `proposal_change`, `proposal_remaining_gap`, `proposal_workload_change` | yes | yes | none | yes (cleanup) |
  | `flyway_schema_history` | no | no | none | no |

  - No table grants `TRUNCATE`, `REFERENCES` or `TRIGGER`. The allow-list covers effective privileges, including those held through `PUBLIC` or a role membership; a table-level privilege counts for every column of its table (revision 3.4, E1; AC-327, AC-330).
  - The runtime role has none of the attributes `SUPERUSER`, `CREATEROLE`, `CREATEDB`, `REPLICATION` and `BYPASSRLS`, is a member of no other role (neither the Flyway owner role nor `pg_read_all_data` or `pg_write_all_data`), has no `CREATE` on any schema and no privilege on any sequence (revision 3.4, E1; AC-328, AC-329).
  - `UPDATE (lock_anchor)` exists only because PostgreSQL requires an `UPDATE` privilege on at least one column for `FOR NO KEY UPDATE` (AC-367, AC-368). `lock_anchor` carries no data, its `CHECK` pins it to 0 (AC-302), and no runtime path updates it (AC-107). `display_name` has no `UPDATE` grant (AC-300). The grants on `shift` and `optimization_job` already cover their locks.
  - No `UPDATE`, `DELETE` or `TRUNCATE` on `audit_record` and `assignment` (AC-206). No other `UPDATE` on a Workforce or Access column, on `shift`, `optimization_job` and `optimization_proposal`, or on a proposal child table (AC-259–AC-261, AC-299, AC-321).
  - `SELECT (id)` on `audit_record` serves only the generated-identity insert, which returns `id`. No runtime path reads audit rows in P0, and tests read them as the schema owner (design intent, confirmed in slice 3). The insert names its key column, as `RETURNING id` or generated keys requested by the column name `id`. Generated keys requested without column names make PgJDBC append `RETURNING *`, which needs `SELECT` on every column and fails with 42501 under this grant (revision 3.4, S-18; unverified until slice 3). AC-78 and AC-79 run as the runtime role, so such an insert fails them.
- NFR-10 Insert-only persistence (F17): `assignment`, `optimization_job`, `optimization_proposal`, proposal child rows, `optimization_apply_receipt`, `apply_receipt_assignment` and `audit_record` are written with insert (persist) semantics, never merge or upsert. An existing client-generated or server-issued ID therefore raises 23505 instead of being overwritten (AC-104, AC-105). The assignment persistence type is immutable (AC-108). Exactly one mechanism, chosen in slice 3, increments `shift.version`, giving one `UPDATE` per committing transaction (AC-26, AC-106).
- NFR-11 Time-zone independence (F23, suggestion 18): stored values, constraint results and planned minutes do not depend on the JVM default time zone or the PostgreSQL session `TimeZone` (AC-96, AC-287, AC-288).

## Module interactions and contracts

### Table ownership

| Context | Tables | Writers at runtime |
| --- | --- | --- |
| Workforce | `department`, `job_role`, `qualification`, `employee`, `employee_qualification`, `employee_availability`, `employee_absence` | none; exposes the employee lock operation to Scheduling only (DM-3) |
| Scheduling | `shift`, `assignment` | manual confirmation; batch apply on behalf of Optimization |
| Optimization | `optimization_job`, `optimization_proposal`, `proposal_*`, `optimization_apply_receipt`, `apply_receipt_assignment` | start, worker, queue-timeout writer, execution-timeout writer, restart marking, cleanup, apply |
| Access | `app_user`, `user_department_scope` | none |
| Audit | `audit_record` | only the `audit.api` append operation. Scheduling and Optimization write audit only via `audit.api`, inside the owning manual or apply transaction (F9) |
| `shared` | none | — (holds `BerlinWeek` and the half-open interval value object, F12, and the `PermittedDepartments` value type that only `access` constructs, AC-255) |

Every module reaches another module only through its `api` package and never maps another module's tables as entities (AC-161, AC-203). Flyway migrations define the shared schema, including the cross-context FKs, and do not count as module SQL.

### Cross-module operations and transaction propagation (F10)

| Operation (`api` owner) | Caller | Propagation | Isolation | Notes |
| --- | --- | --- | --- | --- |
| Caller snapshot: user ID, role, `enabled`, `PermittedDepartments` (`access.api`) | the HTTP security layer, once per request; the snapshot is then passed to the application boundary | REQUIRED; read-only when it starts a transaction | not declared | read per request, exactly once (DM-4, AC-204, AC-272); `access` is the only constructor of `PermittedDepartments` (AC-255); a database failure answers the DM-22 500 from the filter-level handler (AC-333) |
| Scoped employee reads: directory, employee by ID within a department (`workforce.api`) | Scheduling application services, Workforce web | REQUIRED | not declared | takes `PermittedDepartments`, never a raw department collection (AC-254, AC-256) |
| Lock employees `FOR NO KEY UPDATE` (`workforce.api`) | Scheduling only (manual, batch apply) | MANDATORY | not declared | deduplicates IDs; one statement `SELECT id FROM employee WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE`; fails if the returned IDs differ from the distinct requested IDs; returns IDs only; needs the runtime role's `UPDATE (lock_anchor)` grant and no other `employee` `UPDATE` privilege (OD-5, NFR-9; AC-123–AC-127, AC-228–AC-230, AC-367, AC-368) |
| Post-lock employee facts, `...Unscoped` (`workforce.api`) | Scheduling | MANDATORY | not declared | issued after the employee lock as fresh reads (F18, round 2 suggestion 23) |
| Candidate-listing employee facts, `...Unscoped` (`workforce.api`; round 2 suggestion 18) | Scheduling candidate listing, for the employees of the shift that the scoped shift lookup returned | MANDATORY | none declared; joins the GET's read-only READ COMMITTED transaction (AC-208) | no lock; the result is advisory, and confirmation revalidates under the locks |
| Snapshot reads of employees and facts, `...Unscoped` (`workforce.api`) | Optimization snapshot capture | MANDATORY; raises unless the current transaction is `REPEATABLE READ` and read-only (round 2 suggestion 16) | none declared; joins the caller's read-only `REPEATABLE READ` | AC-53, AC-163, AC-278, AC-279 |
| Snapshot reads of shifts and assignments, `...Unscoped` (`scheduling.api`) | Optimization snapshot capture | MANDATORY; raises unless the current transaction is `REPEATABLE READ` and read-only | none declared; joins the caller's transaction | AC-53, AC-163, AC-278, AC-279 |
| Batch apply (`scheduling.api`) | Optimization apply | MANDATORY | not declared; joins the apply's READ COMMITTED transaction | typed outcome; flushes before returning (below) |
| Canonical form, fingerprint, affected window, joint revalidation (`scheduling.api`) | Optimization generation and apply | none: pure functions over Scheduling-owned input types in `scheduling.api`, no I/O | — | one implementation each (AC-160); parameter types only from `scheduling.api` or `shared` (AC-280) |
| Policy values (`scheduling.api`) | Optimization snapshot capture and apply | none | — | one properties type (AC-97) |
| Append audit rows: assignment IDs, actor, action, instant, optional `optimizationId`, `traceId` (`audit.api`) | Scheduling (manual and batch) | MANDATORY | not declared | the only audit writer (AC-188) |

Top-level transactions are owned by the caller. The manual confirmation and the apply run READ COMMITTED. The snapshot capture runs read-only `REPEATABLE READ`. Worker status changes, the queue-timeout writer, the execution-timeout writer, restart marking and cleanup each run one transaction per job. Every read-write transaction named here sets the lock wait timeout (NFR-3, AC-374). The post-failure re-reads run in a new transaction after the failed one ended, started by the application boundary (DM-16). An isolation level is declared only on a top-level transaction, never on a joined one. Each MANDATORY operation raises an error when called outside a transaction (AC-123).

### Application boundary (round 2 W3, DM-16)

- Each write operation has two application-layer beans in its owning module: a non-transactional boundary and a transactional service. Manual confirmation: both in `scheduling`. Start and apply: both in `optimization` (AC-232).
- The boundary re-checks the role on the caller snapshot (AC-246), calls the transactional service, and returns a typed outcome. When the service throws a database exception, the transaction has already rolled back. Only then does the boundary map the SQLSTATE and run any re-read in a new transaction (AC-234, AC-235).
- The boundary and the transactional service are separate beans, so every call between them crosses the transaction proxy. A self-call inside one bean would neither open nor end a transaction.
- The `web` controller maps the typed outcome to a status and a problem body and does nothing else. It depends on no persistence type, repository or transaction API (AC-233).

### Scoped reads and authorization data (F7, round 2 suggestions 6, 7, 11)

- Access builds the caller snapshot once per request (AC-272). Its `PermittedDepartments` is a value type in `shared` that only `access` constructs (AC-255). Every scoped query in Workforce, Scheduling and Optimization takes that value, and job queries also take the caller's user ID (AC-254, AC-201). No read method takes a raw collection of department IDs (AC-256). A row outside the scope is simply not found, which yields the unknown-ID 404 (AC-250).
- Unscoped internal reads serve eligibility evaluation inputs, post-lock re-reads, snapshot capture and fingerprint input. Their names end in `Unscoped`, and no `web` class calls them (AC-202), so a controller never returns their results.
- `*Unscoped` allow-list (AC-257). Only these callers may call `*Unscoped` reads, and only with IDs that a scoped lookup returned:
  - Scheduling candidate listing: facts of the employees of the shift found by the scoped shift lookup.
  - Scheduling manual confirmation, transactional service: post-lock reads for the shift and employee found by the scoped lookups.
  - Scheduling batch apply: post-lock reads for the job found by the owner-and-scope lookup.
  - Optimization snapshot capture: the department and week of a job row that a scoped start created. It runs in the worker, without a request.

  A request whose scoped lookup misses invokes no `*Unscoped` read (AC-258).
- Response caching (revision 3.3, S5; revision 3.4, S-1): every API response carries `Cache-Control` with `no-store`, set once by the HTTP security layer. This covers authenticated and unauthenticated requests, `GET /auth/session`, the directory and every other GET, the 204s of `GET /auth/csrf`, login and logout, and every 400, 401, 403, 404, 409, 500 and 503 (AC-361). No source or configuration file outside the security layer's header configuration sets, adds or overrides `Cache-Control`, `Expires` or `Pragma`, registers an ETag filter or disables the header writer (AC-362), and no response carries `ETag` or `Last-Modified` (AC-363). A header set elsewhere or a 304 can stop the security layer from writing `no-store` (unverified until slice 3). Scoped data therefore never stays in a browser or proxy cache after logout or a scope change.
- Authorization data is re-read per request (DM-4). A user disabled or removed from a department during a session meets the new state on the next request (AC-269–AC-271). If a future Access writer is introduced, it needs a review, and if authorities ever move into the session, that writer must invalidate the affected sessions.

### Check order (F5, F1, suggestion 1, round 2 W4 and suggestions 3, 4)

Every request is evaluated in one order, and the first failing check answers.

Mutating requests (`POST`, AC-236):

1. CSRF (403). `CookieCsrfTokenRepository` keeps the token in the `XSRF-TOKEN` cookie, and the client sends it in the `X-XSRF-TOKEN` header (API design 5). This check comes first because it is the framework's default filter order (DM-17). The token lives in the cookie, not in the session, so it survives a restart: a POST with a pre-restart session and a valid token reaches authentication and gets 401 (AC-238). A POST whose `X-XSRF-TOKEN` header is missing or differs from the browser-sent cookie gets 403 and persists nothing (AC-292, AC-240); this is the forged-request shape, because the browser always sends the cookie. A header without the cookie also gets 403 on all five POSTs (revision 3.4, E5; AC-348).
2. Authentication (401). The session must hold a user ID, and the caller snapshot loaded once from Access must show `enabled` (AC-269, AC-272). Login failures are concealment-equal (AC-267). A database failure in the caller-snapshot read answers the DM-22 500 (AC-333).
3. Role (403), enforced in the HTTP security layer with the role from the caller snapshot. It needs no lookup and runs before request binding, so it is concealment-equal for any ID, a malformed path ID and a malformed body (AC-245). The use case re-checks the role on the same snapshot (AC-246).
4. Request syntax (400): UUID, Monday date, version format and body fields. It runs before the scoped lookup, so its response is concealment-equal for in-scope, out-of-scope and random IDs (AC-247). `detail` names the field and never the submitted value (AC-248, AC-249).
5. Lookup filtered by the caller's `PermittedDepartments`, or by owner and scope for jobs. A miss returns the unknown-ID 404, concealment-equal for out-of-scope and random IDs (AC-250, AC-253).
6. Replay identity.
7. Business checks.

Safe requests (`GET`, AC-237): authentication (401), role (403; both P0 roles may read), request syntax (400), scoped lookup (404), then the read in a read-only transaction. A database failure in that read answers the DM-22 500 (AC-332).

Login checks CSRF, then the credentials (revision 3.4, E5). A login without any `XSRF-TOKEN` cookie or header gets 403 (AC-346). A login or logout rejected for its CSRF token leaves the session as it was: a client without a session stays unauthenticated, and an existing session keeps its user (AC-347, AC-349, AC-350). A database failure in the login user lookup reaches the one authentication failure handler (DM-18) and answers the AC-267 401 (AC-334).

The path scope check always runs before the identity lookup (suggestion 1). Per operation:

| Operation | Steps after CSRF, authentication, role and syntax |
| --- | --- |
| Reads | scoped lookup (404) → read in a read-only transaction (AC-208) |
| Manual confirmation | role re-check in the boundary → shift by ID filtered by scope (404) → replay by `assignmentId` (200 or `ASSIGNMENT_ID_REUSED`) → employee by ID filtered by the shift's department (fixed response, AC-251) → lock shift → lock employee → fresh re-read by `assignmentId` (replay) → version (`SHIFT_VERSION_CONFLICT`) → capacity (`SHIFT_FULL`) → eligibility (ineligible-candidate 409) → insert |
| Start | role re-check in the boundary → read step in one read-only transaction: department filtered by scope (404), then replay by `optimizationId` (200 or `OPTIMIZATION_ID_REUSED`) → executor permit (503) → insert (202). The read step precedes the permit, so an exact replay answers 200 while every permit is held (revision 3.4, E6; AC-351) |
| Apply | role re-check in the boundary → job filtered by owner and scope (404) → lock job → read job, receipt, proposal rows and clock → receipt (200 or `PROPOSAL_VERSION_CONFLICT`) → status (`OPTIMIZATION_NOT_READY`, `OPTIMIZATION_FAILED`) → `expectedProposalVersion` (`PROPOSAL_VERSION_CONFLICT`) → expiry, `can_apply`, changes present (`PROPOSAL_NOT_APPLICABLE`) → `context_form_version` (`PROPOSAL_STALE`) → batch apply: lock target shifts, lock selected employees, post-lock reads, employee department, ID collisions, target versions, policy, fingerprints, joint revalidation (`PROPOSAL_STALE`, DM-19) → inserts |

Within manual confirmation, the version check precedes the capacity check (DM-15). Two confirmations with the same version therefore always give the loser `SHIFT_VERSION_CONFLICT` (AC-130, AC-132). `SHIFT_FULL` answers a request that carries the current version on a full shift (AC-291). Slice 2 documents this in the contract, and the frontend slice handles the last-slot loser as a version conflict: refresh, then show the shift as full if it is.

### Batch outcome and failure mapping (F11, F19)

- Scheduling's batch apply returns a typed outcome: `Applied(assignmentIds)` or `Stale`. A business rejection never throws across a transactional proxy, so a caught exception can never mark the shared transaction rollback-only and turn a 409 into a 500. Manual confirmation uses the same pattern inside Scheduling.
- Scheduling flushes its inserts (assignments, version increments, audit appends) before it returns `Applied`, so a constraint violation surfaces inside the call. Optimization then inserts and flushes the receipt and its assignment rows.
- Database exceptions (23505, 23P01, 23503, 40P01, 55P03) are not caught inside the transaction. They propagate unmapped out of the transactional bean to the operation's application boundary bean (DM-16). Only after the transaction has ended does the boundary map the SQLSTATE and run any re-read, in a new transaction (AC-234, AC-235). The controller receives only the typed outcome.
- Catch-all (revision 3.3, S3, DM-22): the boundary maps every other SQLSTATE, and every `DataAccessException` without a mapped SQLSTATE, to one typed internal-failure outcome. The controller answers it with 500 and one static problem body that differs per request only in `traceId` and `instance`. The boundary logs it once with the SQLSTATE (or, without one, the exception class name) and the `traceId`, never the message, and attaches no throwable (AC-317, AC-331, AC-335, AC-336).
- DM-22 outside the write boundaries (revision 3.4, E2). Reads and the HTTP security layer have no application boundary bean, so two handlers give them the same 500 and the same log event:
  - one web-edge exception handler maps a SQLSTATE or `DataAccessException` that escapes a read handler (AC-332);
  - one handler in the HTTP security filter chain maps the same failure in the caller-snapshot read, for safe and for mutating requests (AC-333).

  Both handlers sit outside the modules' `web` packages, so AC-233 still holds; slice 3 chooses their placement. No such exception reaches the framework's error body or the servlet container's own logging (AC-336). Login is the exception: a database failure in the user lookup reaches the one authentication failure handler (DM-18), which answers the AC-267 401 and logs one event with the SQLSTATE or the exception class name, without the exception or its cause (AC-334–AC-336). Whether temporary database failures answer 503 instead of 500, and which body a non-database runtime failure gets, are open (OQ-7).
- Replay before rejection (API design 11: an exact replay returns the receipt before stale-state rejection). Before the apply boundary answers 409 `PROPOSAL_STALE`, from a typed outcome or a mapped 23505, 23P01 or 23503, it re-reads the receipt by `job_id` in a new transaction:

  | Receipt found by the re-read | Response |
  | --- | --- |
  | Caller and requested version | 200 with the stored receipt |
  | Another version | 409 `PROPOSAL_VERSION_CONFLICT` |
  | None | 409 `PROPOSAL_STALE` |

  This extends F19 from SQLSTATE failures to typed stale outcomes. Without it, the AC-182 loser would answer `PROPOSAL_STALE` instead of the receipt: it waits on the first target shift lock and then re-reads raised versions.

### Lock-coverage matrix

| Writer | Job row | Shift rows | Employee rows | Writes in the transaction | Notes |
| --- | --- | --- | --- | --- | --- |
| Manual confirmation | none | target shift, `FOR NO KEY UPDATE`, `SELECT id … ORDER BY id` form, 1st | candidate, `FOR NO KEY UPDATE` via `workforce.api`, same form, 2nd | `assignment` insert, `shift.version` + 1, audit via `audit.api` | replay lookup before the locks, re-read by ID after them; shift version, assigned count, employee facts and the employee's assignments read fresh after the locks (F18, round 2 suggestion 23) |
| Optimization apply | `FOR UPDATE`, 1st | all `proposal_target_shift` rows, `FOR NO KEY UPDATE`, one statement `… WHERE id = ANY(?) ORDER BY id`, 2nd | all employees in `proposal_change`, deduplicated, `FOR NO KEY UPDATE`, one statement `… WHERE id = ANY(?) ORDER BY id`, 3rd | n `assignment` inserts, `version` + 1 per shift with additions, n audit rows via `audit.api`, receipt, receipt assignments | job row, receipt, proposal rows, `body_purged_at` and the clock read after the job lock; versions, facts and assignments read fresh after the shift and employee locks (F18, suggestion 17, round 2 suggestion 23) |
| Start optimization | inserts the new row | none | none | `optimization_job` insert (QUEUED) | scoped department lookup and replay read in one read-only transaction before the permit (E6, AC-351); permit reserved before the insert, task submitted after commit; permit released on rollback, on task end and on a failed submission; the executor's internal queue holds at least the permit count (DM-10, round 2 W1); primary key settles duplicates |
| Worker QUEUED → RUNNING | `FOR UPDATE` | none | none | `status`, `started_at` | compare-and-set on QUEUED; a loser does not solve |
| Snapshot capture | none | none | none | none | read-only `REPEATABLE READ` |
| Worker RUNNING → COMPLETED | `FOR UPDATE` | implicit `FOR KEY SHARE` from child FKs, any order | implicit `FOR KEY SHARE` from child FKs, any order | proposal header and children, `status`, `finished_at` | compare-and-set on RUNNING. `FOR KEY SHARE` is compatible with the writers' `FOR NO KEY UPDATE`, so the worker never waits for a manual confirmation or an apply and cannot join a lock cycle with them (OD-2, AC-129) |
| Worker RUNNING → FAILED (execution timeout, solver error, database error in the snapshot capture or the RUNNING → COMPLETED transaction) | `FOR UPDATE` | none | none | `status`, `finished_at`, `failure_code` | compare-and-set on RUNNING; after a database error it runs in a new transaction (E3, AC-337) |
| Queue-timeout writer QUEUED → FAILED | `FOR UPDATE SKIP LOCKED`, one job per transaction (S-16, AC-380) | none | none | `status`, `finished_at`, `failure_code = QUEUE_TIMEOUT` | compare-and-set on QUEUED and `created_at` older than the queue timeout; races the worker's QUEUED → RUNNING, one wins (suggestion 21, AC-167, AC-168); a skipped job is changed on a later run only if still due (AC-359, AC-360) |
| Execution-timeout writer RUNNING → FAILED | `FOR UPDATE SKIP LOCKED`, one job per transaction (S-16, AC-380) | none | none | `status`, `finished_at`, `failure_code = EXECUTION_TIMEOUT` | compare-and-set on RUNNING and `started_at` older than the execution timeout; runs with a fixed delay of the writer interval (30 s initial, OD-7; DM-26); races the worker's RUNNING → COMPLETED, one wins; logs one `worker.hung` event per job it marks, meaning no worker status write (OD-13) (revisions 3.2–3.4, AC-306, AC-307, AC-358, AC-369) |
| Restart FAILED marking | `FOR UPDATE`, ascending ID | none | none | `status`, `finished_at`, `failure_code = SERVICE_RESTARTED` | runs to completion before the queue-timeout writer, the execution-timeout writer and retention cleanup start, before HTTP serves requests and before the executor accepts a task (OD-8, DM-23; AC-57, AC-352–AC-354); no other transaction of this instance holds a job lock meanwhile; a lock wait or other error in it: OQ-11 |
| Retention cleanup | `FOR UPDATE SKIP LOCKED`, one job per transaction (S-16, AC-380) | none | none | delete proposal child rows, `body_purged_at` | re-reads "no receipt and expired" in a statement after the lock (AC-177); a skipped job is purged on a later run only if still due (AC-359, AC-360) |
| Demo seed (Flyway) | none | none | none | inserts in new department-weeks only (AC-283) | migration time, demo database only, before requests are served |
| Login and logout | none | none | none | none | in-memory session (D7); `app_user` unchanged (AC-210) |

Inserting an `assignment` also takes `FOR KEY SHARE` on the referenced `shift`, `employee` and `app_user` rows. The writer already holds `FOR NO KEY UPDATE` on the first two in the same transaction, so the order is unchanged. Manual confirmation never locks a job row, and Optimization writers always take the job lock first, so no cycle exists between the two write paths. The employee lock runs as the runtime role through its only `employee` `UPDATE` privilege, `UPDATE (lock_anchor)` (OD-5, AC-367, AC-368); every transaction in the matrix that writes sets the lock wait timeout (NFR-3). The `hrm-postgres` skill carries the lock mode, the `ORDER BY id` statement form and the set semantics (main session, rounds 1 and 2).

Post-lock reads (F18, round 2 suggestion 23) are fresh reads: DTO projections, native queries or an explicit `refresh` of the entity. A check never uses the managed entity instance that the pre-lock lookup loaded. The persistence context would return that instance's cached state even after a later lock statement or lookup by ID. The lock statements return IDs only, so they cannot refresh an entity by accident. Evidence: AC-286, with `PRE_LOCK_ENTITY_LOAD` as its failing run.

### Manual confirmation sequence

Design / Planned, synthetic data.

```mermaid
sequenceDiagram
  participant C as Client
  participant F as HTTP security layer
  participant WB as web controller
  participant B as Scheduling application boundary (no transaction)
  participant M as Manual confirmation (transaction)
  participant AX as access.api
  participant W as workforce.api
  participant A as audit.api
  participant DB as PostgreSQL
  C->>F: POST /shifts/{shiftId}/assignments, XSRF-TOKEN cookie, X-XSRF-TOKEN header
  F->>F: CSRF (403)
  F->>AX: caller snapshot by session user ID (once per request)
  F->>F: authentication incl. enabled (401), role from snapshot (403)
  F->>WB: request with caller snapshot
  WB->>WB: request syntax (400)
  WB->>B: confirm(command, caller snapshot, traceId)
  B->>B: role re-check on the snapshot
  B->>M: confirm(command, caller snapshot, traceId)
  M->>DB: shift by ID filtered by PermittedDepartments
  M->>DB: assignment by assignmentId (replay)
  M->>W: employee by ID filtered by the shift's department
  M->>DB: SELECT id FROM shift WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE
  M->>W: lock employee, same statement form on employee (MANDATORY)
  M->>DB: fresh reads: assignment by ID, shift version, assigned count, employee assignments
  M->>W: fresh employee facts (MANDATORY)
  M->>M: version, capacity, eligibility (shared domain rules)
  alt replay, scope miss or rule failure
    M-->>B: typed outcome (no exception), transaction ends
    B-->>WB: outcome
    WB-->>C: problem body: 200 replay, 404, 409 or the fixed employee response
  else valid
    M->>DB: insert assignment, version + 1
    M->>A: append audit row (MANDATORY)
    M->>DB: flush
    M-->>B: receipt (commit)
    B-->>WB: receipt
    WB-->>C: 201 receipt
  end
  Note over B,DB: On 23505, 23P01 or 23503 the exception leaves M unmapped and M rolls back. B then re-reads by assignmentId in a new transaction: replay 200 or ASSIGNMENT_ID_REUSED, else OVERLAP for 23505 or 23P01 and the fixed employee response for 23503. WB only maps the outcome
```

### Apply sequence

Design / Planned, synthetic data.

```mermaid
sequenceDiagram
  participant C as Client
  participant F as HTTP security layer
  participant WB as web controller
  participant B as Optimization application boundary (no transaction)
  participant O as Optimization apply (transaction)
  participant S as scheduling.api batch apply
  participant W as workforce.api
  participant A as audit.api
  participant DB as PostgreSQL
  C->>F: POST apply with expectedProposalVersion, XSRF-TOKEN cookie, X-XSRF-TOKEN header
  F->>F: CSRF (403), then authentication incl. enabled from the caller snapshot loaded once (401), role (403)
  F->>WB: request with caller snapshot
  WB->>WB: request syntax (400)
  WB->>B: apply(optimizationId, expectedProposalVersion, caller snapshot, traceId)
  B->>B: role re-check on the snapshot
  B->>O: apply(...)
  O->>DB: job by ID filtered by owner and PermittedDepartments
  O->>DB: lock job row FOR UPDATE
  O->>DB: fresh reads of job, receipt, proposal header and rows, then the clock
  alt receipt exists
    O-->>B: stored receipt or version mismatch
    B-->>WB: outcome
    WB-->>C: 200 stored receipt or 409 PROPOSAL_VERSION_CONFLICT
  else no receipt
    O->>O: status, proposal version, expiry, can_apply, context form version
    O->>S: applyBatch(changes, guard values, appliedAt, optimizationId)
    S->>DB: SELECT id FROM shift WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE
    S->>W: lock deduplicated selected employees, same statement form (MANDATORY)
    S->>DB: fresh reads: shift versions, assignments, assignment ID collisions
    S->>W: fresh employee facts (MANDATORY)
    S->>S: department, versions, policy, fingerprints, joint revalidation
    alt any difference or rule failure
      S-->>O: Stale outcome (no exception)
      O-->>B: stale, transaction ends without writes
      B->>DB: new transaction: re-read receipt by job_id
      B-->>WB: outcome
      WB-->>C: 200 stored receipt, 409 PROPOSAL_VERSION_CONFLICT or 409 PROPOSAL_STALE
    else valid
      S->>DB: insert assignments, version + 1 per shift with additions
      S->>A: append audit rows (MANDATORY)
      S->>DB: flush
      S-->>O: Applied outcome with assignment IDs
      O->>DB: insert receipt and receipt assignments, flush
      O-->>B: receipt (commit)
      B-->>WB: receipt
      WB-->>C: 200 receipt
    end
  end
  Note over B,DB: SQLSTATE 23505 (pair or assignment PK), 23P01 or 23503 leaves O unmapped and rolls back. B then re-reads the receipt in a new transaction and answers 200, 409 PROPOSAL_VERSION_CONFLICT or 409 PROPOSAL_STALE. WB only maps the outcome
```

A job lookup miss (unknown ID, another owner, out of scope) answers the unknown-ID 404 before the job lock. Optimization reads the clock once after the job lock and passes `appliedAt` to Scheduling, so `confirmed_at`, `occurred_at` and `applied_at` are equal (suggestion 12, AC-191).

### Response mapping per condition

| Condition | Manual confirmation | Apply |
| --- | --- | --- |
| Check order (first failing check answers, AC-236) | CSRF → authentication → role → syntax → role re-check → shift lookup by scope → replay → employee in the shift's department → locks → replay re-read → version → capacity → eligibility | CSRF → authentication → role → syntax → role re-check → job lookup by owner and scope → job lock → receipt → status → version → expiry and applicability → form version → shift and employee locks → employee department → ID collision → guard → joint revalidation |
| CSRF token missing or invalid, or header without cookie | 403, checked first, no row (AC-292, AC-348, AC-240) | 403, checked first, no row (AC-292, AC-348, AC-240) |
| Unauthenticated, including a pre-restart session with a valid `XSRF-TOKEN` | 401 (AC-238) | 401 (AC-238) |
| User disabled during the session | 401 concealment-equal to AC-241, session invalidated (AC-269, AC-270) | same |
| Wrong role | 403, concealment-equal for any ID, a malformed path ID and a malformed body (AC-245) | same |
| Malformed request | 400, concealment-equal for in-scope, out-of-scope and random IDs; `detail` names the field, never the value (AC-247–AC-249) | same |
| Out of scope, not the owner, or unknown ID | 404 unknown-ID response, concealment-equal (AC-250) | 404 unknown-ID response, concealment-equal (AC-253) |
| Exact replay | 200 stored receipt | 200 stored receipt |
| Same ID, different intent | 409 `ASSIGNMENT_ID_REUSED`, static detail, no `Location` | 409 `PROPOSAL_VERSION_CONFLICT` |
| Unknown or other-department employee | one fixed response, concealment-equal for both, no `reasonCodes` (AC-251; status and code: OQ-7) | change names an other-department employee: 409 `PROPOSAL_STALE` |
| Version mismatch | 409 `SHIFT_VERSION_CONFLICT`, also for the last-slot loser (DM-15) | proposal: 409 `PROPOSAL_VERSION_CONFLICT`; target shift: 409 `PROPOSAL_STALE` |
| Capacity full | 409 `SHIFT_FULL`, with the current version only (AC-291) | 409 `PROPOSAL_STALE` |
| Ineligible | 409 ineligible-candidate code with `reasonCodes` (OQ-7) | 409 `PROPOSAL_STALE` |
| `23P01`, or `23505` on `(shift_id, employee_id)` | after rollback, re-read by ID: replay or `ASSIGNMENT_ID_REUSED`, else ineligible-candidate with `OVERLAP` | after rollback, receipt re-read: 200, `PROPOSAL_VERSION_CONFLICT` or `PROPOSAL_STALE` |
| `23505` on the assignment PK | re-read: replay or `ASSIGNMENT_ID_REUSED` | receipt re-read, else 409 `PROPOSAL_STALE` (DM-19, AC-290) |
| `23503` from an `assignment` composite FK (a check was skipped; defect) | after rollback, the fixed employee response, concealment-equal for random and other-department UUIDs; no SQLSTATE in the body (AC-274, AC-317) | after rollback, receipt re-read: 200, `PROPOSAL_VERSION_CONFLICT` or `PROPOSAL_STALE` |
| `40P01` or `55P03` | 503 | 503 |
| Any other SQLSTATE, or a `DataAccessException` without one of the SQLSTATEs above | 500, one static problem body with `traceId`, no database detail (AC-317, AC-331) | same |
| Database failure in the caller-snapshot read (HTTP security layer) | 500 of AC-331 (AC-333) | same |
| Expired, infeasible or empty proposal | — | 409 `PROPOSAL_NOT_APPLICABLE` |
| Unsupported context form version | — | 409 `PROPOSAL_STALE` |
| Job not COMPLETED | — | 409 `OPTIMIZATION_NOT_READY` or `OPTIMIZATION_FAILED` |

## Glossary deltas (input for plan step S8)

The main session applies these to `.claude/skills/ddd-conventions/references/glossary-and-contexts.md` right after SPEC-01 approval (F15, plan S8). This spec does not edit the glossary.

| Term | Glossary today | Delta | Source |
| --- | --- | --- | --- |
| Exclusion reason | `exclusionReasons[]` | `reasonCodes[]`, values as listed in API design 3 | API design 3; plan item 1 |
| Confirmation | `ConfirmAssignmentCommand` | `AssignmentCommand` | API design 3; plan item 1 |
| Minimum rest | `minimumRestHours` (demo 11) | `minimumRestMinutes` (demo 660); stored as `minimum_rest_minutes` | business-rules policy values; D6; DM-2 |
| Weekly planned limit | `weeklyPlannedHoursLimit` (demo 40) | `weeklyPlannedLimitMinutes` (demo 2400); stored as `weekly_planned_limit_minutes` | business-rules policy values; D6; DM-2 |
| Coverage | `coverage`, `assignedSlots` | add `assignedHeadcount` (ShiftSummary); P0 coverage is the assignment row count (no assignment status) | API design 3; BR-003; plan item 6 |
| Job role vs user role | — | job role: `job_role_code`, EmployeeSummary `role` (Workforce); user role: `app_user.role`, Session `roles`, values `STAFFING_MANAGER`, `DEPARTMENT_MANAGER` (Access) | API design 3; D3; plan item 2 |
| Reviewed planning context | new | target shift versions, policy values and selected employees' fingerprints, all captured at snapshot time | OPT-BR-02 note; API design 11; this spec |
| Target shift | new | every shift of the job's department intersecting the job week in the snapshot | plan item 3; this spec |
| Selected employee | new | an employee in the proposal's `changes[]` | plan item 3 |
| Affected window | new | per selected employee: affected Berlin weeks widened by the recorded minimum rest on both sides, half-open UTC instants | W1 S1; this spec |
| Context fingerprint | new | SHA-256 over the canonical form of an employee's facts in the affected window; server-side only | W1 S1; this spec |
| Canonical form version | new | `context_form_version`; an unsupported value makes apply stale | this spec |
| Apply receipt assignment | new | one assignment ID listed by an apply receipt (`assignmentIds[]`), stored in `apply_receipt_assignment` | API design 10.3; this spec |
| Failure code | new | `failure_code` of a FAILED job: `SERVICE_RESTARTED`, `QUEUE_TIMEOUT`, `EXECUTION_TIMEOUT`, `SOLVER_ERROR` (contract names: OQ-7) | API design 10.5, 11; this spec |
| Assignment source `SEED` | new | `source` of seed assignments, next to `MANUAL` and `OPTIMIZATION`; no audit row | this spec |
| Berlin week | `weekStart` | value object `BerlinWeek` in `shared` | this spec (F12) |
| Department scope (of a caller) | permitted departments | value type `PermittedDepartments` in `shared`, constructed only by Access, taken by every scoped read | BR-001; this spec (round 2 suggestion 6) |
| Caller snapshot | new | user ID, role, `enabled` and `PermittedDepartments`, read from Access once per request and used by every check of that request | DM-4; this spec (round 2 suggestion 11) |

Context map deltas:

- Workforce owns departments. It exposes the employee lock operation to Scheduling only (MANDATORY, deduplicated IDs, one statement ordered by `id` in the database, fails on a missing ID).
- Scheduling exposes the canonical form, fingerprint, affected window, joint revalidation and policy values through `scheduling.api` as pure functions over Scheduling-owned input types.
- Optimization depends on `scheduling.api` and `workforce.api` only, and maps Workforce snapshot values into Scheduling's input types.
- Access sessions are in-memory, with no table. Access builds the caller snapshot once per request and is the only constructor of `PermittedDepartments`.
- Audit is written only through `audit.api` append (MANDATORY), called by Scheduling.
- `shared` holds `BerlinWeek`, the half-open interval and `PermittedDepartments`.
- Each write operation has a non-transactional application boundary in its owning module; `web` maps outcomes only (DM-16).

Follow-ups outside this spec:

- `hrm-postgres` skill: lock mode, `ORDER BY id` statement form, set semantics, separate demo database (main session, rounds 1 and 2; done).
- ADR-0002: `btree_gist`, lock modes, database roles and the exact grant allow-list with `employee.lock_anchor` as the lock column (DM-12, NFR-9, OD-5), lock wait timeout per lock attempt and `deadlock_timeout` below it (NFR-3, D1), SQLSTATE catch-all (DM-22). Revision 3.4 items for `doc-writer`: effective-privilege catalog test with role attributes, memberships, schema and sequence privileges and the `PUBLIC` negative run (E1); DM-22 web-edge and filter-level handlers and the login path (E2); lock wait timeout properties type in `shared` (DM-25, S-10); deadlock check timing (S-15); named key column of the audit insert (S-18).
- ADR-0003: executor permit as the only bound, internal queue at least the permit count, core size = maximum size, queue timeout, failure codes (DM-10); validated properties type (DM-20); execution-timeout writer interval 30 s and `worker.hung` (OD-6, OD-7); lock waits outside HTTP (DM-21); worker log minimization (S4). Revision 3.4 items for `doc-writer`: read step before the permit (E6); OD-8 hook with its claim limited to this instance (E7, DM-23); permit count derived only (OD-14) and retention period and cleanup interval in DM-20 (E9); database errors and last-resort handlers outside HTTP (DM-24, E3); `worker.hung` meaning (OD-13); `SKIP LOCKED` for every scheduled writer (S-16); fixed-delay triggers and scheduler pool (DM-26, S-8); queue-timeout rule as a lower bound (S-7).
- Slice 2 (contract): the last-slot loser gets `SHIFT_VERSION_CONFLICT` (DM-15); apply ID collision is `PROPOSAL_STALE` (DM-19); a 400 `detail` names the field, never the value (AC-248, AC-249).
- Frontend slice: the last-slot loser is handled as a version conflict (DM-15); pending-command rules of OQ-10.

## Inputs and provenance

| Input | Path | Used for |
| --- | --- | --- |
| Approved requirements v0.2 | `docs/product/v0.2/business-rules-v0.2.md`, `feature-specification-v0.2.md`, `product-scope-v0.2.md` | covered rows, fixture, policy values, seed target, BR-001 wording for OQ-2 |
| API design v0.2 | `docs/architecture/api-design-v0.2.md` sections 2–5, 10.2–10.6, 11 | DTO fields, error codes, lock protocol, replay, retention, expiry, restart, concealment policy |
| Plan and brief | `docs/plans/2026-11-28-foundation-data-model.md`, `.brief.md` | D1–D8, review items 1–15, S3 contents |
| W1 decisions and ledger | `docs/plans/2026-11-28-foundation-data-model.evidence.md` | S1 = O3, S2 = O1, verified and unverified PostgreSQL facts, merged review ledger |
| Review round 1 fix list | `docs/plans/2026-11-28-foundation-data-model.review-round1.md` | OD-1–OD-4, F1–F24, suggestions 1–27, reviewer agreement on open questions |
| Review round 2 fix list | `docs/plans/2026-11-28-foundation-data-model.review-round2.md` | W1–W5, suggestions 1–29, accepted author choices (revision 3) |
| Extra delta review and owner decisions | `docs/plans/2026-11-28-foundation-data-model.review-extra.md` | E1–E13, S-1–S-18, OD-11–OD-14 (revision 3.4) |
| ADR-0003 | `docs/adr/0003-async-optimization.md` section 9 | OD-8 startup ordering (revision 3.4, read-only here) |
| Conventions | `.claude/skills/ddd-conventions/`, `.claude/skills/hrm-postgres/`, `.claude/skills/spring-backend-architecture/`, `docs/sdd-profile.md` | contexts, table design, locking, layers, evidence modes |

The evidence file marks these PostgreSQL facts as verified (2026-11-28): `btree_gist` supports `uuid` on 18 and 19; `'[)'` with `&&` lets touching intervals pass; SQLSTATEs 23505, 23P01, 23503, 23514. Every other statement about PostgreSQL, Hibernate, PgJDBC, Spring Framework, Spring Boot or Spring Security behavior in this spec is design intent until the slice 3 run.

## Untrusted inputs

- Client values are `assignmentId`, `employeeId`, `expectedShiftVersion`, `optimizationId`, `weekStart`, `expectedProposalVersion` and path IDs. They are parsed and validated (UUID, Monday date, version format, body fields) and used only as lookup keys and preconditions. A 400 names the field and never echoes the value (AC-248, AC-249). `employeeId` is looked up only within the shift's department (AC-251). The client never supplies actor, eligibility, workload, shift versions for apply, policy values or the audit trace ID (AC-190).
- CSRF token and session cookie are validated by Spring Security before any lookup: on mutating requests CSRF first, then authentication (DM-17). The check order is fixed (AC-236, AC-237), and the replay check runs only after the CSRF, authentication, role, syntax and scoped-lookup checks.
- Login input: the submitted username is never logged on failure (AC-244). Failures are concealment-equal (AC-267).
- Solver output is treated as a proposal, not as a fact. Generation revalidates it jointly (AC-152), constraints on the proposal tables reject malformed rows, and apply revalidates every addition on re-read state.
- Database errors are mapped to contract codes only after the failed transaction ended; an unmapped one answers the static 500 in write boundaries, reads and the HTTP security layer, and the AC-267 401 at login (AC-331–AC-334). Messages, constraint names and other records never reach a response, a log or the process output (AC-317, AC-335, AC-336, AC-244, AC-215).
- Solver and other exceptions outside a request are untrusted text: the worker, the scheduled writers and the last-resort handlers log only their class name or SQLSTATE (AC-326, AC-339, AC-340, AC-342–AC-344).
- Seed files are repository-controlled synthetic data and are still checked by the seed validation tests (AC-92, AC-198, AC-220, AC-283, AC-284).

Accepted residuals (recorded, not fixed):

- ID reuse (round 2 suggestion 1): a 409 `*_ID_REUSED` reveals only that a UUID the caller already holds exists. The start stays 409 for reconciliation (Replay identity).
- Login timing (round 2 suggestion 10): every failure path runs exactly one password comparison (AC-268). The other timing differences (user lookup, session handling) are not measured in P0, and no timing-equality claim is made.
- Lock-column grant (round 2 suggestion 8, revision 3.3 OD-5): the runtime role can technically issue `UPDATE employee SET lock_anchor = 0`. That changes no data, because the `CHECK` admits only 0 (AC-302); it only locks the row and leaves a new row version. No code path issues it (AC-107), and `display_name` and every other `employee` column stay without `UPDATE` (AC-299, AC-300).

## Open questions

- OQ-1 [Closed 2026-11-28 (owner approval): recommendation adopted.] Week membership at the boundary (review item 4). A shift crossing Monday 00:00 Berlin intersects two weeks. O1: a job's target shifts are the department shifts intersecting the week, as in the calendar query. A boundary shift can then be filled by jobs for both weeks, and the shift version stops a double apply. O2: only shifts starting in the week, so each shift belongs to one job week. The calendar then shows a gap that the week's job cannot fill, and the baseline coverage differs from the calendar summary. Recommendation: O1, because it matches the approved shifts query and coverage summary ("intervals intersecting week"), and the guard already covers the overlap. Reviewers agree (round 1);
- ~~OQ-2 Same-department staffing and evaluation scope (review item 5).~~ Closed by OD-1 (owner, 2026-11-28). BR-001 states that the "candidate belongs to the selected department for P0". A cross-department assignment is therefore outside P0, and the former recommendation O1 contradicted the approved rule. Decision O2 (DM-8): `assignment.department_id` with composite FKs to `shift (id, department_id)` and `employee (id, department_id)`, plus the department check before eligibility (AC-103, AC-115–AC-120; AC-115 and AC-116 replaced by AC-251 and AC-252 in revision 3). It applies to managers scoped to several departments and to apply. Evaluation and fingerprints still read an employee's assignments by `employee_id` (BR-006 "including one outside the currently displayed week"). With the composite FKs, those assignments lie in the employee's department.
- OQ-3 [Closed 2026-11-28 (owner approval): recommendation adopted.] Retention of applied results (review item 10). API design 11 sets 7 days for unapplied results and keeps receipts and audit. O1: applied proposals keep their body indefinitely in P0, so the result stays readable next to its receipt. O2: applied bodies are purged on the same schedule, and the receipt, its assignment list and audit remain. Recommendation: O1 for the demo volume, revisited with measured growth. The receipt is self-contained either way (`apply_receipt_assignment`). The decision also states the retention of the stored fingerprints, windows and target-shift versions of applied proposals (suggestion 6). Unapplied ones are purged with the body. Reviewers agree (round 1);
- OQ-4 [Closed 2026-11-28 (owner approval): recommendation adopted.] Audit granularity for batch apply (review item 11). O1: one row per committed assignment with `optimization_id`; OPT-AC-06 is checked as "rows with this `optimization_id` = `applied_count`, unchanged after replay". O2: one row per batch; the target becomes the job, and BR-012's "target" for each assignment is reached through the receipt. O3: both. Recommendation: O1 (DM-5). It reads BR-012 literally per assignment, keeps one audit shape for both writers, and the `UNIQUE (assignment_id)` key blocks duplicate audit. Reviewers agree (round 1);
- OQ-5 [Closed 2026-11-28 (owner approval): recommendation adopted.] Minute alignment of instants (review item 15). The contract uses integer minutes and assumes minute-aligned seed instants. O1: `CHECK (date_trunc('minute', x AT TIME ZONE 'UTC') = x AT TIME ZONE 'UTC')` on the instant columns of `shift`, `employee_availability`, `employee_absence` and `employee_qualification` (suggestion 18). Conversion to `timestamp` makes the expression independent of the session `TimeZone`, and the slice 3 run confirms it under two zones (AC-96). O2: a domain check in the interval value object plus the seed validation test. O3: both. Recommendation: O1 with O2's test as fallback, because seed SQL bypasses the domain. The assignment copy inherits alignment through the composite FK. Reviewers agree (round 1);
- ~~OQ-6 Flyway versioning of the seed location (found).~~ Closed by OD-3 (owner, 2026-11-28). The `demo` profile uses its own database and volume (DM-9, AC-219), so profile switches never share a Flyway history. Seed files stay versioned migrations in the shared sequence, each with the next free number: no repeatable seeds and no `outOfOrder` (AC-216). Seed migrations never add or change shifts or assignments in an existing department-week (AC-217, replaced by AC-283 in revision 3). Flyway `validate` passes on fresh demo and non-demo databases (AC-218).
- OQ-7 [Open for slice 2 (owner approval 2026-11-28).] Contract names (found; slice 2 decides all of them with the OpenAPI schemas, and this spec stores only the values):
  - The ineligible-candidate 409 code.
  - Status, `code`, `title` and `detail` of the fixed response for an unknown or other-department `employeeId` (OD-1). Recommendation: the unknown-resource 404 used for scoped IDs.
  - `code`, `title` and `detail` of the unknown-ID 404 (F5).
  - ~~The code for an apply assignment-ID collision.~~ Decided in revision 3: `PROPOSAL_STALE` (DM-19, AC-289, AC-290).
  - Whether `PROPOSAL_STALE` carries a safe category. If it does, the values are only `SHIFT`, `EMPLOYEE` and `POLICY`, without IDs, instants or departments (suggestion 7, AC-213, AC-214).
  - Code and body of the expired-result response. Availability itself is fixed here by `expires_at` (F16).
  - Contract names of `failure_code`. The stored values are pinned now.
  - The 401 code for login failures and the 503 code for lock timeout or deadlock.
  - The 503 problem `code` for a start rejected because no executor permit is free (AC-59), and whether that response carries an optional `Retry-After` header, with its value (revision 3.3, A2).
  - `code`, `title` and `detail` of the static 500 for an unmapped SQLSTATE (AC-331).
  - Temporary database failures and non-database runtime failures (revision 3.4, S-9; open for slice 2, not decided here). DM-22 answers 500 for every unmapped SQLSTATE, including temporary failures such as a connection-pool timeout, class 08 connection errors, 57P01 and 53300, while API design 10.5 lists 503 for a temporary failure. A runtime failure that is not a database failure, for example a `NullPointerException` in a handler, gets no static body from this spec and would fall to the framework's error body. Slice 2 decides whether temporary database failures answer 503, which SQLSTATEs count as temporary, and which body a non-database failure gets. The login path, which answers the AC-267 401 under DM-18 (AC-334), belongs to the same decision.
  - Additions from suggestion 15: job role vs user role schemas; `shiftVersion` as a canonical decimal string; `proposalVersion` as a plain string; null vs omitted for optional status fields; the `shiftType` and `failureCode` enums.

  Decided now, not open: apply replay before rejection (F19, extended in "Batch outcome and failure mapping"); apply ID collision code (DM-19); version before capacity (DM-15).
- OQ-8 [Closed 2026-11-28 (owner approval): DM-3 kept with the round-1 F14 conditions.] Employee lock target (S1 open item, found). DM-3 locks the `employee` row through a narrow `workforce.api` operation under the F14 conditions. The alternative is a Scheduling-owned lock row per employee, which keeps the lock inside Scheduling at the cost of a second table seeded 1:1. Reviewers agree with DM-3 (round 1), and OD-2 resolves the foreign-key interaction for both shifts and employees. Confirmed with SPEC-01 approval; the lock grant column is `lock_anchor` (OD-5, revision 3.3).
- OQ-9 [Closed 2026-11-29 (owner accepted the ADR-0002 initial values).] Lock wait timeout value and the test timeout per concurrency iteration (NFR-3, NFR-4). ADR-0002 sets a lock wait timeout of 2 s per lock attempt and a per-iteration test timeout of 15 s, both initial values tuned by measurement. The lock wait timeout bounds each lock attempt, not a transaction (D1, NFR-3). The mapping of 40P01 and 55P03 is fixed (suggestion 22, AC-114).
- OQ-10 [Open for the frontend slice (owner approval 2026-11-28).] 401 vs pending command (suggestion 5; frontend slice). API design 4 says to keep the original command identity and payload while an outcome is unknown and to replay it "under valid auth". API design 5 maps 401 to "reauthenticate, clear session-bound data". After a restart (D7), every pending command meets a 401 (AC-238 for a POST with a valid `XSRF-TOKEN`, AC-241 for reads). If the pending command counts as session-bound data, the client loses the identity it needs to reconcile. The server side is fixed here (AC-185, AC-186, AC-67, AC-253). Recommendation for the frontend slice: keep the pending command identity and payload across re-authentication of the same user, and clear it on logout or when a different user logs in.

  Rationale (round 2 suggestion 12): a pending command with an unknown outcome may never have committed. If it were replayed under another user, the server would commit a confirmation that this user never made, with that user as `confirmed_by_user_id` and audit actor. That would break explicit confirmation (BR-008) and audit attribution (BR-012), and the server cannot tell such a replay from a genuine first request. A pending uncommitted command must therefore never be replayed under another user. Proposed criteria for the frontend slice, not criteria of this spec:
  - The client stores the pending command together with the server `userId` of the session that issued it.
  - After re-authentication it replays the command only if the new session's `userId` equals the stored `userId`. Otherwise it discards the command without replay.
  - It replays only after the CSRF token has been refreshed for the new session (API design 5), so the replay does not fail with 403.
- OQ-11 [NEEDS CLARIFICATION, revision 3.3, extended in revision 3.4; owner, before the Timefold slice.] Restart marking meets 55P03 or 40P01 (D1), another database error, or an exception that escapes it (revision 3.4, E3). The W4 fix list names the handling for the worker and the scheduled writers (DM-21), and revision 3.4 adds it for other database errors (DM-24), but neither covers restart marking, which must finish before the scheduled writers, HTTP and the executor start (AC-57; OD-8, now lifecycle item 10, DM-23 and AC-352–AC-354). O1: the application context fails to start, so no executor runs while a stale QUEUED or RUNNING job remains. Spring Boot then logs the failed startup itself, with the exception text unless the hook first logs one NFR-8 event and fails without the original exception (unverified until slice 3). O2: restart marking logs the defect and leaves the job, and the queue-timeout or execution-timeout writer later marks it with `QUEUE_TIMEOUT` or `EXECUTION_TIMEOUT` instead of `SERVICE_RESTARTED`, which weakens AC-57. Recommendation: O1. Under OD-8 no transaction of this instance can hold a job lock at that point; only a session outside the instance (an operator or a test connection) can cause the wait, so a failure there is a defect. No criterion is written for these cases until the owner decides; AC-342 and AC-343 exclude restart marking for that reason.

No change request is drafted: every option above stays inside the approved behavior.

## Traceability

Each criterion line carries its own approved IDs and evidence mode. Struck criteria are omitted below; each names its replacement. Struck in revision 2: AC-12, 21, 22, 30, 32–38, 40, 41, 46, 69, 74, 84, 85, 87, 89. Struck in revision 3: AC-28, 70, 86, 102, 115, 116, 122, 137, 138, 165, 172, 173, 193, 195, 196, 197, 199, 200, 205, 212, 217. Struck in revision 3.1: AC-222, 239. Struck in revision 3.3: AC-111, 262, 297. Struck in revision 3.4: AC-60, 295, 296, 298, 301, 303, 310, 311, 312, 314, 315, 316, 318, 319, 320, 322, 323, 324, 325. Per approved ID:

| Approved ID | Criteria | Happy path | Evidence modes owed |
| --- | --- | --- | --- |
| BR-001 | AC-29, AC-71, AC-103, AC-117–AC-120, AC-194, AC-198, AC-201–AC-204, AC-209–AC-211, AC-213, AC-214, AC-220, AC-221, AC-236–AC-238, AC-240, AC-241, AC-247, AC-249–AC-258, AC-263–AC-274, AC-292, AC-299, AC-317, AC-331–AC-334, AC-345–AC-350, AC-361–AC-363 | AC-29, AC-71, AC-119 | api-live, static, contract |
| BR-002 | AC-3, AC-4, AC-6, AC-91, AC-96 | AC-91 | unit, api-live |
| BR-003 | AC-15, AC-25, AC-91, AC-132, AC-133, AC-291 | AC-25 | api-live |
| BR-004 | AC-7, AC-94, AC-95 | AC-94, AC-95 | unit, api-live |
| BR-005 | AC-7, AC-13 | AC-13 | unit, api-live |
| BR-006 | AC-7, AC-16, AC-17, AC-18, AC-19, AC-20, AC-242, AC-243, AC-375–AC-377 | AC-19 | api-live, static |
| BR-007 | AC-14, AC-48, AC-97, AC-134–AC-136, AC-139, AC-140, AC-147, AC-158, AC-288 | AC-48, AC-147 | unit, api-live, static |
| BR-008 | AC-24, AC-29, AC-58, AC-83, AC-107, AC-108, AC-208, AC-236, AC-245, AC-246 | AC-29 | api-live, static |
| BR-009 | AC-15, AC-17, AC-23, AC-26, AC-27, AC-31, AC-66, AC-88, AC-90, AC-93, AC-104–AC-110, AC-112–AC-114, AC-121, AC-123–AC-131, AC-151, AC-178, AC-179, AC-206, AC-208, AC-218, AC-219, AC-227–AC-235, AC-259, AC-283, AC-284, AC-286, AC-290, AC-299, AC-300, AC-302, AC-313, AC-327–AC-330, AC-367, AC-368, AC-372–AC-379 | AC-26, AC-66 | api-live, static, contract |
| BR-010 | AC-1, AC-2, AC-8, AC-9, AC-10, AC-96, AC-98–AC-101, AC-162, AC-287, AC-288 | AC-8, AC-9, AC-98–AC-101 | unit, api-live, static |
| BR-011 | AC-20, AC-82, AC-117, AC-119, AC-215, AC-233, AC-244, AC-251, AC-252, AC-274, AC-317, AC-326, AC-331–AC-336, AC-339, AC-340, AC-342–AC-344, AC-364–AC-366 | AC-82, AC-119 | api-live, static |
| BR-012 | AC-23, AC-29, AC-78, AC-79, AC-80, AC-114, AC-118, AC-123, AC-131, AC-133, AC-136, AC-140, AC-142, AC-179, AC-181, AC-185, AC-188–AC-192, AC-206, AC-207, AC-240, AC-243, AC-327–AC-330 | AC-78 | api-live, static |
| OPT-BR-01 | AC-43, AC-44, AC-92, AC-120, AC-150, AC-152, AC-153, AC-160, AC-161, AC-280 | AC-44 | unit, api-live, static |
| OPT-BR-02 | AC-39, AC-42, AC-45, AC-47–AC-50, AC-65, AC-88, AC-112, AC-141, AC-145–AC-149, AC-152, AC-154–AC-160, AC-180, AC-182, AC-211, AC-213, AC-214, AC-244, AC-259, AC-261, AC-280, AC-283–AC-285, AC-307, AC-321, AC-358 | AC-45, AC-47, AC-146, AC-147 | unit, api-live, static, contract |
| OPT-FR-01 | AC-52, AC-53, AC-91, AC-163, AC-216, AC-278, AC-279 | AC-53 | api-live |
| OPT-FR-02 | AC-44, AC-56, AC-187, AC-275, AC-276 | AC-56 | unit, api-live |
| OPT-FR-03 | AC-73, AC-146, AC-186, AC-227, AC-277 | AC-146 | unit, api-live |
| AC-003 | AC-3, AC-4, AC-5, AC-6 | — (rejection row) | unit, api-live |
| AC-007 | AC-18, AC-19 | AC-19 | api-live |
| AC-013 | AC-26, AC-27, AC-80, AC-106, AC-130, AC-131, AC-286, AC-291 | AC-26 | api-live |
| AC-014 | AC-121, AC-132, AC-133 | AC-132 | api-live |
| AC-015 | AC-121, AC-134–AC-136, AC-139, AC-242, AC-367, AC-368 | AC-134 | api-live |
| AC-016 | AC-66, AC-67, AC-68, AC-81, AC-104, AC-105, AC-178, AC-179, AC-183, AC-184 | AC-66 | api-live |
| AC-017 | AC-71, AC-72, AC-185 | AC-71 | api-live |
| AC-018 | AC-83, AC-194, AC-201, AC-204, AC-220, AC-236–AC-238, AC-241, AC-245–AC-250, AC-254, AC-256, AC-258, AC-265, AC-267–AC-272, AC-292, AC-333, AC-334, AC-345–AC-350, AC-361–AC-363 | — (denial row) | api-live, static |
| AC-019 | AC-1, AC-8, AC-9, AC-98–AC-101, AC-287, AC-288 | AC-9, AC-98–AC-101 | unit, api-live |
| AC-021 | AC-78, AC-82, AC-189, AC-190, AC-192, AC-244, AC-300, AC-336, AC-343, AC-344, AC-364–AC-366 | AC-78 | api-live, static |
| OPT-AC-01 | AC-11, AC-59, AC-76, AC-77, AC-164, AC-183, AC-184, AC-223–AC-226, AC-248, AC-281, AC-282, AC-293, AC-304, AC-308, AC-309, AC-351, AC-355–AC-357 | AC-76 | api-live, static |
| OPT-AC-02 | AC-51, AC-52, AC-54–AC-58, AC-129, AC-164, AC-166–AC-171, AC-223, AC-225, AC-226, AC-260, AC-293, AC-294, AC-304–AC-309, AC-326, AC-337–AC-342, AC-352–AC-360, AC-369–AC-371, AC-374, AC-379–AC-382 | AC-56, AC-294 | api-live, static |
| OPT-AC-03 | AC-65, AC-152, AC-154 | — (not-applicable row) | unit, api-live |
| OPT-AC-05 | AC-39, AC-42, AC-43, AC-62, AC-113, AC-120, AC-129, AC-139–AC-146, AC-148–AC-151, AC-155, AC-176, AC-227, AC-231, AC-242, AC-243, AC-289, AC-290, AC-321 | AC-146 | unit, api-live |
| OPT-AC-06 | AC-61–AC-64, AC-73, AC-75, AC-79, AC-81, AC-104, AC-112, AC-142, AC-174–AC-177, AC-180–AC-182, AC-186, AC-187, AC-191, AC-232, AC-234, AC-235, AC-253, AC-261, AC-275–AC-277, AC-290, AC-340, AC-341, AC-345, AC-355, AC-357, AC-359, AC-360, AC-371, AC-380 | AC-73 | unit, api-live, static |

Criterion numbers in the table omit the `SPEC-01-` prefix. Approved AC verdicts in `docs/plans/ac-map.md` do not change: this spec is design evidence only.
