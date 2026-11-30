# Plan: Slice 2 — Contract-first OpenAPI

Slug: `2026-11-29-contract-openapi` · Type: design + contract tooling · Status: approved (owner, 2026-11-29) · implemented and reviewed 2026-11-30 (3 review rounds; SPEC-01 rev 3.5–3.8) · contract 1.0.0 approved 2026-11-30 · awaiting owner: push, PR
Baseline: `docs/product/v0.2/` · API design: §11 first, §2–5, §7, §10.2–10.6 · Planner: `implementation-planner` 2026-11-29; toolchain options: `brainstorm` 2026-11-29

## Context
Foundation gate 3 (API design §11; ADR-0001 items 3–5): author `contracts/openapi.yaml` (OpenAPI 3.1) for all 15 operations, validate it with examples, generate and compile the Angular client, and ship a labelled mock that conforms — before parallel work. Close SPEC-01 OQ-7, record the toolchain ADR (slice 1 D8), set contract commands in the profile. PRs #2/#3 are merged; rebase `plan/contract-openapi` onto `main` before the PR.

On approval the main session saves this plan to `docs/plans/2026-11-29-contract-openapi.md`, the brainstorm and planner hand-backs verbatim to `.reports.md`, and writes `.brief.md` and `.evidence.md`.

## Scope
- In: AC-022 and OPT-AC-07 (contract parts only); SPEC-01-AC-88, -211, -213, -410 (replaces -214 in rev 3.5 and -403 in rev 3.6); contract documentation of DM-15, DM-19, DM-22 (rev 3.5), SPEC-01-AC-59, -174, -175, -248, -249, -251, -267, -334 (replaced), -361, -363; closing OQ-7.
- Out (stays in `ac-map.md`): all other verdicts; AC-022 UI disclosure; OPT-AC-07 live conformance, JUnit/Timefold, Playwright, measured run; Spring server approach (slice 3); oasdiff (after 1.0.0 on `main`).

## Decisions
- **D1 OQ-7 names and shapes (approved with this plan).**
  - Codes: 400 `VALIDATION_FAILED` (detail names the field, never the value; AC-248/249) · 401 `AUTHENTICATION_REQUIRED` (missing/expired session, user disabled mid-session) · 401 `AUTHENTICATION_FAILED` (login, one body for AC-267's four causes) · 403 `CSRF_INVALID` (all mutating ops incl. login/logout) · 403 `ACCESS_DENIED` (wrong role, one body) · 404 `RESOURCE_NOT_FOUND` (one static body: scoped IDs, unknown/other-department `employeeId`, unknown routes) · 409 approved: `SHIFT_VERSION_CONFLICT`, `SHIFT_FULL`, `ASSIGNMENT_ID_REUSED`, `OPTIMIZATION_ID_REUSED`, `OPTIMIZATION_NOT_READY`, `OPTIMIZATION_FAILED`, `PROPOSAL_VERSION_CONFLICT`, `PROPOSAL_STALE`, `PROPOSAL_NOT_APPLICABLE` · 409 `CANDIDATE_INELIGIBLE` + `reasonCodes[]` (minItems 1) · 500 `INTERNAL_ERROR` (static body + traceId: unmapped SQLSTATE, DataAccessException, non-DB runtime failure, **and login with a non-temporary DB failure** — replaces AC-334's 401) · 503 `SERVICE_TEMPORARILY_UNAVAILABLE` (40P01, 55P03, pool timeout, class 08, 57P01, **57P03**, 53300; also on login; no `Retry-After`) · 503 `OPTIMIZATION_CAPACITY_EXHAUSTED` (start without permit, AC-59; `Retry-After` = solver budget in whole seconds, 10 by default).
  - Problem: required `type: about:blank`, `title` (reason phrase), `status`, static `detail`, `code`, `traceId`; optional `instance`; `reasonCodes` only on `CANDIDATE_INELIGIBLE`; no category on `PROPOSAL_STALE` (AC-213 branch not taken); closed schema; each error response lists `x-hrm-problem-codes`.
  - Enums: `failureCode` = stored values; `shiftType` EARLY/LATE/NIGHT; `UserRole` STAFFING_MANAGER/DEPARTMENT_MANAGER (`Session.roles` one item); job status, feasibility, terminationReason as SPEC-01; `reasonCodes` closed set of 9 (API design §3); job role = `JobRoleCode` string (reference data).
  - Formats: `shiftVersion`/`expectedShiftVersion` canonical decimal string `^[1-9][0-9]{0,18}$`; `proposalVersion` opaque string; IDs `uuid`; instants UTC `date-time`; `weekStart` `date` (Monday checked server-side); integer minutes ≥ 0. Optional fields omitted, never `null`.
  - Headers: `Cache-Control: no-store` on every response, no `ETag`/`Last-Modified` (AC-361/363); relative `Location` on 201/202 and on replay 200 of confirm/start, none on `ASSIGNMENT_ID_REUSED`; `Retry-After` only on start 503; optional `X-HRM-Data-Source: mock`.
  - Other: logout without session → 204; departments/employees/shifts are bare arrays, no pagination; candidates ordered by name then ID.
  - Expired unapplied result GET → 409 `PROPOSAL_NOT_APPLICABLE` (same before/after cleanup).
- **D2 Toolchain T-A (owner).** In `contracts/` (exact pins): `@redocly/cli` 2.84.0 (example rules = error, `REDOCLY_TELEMETRY=off`), `orval` 8.50.0 → Angular HttpClient functions + `zod` 4.6.7 (no generated TanStack hooks; zod non-strict), `msw` 3.0.8 serving named contract examples, `ajv` 8.20.0 (2020) + `ajv-formats` 3.0.1, `vitest` 5.1.2, `typescript` 6.0.3 strict `tsc`, `@angular/core|common` 22.3.0, `rxjs` 7.8.2. Spike first; fallback T-C (ng-openapi-gen + hand-written zod).
- **D3 Mock label (owner).** `X-HRM-Data-Source: mock` on every mock response + explicit mock mode in config; tested.
- **D4 Version (owner).** `info.version` 0.9.0; 1.0.0 when the owner approves the reviewed contract.
- **D5 Deferred (owner).** Spring generated interfaces vs hand-written + conformance → slice 3 with the brainstorm criterion; oasdiff after 1.0.0 on `main`.
- **D6 Generated output** to git-ignored `contracts/generated/`; the web slice decides consumption and committing.
- **D7 Layout.** One `contracts/openapi.yaml`; fixed top-level order (info/servers/tags/security → paths by context Access, Workforce, Scheduling, Optimization → components) for reviewer line ranges.
- **D8 Accepted ADRs (owner).** Dated "Amended by ADR-0004 / SPEC-01 rev 3.5" note on ADR-0001 and ADR-0002 status lines only; ADR-0003 (Proposed) edited at `:26`.
- **D9 CI now (owner).** New `.github/workflows/contract.yml` (`contracts/**`, push to main, `contents: read`, Node 24, same action majors); add `contracts/**` to harness-static paths.
- **D10 Closed object schemas** (`additionalProperties: false`) in the contract; zod stays non-strict.
- **D11 Execution:** single-agent. Main session writes `contracts/`, CI and plan files; `doc-writer` writes ADR-0004 and module docs; `spec-creator` writes SPEC-01 rev 3.5 (runs alongside the spike). No parallel implementers.
- ADR tasks: ADR-0004 "Contract toolchain" (new dependencies; Proposed).

### Operation matrix (checked by the coverage test)
| # | operationId | Route | Success | Errors |
| --- | --- | --- | --- | --- |
| 1 | getCsrfToken | GET /auth/csrf | 204 | 500, 503 |
| 2 | login | POST /auth/login (form) | 204 | 401 AUTHENTICATION_FAILED, 403 CSRF_INVALID, 500, 503 |
| 3 | getSession | GET /auth/session | 200 | 401, 500, 503 |
| 4 | logout | POST /auth/logout | 204 | 403 CSRF_INVALID, 500, 503 |
| 5 | listDepartments | GET /departments | 200 | 401, 500, 503 |
| 6 | listDepartmentEmployees | GET /departments/{id}/employees | 200 | 400, 401, 404, 500, 503 |
| 7 | listDepartmentShifts | GET /departments/{id}/shifts?weekStart | 200 | 400, 401, 404, 500, 503 |
| 8 | getShiftCandidates | GET /shifts/{id}/candidates | 200 | 400, 401, 404, 500, 503 |
| 9 | confirmAssignment | POST /shifts/{id}/assignments | 201/200 + Location | 400, 401, 403×2, 404, 409 (4 codes), 500, 503 |
| 10 | getAssignment | GET /shifts/{id}/assignments/{aid} | 200 | 400, 401, 404, 500, 503 |
| 11 | getDepartmentWorkload | GET /departments/{id}/workload?weekStart | 200 | 400, 401, 404, 500, 503 |
| 12 | startScheduleOptimization | POST /departments/{id}/schedule-optimizations | 202/200 + Location | 400, 401, 403×2, 404, 409, 500, 503×2 |
| 13 | getScheduleOptimization | GET /schedule-optimizations/{oid} | 200 | 400, 401, 404, 500, 503 |
| 14 | getScheduleOptimizationResult | GET …/{oid}/result | 200 | 400, 401, 404, 409 (3), 500, 503 |
| 15 | applyScheduleOptimization | POST …/{oid}/apply | 200 | 400, 401, 403×2, 404, 409 (5), 500, 503 |

No 403 on GETs (both roles read). Security: confirm, start and apply = session cookie + XSRF cookie + `X-XSRF-TOKEN`; login and logout = CSRF only (logout invalidates the session when present and answers 204 with or without one; corrected after review round 1, F13); `/auth/csrf` public; other GETs = session (`JSESSIONID`, verified in slice 3).

## Steps (done-when · evidence)
- **S0 Setup** — plan, brief, evidence, reports (brainstorm + planner verbatim). Evidence records branch base. · static
- **S1 Toolchain spike (gate G1)** — in the scratchpad, not the repo (the static eval would treat a spike folder as a module). Must pass: clean `npm ci` (Angular 22.3 + TS 6.0.3 peers); problem+json with code enum; form login; 201/200 + Location; 202 + Location; 204; byte-identical regeneration; zod non-strict over closed schemas; Redocly fails a bad example (negative control); Ajv 2020 compiles bundled components; strict `tsc`; MSW `setupServer` under vitest on Node 24 returns example headers/body. List packages with install scripts. Go → T-A; no-go → same run for T-C, owner chooses. · contract (spike)
- **S2 SPEC-01 rev 3.5 (spec-creator, parallel with S1; gate G2 owner approval)** — OQ-7 closed with D1; DM-22 extended (temporary set incl. 57P03 → 503, static 500 for the rest, non-DB failures → 500); AC-332/333/334 struck and replaced (login: temporary → 503, otherwise 500); new criteria from AC-383 (temporary → 503 no row, login 503, non-DB → 500, start 503 code + Retry-After); AC-214 clarified ("no ID of a stored record"; traceId/instance allowed); AC-213 note; `shift_type` CHECK EARLY/LATE/NIGHT + 23514 criterion; failure_code names; response mapping rows; text at `:1303-1308`, `:1539`. · static
- **S3 `contracts/` scaffold + auth ops 1–4** — package.json (exact pins, engines Node 24), lockfile, `.npmrc save-exact`, `.gitignore generated/`, redocly/orval/tsconfig/vitest configs, openapi.yaml 0.9.0 with shared components, `mock/config.ts` + `mock/handlers.ts`, `test/`. Scripts `lint`, `bundle`, `generate`, `typecheck`, `test` exit 0; coverage test (every documented operation/status/code has a named example and a mock scenario) shown failing once with a scenario removed. S3 and S4 land together. · contract (mock), static
- **S4 Module docs + profile (doc-writer)** — `contracts/AGENTS.md` (template), `contracts/INSIGHTS.md` (S1 findings), root AGENTS.md Modules line, profile contract path/versions/commands. `eval:static` exit 0; fresh-session check that `contracts/AGENTS.md` loads (fallback `contracts/CLAUDE.md` with `@AGENTS.md`). · static, manual
- **S5 ADR-0004 (doc-writer, same launch as S4)** — Proposed; T-A pins from package.json, D3/D6/D10, Ajv conformance, D5 criterion, alternatives, verification; README index row; `overview.md:13` link. · static
- **S6 Reads 5–8, 10, 11** — API design §3 field names exactly; ICU night-shift candidate example with multiple reasonCodes and a Monday-crossing shift (two `workloadByWeek`); 400 examples name field, no value; one synthetic ID set. · contract (mock)
- **S7 Writes + optimization 9, 12–15** — matrix holds; DM-15 in the `SHIFT_VERSION_CONFLICT` description, DM-19 in `PROPOSAL_STALE`; status examples for each state and failureCode; result FEASIBLE / INFEASIBLE / no-change; chained examples start → status → result → apply. · contract (mock)
- **S8 Structural tests with negative controls** — 15 ops, no PUT/PATCH/DELETE (AC-88); no fingerprint/window/form-version/target-shift-version fields, closed objects (AC-211); no category, PROPOSAL_STALE examples hold no stored-record UUID other than `optimizationId` and no date-time; `traceId`/`instance` allowed (AC-213, AC-410); Cache-Control declared everywhere, no ETag/Last-Modified, mock sends no-store (AC-361/363); no `null` types; problem+json + `x-hrm-problem-codes`; enums/codes = D1; mock header present (AC-022). · contract (mock)
- **S9 ADR notes (doc-writer, after G2 and S5)** — ADR-0001/0002 status lines only; ADR-0003 `:26` names code + Retry-After. · static
- **S10 Alignment (Phase 6)** — ac-map AC-022, OPT-AC-07 (verdict partial, mode contract, owed split), AC-018 owed text gets rev 3.5 criteria; glossary rows (shift type, problem code); fix `spring-boot-best-practices/SKILL.md:15,18` and `spring-backend-architecture/SKILL.md:20,34` (they assume generated interfaces); grep skills/agents for OQ-7, DM-22, AC-334, generator, Retry-After. `eval:static` exit 0. · static
- **S11 CI** — `contract.yml` + harness-static paths; invariants of `pr-self-review/severity.md:28-32`; first green run recorded after an authorized push. · static, CI
- **S12 Close** — on owner approval `info.version` 1.0.0 and checks re-run; rebase onto `main` (authorized); `/pr-self-review`, re-stamp after commit. · contract

Order: W1 S0 → S1 ∥ S2 (G1) · W2 S3 → S4+S5 · W3 S6, S7, S8 · W4 S9 (after G2), S10, S11 · verify → review → S12.

## Checks
| Check | Module | Command | Mode |
| --- | --- | --- | --- |
| Install | contract | `npm --prefix contracts ci` (proposed; written into the profile after S3) | static |
| Lint + examples | contract | `npm --prefix contracts run lint` | contract |
| Bundle, generate, typecheck | contract | `run bundle` · `run generate` · `run typecheck` | contract |
| Mock conformance + structural | contract | `npm --prefix contracts test` | contract (mock) |
| Harness static | harness | `npm --prefix evals ci` · `run typecheck` · `run eval:static` | static |
| Links and IDs | docs | targeted grep | static |
| Module instructions load | harness | fresh session | manual |
| CI workflow | ci | GitHub run after authorized push | — |
core-api, database, web, e2e: not in this slice.

## Review routing
| Role | Applies | Focus |
| --- | --- | --- |
| plan-verifier | yes | D1 + matrix vs contract; AC-022/OPT-AC-07 stay partial; SPEC-01 contract criteria |
| domain-transaction-reviewer | yes | rev 3.5 delta (DM-22, SQLSTATE set, replaced criteria); error mapping vs SPEC-01 response mapping, DM-15, DM-19, check order |
| architecture-reviewer | yes | contract vs API design §2–5, §10; generated client, mock, dependencies, ADR-0004 |
| security-reviewer | yes | schemes, CSRF vs ACCESS_DENIED, single 401/403/404 bodies, 500/503 bodies, login mapping, no-store, install scripts, CI workflow |
| /code-review | yes | mock, tests, configs, workflow |
Full-read ranges by top-level keys after S8: architecture → paths, parameters, schemas; security → info…security, auth paths, securitySchemes, headers, responses, problem examples; domain → paths 9, 12, 14, 15, Problem/ProblemCode, 409/503 examples, rev 3.5 delta. Coverage recorded; unread ranges are main-session GAPs.

## Owed checks
| AC | Missing | Owner slice |
| --- | --- | --- |
| AC-022 | UI disclosure | manual-coverage frontend |
| OPT-AC-07 | live conformance | manual workflow (manual ops), Timefold (4 optimization ops), implementing slice (others) |
| OPT-AC-07 | JUnit/Timefold, Playwright, measured run | Timefold |
| SPEC-01-AC-361/363/248/249/251/267/59/174/175 + rev 3.5 criteria | api-live | slice 3 (login, security layer), manual workflow (writes), Timefold (optimization) |
| Mock header absent on live | api-live conformance | slice 3 and per operation |

## Documentation and Notion
- In this slice: `contracts/openapi.yaml`, ADR-0004, ADR-0001/0002/0003 notes, SPEC-01 rev 3.5, profile, ac-map, glossary, two skills, `overview.md`, `AGENTS.md`, CI workflow.
- Notion: status update after merge (API design §11 gate 3, contract 1.0.0).

## Risks
1. T-A may fail on the spike (strict zod, Angular 22 / TS 6 peers) → T-C with hand-written zod for ~15 DTOs.
2. `npm ci` needs registry access; offline is an environmental blocker.
3. Nested AGENTS.md may not load → `contracts/CLAUDE.md` fallback.
4. D1 changes at G2 mean contract rework; S2 runs first to shorten that window.
5. Framework statuses (405/406/415) undocumented; slice 3 may add them as compatible changes.
6. Live servers may add undeclared headers (Pragma, Expires); concealment pairs still need equal header-name sets.
7. The 1.0.0 bump after review needs a self-review re-stamp.
