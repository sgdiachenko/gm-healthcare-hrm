# W4 review and verification — fixes to apply

Sources: `plan-verifier` (verdict partial, `2026-11-28-foundation-data-model.verification.md`), architecture (A1–A6), security (S1–S6) and domain-transaction (D1–D7) reviews of ADR-0001–0003 against SPEC-01 revision 3.2. No CRITICAL findings.

## Owner decisions (2026-11-29)

- **OD-5:** the runtime role locks employee rows through a dedicated column `lock_anchor smallint NOT NULL DEFAULT 0 CHECK (lock_anchor = 0)` with `UPDATE (lock_anchor)` granted; `display_name` gets no UPDATE grant (replaces the earlier `display_name` choice; S1).
- **OD-6:** hung workers: ADR-0003 states that hung workers holding every thread make later starts end FAILED `QUEUE_TIMEOUT` until restart; the execution-timeout writer logs one `worker.hung` defect event (job ID, `traceId`, no exception text) per job it marks. No admission rule (D3).
- **OD-7:** execution-timeout writer interval 30 s (initial value, tuned by measurement) (A5, D2).

## SPEC-01 revision 3.3 (spec-creator)

1. OD-5: Workforce `employee` table gains `lock_anchor`; NFR-9, DM-12, AC-259–AC-262 and the lock-matrix/propagation text name `lock_anchor` instead of `display_name`; add a criterion: as the runtime role, `UPDATE employee SET display_name = …` fails with 42501 while the lock statement succeeds.
2. OD-6: execution-timeout writer logs `worker.hung`; edge case for two hung workers (third start 202, later FAILED `QUEUE_TIMEOUT`); api-live criterion for it (D3).
3. OD-7 and D2: AC-297 asserts FAILED within execution timeout + writer interval on the controllable Clock; add a concurrent counterpart of AC-168 for the execution-timeout writer vs worker COMPLETED (barrier, 20 iterations, end state COMPLETED with one proposal or FAILED `EXECUTION_TIMEOUT` with no proposal row) and its NFR-4 row.
4. D4: pin executor core size = max size = worker threads; api-live: two starts with blocking solvers run at the same time.
5. A6: one Optimization properties type validated at startup: permits = threads + queue capacity (derived or checked), internal queue ≥ permits, execution timeout > solver budget, queue timeout > longest legitimate wait; context refuses to start otherwise (criterion).
6. D1: lock timeout applies per lock attempt; drop any "about 6 s per apply" bound; `deadlock_timeout` < `lock_timeout` asserted in the concurrency suite; name which transactions set `lock_timeout` and how 55P03/40P01 are handled outside HTTP (worker, scheduled writers: rollback, log, retry on next run) (D-G1).
7. S3: any unmapped SQLSTATE or `DataAccessException` maps to 500 with a static problem body and `traceId`, logged once with the SQLSTATE only; extend AC-111 to every SQLSTATE; probe with a fault-injected write to a column without grant.
8. S2: one catalog test as the runtime role compares `information_schema.role_table_grants` / `column_privileges` / `has_table_privilege(…, 'TRUNCATE')` with the exact allow-list; 42501 probe for `UPDATE proposal_change`.
9. S5: every authenticated API response sends `Cache-Control: no-store`; no controller override; criterion on status, result, receipt and candidate GETs.
10. S4: snapshot and planning types carry IDs and facts only (no `display_name`); worker failure logs carry job ID, failure code and exception class, never the message; static check plus api-live test where the solver throws a message containing a fixture display name.
11. Stale items (verifier): OQ-4 and OQ-5 called open in the body (:408, :431, :535); OPT-AC-02 traceability happy path names struck AC-222 (→ AC-294); struck AC-239 cited in BR-001/AC-018 traceability and response mapping (→ AC-292); lifecycle list numbers two items "6"; lock timeout called "owner to accept" or open (:987, :1364) → accepted 2 s; revision line for 3.3.
12. A2: add the start-overload 503 problem `code` and optional `Retry-After` to OQ-7.

## ADR updates (doc-writer, after SPEC-01 3.3)

- **ADR-0001:** A1 owed-check owners (live conformance: first slice with a running core-api; AC-022 UI disclosure: manual-coverage frontend slice; OPT-AC-07 measured run: Timefold slice); A2 start-overload 503 in decision 5; :13 no longer says the overview reads "pending ADR".
- **ADR-0002:** cite SPEC-01 revision 3.3; OD-5 `lock_anchor` (replace `display_name`, record why); D1 per-attempt lock timeout wording and `deadlock_timeout`; D7 fingerprint covers the Employee part and the window from the employee's proposed shifts (SPEC-01 :441–451); D5 manual-vs-apply races (AC-015 concurrent cases, AC-139, AC-242) owned by the Timefold slice; S2 catalog grant test; S3 SQLSTATE catch-all; S6 owed authorization rows (AC-251, AC-252, AC-117, AC-118, AC-120, AC-274) and AC-018 in Requirements.
- **ADR-0003:** cite revision 3.3; A5/D2 execution-timeout writer in the state diagram, status-writer rules and timeouts table (30 s), AC-297/AC-298 and the new race criterion in owed checks; OD-6 hung-worker consequence and `worker.hung` event; D3 limit the queue-timeout claim to workers that return; D4 core = max; A3 fingerprint, canonical form, window, revalidation and policy values all via `scheduling.api`; A4 module/layer/bean placement (non-transactional worker, separate transactional beans per status writer and snapshot, locking queries in persistence, permit and post-commit submit in the start boundary, startup ordering of restart marking); A6 validated properties type; S4 log minimization for the worker; S5 `no-store`; S6 owed authorization rows (AC-253, AC-250, AC-271, AC-245/AC-83, AC-292/AC-240 for start and apply) and owner/scope filtering before `OPTIMIZATION_NOT_READY`.

## Main session

Plan D5 note (DM-1 adds a second stored Monday label); glossary context map: Optimization depends on Audit only through Scheduling (SPEC-01 makes Scheduling the only `audit.api` caller) or align with SPEC-01; `ac-map.md` owed-check column for in-scope rows; evidence file tables (checks run with exit codes, skipped/owed, AC status), header, review ledger closure for round 1 S23 and F20; record `npm --prefix evals ci` and `typecheck` results; note D2 deviation (ADR-0001 and ADR-0003 were written in worktrees, integrated by copy, no concurrent writers).
