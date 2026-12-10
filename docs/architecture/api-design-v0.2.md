# 🔌 API Contract Design v0.2 — Shift Coverage Management

Source: [Notion](https://app.notion.com/p/424f4f9ac80e81d4a200c414e9c2526e?pvs=204)  
Source last edited: 2026-11-28T09:30:56.554Z  
Captured: 2026-11-28  
Approval: v0.2 approved 2026-11-28.  
Revision: 2026-11-28 editorial (Git only): link and section titles made public-safe; requirements, IDs and behavior unchanged. The Notion source keeps the original titles.

Approved design v0.2 · 28 November 2026. Product Scope, Business Rules and Feature Specification v0.2 are approved (v0.1 manual slice retained, minimal Timefold P0 amendment approved). Sections 1–9 describe the original HTTP design; section 10 adds optimization; section 11 records final engineering decisions. Actual YAML, data model, generator compatibility, server and tests remain pending. Canonical executable contract will be contracts/openapi.yaml in Git; this page records the design rationale, not a second authoritative contract.


## 1. Contract-first and scope

Source: [Feature Specification v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e817f914cea2324ef4136) (FR-001–007, BR-001–012, AC-001–022). Use OpenAPI 3.1, exact patch version and Angular generator to verify during foundation. Generate typed Angular client, build Spring Boot implementation and contract-compatible mock against the same spec. CI validates OpenAPI, generated-client compilation and request/response conformance. Code-first is viable but contract-first reduces coordination risk for independent worktrees. No new CRUD, BFF, AI endpoint or infrastructure in the original v0.1 slice. Section 10 adds minimal P0 schedule optimization; Timefold remains an implementation detail behind the domain API.

## 2. Proposed operations

Base path /api/v1, relative same-origin URLs. All business operations require session authentication and server-derived department authorization. JSON except proposed Spring form-login credentials; verify selected Spring configuration.

| Method / route | Purpose | Success |
| --- | --- | --- |
| GET /auth/csrf | Bootstrap or refresh CSRF cookie before login and after auth transitions; no session identity disclosure | 204 |
| POST /auth/login | Authenticate demo user (form-urlencoded username/password, CSRF protected) | 204 |
| GET /auth/session | Current user ID, display name, roles; no credentials | 200 |
| POST /auth/logout | Invalidate session; CSRF protected | 204 |
| GET /departments | Permitted departments only | 200 |
| GET /departments/\{departmentId\}/employees | Read-only directory, roles, qualifications, active state | 200 |
| GET /departments/\{departmentId\}/shifts?weekStart=YYYY-MM-DD | Shifts that start in the Berlin week (CR-003), assigned employees, assigned/required/gap, version | 200 |
| GET /shifts/\{shiftId\}/candidates | Shift version and scoped eligibility with reason codes and projected weekly workload | 200 |
| POST /shifts/\{shiftId\}/assignments | Confirm one candidate using assignment ID and expected shift version | 201 new / 200 exact replay |
| GET /shifts/\{shiftId\}/assignments/\{assignmentId\} | Read committed assignment to reconcile unknown outcome | 200 / 404 |
| GET /departments/\{departmentId\}/workload?weekStart=YYYY-MM-DD | Planned minutes per employee in Berlin week | 200 |

Small seeded dataset: no pagination initially; bounded one-week shift/workload queries, no unbounded calendar; directory/candidate scope one department. Add pagination only if real need. Dashboard derives coverage from server-provided per-shift data and workload from workload query; don't duplicate business rules in frontend. Weekly coverage summary counts the shifts that start in the period (CR-003) (not prorated headcount); label selected week. No full calendar aggregate endpoint until needed.

## 3. DTOs and temporal semantics

- EmployeeSummary: id, displayName, departmentId, role, qualifications (code, validity where applicable), active. DepartmentSummary: id, name. Session: userId, displayName, roles.
- ShiftSummary: id, departmentId, startsAt, endsAt, shiftType, requiredRole, requiredQualification, requiredHeadcount, assignedHeadcount, staffingGap, version. Version is an opaque server-issued string; no arithmetic or timestamp-based ordering assumption on client, except that one committed assignment raises it by 1, which the client may show after a verified success until it reads the shift again (owner decision 2026-12-10).
- CandidateResponse: shiftId, shiftVersion, candidates\[\]; each includes employee summary, eligible boolean, reasonCodes\[\], workloadByWeek\[\] (weekStart, currentPlannedMinutes, projectedPlannedMinutes). One entry per affected week including overnight boundary. Reason codes include INACTIVE, ROLE\_MISMATCH, QUALIFICATION\_MISSING, QUALIFICATION\_EXPIRED, AVAILABILITY\_MISSING\_OR\_PARTIAL, ABSENCE, OVERLAP, REST\_VIOLATION, WORKLOAD\_LIMIT; multiple may apply. Full shift disables assignment; no cross-department candidate details. Deterministic name then ID ordering. Reason codes map to user-facing localized text, no sensitive absence details.
- AssignmentCommand: assignmentId (client-generated UUID), employeeId, expectedShiftVersion; shiftId in path. No client-provided manager ID, eligibility flag, workload or authorization. AssignmentReceipt: assignmentId, shiftId, employeeId, confirmedAt; immutable committed identity, not current coverage. Return Location of committed assignment on creation. UI refreshes authoritative views.
- WorkloadResponse: weekStart, zone (Europe/Berlin), employees\[\] with employeeId and plannedMinutes. Use integer minutes for demo (seed minute-aligned instants), UTC RFC 3339 date-time strings with explicit offset; Berlin local dates for calendar week, Monday inclusive to next Monday exclusive; elapsed time and intersections across affected weeks. No actual hours worked. Reject invalid weekStart/non-Monday; document date validation. Date-time format alone does not enforce cross-field business invariants.
- Generated TypeScript types are compile-time guarantees only. Validate incoming critical DTOs at runtime (IDs, enum/reason shape, timestamps, counts, eligibility/receipt), fail visibly on incompatible payload, and validate commands/domain rules server-side. Choose minimal validator/generator after compatibility checks, not another dependency now.

## 4. Concurrency and idempotency

Use POST plus client-generated assignmentId as request identity for the minimal synchronous write. Alternative PUT with client-chosen resource ID is possible; conventional POST create with explicit replay semantics is selected for MVP. A separate Idempotency-Key header and request ledger is another option if later workflows require independent operation identity. Do not implement both now.

Freeze shiftVersion from the candidate response at confirmation; background refetch must not silently replace the version behind the manager's approval. Compare expectedShiftVersion to current version in the write transaction; mismatch returns 409 SHIFT\_VERSION\_CONFLICT. This is a domain revision precondition in JSON, not HTTP If-Match; if using If-Match later, failed HTTP precondition uses 412 per RFC 9110. Version alone does not prevent same employee being booked on two different shifts.

Suggested live backend: single transaction at READ COMMITTED, acquire locks on shift then employee in a consistent order, re-read relevant state after acquiring locks; all assignment and eligibility-changing writers must honor the same locking protocol (policy/availability updates require coordination if introduced). Revalidate scope, shift capacity, active role/qualification, availability, absence, overlap, rest and all affected week limits. Unique assignment ID plus unique (shiftId, employeeId) prevent duplicate rows; increment shift version on success, persist assignment and audit atomically. No external calls inside lock scope. PostgreSQL row locking is the proposed implementation, not verified. Alternative exclusion constraint helps overlap only; it does not enforce capacity/rest/weekly totals. Serializable isolation is another alternative with retry complexity. Confirm DB/JPA implementation via concurrent integration tests AC-014–016.

Replay semantics: after auth/scope checks, exact replay of already committed assignmentId with same actor, shift, employee and expected version returns original receipt (200), even if shift version changed due to that commit. Store original command metadata; never run a second mutation/audit for exact replay. Same ID with different request intent returns 409 ASSIGNMENT\_ID\_REUSED without leaking another actor's record. DB uniqueness plus transactional re-read after contention must cover concurrent duplicates; rollback on failed checks. New intentional confirmation uses new ID and latest version. No automatic optimistic success.

Unknown outcome (AC-017): timeout/network failure is not proof of rollback. Keep original command identity and payload, show outcome unknown; GET assignment by ID and refresh shift state. 200 proves receipt exists; 404 only means not currently found (may still be in flight), not proof of failure. If unresolved, controlled same-ID replay with original payload under valid auth; bounded retries, no new ID or automatic write until known/reconciled. If definitive 409/validation rejection, refresh and request new confirmation if appropriate. An unresolved outcome must remain visibly unresolved; do not claim exactly-once delivery.

## 5. Authentication and errors

Session cookie HttpOnly, Secure on HTTPS, appropriate SameSite policy, session fixation protection, no JWT in localStorage. CSRF cookie XSRF-TOKEN intentionally JS-readable; Angular sends X-XSRF-TOKEN on same-origin mutating requests. Spring validates, including login/logout; bootstrap via GET /auth/csrf and refresh after login/logout (token invalidation). Verify actual Spring Security SPA behavior; API returns status codes and JSON problem responses, not login redirects/HTML. Authentication is distinct from department authorization; frontend route guard is UX, never security. Same-origin proxy; clear user-scoped caches on logout or identity change. No real PII.

| HTTP | Meaning / UI response |
| --- | --- |
| 200 / 201 / 204 | Read/replay, new assignment, no content |
| 400 | Malformed request/invalid parameters; field error, no mutation |
| 401 | Missing/expired authentication; reauthenticate, clear session-bound data |
| 403 | Authenticated operation forbidden or CSRF invalid; no automatic retry |
| 404 | Resource unavailable/not found; use consistent concealment policy for scoped resource IDs |
| 409 | Current business state conflict, stale version, full shift, ineligible candidate, duplicate assignment or identity reused; refresh and explain |
| 500 / 503 | Unexpected/temporary server failure; no stack trace; reconcile write outcome before retry |

Use RFC 9457 application/problem+json with type, title, status, detail, optional instance, stable code and traceId extensions; optional authorized reasonCodes or field errors. Do not parse human-readable detail as a state machine. Example: 409 with code SHIFT\_FULL or SHIFT\_VERSION\_CONFLICT. No 422 required for initial contract; choose one consistent error policy. Avoid disclosing out-of-scope records or sensitive reasons.

## 6. Angular architecture implications

Signals: selected department, week, shift, candidate and dialog state. TanStack Query: server-state queries keyed by principal/scope and resource parameters, not copied into SignalStore. Use RxJS for asynchronous UI orchestration when necessary; HTTP observable-to-promise bridge must preserve cancellation where required. Avoid accidental canceled mutations being interpreted as rollback.

Query key examples: \[hrm, userId, departments\], \[hrm, userId, employees, departmentId\], \[hrm, userId, shifts, departmentId, weekStart\], \[hrm, userId, candidates, shiftId\], \[hrm, userId, workload, departmentId, weekStart\]. Conservative MVP invalidation of current principal's shifts/candidates/workload after confirmed mutation or conflict; employee metadata is unchanged unless directory includes derived workload. Cross-week and other-shift eligibility may be affected, so don't invalidate only selected shift. Refresh active affected queries; failed refetch is a separate state from successful mutation. No optimistic coverage update until verified success; query errors must not display zero coverage. Consider more precise keys/invalidation after measurement. Private responses no shared HTTP cache; query cache is distinct from HTTP cache.

## 7. Verification and contract exit gate

- Contract review: each AC maps to operation or domain behavior; AC-003 internal domain validation, AC-014–016 DB concurrency/replay, AC-021 audit and AC-022 mock disclosure are not proven by OpenAPI alone.
- Validate YAML with agreed tooling; lint and generate client; check mock and real API responses against same contract, including failures. Contract examples are synthetic and not test evidence.
- Angular: loading/empty/error/confirmation/409/unknown outcome tests; Playwright manager workflow; prove invalidation by observed state and requests.
- Live API: 401/403/404 scoped reads/writes, CSRF bootstrap/login/logout, stale version, 2 managers last slot, same employee on competing shifts, concurrent exact replay, different payload replay, lost response after commit and audit consistency. Test DST/week boundary and explicit runtime invalid payload. Mock cannot establish DB integrity/security.
- Before parallel work: capture approved requirements in Git, review actual contracts/openapi.yaml, shared baseline dependencies and generator compatibility, then commit foundation. No implementation or Git changes yet.

## 8. Design rationale — English summary

“I would start with a contract-first API because the frontend and backend can be developed in parallel against the same specification. The frontend can display eligible candidates, but the backend must revalidate the rules inside a transaction. I would use an expected shift version to detect stale decisions and database-level coordination to prevent conflicting assignments. For a lost response, I would reconcile the operation using a stable assignment identity instead of blindly creating another assignment. I would refresh the affected queries only after the server confirms the outcome.”

## 9. References and review

- [OpenAPI Specification 3.1](https://spec.openapis.org/oas/v3.1.html) — schema and security scheme reference.
- [RFC 9110 HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html) — POST, 409, 412 and conditional requests.
- [RFC 9457 Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html) — standard machine-readable errors and extensions.
- [Spring Security CSRF](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html) — SPA cookie/token lifecycle.
- [Angular Security](https://angular.dev/best-practices/security) — HttpClient XSRF convention.
- [PostgreSQL explicit locking](https://www.postgresql.org/docs/18/explicit-locking.html) — row locks and consistent lock order.
- [TanStack Angular mutation invalidation](https://tanstack.com/query/latest/docs/framework/angular/guides/invalidations-from-mutations) and [HttpClient bridge](https://tanstack.com/query/latest/docs/framework/angular/angular-httpclient-and-other-data-fetching-clients) — query invalidation and Promise integration.

Review decisions: REST shape/read-model endpoints; revision in command body vs conditional HTTP; POST with client-generated assignmentId vs separate idempotency key; transactional lock protocol; pessimistic mutation and invalidation; cookie session + CSRF. These choices are approved at design level on 28 November 2026; ADR files and verification remain pending. v0.1 design retained; v0.2 optimization amendment below.

## 10. v0.2 amendment — Schedule Optimization (P0)

Status: approved design, 28.11.2026 (initial proposal 27.11.2026). User approved Timefold in mandatory MVP and the design amendment. Implementation and technical ADR files remain pending. Related: [Healthcare HRM Architecture Lab](https://app.notion.com/p/41ff4f9ac80e814397d4dc26252174de) and [AI-UI-01 — Healthcare HRM Shift Coverage Copilot](https://app.notion.com/p/41ff4f9ac80e81b1aa02fb419453a83e). Approved v0.2 product documents now own the optimization-specific requirement amendment and acceptance criteria; preserve original v0.1 identifiers and freeze v0.2 Git snapshots.

### 10.1 Scope and invariants

- OPT-FR-01: manager launches a bounded asynchronous optimization for one authorized department and one Berlin calendar week. Synthetic dataset target (CR-002): 108 employees (96 of them in ICU), 3 departments, 7 days; one department per job, not multi-department optimization. Eligibility and working-time calculations must still consider all relevant shifts for candidate employees, without exposing unauthorized department data.
- OPT-FR-02: manager views status and an immutable proposal including before/after coverage and planned workload, remaining gaps and score summary. Fixed existing assignments are never removed or reassigned in v0.2; solver fills unassigned staffing slots only. Broader rescheduling/shift swaps are deferred. Allow unfilled slots explicitly; never invent availability or eligibility.
- OPT-FR-03: only an explicit manager confirmation of the exact reviewed proposal can create new assignments. All-or-nothing write transaction, no partial apply or silent re-solving. LLM is optional and has no independent write permission.
- OPT-BR-01: existing v0.1 business rules and working-time checks remain authoritative, including overlap, availability/absence, qualification, rest and affected-week limits. Do not drop a hard rule from the original slice. Minimize remaining coverage gaps first, then favor balanced planned workload within mandatory limits; no separate overtime policy or objective in P0. Gaps are allowed and mandatory limits remain hard. Demo thresholds are not legal compliance.
- OPT-BR-02: optimization selects best-found feasible solution within time budget, not guaranteed global optimum. If no valid improvements exist, return explicit remaining gaps/no changes; if no feasible result, prohibit apply. Timefold CE is embedded in Java, not exposed in URL or client DTOs.

### 10.2 Operations

All routes below use /api/v1, same-origin session auth and department authorization. Start and apply require CSRF. Owner-scoped jobs; no cross-manager result disclosure in MVP. The same authorization rules govern direct UI and any future agent tool calls.

| Method / route | Purpose | Success |
| --- | --- | --- |
| POST /departments/\{departmentId\}/schedule-optimizations | Start bounded job using client-generated optimizationId | 202 Accepted; 200 exact replay |
| GET /schedule-optimizations/\{optimizationId\} | Job status, outcome and apply receipt when committed | 200 |
| GET /schedule-optimizations/\{optimizationId\}/result | Immutable completed proposal | 200; 409 if not ready/failed |
| POST /schedule-optimizations/\{optimizationId\}/apply | Apply exact reviewed proposal once | 200 committed receipt / exact replay |

Start returns Location of status resource. 202 acknowledges accepted work, not completed optimization. Poll status, then fetch result once terminal COMPLETED. Stop polling on terminal state; GET may be safely retried with bounded backoff. No fake percentage; no SSE/WebSocket, job cancellation or separate queue broker in v0.2. A navigation away stops UI polling, not server work. Persist job metadata and immutable result in PostgreSQL. Resume UI by optimizationId in URL. On single-instance service restart, mark abandoned QUEUED/RUNNING jobs FAILED, never auto-apply; do not promise durable execution. Retention and timeout defaults in section 11. Use bounded executor and reject overload with 503 (optionally Retry-After). Enforce one-week range and server-configured solve budget; initial solver budget 10 seconds, tune from actual benchmark. Private responses no shared HTTP cache.

### Visual reference — Schedule Optimization Sequence

[Sequence diagram v0.2 · 27.11.2026 · planned design, not execution evidence.](https://app.notion.com/p/424f4f9ac80e81d4a200c414e9c2526e#425f4f9ac80e81de80a1c25042bccae1)

Start → bounded asynchronous solve → polling → resume by retained optimizationId → immutable proposal → manager approval → atomic revalidation/commit. The 409 path requires a fresh proposal and approval if stale; ambiguous write outcomes require status/receipt reconciliation. The diagram shows the successful computation path; failed jobs and non-feasible results are described in sections 10.3–10.6. Related cache lifecycle diagram: [AI-assisted Shift Planning — Engineering Case](https://app.notion.com/p/423f4f9ac80e8106b9fed4cd49c816c8).

### 10.3 DTOs and examples

StartOptimizationCommand: optimizationId (client UUID), weekStart (Berlin Monday YYYY-MM-DD). departmentId in path. No client-provided score weights, solver settings, manager identity or raw employee/shift facts.

```json
{
  "optimizationId": "d785b6d9-f335-4c96-a7a7-197f41ddc22d",
  "weekStart": "2026-11-30"
}
```

OptimizationStatus: optimizationId, departmentId, weekStart, status (QUEUED, RUNNING, COMPLETED, FAILED), createdAt, optional startedAt/finishedAt, optional failureCode (safe machine-readable), optional applicationReceipt. Status tracks computation; applicationReceipt tracks committed mutation independently. If completed but non-feasible, status still COMPLETED with result feasibility false. No implicit success from COMPLETED alone.

OptimizationResult: optimizationId, proposalVersion (opaque immutable server-issued revision), feasibility (FEASIBLE / INFEASIBLE), canApply (derived at generation; not current authorization or guarantee), baselineCoverage and proposedCoverage (requiredSlots, assignedSlots, uncoveredSlots), changes\[\] (stable server-issued assignmentId, shiftId, employeeId), remainingGaps\[\] (shiftId, missingHeadcount), workloadChanges\[\] (employeeId, weekStart, beforePlannedMinutes, afterPlannedMinutes), score (hard, soft integer demo values; higher is better, hard zero required for apply), generatedAt, terminationReason (TIME\_LIMIT / COMPLETED / NO\_FEASIBLE\_SOLUTION as appropriate). Use existing time/ID conventions. Display coverage and workload in UI; do not expose solver internals as API dependencies. Snapshot versions and sensitive cross-department details remain server-side. For INFEASIBLE, changes must not be presented as applyable. Fixed assignments remain unchanged.

Illustrative result (abbreviated; actual DTO must include required fields and valid UUIDs):

```json
{
  "optimizationId": "d785b6d9-f335-4c96-a7a7-197f41ddc22d",
  "proposalVersion": "p-1",
  "feasibility": "FEASIBLE",
  "canApply": true,
  "baselineCoverage": {
    "requiredSlots": 42, "assignedSlots": 36, "uncoveredSlots": 6
  },
  "proposedCoverage": {
    "requiredSlots": 42, "assignedSlots": 40, "uncoveredSlots": 2
  },
  "score": { "hard": 0, "soft": -20 }
}
```

ApplyOptimizationCommand: expectedProposalVersion only. No edited changes list, client-selected subset, or client-provided current shift versions; apply exact server-stored immutable proposal. New/manual edits use existing assignment endpoint. ApplyReceipt: optimizationId, proposalVersion, appliedAt, assignmentIds\[\], appliedCount. Store receipt with transaction; GET status exposes same receipt to reconcile unknown outcome. A proposal with no changes is not applyable. Identifiers generated once per proposal, never regenerated for replay.

### 10.4 Job execution and concurrency

1. Authorize launch, validate department/week, persist accepted job with immutable command identity. Capture consistent planning snapshot in a short read-only repeatable-read transaction before solve; include target shift revisions, employee eligibility/availability and relevant assignments/working-time context across affected weeks. Compute outside database transaction/locks using detached snapshot. Existing assignments are pinned. Do not load stale mutable JPA entities into solver.
2. Save immutable result plus proposalVersion, baseline snapshot metadata and stable assignment IDs. Solver never writes live roster. Failure must not change assignments; no LLM call required.
3. On apply, authorize actor/scope, check exact prior committed receipt first (after authorization), then lock affected shifts and employees in deterministic order compatible with v0.1 (all shift IDs sorted, then employee IDs sorted). Include target shifts read by proposal when checking reviewed coverage; all writers touching assignments or eligibility must follow compatible protocol. Acquire relevant policy/version guards if introduced. Reload relevant state after locks. Check proposalVersion, reviewed shift revisions, current eligibility, capacity, overlaps, rest and affected-week totals for entire batch, including proposed assignments together. Reject stale/changed reviewed planning context (including selected employees' relevant facts/workload, target shift revisions and policy) or conflicting assignments with 409; no partial update and no automatic resubmit with changed version. Cross-scope checks server-side only.
4. Insert assignments, increment affected shift versions, write audit record(s) and apply receipt atomically; uniqueness on job application and assignments enforces replay. No external calls in transaction. Full correctness requires live concurrent tests; if new scope-changing writers are introduced, coordinate their locks/revisions too. A version check detects stale intent; locking/revalidation preserves invariants.
5. Start idempotency: same optimizationId + same actor/department/week returns existing job (200); different intent returns 409 OPTIMIZATION\_ID\_REUSED. Apply idempotency: same job + same actor + expectedProposalVersion returns original committed receipt even after successful apply changed live schedule. Different proposal version/actor is rejected, without leakage. Job ID serves as application identity; no extra Idempotency-Key for MVP. Unknown outcome: GET status, inspect receipt, refresh authoritative queries; if no receipt yet, bounded exact replay under valid auth, not new job or changed proposal.

### 10.5 Errors and UI

Reuse RFC 9457 problem+json with code and traceId. Additional 409 codes: OPTIMIZATION\_ID\_REUSED, OPTIMIZATION\_NOT\_READY, OPTIMIZATION\_FAILED, PROPOSAL\_VERSION\_CONFLICT, PROPOSAL\_STALE, PROPOSAL\_NOT\_APPLICABLE. Existing SHIFT\_FULL/eligibility conflict codes remain applicable; no sensitive reason leakage. 400 invalid UUID/date; 401/403/404 existing scope policy; 503 executor overloaded or temporary failure. Failed computation is normally represented by status FAILED, not a perpetual HTTP 500.

Angular: mutation to start (disable repeat clicks, stable ID); TanStack Query status key \[hrm,userId,optimization,optimizationId,status\], poll approximately 2 seconds while QUEUED/RUNNING (tune from evidence), disable on terminal status; result query keyed by userId/optimizationId, enabled on COMPLETED. Freeze reviewed proposalVersion in confirmation dialog; do not overwrite from refetch. Show before/after coverage, remaining gaps, workload delta, infeasible/empty/failed states; no optimistic roster changes. Apply success invalidates current principal's shifts/candidates/workload and optimization status; stale conflict refreshes roster and offers new optimization requiring new approval. Clear user-scoped data on logout. UI timeout is not solver cancellation or rollback.

### Visual reference — Schedule Optimization Result

[Design mockup v0.2 · 27.11.2026 · synthetic data · not a running application or measured Timefold result.](https://app.notion.com/p/424f4f9ac80e81d4a200c414e9c2526e#425f4f9ac80e81d69523d1354a880588)

Maps to OPT-FR-02/03, OPT-AC-03/04: baseline vs proposal, remaining gaps, hard constraint status and proposed additions. Review & Apply opens explicit confirmation; no writes until approval and backend revalidation. Actual implementation must also show workload changes, non-feasible/no-change and stale proposal states; this mockup is a visual reference, not exhaustive UX acceptance criteria. Replace or complement with verified implementation screenshots after delivery.

### 10.6 Acceptance and implementation exit gate

- OPT-AC-01: authorized start returns 202 + Location; repeated same ID does not create second job; wrong scope fails; invalid week rejected.
- OPT-AC-02: queued/running/completed/failed transitions and bounded timeout/overload; result retrieval works after navigation; no fake progress. Restart behavior explicit.
- OPT-AC-03: feasible fixture fills eligible gaps, preserves fixed assignments; infeasible or no-improvement fixture shows remaining gaps and prevents invalid apply. Existing v0.1 rules hold, including rest and cross-week workload.
- OPT-AC-04: actual UI displays baseline vs proposal and explicit confirmation; no live writes during solve or result GET.
- OPT-AC-05: stale shift or eligibility changes, concurrent manual assignment and two conflicting proposals reject safely; whole batch rolled back on any conflict. Test uniqueness, consistent lock order, and relevant phantom/state changes under actual PostgreSQL implementation.
- OPT-AC-06: exact apply replay, concurrent apply and lost response return at most one committed batch, same receipt, consistent audit; wrong version rejected; 401/403/404 and CSRF.
- OPT-AC-07: OpenAPI 3.1 validates, generated Angular client compiles, real API and mock conform; JUnit/Timefold fixtures, DB concurrent integration tests, Playwright start-to-review-to-apply scenario; record actual solve duration and coverage delta. Mock does not establish Timefold or DB correctness.

### 10.7 Design rationale — English summary

I would run schedule optimization asynchronously because the solver may need time to find a good solution. The frontend would poll the job status and display a proposed schedule for review. Before applying it, the backend would revalidate the constraints inside a transaction to prevent stale or conflicting assignments.

References: [Timefold Solver documentation](https://docs.timefold.ai/timefold-solver/latest/introduction), [Timefold quickstarts](https://github.com/TimefoldAI/timefold-quickstarts), [HTTP semantics RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html), [Problem Details RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html). Versioned executable YAML and actual repository changes are still pending; this is an approved design amendment.

## 11. Final engineering decisions — agreed 28.11.2026

Design baseline approved for transition to repository foundation. No implementation or validation is claimed.

### API and consistency

- Keep the 15 operations, /api/v1, independent resource queries directly to Spring Boot, no BFF/aggregation service for P0. Session cookie + CSRF, scoped authorization, RFC 9457 errors. POST with stable client-generated assignmentId / optimizationId; apply identity is job + reviewed proposalVersion.
- Keep expectedShiftVersion for manual user intent and expectedProposalVersion for batch intent; neither alone protects all invariants. On writes use short READ COMMITTED transactions, acquire locks on all relevant shift rows sorted by ID then employee rows sorted by ID; batch apply also serializes on its own job record before shift/employee locks. Manual writes do not acquire job locks. Re-read current authoritative state after acquiring locks; all writers affecting guarded facts must follow compatible ordering. Unique IDs/assignment pairs, FK and CHECK constraints; evaluate exclusion constraint as an additional overlap guard after Data Model review (not a mandatory duplicated mechanism).
- For the solve use a consistent detached planning snapshot, never hold a database transaction during optimization. At apply compare reviewed target shift revisions and server-side relevant planning context (selected employees' qualification, availability, absence, relevant assignments/workload, applicable policy values) using persisted revisions or canonical fingerprint under the same write coordination. Reject relevant changes with 409 PROPOSAL\_STALE even if a new plan could be feasible; no silent substitution. Recompute all hard rules jointly across batch; atomic apply, audit and receipt. All shifts and employees needed for these comparisons must be covered by concurrency protocol; P0 seed facts are immutable except assignments. Review phantom handling before adding any new writers.
- Exact successful replay after authorization returns existing receipt before stale-state rejection; preserve metadata and unique identity even with concurrent repeats. Reconcile unknown outcome using existing GET resource/status, bounded exact replay; no new ID while unresolved. No optimistic roster update; invalidate affected server queries after confirmed mutation or conflict.

### Optimization runtime defaults

| Parameter | Approved initial target |
| --- | --- |
| Status polling | 2 seconds while QUEUED/RUNNING; stop at terminal state, tune based on measurements |
| Solver budget | 10 seconds initial solve budget, not a measured SLA or total job latency; bound queue/execution timeout separately |
| Execution | Bounded executor in single Spring Boot service, no broker; overload 503, no unbounded queue |
| Persistence | PostgreSQL job, immutable proposal, application receipt and audit |
| Retention | Configurable 7 days for unapplied proposal/result availability; retain minimal request identity and committed receipt/audit for replay/reconciliation, never recycle IDs on cleanup |
| Reload | URL optimizationId; auth check then resume status/result; no new start |
| Restart | Mark abandoned QUEUED/RUNNING FAILED on restart in single-instance MVP; no automatic re-execution |
| Transport | Polling, no SSE/WebSocket |
| Scope | One department/week; only fill unassigned slots, no removal/reassignment |

Expiration: refuse apply of expired unapplied proposal (409 PROPOSAL\_NOT\_APPLICABLE, safe reason); expired result unavailable; exact committed replay still returns receipt after auth. Physical retention, executor capacity, queue timeout and timeout enforcement to be specified and tested in repository foundation; no durable queue promise. Timefold Community Edition remains implementation detail; no LLM dependence.

### Repository handoff / remaining gates

1. Inspect existing workspace and Git history; do not overwrite existing work. Capture approved Product Scope, Business Rules and Feature Specification v0.2 as Git snapshots with Notion links, date and revision.
2. Review conceptual Data Model (departments, employees, qualifications, availability/absences, shifts, assignments, users/permissions, optimization jobs, proposals, receipts, audit). Decide relational cardinality, time storage, revision/fingerprint and constraints. No final SQL or Flyway migration yet.
3. Author contracts/openapi.yaml covering all 15 operations, exact schemas, errors, headers/security and examples. Validate, generate typed Angular client and verify compatibility before parallel work.
4. Record three focused ADRs: contract-first development; transactional scheduling consistency; async optimization. Then shared foundation and isolated worktrees. No stack expansion. Documentation portal P1 per Documentation Strategy.

Approval is for design and initial defaults, not for generated artifacts or proven runtime behavior. Benchmark and verify with real DB/solver tests; mock fallback is labeled and does not establish those guarantees.
