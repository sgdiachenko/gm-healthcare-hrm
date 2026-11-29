# Extra delta review (owner-authorized 2026-11-29) — merged findings

Scope: SPEC-01 revision 3.2 → 3.3 diff, W4 ADR edits (ADR-0001–0003), main-session round-3 fixes R3-1–R3-3. Reviewers: SEC = security-reviewer, ARC = architecture-reviewer, DOM = domain-transaction-reviewer. No CRITICAL. W4 items S1–S6, A1–A6 and D1–D5, D7 landed; R3-1 gap (E5), R3-2 closed, R3-3 suggestion (S-12). Line numbers refer to the files after the X5 move.

## WARNINGs

| E# | Source | Location | Summary | Fix direction |
| --- | --- | --- | --- | --- |
| E1 | SEC F1, DOM F4 | SPEC-01 :598, :970 (AC-320), :1105; ADR-0002 :124–126 | Catalog test reads `role_table_grants`, which omits PUBLIC grants; no check of superuser, `pg_write_all_data`/`pg_read_all_data`, owner-role membership, schema CREATE, sequence privileges; table-level grants appear per column in `column_privileges` | Effective privileges via `has_table_privilege` / `has_column_privilege` for every type and table (incl. `flyway_schema_history`), role attributes and memberships false, per-column expansion stated; negative run with a PUBLIC grant |
| E2 | SEC F2, ARC F3 | SPEC-01 :1198, :1147, :1131, :1186; ADR-0002 :88 | DM-22 catch-all exists only in write boundaries; GET handlers, caller-snapshot read in the security chain and login lookup fall to the framework `/error` body and the container logs the database message | DM-22 covers reads and the security layer (web-edge handler + filter-level handler); probes on one GET and the caller-snapshot read; login 401 concealment-equal, no cause logged |
| E3 | ARC F4, SEC F3 (DOM S-8) | SPEC-01 :399, :403, :573; ADR-0003 :85–89, :123 | Non-lock database errors in worker and scheduled-writer transactions are unspecified (job stays RUNNING, later false `EXECUTION_TIMEOUT` + `worker.hung`); default scheduler error handler and uncaught-exception handler log full exception text, outside NFR-8 | Worker: after rollback, new transaction RUNNING → FAILED `SOLVER_ERROR`, one event with SQLSTATE only; every non-request entry point logs one NFR-8 event without throwable (scheduler `ErrorHandler`, thread-factory handler); AC-319/AC-325 also capture stdout/stderr; probes |
| E4 | SEC F4 | SPEC-01 :910 (AC-250), :918 (AC-253), :989 (AC-271); ADR-0003 :138, :197 | Concealment for status/result/apply is tested only on COMPLETED jobs; a status-before-scope implementation leaks `OPTIMIZATION_NOT_READY`/`FAILED` | State matrix QUEUED, RUNNING, FAILED, COMPLETED unapplied, applied, expired × non-owner, department manager, out-of-scope, scope removed; each concealment-equal to a random ID |
| E5 | SEC F5 | SPEC-01 :946 (AC-292), :945 (struck AC-239) | Login CSRF is uncovered: AC-292 assumes a valid session and cookie | Criteria: login with no session/cookie → 403 and session stays 401; header without cookie → 403 on all five POSTs; CSRF-rejected logout keeps the session; CSRF-rejected login keeps the user ID |
| E6 | ARC F1 | ADR-0003 :154 vs :45–46; SPEC-01 :1188 | Section 9 does not place the scope lookup and replay read before the permit; exact replay with a full executor could get 503 instead of 200 (AC-60) | Read step (scope + replay) before the permit; AC-60 api-live with all permits held |
| E7 | ARC F2, DOM F3 | ADR-0003 :159; SPEC-01 :785 (AC-57), :1222, :1466 | OD-8 lives only in a Proposed ADR, no mechanism, overclaims "no other transaction"; Spring starts the web server and `@Scheduled` tasks before `ApplicationRunner`/`ApplicationReadyEvent` | Add OD-8 to SPEC-01 now (lifecycle + restart row), independent of OQ-11; ADR names the hook and limits the claim to this instance; api-live startup test (old RUNNING + old QUEUED, writer delay 0, request during startup) |
| E8 | ARC F5 | SPEC-01 :822 (AC-310) vs :408, :823 (AC-311); ADR-0003 :39 | Permit count is either bound (AC-310 list incomplete) or not (AC-311 case cannot fail: unknown keys ignored) | Choose: derived only (drop the rule) or optional bound field |
| E9 | ARC F6 | SPEC-01 :405, :572, :353; ADR-0003 :145–147 | Retention period and cleanup interval not in the validated type; retention ≤ 0 fails only at COMPLETED with 23514 | Add both (> 0) to DM-20 / AC-310, one AC-311 case each |
| E10 | ARC F7 | ADR-0001 :64, :71; `ac-map.md:35` | Live conformance cannot be owed by "first slice with a running core-api" for the optimization operations; ac-map OPT-AC-07 lacks live conformance, DB concurrency and CI owners | Live conformance per operation by the implementing slice (manual workflow / Timefold); ac-map row names all owners |
| E11 | ARC F8, SEC F9 | `ac-map.md:24`, `:27`; ADR-0002 :177–178; ADR-0003 :197–198 | ac-map AC-018 and AC-021 lack the Timefold-slice parts the ADRs give them; AC-322 (receipt, candidates, session, directory GETs), AC-323 and AC-292/AC-240 for confirm/login/logout have no owner | ac-map rows gain "/ Timefold slice"; ADR-0002 owns these rows (manual workflow; slice 3 for login/logout) |
| E12 | DOM F1 | SPEC-01 :811 (AC-298), :819 (AC-307), :1080, :340; ADR-0003 :202 | Failing runs for AC-298 and AC-307 are masked by the status CHECK (COMPLETED ⇒ `failure_code` null) and AC-307's barrier does not force the failing order | Name the CHECK as a masking mechanism (test-only update clears `failure_code` or CHECK dropped in the failing-run database); test-only writer pause between candidate read and UPDATE; each failing run records ≥1 failing iteration |
| E13 | DOM F2 | SPEC-01 :831 (AC-316) | "First run after the lock is released shall change that job" contradicts AC-62, AC-168, AC-307 when the holder makes the job not due | "…if it is still due when re-read under the lock"; two api-live variants |

## SUGGESTIONs

| S# | Source | Summary |
| --- | --- | --- |
| S-1 | SEC F6 | `no-store` can be suppressed by `Expires`/`Pragma`/ETag or config outside `web`; widen to every API response incl. session, directory, 401/403/500, login and `/auth/csrf` 204s |
| S-2 | SEC F7 | AC-324 checks field names only; transitive closure of types, String allow-list, statement capture without `display_name` |
| S-3 | SEC F8 | ADR-0003 :138 says a department manager gets 404 on apply; it is 403 before lookup |
| S-4 | SEC F10, DOM F10 | AC-300 and AC-301 must run in separate transactions; AC-301 proves the lock with a second connection's `NOWAIT` → 55P03 |
| S-5 | ARC F9 | ADR-0001 :76 "stay `not started`" → "keep their current verdicts" |
| S-6 | ARC F10, DOM F7 | `worker.hung` also fires for workers that already ended (AC-315 path, E3 path): owner picks the meaning |
| S-7 | ARC F11, DOM F13 | Queue-timeout rule is a lower bound (thread time outside `started_at`; late workers); wording "workers that return within the execution timeout" |
| S-8 | ARC F12 | AC-306 bound assumes on-time triggers; name fixed-rate/fixed-delay and scheduler pool (default 1 thread shared by three writers) |
| S-9 | ARC F13 | Temporary database failures (pool timeout, 08xxx, 57P01, 53300) map to 500 under DM-22 but API design 10.5 says 503; non-database runtime failures get the framework body → OQ-7 |
| S-10 | ARC F14 | Lock wait timeout has no owning properties type; one validated type in `shared` |
| S-11 | ARC F15, DOM F9 | AC-312: add the start insert to the Timefold list (ADR-0002 :180), probe point before the INSERT, "runtime" transactions only |
| S-12 | DOM F12 | R3-3 constraint-drop migration shares the version sequence; use a test-only `afterMigrate` callback or `R__`, assert absence before iterations, add AC-112 and AC-317 to AC-296 |
| S-13 | ARC F16 | ADR-0003 :128 reads as a Spring properties type in `domain`; split the sentence |
| S-14 | ARC F17 | ADR-0003 header omits BR-001, BR-011, AC-021; :16 "OD-6–OD-9 close them" except OQ-11 |
| S-15 | DOM F5 | `deadlock_timeout` < `lock_timeout` does not guarantee 40P01; NFR-1 evidence "without 40P01 or 55P03"; probe timing condition |
| S-16 | DOM F6 | AC-314 writer branch unreachable with `SKIP LOCKED`; decide per writer, name a real trigger |
| S-17 | DOM F8 | AC-315 omits the worker's RUNNING → FAILED transaction |
| S-18 | DOM F11 | PgJDBC `RETURNING *` under `SELECT (id)` → name the key column; add to the unverified list |

## Gaps

- No runtime evidence (design slice); Spring Boot, PostgreSQL and PgJDBC facts behind E1, E2, E3, E7, E8, S-8, S-15, S-18 are documentation knowledge, to confirm in slice 3.
- Original A1–A6, S1–S6, D1–D7 reports were not saved; D6 could not be checked (DOM GAP-1).
- Each reviewer read only part of SPEC-01 (see their reports): SEC :896–995, :1124–1209, :1322–1362 and the diff; ARC :370–414, :876–889, :1145–1164; DOM :327–484, :777–851, :1209–1229.

## Owner decisions (2026-11-29)

- **OD-11:** fix all WARNINGs E1–E13: SPEC-01 revision 3.4 by `spec-creator` (E1–E9, E12, E13 and spec parts of E10–E11), then ADR updates by `doc-writer`, `ac-map.md` by the main session (E10, E11); then one short check that E1–E13 landed.
- **OD-12:** apply all SUGGESTIONs S-1–S-18 in the same pass; S-9 (500 vs 503 for temporary database failures, body for non-database failures) is added to OQ-7 for slice 2, not decided here.
- **OD-13 (S-6):** `worker.hung` means "execution timeout reached with no worker status write"; it makes no claim that a thread is still held. AC-303, AC-315 and the E3 path assert this meaning.
- **OD-14 (E8):** the permit count is derived only (threads + queue capacity); no permit property is bound; the "configured permit count" rule and its AC-311 case are dropped.

## Status (2026-11-29)

E1–E13 closed in SPEC-01 revision 3.4 (owner-approved), the ADR alignment and ac-map; S-1–S-18 applied (S-9 open in OQ-7 for slice 2). Mapping in the SPEC-01 revision 3.4 line; closing check in the evidence file (checks 10, 11).
