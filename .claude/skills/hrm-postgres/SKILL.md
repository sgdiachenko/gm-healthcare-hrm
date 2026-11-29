---
name: hrm-postgres
description: PostgreSQL rules for GM Healthcare HRM. Use when changing or reviewing the schema, Flyway migrations, SQL, JPA persistence, @Transactional boundaries, row locking, the postgres service in compose.yaml, or tests that run on real PostgreSQL (Testcontainers), including concurrent assignment and apply tests.
---

# HRM PostgreSQL

Sources of truth: API design v0.2 section 4 and section 11 (`docs/architecture/api-design-v0.2.md`), BR-009, AC-013–017, OPT-AC-05/06, and accepted ADRs in `docs/adr/`. Where this skill and an accepted ADR differ, the ADR wins; report the difference.

## Local database and migrations

- `compose.yaml` at the repository root defines service `postgres` with a pinned image tag, named volume `hrm-pgdata`, a `pg_isready` healthcheck, and port and credentials from `.env` (`.env.example` holds synthetic values). It is for local development. The `demo` profile uses its own database and volume, so profile switches never share Flyway history (SPEC-01 DM-9); seed migrations never insert, update or delete rows of a department-week that already exists. Ports are published on `127.0.0.1` only.
- Flyway migrations live in `services/core-api/src/main/resources/db/migration/`, named `V<NNN>__<snake_case>.sql`. Forward only. Never edit a migration that has been applied anywhere; add a new one. Hibernate runs with `ddl-auto=validate`.
- Keep synthetic seed data apart from schema migrations (location decided in the Data Model slice).
- Never run `docker compose down -v`, `docker volume rm` or `docker volume prune`. Never apply migrations by hand.

## Schema rules

General table-design rules: `references/table-design.md`.


- `snake_case` names; `NOT NULL` wherever semantically required; explicit `PRIMARY KEY`.
- Client-generated identities (`assignmentId`, `optimizationId`) are `uuid` primary or unique keys; uniqueness is the replay guard.
- Times: `timestamptz` for instants; intervals are half-open `[start, end)`; store Berlin-local planning dates only where a rule needs the calendar date, and say which.
- Constraints: FK with an explicit `ON DELETE` action and an index on the referencing column; `UNIQUE (shift_id, employee_id)` on assignments; `CHECK` for row-local invariants (combine with `NOT NULL`, since `NULL` passes `CHECK`).
- An exclusion constraint on overlapping assignments is an optional extra guard after Data Model review. It does not enforce capacity, rest or weekly totals; those stay in the locked revalidation.
- Shift `version` (and any reviewed-context revision or fingerprint) increments in the same transaction as the change it guards.

## Transactions and locking

- One `@Transactional` command per write, `READ COMMITTED`, short. No external calls, solver runs or HTTP inside the transaction.
- Manual assignment: lock the shift row, then the employee row(s), each set locked by one statement `SELECT id FROM … WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE` (database uuid order; a Java sort is not the same order). Deduplicate the requested IDs and fail if any distinct ID returns no row. Batch apply: lock the job row first, then all shift rows sorted by ID, then employee rows sorted by ID. Every writer that touches assignments or eligibility follows the same order. `FOR NO KEY UPDATE` keeps writers mutually exclusive but does not conflict with the `FOR KEY SHARE` that foreign-key inserts take (for example the optimization worker saving a proposal), which `FOR UPDATE` would turn into deadlocks. With JPA, verify in the SQL log which clause `@Lock` emits for the installed Hibernate dialect; use a native query if it is not `FOR NO KEY UPDATE`.
- Row-lock privilege: `FOR NO KEY UPDATE` needs an `UPDATE` grant on the table. The runtime role gets it on `employee` only as `UPDATE (lock_anchor)`, a dedicated data-free column, never on `display_name` or another data column (SPEC-01 DM-12, OD-5).
- Scheduled job writers (queue timeout, execution timeout, retention cleanup) lock job rows with `FOR UPDATE SKIP LOCKED`, so they never wait on a request or worker that holds the row (SPEC-01 AC-380).
- After the locks, re-read the authoritative state from the database. Do not trust entities already in the persistence context; load them after locking or refresh them.
- Under the locks, revalidate jointly: scope, version or proposal revision, capacity, active qualification, availability, absence, overlap, rest and every affected week total (across Berlin week boundaries).
- Insert assignment(s), increment version(s), write audit and receipt in the same transaction. On any failed check, roll back with no partial write.
- Exact replay: after authorization, return the stored receipt before stale-state checks; never write a second mutation or audit. Same ID with a different intent is `409 *_ID_REUSED` without leaking the other record. Concurrent duplicates are settled by the unique key plus re-read after contention.
- Optimization solve: capture a detached snapshot in a short read-only `REPEATABLE READ` transaction, solve outside any transaction.

## Tests on real PostgreSQL

- Integration tests use Testcontainers with the same image tag as `compose.yaml`, with Flyway migrations applied by the application. They never touch `hrm-pgdata`.
- Concurrency claims need a concurrent test; follow `references/concurrency-tests.md`.
- Record the evidence mode as `api-live`, with the image tag, command and exit code. For a locking fix, record the failing run before the fix.
