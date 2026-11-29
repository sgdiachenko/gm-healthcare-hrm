# 0003. Async optimization

Status: Proposed · Date: 2026-11-29 · Deciders: owner
Requirements: OPT-FR-01–OPT-FR-03; OPT-BR-01, OPT-BR-02; OPT-AC-01, OPT-AC-02, OPT-AC-03, OPT-AC-05, OPT-AC-06 · Sources: [API design v0.2](../architecture/api-design-v0.2.md) sections 10.1–10.6 and 11; [SPEC-01 Data Model](../../specs/2026-11-28-data-model.md) (approved, revision 3.1), especially "Optimization", "Job start, executor permit and queue timeout", "Generation and `can_apply`", "Retention", "Lock-coverage matrix", "Cross-module operations and transaction propagation", DM-10, DM-11, DM-19; [slice 1 plan](../plans/2026-11-28-foundation-data-model.md) S6 and requirements review item 9; [slice 1 evidence](../plans/2026-11-28-foundation-data-model.evidence.md), review ledgers rounds 2 and 3; [ADR-0001](0001-contract-first-delivery.md); [ADR-0002](0002-transactional-scheduling-consistency.md); [spring-backend-architecture skill](../../.claude/skills/spring-backend-architecture/SKILL.md)

Nothing in this ADR is implemented. No executor, worker, Timefold model, migration, scheduled writer or test exists yet; `services/core-api/` is scaffolded in slice 3 and the optimization runtime is built in the Timefold slice. No solve duration, throughput or latency has been measured, and none is claimed. Values the owner accepted as initial values on 2026-11-29 come from no approved source and are tuned by measurement.

## Context

- OPT-FR-01 asks for a bounded asynchronous optimization of one authorized department and one Berlin week. OPT-FR-02 asks for an immutable proposal that fills unassigned slots only and never removes fixed assignments. OPT-FR-03 allows writes only after an explicit manager confirmation of the exact reviewed proposal, all-or-nothing ([API design](../architecture/api-design-v0.2.md) section 10.1).
- OPT-BR-02: the solver returns the best-found feasible solution within a time budget, not a guaranteed optimum. With no feasible improvement there is no apply. Timefold Community Edition is embedded in Java and never appears in a URL or client DTO ([API design](../architecture/api-design-v0.2.md) section 10.1; [business rules](../product/v0.2/business-rules-v0.2.md), OPT-BR-02).
- The API design fixes the transport: start returns 202 with `Location`, the client polls status and fetches the result once COMPLETED. There is no SSE or WebSocket, no job cancellation and no separate queue broker. A bounded executor rejects overload with 503. A restart marks abandoned QUEUED and RUNNING jobs FAILED and never auto-applies; durable execution is not promised. The initial solver budget is 10 seconds, to be tuned from an actual benchmark ([API design](../architecture/api-design-v0.2.md) section 10.2).
- Section 11 sets the runtime defaults: 2-second polling, 10-second initial budget (not an SLA and not total job latency), bounded executor in one Spring Boot service with no unbounded queue, 7-day configurable retention, restart marking without re-execution. It leaves physical retention, executor capacity, queue timeout and timeout enforcement to the repository foundation ([API design](../architecture/api-design-v0.2.md) section 11, "Optimization runtime defaults").
- SPEC-01 fixes the persistence side: the job, proposal and receipt tables, the status `CHECK`s, the four failure codes, the permit protocol (DM-10), the lock-coverage matrix and the retention rules. It defers executor size, queue capacity, queue and execution timeouts, the queue-timeout check interval and the cleanup schedule to this ADR ([SPEC-01](../../specs/2026-11-28-data-model.md) "Goals / Non-goals"; plan requirements review item 9).
- Review round 2 (W1) found that a permit could leak on a failed submission and that the executor could reject while a permit was held. Round 3 (R3-2) found the start response after a post-commit submission failure undefined. Both are closed in SPEC-01 revision 3.1 (AC-293, AC-294) ([evidence](../plans/2026-11-28-foundation-data-model.evidence.md), review ledgers rounds 2 and 3).

## Decision

### 1. Bounded executor: the permit is the only bound (DM-10)

- One in-process executor in the single Spring Boot instance runs optimization tasks. A counting permit, not the executor, decides overload. Permit count = worker threads + queue capacity ([SPEC-01](../../specs/2026-11-28-data-model.md) "Job start, executor permit and queue timeout", item 1).
- The executor's internal work queue holds at least the permit count. The executor therefore never rejects a submission while the submitter holds a permit, including the moment when a finished task has released its permit but its thread has not yet returned to the pool (SPEC-01-AC-223, SPEC-01-AC-226).
- Overload answers 503 and writes no job row (SPEC-01-AC-59). The API design allows an optional `Retry-After` and names no problem `code` for this 503 ([API design](../architecture/api-design-v0.2.md) sections 10.2 and 10.5). Both are settled in the slice 2 contract, which comes first ([ADR-0001](0001-contract-first-delivery.md) decision 2).

Initial values (accepted by the owner as initial values, 2026-11-29; none is in an approved source; tuned by measurement in the Timefold slice):

| Setting | Proposed value | Reason |
| --- | --- | --- |
| Worker threads | 2 | Single-instance demo with one department-week per job (20 employees, 3 departments); two staffing managers can solve at once without starving request threads |
| Queue capacity | 2 | Short wait instead of an immediate 503 for a third or fourth start; still no unbounded queue (API design 11) |
| Permit count | 4 (= threads + queue capacity) | Fixed by DM-10 |
| Executor internal work-queue capacity | 4 (= permit count) | Satisfies "at least the permit count" (SPEC-01-AC-226) |

These are starting points for the demo, not sized from a measurement. The Timefold slice records actual solve durations (OPT-AC-07) before any value changes.

### 2. Start: replay before the permit, submit after commit

The start runs in the Optimization application boundary and its transactional service ([ADR-0002](0002-transactional-scheduling-consistency.md) section 8, DM-16). After CSRF, authentication, role, request syntax and the department lookup filtered by scope, the order is ([SPEC-01](../../specs/2026-11-28-data-model.md) "Check order", Start row):

1. **Replay by `optimizationId`.** Same owner, department and week → 200 with the existing job and no new row (SPEC-01-AC-76). Same ID with another intent → 409 `OPTIMIZATION_ID_REUSED` with a static body and no `Location` (SPEC-01-AC-77, SPEC-01-AC-183, SPEC-01-AC-184). Because replay precedes the permit, an exact replay still gets 200 while the executor is full (SPEC-01-AC-60).
2. **Reserve one permit.** None free → 503, no row (SPEC-01-AC-59).
3. **Insert the job as QUEUED** in a short transaction, with insert semantics only (SPEC-01 NFR-10).
4. **Submit the task with the reserved permit after the insert commits**, then answer 202 with `Location` of the status resource ([API design](../architecture/api-design-v0.2.md) section 10.2).

The permit is released in exactly three cases ([SPEC-01](../../specs/2026-11-28-data-model.md) "Job start, executor permit and queue timeout", item 3):

| Case | Effect |
| --- | --- |
| The insert transaction rolls back, for example on `23505` from a concurrent duplicate start | Permit released (SPEC-01-AC-164). The boundary re-reads by `optimizationId` in a new transaction and answers replay or `OPTIMIZATION_ID_REUSED` (SPEC-01-AC-281, SPEC-01-AC-282) |
| The task ends, whatever its outcome | Permit released by the task itself (SPEC-01-AC-224) |
| Submission fails after the commit | Permit released at once (SPEC-01-AC-225). The start still answers 202 with the job `Location`, because the row exists and a 503 must not leave a row, and logs exactly one `executor.submit.failed` event with the job ID and `traceId` (SPEC-01-AC-293). The job stays QUEUED until the queue-timeout writer marks it (section 3, SPEC-01-AC-166) |

A concurrent duplicate start while only one permit is free may give the loser 503 although the winner was accepted. The client reconciles with GET status, and an exact replay then returns 200 ([SPEC-01](../../specs/2026-11-28-data-model.md) "Edge cases").

### 3. Job lifecycle: compare-and-set under the job lock

Status tracks computation; the apply receipt tracks the committed mutation separately, so status stays COMPLETED after an apply ([API design](../architecture/api-design-v0.2.md) section 10.3; [SPEC-01](../../specs/2026-11-28-data-model.md) "Optimization"). An INFEASIBLE result is COMPLETED with `feasibility = INFEASIBLE`, not FAILED.

```mermaid
stateDiagram-v2
  [*] --> QUEUED: start inserts the job row
  QUEUED --> RUNNING: worker compare-and-set
  QUEUED --> FAILED: queue-timeout writer (QUEUE_TIMEOUT)
  QUEUED --> FAILED: restart marking (SERVICE_RESTARTED)
  RUNNING --> COMPLETED: worker inserts proposal and sets COMPLETED
  RUNNING --> FAILED: worker (EXECUTION_TIMEOUT or SOLVER_ERROR)
  RUNNING --> FAILED: restart marking (SERVICE_RESTARTED)
  COMPLETED --> [*]
  FAILED --> [*]
```

*Design / Planned.* Which writer moves a job between statuses. Labels are the stored `status` and `failure_code` values; contract names follow in slice 2 (OQ-7). Sources: [SPEC-01](../../specs/2026-11-28-data-model.md) "Optimization", "Job start, executor permit and queue timeout" and "Lock-coverage matrix"; [API design](../architecture/api-design-v0.2.md) sections 10.2 and 11.

Rules for every status writer ([SPEC-01](../../specs/2026-11-28-data-model.md) "Job start, executor permit and queue timeout", items 4–6; "Lock-coverage matrix"):

- **Job lock first, then compare-and-set.** Each writer locks the job row `FOR UPDATE` and issues an `UPDATE` whose predicate includes the expected prior status. The affected-row count decides the winner (SPEC-01-AC-54). The predicate alone settles the worker vs queue-timeout race (SPEC-01-AC-168); the job lock also serializes status changes with apply and cleanup. This is the job → shifts → employees lock order of [ADR-0002](0002-transactional-scheduling-consistency.md) section 2; status writers lock only the job row.
- **Worker QUEUED → RUNNING** sets `started_at`. A worker whose compare-and-set fails does not solve, and its task ends (SPEC-01-AC-169).
- **Worker RUNNING → COMPLETED** inserts the proposal header and all child rows and sets `finished_at` in one transaction (SPEC-01-AC-56). If the job is no longer RUNNING, no proposal row is written (SPEC-01-AC-55). The child inserts take implicit `FOR KEY SHARE` on `shift` and `employee` rows, which never wait for manual confirmation or apply ([ADR-0002](0002-transactional-scheduling-consistency.md) section 2).
- **Worker RUNNING → FAILED** with `EXECUTION_TIMEOUT` or `SOLVER_ERROR` (SPEC-01-AC-171).
- **Queue-timeout writer QUEUED → FAILED** with `QUEUE_TIMEOUT`: a scheduled writer, one job per transaction, `SKIP LOCKED` allowed. It changes a job only if the status is still QUEUED and `created_at` is older than the queue timeout (SPEC-01-AC-167). It also cleans up jobs whose submission failed after commit (SPEC-01-AC-166).
- **Restart marking** at startup sets every QUEUED or RUNNING job to FAILED with `SERVICE_RESTARTED` and `finished_at`, under each job row lock in ascending ID order, before the executor accepts a task (SPEC-01-AC-57). It never touches `assignment` (SPEC-01-AC-58) and never re-executes a job ([API design](../architecture/api-design-v0.2.md) section 11).
- Jobs are never deleted, so an `optimizationId` is never recycled ([SPEC-01](../../specs/2026-11-28-data-model.md) "Retention").

**Failure codes.** `failure_code` is set only on FAILED and is one of `SERVICE_RESTARTED`, `QUEUE_TIMEOUT`, `EXECUTION_TIMEOUT`, `SOLVER_ERROR`, enforced by a `CHECK` (SPEC-01-AC-170). A solver exception stores only `SOLVER_ERROR`, never exception text. Failed computation is a FAILED status, not a perpetual HTTP 500 ([API design](../architecture/api-design-v0.2.md) section 10.5). Contract names are fixed in slice 2 (OQ-7).

Timeouts (accepted by the owner as initial values, 2026-11-29):

| Setting | Proposed value | Reason |
| --- | --- | --- |
| Solver budget | 10 s | Approved initial value, configurable ([API design](../architecture/api-design-v0.2.md) sections 10.2 and 11); not proposed here |
| Execution timeout, measured from `started_at` | 30 s | Budget plus snapshot capture, generation-time revalidation and the COMPLETED transaction, with margin; API design 11 asks for it separately from the budget |
| Queue timeout, measured from `created_at` | 120 s | Must exceed the longest legitimate wait in the queue: with 2 threads and 2 queued tasks a queued task starts within one execution timeout. 4 × 30 s leaves margin, so the writer does not fail a job that would still run |
| Queue-timeout writer interval | 30 s | An orphan from a failed submission is marked within queue timeout + interval |

The execution timeout is enforced by the worker: the Timefold termination budget bounds the solve, and if the worker reaches its COMPLETED step after the execution timeout, it writes RUNNING → FAILED `EXECUTION_TIMEOUT` instead and stores no proposal. The exact mechanism is chosen in the Timefold slice. A worker thread that never returns is handled by the execution-timeout writer (SPEC-01 revision 3.2, AC-297, AC-298): it moves the job RUNNING → FAILED `EXECUTION_TIMEOUT` under the job lock; a late worker loses the compare-and-set; the permit is released only when the thread ends.

### 4. Snapshot: one read-only REPEATABLE READ transaction

After QUEUED → RUNNING, the worker captures the planning snapshot in one separate, short, read-only `REPEATABLE READ` transaction ([API design](../architecture/api-design-v0.2.md) section 10.4, step 1; SPEC-01-AC-53):

- The worker owns the top-level transaction and declares the isolation level there. The snapshot read operations of `workforce.api` and `scheduling.api` have propagation MANDATORY, declare no isolation, and raise an error before any statement unless the current transaction is `REPEATABLE READ` and read-only (SPEC-01-AC-123, SPEC-01-AC-278, SPEC-01-AC-279; [SPEC-01](../../specs/2026-11-28-data-model.md) "Cross-module operations and transaction propagation").
- A commit by another transaction between two snapshot reads is invisible to the snapshot (SPEC-01-AC-163).
- The snapshot loads the department's target shifts and their versions, and, for every employee of the department, the facts intersecting the snapshot load window (all affected Berlin weeks widened by the minimum rest). The policy values are read from Scheduling's properties type in the same capture ([SPEC-01](../../specs/2026-11-28-data-model.md) "Reviewed planning context guard").
- The snapshot runs in the worker without a request. Its `*Unscoped` reads are allowed only for the department and week of a job row that a scoped start created ([SPEC-01](../../specs/2026-11-28-data-model.md) "Scoped reads and authorization data").
- Optimization maps the Workforce values into Scheduling-owned input types and holds them as detached values. No JPA entity reaches the solver ([API design](../architecture/api-design-v0.2.md) section 10.4; [spring-backend-architecture](../../.claude/skills/spring-backend-architecture/SKILL.md) rule 5).

### 5. Solve outside any transaction, with a bounded budget

- The solve runs after the snapshot transaction has ended and before the COMPLETED transaction starts. While it runs, the worker holds no open database transaction and no lock for the job (SPEC-01-AC-52; NFR-2).
- The solve stops at the configured budget, initially 10 seconds ([API design](../architecture/api-design-v0.2.md) section 10.2). `terminationReason` records `TIME_LIMIT`, `COMPLETED` or `NO_FEASIBLE_SOLUTION`.
- Existing assignments are pinned; the solver only fills unassigned slots and never writes the live roster ([API design](../architecture/api-design-v0.2.md) sections 10.1 and 10.4, step 2).
- **Timefold Community Edition is an implementation detail.** It is embedded in Spring Boot and appears in no URL, DTO or contract ([API design](../architecture/api-design-v0.2.md) sections 10.1 and 11). Its planning classes live in the `optimization` module's application layer, the only application layer allowed to import Timefold; no `domain` package imports Timefold ([layer map](../../.claude/skills/spring-backend-architecture/references/layer-map.md); [spring-backend-architecture](../../.claude/skills/spring-backend-architecture/SKILL.md) rules 1 and 5). The Timefold version is not chosen yet ([SDD profile](../sdd-profile.md), Stack versions).

### 6. Generation and the immutable proposal

- **Generation-time revalidation.** Generation runs Scheduling's joint revalidation, a pure function reached through `scheduling.api`, over the snapshot plus all proposed additions. `can_apply` is true only if feasibility is `FEASIBLE`, the hard score is 0, proposed assigned slots exceed the baseline, and the joint revalidation passes. A feasible solver result that fails the revalidation is stored with `can_apply = false` and logs one solver-defect event (SPEC-01-AC-152, SPEC-01-AC-153). The database `CHECK` backs the first three conditions (SPEC-01-AC-154). `can_apply` describes the proposal at generation; it is not current authorization or a guarantee ([API design](../architecture/api-design-v0.2.md) section 10.3).
- **Reviewed planning context.** The proposal records the target shift versions, the policy values and, per selected employee, the affected window and context fingerprint, all from the snapshot. The same Scheduling functions compute them at generation and at apply (SPEC-01-AC-45, SPEC-01-AC-47, SPEC-01-AC-147, SPEC-01-AC-160; [ADR-0002](0002-transactional-scheduling-consistency.md) section 9).
- **Immutable.** The header and child rows are inserted once with insert semantics. `proposalVersion` and the proposal `assignmentId`s are server-issued random UUIDs, generated once and never regenerated for a replay. Array positions are stored ordinals sorted with the pinned unsigned-byte UUID comparator (DM-11; SPEC-01-AC-187, SPEC-01-AC-275, SPEC-01-AC-276; [API design](../architecture/api-design-v0.2.md) section 10.3).
- `expires_at` = `generated_at` + configured retention (section 8).

### 7. Apply through Scheduling and ADR-0002

Apply is a separate, short READ COMMITTED write transaction started by the manager's explicit confirmation of `expectedProposalVersion`. It never runs inside the worker. Optimization locks the job row, reads receipt, proposal and clock, checks replay, status, version, expiry, `can_apply`, presence of changes and `context_form_version`, then calls Scheduling's batch apply through `scheduling.api`. Scheduling locks target shifts and selected employees, re-reads, compares the reviewed planning context and revalidates the whole batch jointly, then inserts assignments, increments shift versions and appends audit; Optimization inserts the receipt in the same transaction. The full protocol, check order, typed outcomes, replay-before-stale rule and the DM-19 ID collision mapping are decided in [ADR-0002](0002-transactional-scheduling-consistency.md) sections 2–9 and are not repeated here ([SPEC-01](../../specs/2026-11-28-data-model.md) "Check order", "Apply sequence").

`PROPOSAL_NOT_APPLICABLE` answers an expired proposal, `can_apply = false` or a proposal without changes (SPEC-01-AC-64, SPEC-01-AC-65). Status QUEUED or RUNNING answers `OPTIMIZATION_NOT_READY`, FAILED answers `OPTIMIZATION_FAILED` ([API design](../architecture/api-design-v0.2.md) section 10.5).

### 8. Polling, retention and expiry

- **Polling.** The client polls GET status about every 2 seconds while QUEUED or RUNNING and stops at a terminal status; GET is safely retried with bounded backoff. Status shows no fake percentage. Navigating away stops polling, not server work, and a reload resumes from the `optimizationId` in the URL after an authorization check, without a new start ([API design](../architecture/api-design-v0.2.md) sections 10.2, 10.5 and 11). GETs run in read-only transactions (SPEC-01-AC-208) and are private, with no shared HTTP cache.
- **Result.** The result request answers `OPTIMIZATION_NOT_READY` while QUEUED or RUNNING (SPEC-01-AC-51). GET status carries the apply receipt once committed ([API design](../architecture/api-design-v0.2.md) section 10.2).
- **Retention: 7 days**, configurable, for unapplied proposal availability ([API design](../architecture/api-design-v0.2.md) section 11).
- **Expiry by `expires_at`, not by cleanup.** Apply refuses an expired unapplied proposal with 409 `PROPOSAL_NOT_APPLICABLE`, reading the clock after the job lock (SPEC-01-AC-64, SPEC-01-AC-176). An expired unapplied result returns no proposal content and the same status and `code` before and after cleanup (SPEC-01-AC-174, SPEC-01-AC-175). The code and body are named in slice 2 (OQ-7).
- **Cleanup** is a scheduled writer, one unapplied proposal per transaction. It locks the job row `FOR UPDATE` (`SKIP LOCKED` allowed), re-reads receipt existence and `expires_at` in a later statement, and only then deletes the proposal child rows and sets `body_purged_at` (SPEC-01-AC-61, SPEC-01-AC-177). The shared job lock makes cleanup and apply end either with a receipt and intact proposal rows or with purged rows and no receipt (SPEC-01-AC-62). Cleanup interval: **1 hour (accepted by the owner as an initial value, 2026-11-29; tuned by measurement in the slice that implements it)**; correctness does not depend on it, because expiry is decided by `expires_at`.
- **Kept.** The job row, the proposal header, the receipt, its assignment list, assignments and audit are never deleted, and IDs are never recycled (SPEC-01-AC-63). Applied proposal bodies are kept indefinitely in P0 (SPEC-01 OQ-3). An exact apply replay by the job owner returns the stored receipt after expiry, cleanup or a restart (SPEC-01-AC-73, SPEC-01-AC-186).

## Consequences

- No broker, no extra infrastructure and no durable queue: a restart loses queued and running work, and the job shows FAILED `SERVICE_RESTARTED`. The manager starts a new optimization; nothing is applied automatically ([API design](../architecture/api-design-v0.2.md) section 11).
- Overload is visible and cheap: a 503 leaves no row, and an exact replay still gets 200. Only the permit decides overload, so the executor's own rejection path should never fire; a task-rejection log event is a defect signal (SPEC-01-AC-223).
- A failed submission after commit gives the client a 202 for a job that will end FAILED `QUEUE_TIMEOUT`, up to about queue timeout + writer interval later (about 150 s with the proposed values). The client sees it through polling.
- The worker never holds a transaction or lock while solving, so a long solve cannot block manual confirmation or apply, and the snapshot never reads a half-committed state. The cost is that a proposal can be stale by the time it is reviewed; apply detects that through the reviewed planning context and answers `PROPOSAL_STALE` ([ADR-0002](0002-transactional-scheduling-consistency.md) section 9).
- Generation runs the same joint revalidation as apply, so a solver defect shows up as `can_apply = false` before the manager reviews, not first at apply.
- Expiry does not depend on the cleanup schedule, and receipts survive cleanup, so reconciliation and replay keep working for every applied job.
- **Hung worker (decided 2026-11-29).** A scheduled execution-timeout writer moves a RUNNING job whose worker has not returned to FAILED `EXECUTION_TIMEOUT` (SPEC-01 revision 3.2). Its permit stays held until the thread ends, so a truly hung thread still reduces capacity until restart; the job itself no longer looks RUNNING.
- The proposed numbers are unmeasured. The Timefold slice records actual solve durations and coverage deltas (OPT-AC-07) and the owner may then retune them; each change is a configuration change, not a new decision.

## Alternatives considered

- **Message broker (separate queue service).** Gives durable delivery and multi-instance workers. The approved design rules it out for v0.2 ("no separate queue broker", "no broker") and promises no durable execution ([API design](../architecture/api-design-v0.2.md) sections 10.2 and 11). It would add infrastructure, a second transaction boundary between the job insert and the enqueue, and a new failure mode, for a single-instance demo.
- **SSE or WebSocket push.** Saves polling requests and shows completion sooner. The approved transport is polling with no SSE or WebSocket ([API design](../architecture/api-design-v0.2.md) sections 10.2 and 11). Push would need connection handling across navigation, reload and session loss, while polling resumes from the URL with ordinary authorized GETs.
- **Synchronous solve in the request.** Simplest code path, but the request would block for the solver budget and more, the response could be lost after a long solve, and OPT-FR-01 asks for an asynchronous job that survives navigation and reload. It also tempts holding a transaction across the solve, which SPEC-01-AC-52 forbids ([API design](../architecture/api-design-v0.2.md) sections 10.1 and 10.7).
- **Executor rejection as the bound** (a fixed queue whose `RejectedExecutionException` maps to 503). Rejected in DM-10. A rejection after the job insert leaves a row behind a 503 (contradicts SPEC-01-AC-59) or an orphan row; a rejection in the window after a task released its permit but before its thread returned fails a start that should succeed. SPEC-01-AC-294 names the failing run: an internal `SynchronousQueue` with rejection mapped to 503 makes the 202 count and the row count diverge ([SPEC-01](../../specs/2026-11-28-data-model.md) DM-10, SPEC-01-AC-294; [evidence](../plans/2026-11-28-foundation-data-model.evidence.md), round 2 W1).
- **Submit inside the insert transaction, or insert after submit** (DM-10 alternatives). Submitting before commit lets the worker look for a row it cannot see yet, or run for a row that then rolls back; inserting after submit lets a task run without a row. Submitting after commit with a pre-reserved permit avoids both ([SPEC-01](../../specs/2026-11-28-data-model.md) DM-10).

## Verification

Evidence mode: `api-live` (Spring Boot on Testcontainers PostgreSQL migrated by Flyway, with a blocking test solver and the real Timefold solver), plus `unit` for generation and ordering functions. Timefold, concurrency, replay and authorization claims need `api-live` ([SDD profile](../sdd-profile.md), Evidence modes). This ADR provides `static` design evidence only, and no AC verdict changes.

Owed checks:

| AC | Owed check | SPEC-01 criteria (examples) | Owner slice |
| --- | --- | --- | --- |
| OPT-AC-01 | `api-live`: 202 + `Location`, exact replay 200 also when full, `OPTIMIZATION_ID_REUSED`, 503 with no row, permit release on rollback, on task end and on failed submission, concurrent duplicate start | SPEC-01-AC-59, SPEC-01-AC-60, SPEC-01-AC-76, SPEC-01-AC-77, SPEC-01-AC-164, SPEC-01-AC-224, SPEC-01-AC-225, SPEC-01-AC-281, SPEC-01-AC-282, SPEC-01-AC-293 | Timefold slice |
| OPT-AC-02 | `api-live`: lifecycle compare-and-set, worker vs queue-timeout race, queue-timeout and restart marking, no transaction during solve, executor never rejects under a held permit, 20 sequential starts on 1 thread and queue 0 | SPEC-01-AC-51, SPEC-01-AC-52, SPEC-01-AC-54–SPEC-01-AC-58, SPEC-01-AC-166–SPEC-01-AC-171, SPEC-01-AC-223, SPEC-01-AC-226, SPEC-01-AC-294 | Timefold slice |
| OPT-AC-03 | `unit` + Timefold fixtures + `api-live`: feasible fixture fills eligible gaps and keeps fixed assignments; infeasible or no-change fixture prevents apply; generation-time revalidation | SPEC-01-AC-65, SPEC-01-AC-152–SPEC-01-AC-154 | Timefold slice |
| OPT-AC-05 | `api-live` concurrent: commits during a blocked solve make the later apply stale; expiry race; the rest as in ADR-0002 | SPEC-01-AC-62, SPEC-01-AC-148, SPEC-01-AC-149, SPEC-01-AC-176 | Timefold slice |
| OPT-AC-06 | `api-live`: cleanup under the job lock, cleanup vs apply race, expiry by `expires_at`, receipt replay after expiry, cleanup and restart, stored array order | SPEC-01-AC-61–SPEC-01-AC-64, SPEC-01-AC-73, SPEC-01-AC-174, SPEC-01-AC-175, SPEC-01-AC-177, SPEC-01-AC-186, SPEC-01-AC-187, SPEC-01-AC-275, SPEC-01-AC-276 | Timefold slice |

The snapshot criteria SPEC-01-AC-53, SPEC-01-AC-163, SPEC-01-AC-278 and SPEC-01-AC-279 (one read-only `REPEATABLE READ` transaction, invisible concurrent commit, isolation assertion) refine OPT-FR-01 and are owed `api-live` in the same Timefold slice.

The executor probes (task-end latch, free-permit gauge), the controllable `Clock`, the `FAIL_TASK_SUBMIT` and `COMMIT_BETWEEN_SNAPSHOT_READS` switches and the blocking test solver are test-only ([SPEC-01](../../specs/2026-11-28-data-model.md) "Evidence probes"). Concurrency criteria follow the failing-run rule of [ADR-0002](0002-transactional-scheduling-consistency.md) Verification; AC-294's failing run uses the `SynchronousQueue` executor named above. The proposed values in sections 1, 3 and 8 are checked for consistency in these runs (queue timeout greater than the longest legitimate queue wait), not benchmarked.

Until these checks run, OPT-AC-01, OPT-AC-02, OPT-AC-03, OPT-AC-05 and OPT-AC-06 keep their current verdicts in [the acceptance map](../plans/ac-map.md).
