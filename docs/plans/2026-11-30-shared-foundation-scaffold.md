# Plan: Slice 3 — shared foundation scaffold

Slug: `2026-11-30-shared-foundation-scaffold` · Type: code · Status: implemented and locally verified 2026-11-30; hosted CI owed after authorized push
Baseline: `docs/product/v0.2/` · API design: §4, §5, §7, §11 · Technical refinement: SPEC-01 rev 3.8, ADR-0001–0004

## Scope

- In scope: reproducible `apps/web/`, `services/core-api/` and local/demo PostgreSQL scaffolds; pinned compatible stack and module checks; Flyway schema and separate synthetic demo seed; generated-client consumption and browser MSW bootstrap; Spring contract approach and response validator; four live auth operations (`getCsrfToken`, `login`, `getSession`, `logout`), scoped security foundation, closed `Problem` mapping. Approved baseline links: FR-002, FR-003, FR-007; BR-001, BR-002, BR-008, BR-009, BR-012; AC-003 (schema/domain input portion), AC-018 (auth and session portion), AC-022 (mock wiring and live header portion), OPT-AC-07 (generation and live auth conformance portion). SPEC-01 anchors: Conventions / Fixed UUIDs, DM-9, DM-12, DM-17, DM-18, DM-22, AC-453/454, AC-410–432, AC-455–457, AC-468–470. All 15 designed operations remain in the contract; only the four auth operations become live here.
- Out of scope (stays in `docs/plans/ac-map.md`): shift/candidate/workload and manual assignment behavior (AC-001–017, AC-019–021, except AC-003's foundation portion); live confirmation, replay, audit and concurrent assignment (AC-013–017, AC-021); optimization runtime and apply (OPT-AC-01–06); measured Timefold run and the remaining OPT-AC-07 checks. AC-022's visible mode disclosure in the workflow remains with the manual-coverage frontend slice. A contract test adapter used for the Spring compatibility decision is not a production confirm endpoint or business evidence.

## Decisions

- D1 **Execution boundary:** one integrated scaffold in the main checkout, with small owned changes and no parallel writers until dependencies, contract generation and checks are stable (API design §11; profile, Working in parallel). Do not start implementation before owner approval.
- D2 **Stack gate:** check Java/Spring Boot/Jackson/Spring Security/Flyway/Testcontainers compatibility with PostgreSQL 19 first, PostgreSQL 18 fallback, including local ARM64; pin exact versions and one image tag only after an executable spike. Pin Angular and its planned UI dependencies after a production build with the generated client. Record failed candidates and the selected versions in evidence; no speculative dependencies (profile, Stack versions).
- D3 **Spring contract approach:** run ADR-0004 decision 8's three-part criterion against the actual bundled contract early. A test-only Spring adapter supplies read, confirm 201/replay 200 with `Location`, a problem and an omitted optional member; it establishes generator/Jackson compatibility only. Accept generated interfaces only if compile, omitted-not-null serialization and Ajv/request-validator conformance all pass. Otherwise use hand-written controllers and the same response conformance harness. The production live endpoint matrix remains owed per operation.
- D4 **Persistence:** implement SPEC-01/ADR-0002's reviewed table boundaries, keys, exclusion guard, grants and forward-only Flyway migrations; one non-demo database/volume and an isolated demo database/volume. Demo seed is a versioned migration that cannot alter an existing department-week. Runtime role differs from migration owner; Hibernate `ddl-auto=validate`. No manual migration and no volume deletion (`hrm-postgres`).
- D5 **Auth foundation:** use same-origin session cookie and CSRF, authenticate synthetic users from the database, enforce role/department scope at the server boundary, and return closed contract `Problem` responses without `instance`. Direct live tests cover CSRF bootstrap, login, session, logout, session rotation/invalidation, no redirects or leaked scoped data. Later operations must reuse these guards (SPEC-01 DM-17/18/22; API design §5).
- D6 **UUID rule:** enforce RFC 9562 at server input (400 for client-supplied nonconforming UUIDs) and scan all seed/test literals with a failing negative control; validate UUID columns on a fresh demo database (SPEC-01 AC-453/454; slice 2 owed row). Preserve the approved OpenAPI format unless contract governance establishes a needed contract change.
- D7 **Failed-commit probe:** provide the test-only `FAIL_COMMIT` seam for `AFTER_COMMIT`/`INSTEAD_OF_COMMIT`, selected SQLSTATE, and an option whose following `rollback()` also fails. Record the exception/cause-chain behavior on the pinned stack and a negative control. Full optimization start semantics and AC-459–476 stay owed to the Timefold slice (SPEC-01 rev 3.7/OQ-14; slice 2 owed row).
- D8 **Browser mock:** wire `createHandlers({ dataSource: 'mock', origin: location.origin })` through `setupWorker`, resolve generated artifacts and the `dist/openapi.json` import in the Angular build, and prove one request is intercepted in a browser. Keep mock responses labelled and do not treat cookie-less mock behavior as authorization evidence (ADR-0004 decisions 4/6 and owed table).
- D9 **CI action pinning, owner approved:** close ledger F66 by pinning third-party GitHub actions to immutable commit SHAs in new/edited workflows, with action versions recorded in comments; inspect existing contract and harness workflows for consistency. Owner approved in chat on 2026-11-30.
- ADR tasks: ADR-0005, module-boundary enforcement (ArchUnit versus Spring Modulith; slice 1 plan D8), if a dependency or enforcement approach is selected; keep `Proposed` until owner acceptance. Record the chosen stack/contract approach in ADR-0004 verification or a new ADR if it changes that decision. Raise any conflict with an accepted ADR or approved baseline before implementation.

## Owned paths

- `apps/web/**` — Angular app, generated-client integration, browser mock bootstrap, tests, module `AGENTS.md` and `INSIGHTS.md`.
- `services/core-api/**` — Spring modular monolith, auth/security boundary, persistence, Flyway migrations, test-only probes, tests, module `AGENTS.md` and `INSIGHTS.md`.
- `compose.yaml`, `.env.example` — local and isolated demo PostgreSQL; synthetic example values only.
- `contracts/**` — only integration/build fixes or contract-governed changes proven necessary by the app and Spring checks; read `contracts/AGENTS.md` and `contracts/INSIGHTS.md` first.
- `.github/workflows/**` — scaffold CI checks and any authorized F66 pinning decision.
- `AGENTS.md`, `docs/sdd-profile.md`, `docs/architecture/overview.md`, `docs/adr/**`, `docs/plans/2026-11-30-shared-foundation-scaffold.*`, `docs/plans/ac-map.md`, `docs/README.md` — module registry, commands, decisions, evidence and owed checks.

## Steps

### S1 — Compatibility and contract integration gate
- files: temporary spike under `services/core-api/src/test/**`, app integration spike under `apps/web/**`, then build manifests/locks and ADR-0004 verification
- skills: `api-contract-governance`, `spring-backend-architecture`, `spring-boot-best-practices`, `frontend-architecture`, `angular-developer`
- covers: OPT-AC-07 (toolchain portion); ADR-0004 decision 8
- done-when: selected stack versions and PostgreSQL image are pinned after real compile/run checks; Spring generated-interface criterion has a recorded pass/fail for all three parts; selected controller approach has a response validator; generated Angular client compiles in the app production build. Test-only adapter clearly identified.
- evidence: `contract` + `api-live` (test adapter only) + `static` — version/compile/conformance logs, including a failing optional-null or schema negative control.

### S2 — PostgreSQL schema, roles and seed
- files: `compose.yaml`, `.env.example`, `services/core-api/src/main/resources/db/migration/**`, demo migration location, persistence tests
- skills: `hrm-postgres`, `ddd-conventions`, `spring-backend-architecture`, `spring-boot-best-practices`
- covers: AC-003 (constraint portion); BR-002/009; SPEC-01 DM-9/12, AC-453/454
- done-when: fresh normal and demo databases migrate/validate; demo seed is synthetic and isolated; Hibernate validates; negative inserts fail on real PostgreSQL; role catalog tests prove the exact grant allow-list; seed/test UUID scan and database scan pass with negative controls. Image tag matches Testcontainers and compose.
- evidence: `api-live` (Testcontainers PostgreSQL) + `static` (UUID literal scan, `docker compose config`); record image, command and exit code.

### S3 — Live auth, security and Problem boundary
- files: `services/core-api/src/main/**`, auth/security/integration tests
- skills: `security`, `spring-boot-best-practices`, `spring-backend-architecture`, `api-contract-governance`, `hrm-postgres`
- covers: FR-002/007, BR-001/008, AC-018 (auth portion), AC-022 (live header), OPT-AC-07 (four auth operations); SPEC-01 DM-17/18/22, AC-410–432, AC-455–457, AC-468–470 where applicable
- done-when: four auth operations respond per contract on live PostgreSQL; negative tests cover unauthenticated and forbidden scope, CSRF, session fixation/logout, no-store/no CORS, closed `Problem` with server `traceId`, no `instance`, Spring default failures and no `X-HRM-Data-Source` on live responses. Fault tests show safe 500/503 mapping without exception details; results name any SPEC-01 subcriteria not yet covered.
- evidence: `api-live` — actual HTTP requests validated against `contracts/dist/openapi.json`, plus negative controls for invalid body/header shape.

### S4 — Angular shell and browser mock path
- files: `apps/web/**`, generated artifact wiring under `contracts/**` only if necessary
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`, `api-contract-governance`, `security`
- covers: FR-007, AC-022 (mock integration portion), OPT-AC-07 (client build portion)
- done-when: standalone SPA builds with generated HttpClient functions and zod schemas; same-origin API proxy and XSRF wiring compile; browser `setupWorker` intercepts an actual request at `location.origin`; mock indicator appears in the shell. Browser test asserts the response's mock header; live build does not start the worker.
- evidence: `contract` + `browser-mock` — production build and one browser smoke check. No UI workflow AC is closed by this shell.

### S5 — Module instructions, CI and reproducible checks
- files: `apps/web/AGENTS.md`, `apps/web/INSIGHTS.md`, `services/core-api/AGENTS.md`, `services/core-api/INSIGHTS.md`, `AGENTS.md`, `docs/sdd-profile.md`, `.github/workflows/**`, README/ADR/plan files
- skills: `hrm-delivery`, `engineering-insights`, `hrm-postgres`, `api-contract-governance`, `security`
- covers: OPT-AC-07 (CI foundation); all slice-owned evidence
- done-when: both new modules have instructions and insights files, root Modules list and profile commands match actual build files, CI runs the same local commands on the selected versions, architecture boundary rule has a failing negative control, and startup instructions run from a clean checkout with synthetic values. Apply the approved F66 SHA pinning to new/edited workflows.
- evidence: `static` + `contract` + `api-live` + `browser-mock` — named commands and exit codes in the evidence file; CI result only after an authorized push.

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| Contract clean install/signatures/check | contract | `npm --prefix contracts ci`; `npm --prefix contracts audit signatures`; `npm --prefix contracts run check` | `contract` | yes, after any integration edit and at final checks |
| Core build, unit, PostgreSQL integration | core-api | TBD in profile; define and verify in S1/S5 before calling it a gate | `unit`, `api-live` | yes |
| Compose syntax and Flyway validate/migrate | database | TBD in profile; establish `docker compose config` and Testcontainers commands in S2/S5 | `static`, `api-live` | yes |
| Web type/template, production build, Vitest | web | TBD in profile; define and verify in S1/S4/S5 | `unit`, `contract` | yes |
| Browser mock smoke | e2e | TBD in profile; establish labelled mock command in S4/S5 | `browser-mock` | yes |
| Docs paths/IDs and harness static checks | docs/harness | targeted `rg`/link review; `npm --prefix evals ci`; `npm --prefix evals run typecheck`; `npm --prefix evals run eval:static` | `static` | yes if harness files change; docs check yes |
| Live browser workflow and Timefold measurement | e2e/optimization | TBD | `browser-live`, `api-live` | no; manual workflow / Timefold slices |

## Review routing

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| plan-verifier | yes | All plan steps, baseline IDs, per-mode verdicts, owed rows and deviations; independent after checks. |
| domain-transaction-reviewer | yes | `postgres` compose service, migrations, grants, test-only commit/rollback seam, DB evidence; anchor SPEC-01 DM-9/12/22 and AC-453/454. |
| architecture-reviewer | yes | Module boundaries, generated client, Spring decision-8 criterion, response validator and Angular mock build path. |
| security-reviewer | yes | Session, CSRF, department scope, closed problems and CI action permissions/pinning. |
| Codex `/review` or independent correctness reviewer | yes | Code-slice diff after specialist checks; if unavailable, record `GAP` and leave slice open. |

Pass agents the brief path, changed files and section/ID anchors, not whole documents. Keep each specialist's unread scope in the ledger. Verify at most two rounds; review at most three, with round 2+ only for open `CRITICAL`/`WARNING` findings and only to the reviewers who raised them. Apply `SUGGESTION`s in one main-session pass after the final round. No reviewer runs before implementation approval.

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| AC-003 | `unit` + full `api-live` domain validation | manual workflow | Scaffold can prove schema constraints, not the complete shift domain path. |
| AC-018 | `api-live` for all non-auth read/write operations and optimization jobs | manual workflow / Timefold | Slice 3 tests the auth/security foundation and four auth operations only. |
| AC-022 | `browser-mock` workflow disclosure and `api-live` header check for later operations | manual workflow / Timefold | Scaffold tests worker wiring, shell label and auth live responses. |
| OPT-AC-07 | `api-live` for remaining 11 operations; `browser-live`, JUnit/Timefold, measured run, complete CI gate | manual workflow / Timefold | A test adapter does not establish business behavior. |
| SPEC-01 AC-459–476 | `api-live` | Timefold | `FAIL_COMMIT`/rollback seam is prepared and characterized here; start/replay semantics require the optimization job. |
| SPEC-01 AC-110/114/317/374 | `api-live` production write transaction and HTTP | manual workflow | Slice 3 establishes the validated 2s lock setting and pooled PostgreSQL 55P03/40P01 probes. The approved scope excludes the manual confirmation write path required to prove its 503, rollback, audit and response behavior. ADR-0002 §Verification originally lists these as slice 3 owed; this row records the executable boundary and retains that obligation for the first write slice. |
| SPEC-01 AC-453/454 | `static` / `api-live` | slice 3 | Must close on real seed/test sources and fresh demo database; if no viable PostgreSQL image, remain explicitly partial. |
| — | GitHub contract/scaffold CI run | after authorized push | Local reproduction is not a hosted run. |
| — | oasdiff breaking-change gate | first post-1.0.0 contract change on `main` | ADR-0004 decision 9; avoid an unrelated contract edit here. |

## Documentation and Notion impact

- Technical docs: profile commands/versions, architecture overview, module instructions, ADR-0005 if selected, ADR-0004 verification, run instructions, plan/evidence/verification/reports and `ac-map.md`. Contract changes only via the governance skill and a reviewed compatibility decision.
- Notion impact: status update after merge with requirement revision and verified checks; no approved business-row change planned.

## Risks and open questions

- F66 action SHA pinning is approved by the owner (D9); verify exact SHAs and workflow behavior during implementation.
- Spring generator/Jackson 3 and PostgreSQL 19 on local ARM64 may fail compatibility; D2/D3 have bounded, testable fallbacks. Record actual versions, not assumptions.
- `FAIL_COMMIT` after a failed `rollback()` can hide the original 08006; the test must record the exception chain on the selected stack before any optimization claim.
- The browser worker's JSON import and `.ts` extension imports may require a packaging change. Preserve one contract source and label every mock result.
- SPEC-01 OQ-11 is an owner decision before the Timefold slice; no restart-marking implementation claim in this scaffold.
