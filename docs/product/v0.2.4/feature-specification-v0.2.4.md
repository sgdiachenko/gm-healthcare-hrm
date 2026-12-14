# 🧪 Feature Specification v0.2 — Shift Coverage Management

Source: [Notion](https://app.notion.com/p/424f4f9ac80e817f914cea2324ef4136?pvs=204)
Source last edited: 2026-11-28T09:31:17.433Z
Captured: 2026-11-28
Approval: v0.2 approved 2026-11-28.
Revision: 2026-11-28 editorial (Git only): link and section titles made public-safe; requirements, IDs and behavior unchanged. The Notion source keeps the original titles.
Revision v0.2.1: 2026-12-02, CR-001 approved by the product owner ([change requests](../change-requests.md)). Only AC-022 is reworded; the section 2 note and the section 8 history line are aligned with Notion. Every other row, ID and wording is unchanged from `docs/product/v0.2/feature-specification-v0.2.md`, which this file supersedes.
Revision v0.2.3: 2026-12-04, CR-003 approved by the product owner ([change requests](../change-requests.md)). Only AC-019 changes. This file supersedes `docs/product/v0.2.1/feature-specification-v0.2.1.md`.
Revision v0.2.4: 2026-12-14, CR-006 approved by the product owner ([change requests](../change-requests.md)). AC-023–029 add controlled assignment removal; AC-001–022 and OPT-AC-01–07 retain their IDs and wording. This file supersedes `docs/product/v0.2.3/feature-specification-v0.2.3.md`.

Historical v0.2 status and test-evidence prose below describes its original approval date. Current AC verdicts and owed checks are in the [AC map](../../plans/ac-map.md).

Approved v0.2 · 28 November 2026 · original v0.1 acceptance baseline approved 26 November; optimization amendment agreed in chat. Product Scope and Business Rules v0.2 are approved; this is the agreed behavioral acceptance baseline. No implementation or test evidence yet. Synthetic independent portfolio, not client requirements.


## 1. Requirement sources

- [Product Scope v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e813d94aada76d3938283) — FR-001–007.
- [Business Rules v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81bf938de804cd0d089a) — BR-001–012; accepted configurable demo policy: 11 elapsed hours of rest and 40 scheduled elapsed hours per Berlin week, not legal compliance.
- [Healthcare HRM Architecture Lab](https://app.notion.com/p/41ff4f9ac80e814397d4dc26252174de) — agreed technical direction, live backend target / contract-compatible mock fallback.
- [Documentation Strategy & Governance](https://app.notion.com/p/424f4f9ac80e81b495ebc574b2427248) — approval and traceability.

## 2. Feature and primary user journey

As a staffing manager, I want to find an uncovered shift, review eligible staff and confirm one assignment, so that I can close a staffing gap while respecting agreed constraints.

Sign in (or clearly labeled demo identity) → choose permitted department → browse weekly shift calendar and coverage → select uncovered night shift → review eligibility and planned hours → select employee → review confirmation → submit → reconcile authoritative outcome and refresh affected views.

For CR-006, the staffing manager may select one person in the Assigned tab of a future shift, review the removal and required reason category, and explicitly confirm. On success, the assigned list, coverage, gap and planned hours refresh. On stale, forbidden, failed or unknown outcomes, preserve the context and show a recovery path.

Employee directory is read-only for this slice; availability, roles and qualifications are seeded synthetic data. For the original approved v0.1 slice: no employee-management CRUD, automatic scheduling, AI assistant or extra infrastructure. Scope amendment 27–28.11.2026: minimal Timefold optimization in P0 after this manual staffing slice is approved. The approved OPT-FR/BR/AC amendment is recorded below; four API operations are documented in section 10 of [API Contract Design v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81d4a200c414e9c2526e); detailed acceptance criteria are approved in this v0.2 amendment. Existing AC-001–022 remain unchanged except AC-022 (v0.2.1, CR-001); no automatic application without manager approval.

## 3. Acceptance criteria

Each row is an independent expected behavior (Given / When / Then). AC-001–022 are approved acceptance identifiers. L = live backend required for authoritative proof; M = mock can demonstrate UI or simulate API outcomes; U = unit/domain test. No test has been run.

| ID | Given / When / Then | Traceability | Evidence target |
| --- | --- | --- | --- |
| AC-001 | Given a signed-in manager, when opening the app, then only permitted departments are selectable; directory shows employees, roles and qualifications in scope. | FR-001,002,007; BR-001,004 | M UI / L authorization |
| AC-002 | Given a shift requiring 3 staff with 2 distinct confirmed assignments, when viewing its week, then coverage is 2/3 and gap is 1; covered shift has gap 0. | FR-003,006; BR-002,003 | U / M UI |
| AC-003 | Given invalid start/end or nonpositive required headcount, when domain input is validated, then it is rejected without persistence. | FR-003; BR-002 | U / L |
| AC-004 | Given an active employee meeting all hard rules, when opening candidates, then employee is eligible; display planned hours and projected total; deterministic name then ID order. | FR-004; BR-004–007,011 | U / M UI |
| AC-005 | Given inactive employee, wrong role, missing or expired qualification, when evaluating, then employee is excluded with relevant reason. | FR-004,005; BR-004 | U / L |
| AC-006 | Given missing or partial availability or overlapping absence, when evaluating, then employee is excluded; adjacent availability intervals covering whole shift may pass if other rules pass. | FR-004,005; BR-005 | U / L |
| AC-007 | Given overlapping confirmed assignment (including across week boundary), when evaluating, then employee is excluded. Touching intervals are not overlap, but still must satisfy rest rule. | FR-004,005; BR-006,007 | U / L |
| AC-008 | Given less than 11 elapsed hours of rest before or after target shift, when evaluating, then exclude; exactly 11 hours passes this rule. | FR-004,005; BR-007 | U / L |
| AC-009 | Given projected weekly workload of 40 hours or less, when evaluating, then workload rule passes; above 40 hours excludes. Evaluate all affected weeks. | FR-004,006; BR-007,010 | U / L |
| AC-010 | Given no eligible staff, when opening candidate list, then show meaningful empty state and no enabled assignment action; do not expose other departments' data. | FR-004,007; BR-001,011 | M UI / L privacy |
| AC-011 | Given selected eligible employee, when opening confirmation and canceling, then no mutation occurs; explicit confirmation submits one employee for one shift. | FR-005; BR-008 | M E2E |
| AC-012 | Given valid current assignment, when authorized manager confirms, then exactly one confirmed assignment is committed and coverage, gap and planned workload refresh. | FR-005,006; BR-003,008,009,012 | M E2E / L integration |
| AC-013 | Given stale shift state or last slot filled, when confirming, then reject conflict without partial write; refresh current data and require new confirmation if appropriate. | FR-005,007; BR-003,009,012 | M UI / L integration |
| AC-014 | Given concurrent requests for last slot, when both attempt to commit, then at most one new assignment succeeds and headcount is never exceeded. | FR-005; BR-003,009 | L concurrent DB test |
| AC-015 | Given concurrent requests assigning one employee to conflicting shifts, when both attempt to commit, then no prohibited overlap/rest/workload violation persists. | FR-005; BR-006,007,009 | L concurrent DB test |
| AC-016 | Given duplicated confirmation/replayed identical request, when processed, then at most one assignment is persisted; UI prevents repeated pending submits but server still guarantees uniqueness. | FR-005,007; BR-008,009 | M UI / L integration |
| AC-017 | Given timeout or lost response, when outcome is unknown, then UI indicates uncertainty and reconciles current assignment state before retry or reporting success; no blind duplicate write. | FR-005,007; BR-009,012 | M UI / L integration |
| AC-018 | Given unauthorized user or forbidden department, when calling read or write directly, then access is denied and no restricted data/mutation is exposed. | FR-002,007; BR-001,008 | L security |
| AC-019 | Given overnight, Berlin week boundary or DST transition, when calculating planned hours, then count the whole elapsed UTC duration of each shift in the local reporting period in which it starts; totals remain consistent. | FR-003,006; BR-010 | U / L |
| AC-020 | Given query loading/error/empty state, when viewing directory/calendar/candidates/dashboard, then show explicit state and appropriate retry; a failed query is not shown as zero coverage. | FR-007; BR-011,012 | M component/E2E |
| AC-021 | Given successful live write, when inspecting audit evidence, then actor, target, timestamp and outcome are recorded; no real PII. | FR-005,007; BR-012 | L integration |
| AC-022 | Given mock mode, when demonstrating, then mode is clearly disclosed; live mode shows no mode label; mock never claims durable persistence, security or concurrency guarantees. | FR-007; BR-001,009,012 | M UI / review |
| AC-023 | Given a future shift in an authorized department with an active assignment, when a `STAFFING_MANAGER` opens that person's removal review, then show the person and shift, require one of the three reason categories, and make Cancel leave all data unchanged. | FR-008; BR-001,008,013 | M UI / L authorization |
| AC-024 | Given a valid review, when the manager explicitly confirms, then exactly that assignment becomes inactive, an audit record includes actor, target, timestamp, outcome and reason category, and the Assigned list, active headcount, gap and employee's planned hours for the shift-start Berlin week refresh. | FR-003,006,008; BR-003,010,012,013 | M UI / L PostgreSQL integration |
| AC-025 | Given an unauthorized role, out-of-scope department, missing or already removed assignment, or a shift whose start is at or before server time, when removal is attempted directly, then it is denied without data change or unauthorized data disclosure. | FR-007,008; BR-001,013 | L security / PostgreSQL integration |
| AC-026 | Given a stale shift version or a concurrent assignment change, when removal is confirmed, then reject the stale request without partial removal or audit success; reload authoritative state and require a new review if removal is still possible. | FR-008; BR-009,013 | M UI / L concurrent PostgreSQL test |
| AC-027 | Given a removed assignment, when evaluating coverage, eligibility, overlap, rest or planned hours, then only active assignments count; the same employee can be assigned again to the shift if all current hard rules pass. | FR-004,005,006,008; BR-003,006,007,010,013 | U / L PostgreSQL integration |
| AC-028 | Given an optimization proposal prepared before a successful removal, when that proposal is reviewed or applied, then treat it as stale and do not apply additions from the old state. | FR-008, OPT-FR-02, OPT-FR-03; BR-009,013, OPT-BR-02 | L integration (when optimization exists) |
| AC-029 | Given a lost response, repeated submit or concurrent removal of the same assignment, when the manager reconciles or retries, then the server produces at most one removal and successful audit event; the UI does not claim failure or success until the authoritative outcome is known. | FR-007,008; BR-009,012,013 | M UI / L concurrent PostgreSQL test |

## 4. UI behavior and data requirements

| View | Minimum information and actions |
| --- | --- |
| Directory | Name, department, role, qualification(s), active state; filter by authorized department |
| Calendar | Berlin week, shift interval/type, required and assigned staff, coverage gap; select a shift |
| Staff panel | Eligible/excluded state and authorized reasons, current and projected planned hours; select only eligible candidate for uncovered shift |
| Confirmation | Shift interval, department, employee, explicit confirm/cancel; disable duplicate submit while pending |
| Dashboard | Required vs assigned headcount, gaps, planned hours for selected reporting period |
| Recovery | Loading, no results, query failure, mutation pending, conflict, unknown outcome, success; preserve usable context and offer appropriate retry/reconciliation |

Proposed UI defaults: keyboard-operable controls, visible focus, meaningful labels, focus return after dialog, status communicated with text rather than color only. Feature spec defines behavior, not components, endpoints or cache implementation. Technical spec will define cache keys/invalidation and state boundaries.

## 5. Synthetic acceptance fixture

Use the already documented ICU night shift (30 Nov 22:00 to 1 Dec 06:00 Berlin; 3 required, 2 assigned) and six candidates from Business Rules. Happy path: Anna 24 → 32 planned hours, coverage 2/3 → 3/3, gap 1 → 0. Independent negative fixtures isolate each hard rule; add boundary, concurrent-write and lost-response tests. Do not assume this single fixture covers all rules. Fixed clock for tests; display date range explicitly.

## 6. Verification strategy and exit gate

- Unit/domain tests: rule and time calculations, especially boundaries and exclusion reasons.
- Angular component/E2E: full manager workflow and recovery states against deterministic fixtures; mock mode is explicitly labeled.
- Live API integration: authorization, transactional revalidation, concurrency, replay, reconciliation and audit; real PostgreSQL where needed. Mock cannot prove these.
- Review expected outcomes independently of generated implementation; no unverified claims about performance or security.
- Evidence links to PR/commit, test names and CI output after implementation only. All original 7 FR and 12 BR are mapped above; the optimization amendment adds 3 OPT-FR, 2 OPT-BR and 7 OPT-AC below. No test execution evidence yet.

## 7. OpenAPI inputs and next decisions

API contract must support session identity and department scope, directory, weekly shifts/coverage, candidates with stable reason codes and workload projection, one assignment mutation with stale-state and duplicate-request handling, outcome reconciliation, error schema, and workload summary. Exact endpoints, DTOs, status codes, revision mechanism and idempotency design are engineering decisions to review next; do not invent a second contract in Notion. Engineering design proposal: [API Contract Design v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81d4a200c414e9c2526e). No OpenAPI YAML yet.

Feature approval is complete. Next: design OpenAPI, capture approved Notion revisions in Git, review and validate the contract, and implement shared foundation before worktrees. No LLM runtime or new tooling beyond the agreed embedded Timefold extension.

## 8. Change history

v0.1 — initial draft derived from approved product choices; approved by the product owner on 26 November 2026. UI defaults and AC-001–022 form the agreed behavioral baseline. No implementation started.

v0.2.1 — 2 December 2026: AC-022 reworded by CR-001, approved by the product owner. Mock mode is always clearly disclosed; live mode shows no mode label. FR-007 and every other row are unchanged.

## 9. v0.2 — Approved optimization acceptance criteria

Source: [Product Scope v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e813d94aada76d3938283), [Business Rules v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81bf938de804cd0d089a), [API Contract Design v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81d4a200c414e9c2526e). Preserve AC-001–022. All seven OPT-AC are approved, not executed.

| ID | Given / When / Then | Traceability / verification |
| --- | --- | --- |
| OPT-AC-01 | Given authorized owner and valid department/week, when starting a job, then 202 + Location; exact replay returns existing job, invalid date/scope rejected. | OPT-FR-01; BR-001,009; API/auth tests |
| OPT-AC-02 | Given an accepted job, when polling/navigating/reloading, then resume by ID, observe valid lifecycle and stop polling on terminal state; timeout/overload/restart behavior explicit, no fake progress. | OPT-FR-01/02; API + UI tests |
| OPT-AC-03 | Given feasible synthetic gap fixture, when solving, then produce valid additions preserving fixed assignments and show remaining gaps; infeasible/no-change prevents apply. Respect all hard rules including cross-week hours. | OPT-FR-02; OPT-BR-01/02; Timefold/domain tests |
| OPT-AC-04 | Given completed proposal, when manager reviews or cancels, then display before/after coverage, workload, additions and feasibility; no writes until explicit confirmation of exact version. | OPT-FR-02/03; OPT-BR-02; E2E |
| OPT-AC-05 | Given stale reviewed context, concurrent manual assignment or competing proposal, when applying, then reject 409 with entire batch unchanged; check all combined additions. | OPT-FR-03; OPT-BR-01/02; BR-009; live concurrent DB tests |
| OPT-AC-06 | Given successful apply or lost response, when replaying same job/version, then original receipt and at most one committed batch/audit; wrong version/scope/CSRF rejected; reconcile unknown outcome. | OPT-FR-03; OPT-BR-02; BR-001,009,012; live DB/auth |
| OPT-AC-07 | Given shared approved contract, when validating/generating/testing, then OpenAPI validates, Angular client compiles and mock/live behavior conforms; record actual solve duration and coverage delta only from measured run. | All OPT-FR/BR; contract, JUnit, Playwright, CI |

v0.2 approved 28 November 2026; CR-006 addition approved 14 December 2026. Total: 11 functional requirements, 15 rule IDs, 36 acceptance criteria. Job lifecycle and technical defaults live in API Contract Design. Evidence for AC-023–029 is pending.
