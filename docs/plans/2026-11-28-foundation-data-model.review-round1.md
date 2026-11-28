# SPEC-01 review round 1 — fixes to apply

Input for the SPEC-01 revision (round 1). Ledger with merged IDs: `2026-11-28-foundation-data-model.evidence.md`. Line numbers refer to the reviewed draft of `specs/2026-11-28-data-model.md`. Static design review only; no code, migration or test exists.

## Owner decisions for this round (2026-11-28)

- **OD-1 (F1, department isolation):** criterion **and** database guard. Before eligibility evaluation, an unknown `employeeId` and an employee of another department get one fixed response, identical for both cases, with no `reasonCodes`, and no row. In the schema, `assignment` carries `department_id` with composite foreign keys to `shift(id, department_id)` and `employee(id, department_id)` so a cross-department assignment cannot persist. OQ-2 is closed accordingly; its rationale must cite BR-001 ("candidate belongs to the selected department for P0"). Applies to a manager scoped to several departments and to apply.
- **OD-2 (F2, deadlock):** writers lock shift and employee rows with `FOR NO KEY UPDATE` (writers still exclude each other; no conflict with foreign-key `FOR KEY SHARE`). Update the lock matrix, the lock criteria (formerly AC-30, AC-32) and NFR-1; the `hrm-postgres` skill is updated by the main session. Slice 3 confirms the emitted clause in the SQL log (Hibernate dialect).
- **OD-3 (F4, seed):** the `demo` profile uses its own database and volume, so profile switches never share Flyway history; seed migrations never add or change shifts or assignments in a department-week that already exists, enforced by the seed validation test. Close OQ-6 accordingly.
- **OD-4:** apply all suggestions (S1–S25); contract naming items go to OQ-7 for slice 2.

## Fixes (CRITICAL and WARNING)

| F# | Fix | Proving check to add as a criterion or NFR |
| --- | --- | --- |
| F1 | OD-1; also add the check-order row to the response mapping table | Other-department manager posts an ICU employee UUID to own shift: response equals the random-UUID response except `traceId`; no row; DB rejects a crafted cross-department insert (23503) |
| F2 | OD-2; fix the matrix note "holds no shift or employee lock first" and NFR-1 | Concurrent: worker COMPLETED with ≥2 target shifts and ≥2 employees (children unsorted) against manual confirmation and apply on shared rows, barrier, 20 iterations, no 40P01; statement capture shows the lock clause |
| F3 | Executor permit reserved before the job insert, task submitted after commit using the permit, permit released on rollback; a queue-timeout writer (QUEUED → FAILED under the job lock, compare-and-set) cleans orphans. Jobs are never deleted | Executor size 1, queue 0, blocking solver: a 503 start leaves no row; exact replay (AC-60) as specified; forced submit failure leaves no QUEUED job past the queue timeout; 20 iterations with an immediately starting worker leave no job stuck in QUEUED |
| F4 | OD-3 | Seed test rejects a seed migration touching an existing department-week; Flyway tests for fresh non-demo and fresh demo databases |
| F5 | Pin one order in text and sequence diagram: authentication → CSRF → role (no lookup) → lookup filtered by scope or owner → replay → business checks. Existing out-of-scope ID and random UUID return the same 404 status, `code`, `title`, `detail` (only `traceId` differs) for every scoped read and write; department manager gets an identical 403 for confirm, start and apply on in-scope, out-of-scope and random IDs | api-live tests as the seeded other-department staffing manager and the department manager |
| F6 | Password hashes: allow-listed adaptive prefix (e.g. `{bcrypt}`); `matches(plain, hash)` true and `upgradeEncoding(hash)` false | Static grep: no `{noop}` in seed or test files |
| F7 | Every scoped lookup takes the caller's permitted department IDs from the Access api as a query parameter; unscoped internal reads (evaluation, fingerprint) are named as such and never returned by a controller; authorities and scope are re-read per request, or any future Access writer must invalidate sessions | One repository test per scoped query with an out-of-scope fixture; a check that scoped read methods take the caller parameter; grep of each module's SQL for other modules' table names returns nothing |
| F8 | Seed fixtures: a second ICU staffing manager (same department, not the owner) and a manager scoped to two departments | Same-department non-owner and the ICU department manager get the unknown-ID response for status, result and apply, also after apply |
| F9 | One append operation in `audit.api` (IDs, actor, action, instant, optional `optimizationId`, `traceId`), propagation MANDATORY; ownership row "Scheduling and Optimization write audit only via `audit.api`" | Module check: only `audit` references the audit entity; rollback test (AC-80); calling append outside a transaction throws |
| F10 | Table in "Module interactions": each cross-module operation, caller, propagation. MANDATORY for the employee lock, post-lock re-reads, batch apply, audit append; snapshot reads join the caller's transaction and declare no isolation | Per operation, a call without a transaction fails; AC-74, AC-80 pass; a commit between two snapshot reads leaves the snapshot unchanged |
| F11 | Scheduling's batch operation returns a typed outcome (applied IDs or stale) for business rejections, or lets the exception propagate unmapped to a non-transactional boundary; Scheduling flushes its inserts before returning; SQLSTATE mapping and the new-transaction re-read run after the failed transaction ended | api-live AC-22 with a seam that skips the employee lock: 409 `PROPOSAL_STALE`, not 500, no rows |
| F12 | Canonical form, fingerprint and affected window live in Scheduling's domain, exposed through `scheduling.api` as pure functions over api read-model values; `BerlinWeek` and the half-open interval in `shared`; one golden-vector test in Scheduling | Module verification: `optimization` depends on `scheduling.api` only; one implementation by grep |
| F13 | At generation, run Scheduling's joint revalidation (pure, via `scheduling.api`) on the snapshot plus all additions; `can_apply` requires it to pass; otherwise log a solver defect | Unit test with a stubbed solver output violating rest or the weekly limit gets `can_apply = false` |
| F14 | DM-3 conditions: the lock operation sorts IDs itself, uses one statement, fails if any ID has no row, propagation MANDATORY, callable only by Scheduling; record in the context map | Missing ID raises and writes nothing; call outside a transaction raises; ArchUnit rule restricts callers |
| F15 | Add a "Glossary deltas" list: exclusion reason → `reasonCodes[]`; confirmation → `AssignmentCommand`; policy property names and minutes; `assignedHeadcount`; job role vs user role; new terms with sources (reviewed planning context, target shift, selected employee, affected window, context fingerprint, canonical form version, apply receipt assignment, failure code, source `SEED`) | The main session runs S8 right after SPEC-01 approval |
| F16 | Result availability decided by `expires_at` (as apply), not by cleanup; OQ-7 only names the code and body; cite API design 11 "expired result unavailable" (also DOM F23) | api-live: result after expiry, before and after cleanup, same status and code |
| F17 | Insert-only persistence (persist semantics) for `assignment`, `optimization_job`, proposal rows, receipts, audit; assignment entity immutable; shift version uses one mechanism only | Inserting an existing ID gives 23505 and leaves the row unchanged; SQL log shows no UPDATE outside NFR-5's list; AC-26; AC-77 under concurrency |
| F18 | Shift version, capacity and employee facts come from reads issued after the locks; same for the job row in apply | New concurrent criterion: two confirmations, different employees, same version v, ≥2 open slots: exactly one 201 and one 409 `SHIFT_VERSION_CONFLICT`, version v+1, one assignment and one audit row; 20 iterations; failing run recorded with a pre-lock entity load |
| F19 | Apply: on any 23505 or 23P01, re-read the receipt by `job_id` in a new transaction; exact match → 200 with the stored receipt; otherwise 409 | AC-74 with a test-only toggle that skips the job lock: loser returns 200 with identical receipt; 1 receipt row, n assignment and n audit rows |
| F20 | Concurrency criteria say "exactly one success and one 409 with code X" plus state assertions (codes, version v+1, one audit row, no rows from the rejected request). Add: manual confirmation on a non-target adjacent-week shift while an apply selects the same employee (rest or weekly limit); two competing proposals for one week applied together. For the overlap case, record the failing run with the constraint removed | Barrier, 20 iterations, state read in a fresh transaction, failing runs recorded |
| F21 | Guard criteria compare against values captured at snapshot time ("after the snapshot was captured") | Blocking test solver: commit a manual assignment on a target shift and one for a selected employee while RUNNING; apply → 409 `PROPOSAL_STALE` |
| F22 | Live evidence for joint batch revalidation | api-live crafted proposal whose guard parts match but two additions for one employee jointly break rest or the weekly limit across the week: 409 `PROPOSAL_STALE`, no row, versions unchanged |
| F23 | Live evidence for AC-019 | api-live: week 2026-10-19 night shift 540 min; week 2027-03-22 night shift 420 min; Sunday→Monday shift split 120/360; per-week sum equals elapsed minutes; JVM zone and DB session TimeZone non-UTC |
| F24 | Name a test-only fault-injection seam (not shipped) that skips the domain overlap check or the employee lock to produce a real 23P01 | Response code, no DB detail in the body, one locking-defect log line with `traceId` |

## Suggestions to apply (OD-4)

1. ID-reuse 409s: one static `title`/`detail` for every mismatch cause, no stored field, no `Location`; path scope check before identity lookup (SEC F7).
2. Log minimization NFR: log events carry only actor user ID, target IDs, SQLSTATE, outcome, trace ID; no display names, failed-login usernames, passwords, bodies, bind values or constraint DETAIL; `logServerErrorDetail=false`; log-capture tests (SEC F8).
3. Audit `trace_id` generated by the server or `CHECK` on one format (32 lowercase hex) (SEC F9).
4. `CHECK (failure_code IN (...))` now; a solver exception persists only one of those codes (SEC F10).
5. Restart reconciliation: the same user re-authenticating after restart and replaying gets 200 with the stored receipt; a different user gets `*_ID_REUSED` or the unknown response; record the 401 vs pending-command conflict (API 4 vs 5) as an open question for the frontend slice (SEC F11).
6. Fingerprints, windows and shift versions never appear in DTOs or logs; state their retention when OQ-3 is decided (SEC F13).
7. If `PROPOSAL_STALE` gets a category: only `SHIFT`/`EMPLOYEE`/`POLICY`, no IDs, times or departments (SEC F14, OQ-7).
8. Identical 401 for unknown user, wrong password and disabled user; add a disabled fixture user (SEC F15).
9. Runtime DB role without UPDATE/DELETE on `audit_record` and `assignment`, separate from the Flyway owner; record in ADR-0002 (SEC F16).
10. GET handlers run read-only transactions; every NFR-5 write reachable only from POST, worker, startup or scheduler (SEC F17).
11. `demo` profile documented local-only or passwords overridden via environment; no `UserDetailsPasswordService`; `app_user` unchanged after login (SEC F18).
12. Optimization reads the clock once and passes `appliedAt`; audit `occurred_at`, receipt `applied_at` and assignment `confirmed_at` equal (ARC F14).
13. One validated policy properties class in Scheduling, read by Optimization through `scheduling.api` (ARC F15).
14. Ordinals or pinned ORDER BY for receipt `assignmentIds[]`, `changes[]`, `remainingGaps[]`, `workloadChanges[]` (ARC F16, DOM F15).
15. OQ-7 additions: job role vs user role schemas; canonical decimal string for `shiftVersion`; `proposalVersion` as plain string; null vs omitted for optional status fields; `shiftType` and `failureCode` enums (ARC F17).
16. Name the probes for lock order and transaction scope: statement capture, `pg_stat_activity` or `TransactionSynchronizationManager`, a commit between snapshot queries (DOM F12).
17. Apply reads the clock, `body_purged_at` and proposal rows after the job lock; cleanup re-checks receipt and expiry after the lock in a separate statement; controllable `Clock` for the expiry race (DOM F13).
18. Minute alignment: `date_trunc('minute', x AT TIME ZONE 'UTC') = x AT TIME ZONE 'UTC'`, tested under two session time zones (DOM F14).
19. `CHECK`: `can_apply` implies proposed assigned slots greater than baseline (DOM F16).
20. Unsupported `context_form_version` at apply → 409 `PROPOSAL_STALE` (DOM F17).
21. Queue-timeout writer row in the lock matrix (DOM F18; see F3).
22. Map 40P01 and 55P03: rollback, 503 problem without DB detail, locking-defect log line (DOM F19).
23. ER diagram uniqueness aligned with `UNIQUE (job_id, proposal_version)` (ARC F17, DOM F20).
24. Reword "tests never load the demo seed" to match the seed validation tests (DOM F21).
25. Qualification validity: merge adjacent rows like availability, or forbid adjacent and overlapping rows; extend the qualification criterion (DOM F22).
26. Fingerprint criterion: a row added inside the window changes it, one outside does not; a boundary assignment ending exactly at `window_start` (DOM F24).
27. Record why DM-7 (capacity counter) is not adopted while S2 got a constraint: both writers compare versions under the shift lock (DOM).

## Reviewer agreement on open questions

OQ-1, OQ-3, OQ-4, OQ-5 (with item 18), OQ-9 (with item 22): recommendations agreed. OQ-2: closed by OD-1. OQ-6: closed by OD-3. OQ-7: names stay for slice 2, but F19 (apply replay-first) is decided now. OQ-8: DM-3 kept (lock the Workforce `employee` row through a narrow `workforce.api` operation) with the F14 conditions; with OD-2 the foreign-key interaction is resolved for both shifts and employees.
