# Plan: Foundation slice 1 — Data Model and foundation ADRs

Slug: `2026-11-28-foundation-data-model` · Type: design · Status: approved 2026-11-28 · Phase: close (SPEC-01 rev 3.4 approved; ADR-0001 and ADR-0002 Accepted, ADR-0003 Proposed; self-review approve)
Baseline: `docs/product/v0.2/` · API design sections: 11, 4, 3, 10.3–10.4, 2, 10.2
Brief: `docs/plans/2026-11-28-foundation-data-model.brief.md` · Planner: `implementation-planner`, 2026-11-28

## Scope

- In scope (design, static evidence only): BR-001–012, OPT-BR-01/02, OPT-FR-01–03, AC-003, AC-007, AC-013–019, AC-021, AC-022, OPT-AC-01/02/03/05/06/07.
- Out of scope (stays in `docs/plans/ac-map.md`): AC-001, 002, 004–006, 008–012, 020, OPT-AC-04. No AC verdict changes: a design gives no behavior evidence. No SQL migration, code or OpenAPI in this slice.

## Decisions

- D1 Data Model is SPEC-01 in `specs/2026-11-28-data-model.md`, written by `spec-creator`, approved by the owner. Owner, 2026-11-28.
- D2 Execution mode: single-agent writing with parallel read-only discovery. Owner, 2026-11-28. Only read-only agents (`brainstorm`, `researcher`) run in parallel; every agent that writes files runs one at a time, so no worktree merges are needed and the profile rule (parallel writers only after the foundation) holds.
- D3 Roles in P0: staffing manager reads, confirms assignments, starts and applies optimization in scoped departments; department manager is read-only in scoped departments. Owner, 2026-11-28 (product scope v0.2 rows on both roles; BR-008).
- D4 Lock protocol: manual confirmation locks the shift row, then the employee row; apply locks the job row, then target shifts sorted by ID, then selected employees sorted by ID; every writer that inserts assignments holds the parent shift and employee locks. Approved design (API design section 11); SPEC-01 documents it.
- D5 Time storage: `timestamptz` UTC instants, half-open `[start, end)`; the only stored Berlin date is the job `week_start`; weekly planned minutes are intersections with Berlin week bounds converted to instants. Approved design (API design 3; BR-010). Refined by SPEC-01 DM-1 (owner-accepted): proposal workload changes also store a Berlin Monday label `week_start`.
- D6 Policy values (minimum rest, weekly limit) are startup configuration, recorded in each proposal and compared at apply; no table, no lock. Planner recommendation, settled in SPEC-01.
- D7 Sessions are in-memory `HttpSession` (single instance); no sessions table. Planner recommendation, settled in SPEC-01.
- D8 The OpenAPI generator ADR belongs to slice 2; the module-enforcement ADR (ArchUnit vs Spring Modulith) to slice 3.
- ADR tasks (no new dependency): ADR-0001 Contract-first delivery; ADR-0002 Transactional scheduling consistency; ADR-0003 Async optimization. All stay `Proposed` until the owner accepts them. If S2 adopts the exclusion constraint, `btree_gist` is recorded in ADR-0002.

## Requirements review — items for SPEC-01

Gaps the planner found in the approved sources; SPEC-01 resolves each or marks it `[NEEDS CLARIFICATION]`. A business change becomes a change request.

1. Glossary vs API design names: `exclusionReasons` / `reasonCodes`, `ConfirmAssignmentCommand` / `AssignmentCommand` — the glossary adopts the API design names (S8).
2. Context map: departments owned by Workforce; employee job role distinct from user role (S8).
3. "Selected employees" = employees in the proposal's `changes[]`; "target shifts" = all department-week shifts in the snapshot.
4. Week membership at the boundary for optimization (intersecting shifts can appear in two jobs) — open question.
5. Same-department staffing only; all of an employee's assignments are still evaluated — open question.
6. No assignment status in P0 (no undo); coverage is the row count.
7. Manual (client-generated) and proposal (server-issued) assignment IDs share one namespace: collisions return 409 with full rollback; manual replay against an apply-created ID returns `ASSIGNMENT_ID_REUSED`.
8. Retention cleanup and restart FAILED marking also write job rows: they lock the job row first.
9. Executor size, queue capacity and timeouts need proposed initial values (ADR-0003, owner to accept).
10. Retention of applied results — open question.
11. Audit granularity for batch apply (per assignment vs per batch) keeping OPT-AC-06 testable.
12. Qualification validity as nullable-end half-open `timestamptz`.
13. Schema limited to PostgreSQL 18 features until the version is chosen.
14. Seed data in a separate Flyway location enabled by a demo profile; tests use their own fixtures; workforce facts have no write path.
15. Minute alignment of instants: constraint or domain check.

## Owned paths

- `specs/2026-11-28-data-model.md`, `specs/README.md` (index row) — `spec-creator`
- `docs/adr/0001-contract-first-delivery.md`, `docs/adr/0002-transactional-scheduling-consistency.md`, `docs/adr/0003-async-optimization.md` — `doc-writer`
- `docs/adr/README.md`, `docs/architecture/overview.md` (status rows) — `doc-writer`
- `.claude/skills/ddd-conventions/references/glossary-and-contexts.md`, `.claude/agents/doc-writer.md` (Data Model location) — main session
- `docs/plans/2026-11-28-foundation-data-model.{md,evidence.md}`, `docs/plans/ac-map.md` — main session; `.verification.md` — `plan-verifier`
- `docs/product/change-requests.md` — only if an open question becomes a business change

## Steps

### S1 — Options: guard for the reviewed planning context
- files: none (options and owner choice recorded in the evidence file)
- skills: ddd-conventions, hrm-postgres
- covers: BR-009, OPT-BR-02, OPT-AC-05, OPT-AC-06
- done-when: `brainstorm` returns O0 plus at least two options (persisted revisions; canonical fingerprint recomputed under locks; hybrid) judged on false-stale rate, phantom safety and cost, with a recommendation; the owner's choice is recorded
- evidence: `static` — decision recorded

### S2 — Options: exclusion constraint on overlapping assignments
- files: none (recorded in the evidence file)
- skills: hrm-postgres, ddd-conventions
- covers: BR-006, AC-007, AC-015
- done-when: as S1 (constraint with `btree_gist` vs employee lock + revalidation + AC-015 concurrent test only); owner's choice recorded
- evidence: `static` — decision recorded

### S3 — SPEC-01 Data Model (owner approval gate)
- files: `specs/2026-11-28-data-model.md`, `specs/README.md`
- skills: ddd-conventions, hrm-postgres, spring-backend-architecture, mermaid-diagram
- covers: BR-001–012, OPT-BR-01/02, AC-003, AC-007, AC-013–019, AC-021, OPT-AC-01, 02, 05, 06
- must contain: tables per context with one Mermaid ER diagram labelled "Design / Planned, synthetic"; keys and constraints (PKs, `UNIQUE (shift_id, employee_id)`, FKs with `ON DELETE` and indexes, `NOT NULL` + `CHECK` for AC-003, shift `version`); time storage (D5, item 12); S1 outcome and D6; lock-coverage matrix for every writer including cleanup and restart marking; replay identity, receipts and ID collisions (item 7); audit (item 11); seed data (item 14); access (D3, hashed synthetic passwords, owner-scoped jobs, D7); PostgreSQL 18 features only; EARS criteria with evidence modes; open questions for items 4, 5, 10, 15
- done-when: owner sets status `approved`; every covered ID appears in the spec's traceability and exists in v0.2; all six brief decision points resolved or marked `[NEEDS CLARIFICATION]`; no DDL, Flyway file or OpenAPI exists
- evidence: `static` — ID grep, absence of `services/core-api/**` and `contracts/openapi.yaml`, reviewer findings closed

### S4 — ADR-0001 Contract-first delivery (W3, before S5)
- files: `docs/adr/0001-contract-first-delivery.md`
- skills: api-contract-governance, ddd-conventions
- covers: AC-022, OPT-AC-07 (design intent)
- done-when: template sections present; `Status: Proposed`; OpenAPI 3.1 `contracts/openapi.yaml` as single source for the Angular client, Spring interfaces or conformance checks and the labelled mock; generator and validator left open for slice 2; code-first as the alternative; every claim cited
- evidence: `static`

### S5 — ADR-0002 Transactional scheduling consistency (after S3 approval)
- files: `docs/adr/0002-transactional-scheduling-consistency.md`
- skills: hrm-postgres, ddd-conventions, spring-boot-best-practices
- covers: BR-003, 006, 007, 009, 012; AC-013–017, AC-021; OPT-AC-05, 06
- done-when: `Proposed`; READ COMMITTED, lock order (D4) and SPEC-01 matrix, re-read and joint revalidation, unique keys, replay before stale checks, atomic insert + version + audit + receipt, S1/S2 outcomes; alternatives SERIALIZABLE with retry and version-only; verification lists AC-014–017 and OPT-AC-05/06 as owed `api-live` with owner slices
- evidence: `static`

### S6 — ADR-0003 Async optimization (after S3 approval)
- files: `docs/adr/0003-async-optimization.md`
- skills: spring-boot-best-practices, spring-backend-architecture, hrm-postgres, ddd-conventions
- covers: OPT-FR-01–03, OPT-BR-01/02, OPT-AC-01, 02, 03, 05, 06
- done-when: `Proposed`; bounded executor with fixed queue and 503; job lifecycle; read-only REPEATABLE READ snapshot and solve outside transactions; immutable proposal; apply through Scheduling and ADR-0002; restart, polling, budget, retention and expiry defaults from API design 11; cleanup locks the job row; numbers not in the sources marked "proposed, owner to accept"; no measured duration claimed
- evidence: `static`

### S7 — Documentation alignment (after S4–S6)
- files: `docs/adr/README.md`, `docs/architecture/overview.md`
- skills: ddd-conventions
- covers: traceability
- done-when: links resolve; overview rows reference ADR-000N (Proposed); nothing described as implemented
- evidence: `static` — grep for `pending ADR`

### S8 — Harness alignment (after S3)
- files: `.claude/skills/ddd-conventions/references/glossary-and-contexts.md`, `.claude/agents/doc-writer.md`
- skills: ddd-conventions, skill-creator
- insights: agent edits take effect only in a fresh session; quote `: ` in frontmatter (root `INSIGHTS.md`)
- covers: ubiquitous language for BR-011, OPT-BR-02
- done-when: glossary uses API design names and the SPEC-01 terms with sources; doc-writer routes the Data Model to `specs/`; `npm --prefix evals ci`, `npm --prefix evals run typecheck`, `npm --prefix evals run eval:static` exit 0
- evidence: `static` with exit codes

No module is scaffolded in this slice; the first live check (Flyway on Testcontainers) comes in slice 3.

## Execution order

| Wave | Work | Agents | Gate after the wave |
| --- | --- | --- | --- |
| W1 discovery | S1 and S2 in parallel | 2 × `brainstorm` (read-only) | Owner chooses S1 and S2 options |
| W2 | S3 | `spec-creator` | Reviews (domain-transaction, architecture, security) and owner approval of SPEC-01 |
| W3 | S4 → S5 → S6 one at a time, then S8 | `doc-writer`; main session for S8 | — |
| W4 | S7 | `doc-writer` | Plan verification, reviews, `/pr-self-review` |

The main session runs the static checks after each writing step.

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| Links and IDs resolve; diff review | docs | targeted grep | static | yes |
| Harness install, typecheck, static eval | harness | `npm --prefix evals ci` · `npm --prefix evals run typecheck` · `npm --prefix evals run eval:static` | static | yes |
| OpenAPI lint and client generation | contract | TBD | contract | no (slice 2) |
| Flyway and Testcontainers | database | TBD | api-live | no (slice 3) |
| Build and tests | core-api, web, e2e | TBD | — | no |

## Review routing

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| plan-verifier | yes | SPEC-01 criteria and ADRs against covered IDs; no AC verdict inflated |
| domain-transaction-reviewer | yes | Data Model trigger: lock matrix, revision or fingerprint completeness, phantom rule, replay identity, audit and receipt atomicity, AC-003 constraints, AC-019 time storage (S3, S5, S6) |
| architecture-reviewer | yes | Contract approach, table ownership by context, solver data flow (S3, S4, S6) |
| security-reviewer | yes | Roles and department scope (D3), owner-scoped jobs, password hashes, data minimization in absence and audit, replay authorized before returning (S3) |
| /code-review | n/a | No code diff in a design slice |

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| AC-003 | unit + api-live | slice 3 / manual workflow | Constraints designed only |
| AC-014, AC-015 (manual-only races AC-134–AC-136) | api-live concurrent | manual workflow | Lock protocol designed only |
| AC-015 (manual vs apply: SPEC-01 AC-139, AC-140, AC-242, AC-243) | api-live concurrent | Timefold slice | ADR-0002 design only |
| AC-016, AC-017, AC-021 | api-live | manual workflow | Replay and audit designed only |
| AC-018 | api-live security | manual workflow | Scope designed only |
| AC-019 | unit + api-live | manual workflow | Time storage designed only |
| OPT-AC-01, 02, 03 | api-live, Timefold tests | Timefold slice | ADR-0003 design only |
| OPT-AC-05, 06 | api-live concurrent | Timefold slice | ADR-0002 design only |
| OPT-AC-07, AC-022 | contract (mock conformance) | slice 2 | ADR-0001 design only |
| OPT-AC-07 | live conformance | first slice with a running core-api | ADR-0001 design only |
| OPT-AC-07 | JUnit/Timefold fixtures, Playwright, measured run | Timefold slice (OD-10) | ADR-0001 design only |
| AC-022 | UI mode disclosure (manual/review) | manual-coverage frontend slice | ADR-0001 design only |
| SPEC-01 AC-312, AC-313 | api-live lock-timeout probes | manual workflow (OD-9); Timefold extends AC-312 | ADR-0002 design only |

## Documentation and Notion impact

- Technical docs, contract, ADR updated in this slice: SPEC-01, ADR-0001–0003 (Proposed), ADR README, overview status rows, glossary.
- Notion impact: status update after merge (API design section 11 repository gates 2 and 4).

## Risks and open questions

1. S1 feeds S3, S5 and S6; ADR-0002/0003 wait for SPEC-01 approval.
2. Per-employee revisions are conservative and may produce frequent 409s in the demo.
3. Any future writer to seed facts breaks the immutability assumption; ADR-0002 states the phantom rule.
4. Naming drift carries into slice 2 if S8 is skipped.
5. Worktree writers: the main session integrates their files.
6. Open in SPEC-01: requirements-review items 4, 5, 10, 11, 15.
