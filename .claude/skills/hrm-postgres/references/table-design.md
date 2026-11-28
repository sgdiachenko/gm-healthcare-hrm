# PostgreSQL table design (HRM subset)

Adapted from dev-digest `postgresql-table-design` (general PostgreSQL rules) and narrowed to what the HRM Data Model needs. JSONB, partitioning, RLS and extensions are out of P0 scope unless an ADR adds them.

- **Keys.** `uuid` for client-generated identities (`assignment_id`, `optimization_id`) and exposed IDs; `bigint generated always as identity` is acceptable for internal-only rows (audit sequence). IDs have gaps; never "fix" them.
- **Normalize first.** Workforce facts, shifts, assignments, jobs, proposals, receipts and audit are separate tables; denormalize only for a measured read need.
- **NOT NULL and CHECK** together for invariants: `required_headcount int not null check (required_headcount > 0)`, `check (ends_at > starts_at)`.
- **Time.** `timestamptz` for instants; a generated or stored `tstzrange(starts_at, ends_at, '[)')` only if the Data Model review adopts range queries or an exclusion constraint (`btree_gist` needed for mixed equality + range).
- **UNIQUE.** `(shift_id, employee_id)` on assignments; unique client identities; `NULLS NOT DISTINCT` where a nullable column must still be unique.
- **Foreign keys** with explicit `on delete` (usually `restrict` for scheduling data) and an index on every referencing column (PostgreSQL does not create it).
- **Indexes** for the actual access paths: shifts by `(department_id, starts_at)`, assignments by `(employee_id)` with time columns for overlap and weekly sums, jobs by `(department_id, week_start)`.
- **Identifiers** lowercase `snake_case`; no quoted names.
- **Safe evolution.** Transactional DDL in Flyway; adding a `NOT NULL` column with a volatile default rewrites the table; drop constraints before columns; `create index concurrently` cannot run inside a Flyway transaction (separate migration with `executeInTransaction=false` only if ever needed).
