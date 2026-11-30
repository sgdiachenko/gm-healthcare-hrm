# Verification: Slice 3 — shared foundation scaffold

Plan: `2026-11-30-shared-foundation-scaffold.md` · Evidence: `2026-11-30-shared-foundation-scaffold.evidence.md` · Independent round: 1/2 · Date: 2026-11-30

## Verdict

**Partial; slice remains open.** The stack, contract fallback, PostgreSQL migrations, four live auth operations, generated Angular client and labelled browser worker have executable evidence. Plan-owned gaps remain in database privilege coverage, HTTP security/failure coverage and documentation reconciliation. The evidence file reports successful local commands; I inspected the tests and code but did not rerun the full suite. A hosted CI result is correctly owed until an authorized push.

## Plan-step matrix

| Step | Verdict | Evidence mode | Basis and open work |
| --- | --- | --- | --- |
| S1 compatibility and contract integration | **met** | `contract`, `api-live` (test adapter), `static` | Evidence #5–8, #10, #12; `docs/adr/0004-contract-toolchain.md` decision-8 verification records the generated Spring candidate's compile failure and the hand-written fallback. `services/core-api/src/test/java/de/gmhealthcare/hrm/contract/ContractAdapterSpikeTest.java:24` and `src/test/contract/validate-responses.mjs` cover read, 201/replay 200 with `Location`, Problem and optional-null negative control. `apps/web/src/app/shared/api/api-bootstrap.ts` imports generated client and zod; production build passed. PostgreSQL 19 runs but Flyway 11.14.1 warns it is newer than its verified 18; retain the compatibility risk. This adapter is not business-endpoint evidence. |
| S2 PostgreSQL schema, roles and seed | **partial** | `api-live`, `static` | Evidence #1–5, #8 and `SchemaIntegrationTest.java:28–140` show Flyway on fresh normal/demo PostgreSQL 19, isolated seed, negative inserts, UUID scans and some grant checks. `application.yaml` sets `ddl-auto=validate`, but there are no mapped production entities; the startup result does not prove entity/schema validation. The grant test checks table `SELECT/INSERT/UPDATE/DELETE` and two column examples only; SPEC-01 AC-327–330 require every column, other table privileges, role attributes/memberships, schema/sequence rights and a `PUBLIC` negative control. See V1–V2. |
| S3 live auth, security and Problem | **partial** | `api-live`, `unit`, `contract` | Evidence #5–7 and `AuthFlowTest.java:64–230` prove four live operations, session rotation/invalidation, disabled-user denial, login CSRF and six OpenAPI-validated response captures. `ProblemWriterTest.java` covers some fault mapping in isolation. No live role/department forbidden-scope response is exercised; the current production API has no scoped domain operation. Default Spring MVC failure paths and database faults over real HTTP are not captured. Several planned header/cookie/error cases likewise lack live negative assertions. See V3–V4. |
| S4 Angular shell and browser mock | **met** | `contract`, `browser-mock`, `unit` | Evidence #11–14; `apps/web/src/main.ts`, `src/mock/bootstrap.ts`, `src/app/shared/api/api-bootstrap.ts`, `src/app/app.config.ts`, `src/app/app.html`, `scripts/browser-mock-smoke.mjs` establish generated client/zod imports, XSRF configuration, same-origin `setupWorker`, visible mock label and a real intercepted `/api/v1/auth/csrf` with mock header. Mock behavior is not security or persistence evidence. |
| S5 instructions, CI and reproducible checks | **partial** | `static`, `contract`, `api-live`, `browser-mock` | Module `AGENTS.md`/`INSIGHTS.md`, root registry, profile commands, Proposed ADR-0005, ArchUnit negative control and SHA-pinned workflows exist. Evidence #9–16 reports local checks, but `docs/plans/ac-map.md` still describes slice 3 UUID/auth/browser checks as future owed work; it has not been reconciled with the current evidence. CI has not run on GitHub. See V5. |

## Requirement and owed-check matrix

| Requirement | Verdict | Established mode | Remaining evidence / owner |
| --- | --- | --- | --- |
| AC-003 | **partial** | `api-live` schema constraints (`SchemaIntegrationTest.java:134`) | Domain input validation and persistence rejection across live shift operations: manual workflow slice. The current negative inserts do not exercise invalid start/end or nonpositive required headcount. |
| AC-018 | **partial** | `api-live` auth/session, disabled user and 401; `contract` shape | Live forbidden-department/role denial for a read and write is not yet shown (V3); full future-operation security remains manual workflow/Timefold. |
| AC-022 | **partial** | `browser-mock` worker/label; `api-live` auth response with no mock header | Visible disclosure through the workflow and later-operation live header checks remain manual workflow/Timefold. Browser mock makes no durable/security claim. |
| OPT-AC-07 | **partial** | `contract` generated client/validator, `api-live` four auth operations, `browser-mock` smoke | Eleven production operations, browser-live workflow, JUnit/Timefold fixture, measured run and complete CI gate remain manual workflow/Timefold; hosted CI awaits authorized push. |
| SPEC-01 AC-453 | **met for current seed/test tree** | `static` | `services/core-api/scripts/check-uuids.mjs` scans literals with a failing negative control; evidence #8 reports 82 checked. Rerun whenever seed/tests change. |
| SPEC-01 AC-454 | **met for current fresh demo database** | `api-live` | `SchemaIntegrationTest.java:56` runs `check_seed_uuids.sql` over the fresh demo schema; evidence #4 also records the Compose demo scan. Rerun after seed migrations change. |
| SPEC-01 AC-459–476 | **partial preparation only** | `api-live` test-only probe | `CommitFaultProbeTest.java:42–102` characterizes normal, after-commit and instead-of-commit/failed-rollback behavior on PostgreSQL 19. No optimization start transaction, reread, response, permit or concurrency behavior exists; all criterion outcomes remain Timefold slice. |

## Open plan-owned rows

| ID | Priority | Exact evidence and required closure |
| --- | --- | --- |
| V1 | Must | `services/core-api/src/test/java/de/gmhealthcare/hrm/persistence/SchemaIntegrationTest.java:92–132` does not establish SPEC-01 AC-327–330's full effective privilege allow-list or failing `PUBLIC` negative control. Add catalog coverage for every table/column privilege, role attributes/memberships, schemas/sequences and the negative run; rerun on PostgreSQL 19. |
| V2 | Must or explicit deferral | `services/core-api/src/main/resources/application.yaml` configures Hibernate validation, yet `services/core-api/src/main/java/` contains no mapped entity. S2's entity/schema done-when is unproved. Add a minimal mapped entity and a validation negative control, or amend the owner-approved plan and owed table to defer this proof. |
| V3 | Must or explicit deferral | `AuthFlowTest.java:64–230` has no forbidden department/role HTTP request; `SecurityConfig.java` permits all requests and `AccessFilter.java` only constructs a caller snapshot. S3's scoped boundary done-when is unproved. Add a small protected test endpoint/fixture and live 403/concealment assertions, or explicitly defer the scope proof to the first live scoped operation. |
| V4 | Must | `AuthFlowTest.java` captures six responses; `ProblemWriterTest.java` tests the writer in isolation. S3 calls for real-HTTP default Spring MVC errors, database fault 500/503 mapping, no detail leak, denial headers/no CORS and closed Problem checks. Add targeted live negative HTTP cases and validate their responses against the bundle; name any SPEC-01 subcriteria still owed. |
| V5 | Must | `docs/plans/ac-map.md:9,24,28,35` retains pre-slice-3 status/owed text, including AC-453/454 in its linked SPEC ledger. Reconcile achieved modes with this verification and preserve later-slice obligations. Keep hosted CI as an owed row until a push is authorized. |

## Deviations and unread scope

- The S1 test-only adapter is correctly labelled and does not close production confirm behavior. The Spring generator fallback follows ADR-0004 decision 8.
- The evidence's AC-453/454 row says `partial`; their stated present-source criteria are met, while future server UUID input validation belongs to operations that do not yet exist. Keep that separate in the acceptance ledger.
- `docs/README.md` already points to the plans index; there is no demonstrated missing link merely because it was unchanged.
- I inspected the plan, evidence, affected configuration and targeted test/source paths. I did not execute Docker, Maven, npm or the browser during this independent round, inspect generated files, or audit every SQL column against SPEC-01. Specialist domain, architecture and security review should assess those details separately.

## Plan verifier · round 2 · 2026-11-30

Повторну верифікацію завершено: `docs/plans/2026-11-30-shared-foundation-scaffold.verification.md`. Усі п’ять прогалин V1–V5 закрито для обсягу slice 3. Перевірки майбутніх операцій і запуск CI на GitHub залишаються запланованими зобов’язаннями.

## Security reviewer · round 1 · 2026-11-30

F1 · **WARNING** · `AuthController.java:49–50` · Login reads query parameters as credentials. A CSRF-valid POST with an empty body can authenticate using `?username=…&password=…`, exposing credentials in URLs and bypassing the contract’s form-body rule. Assert query-only and wrong-media-type attempts return the same 401 without a user lookup; read credentials only from the declared form body.

F2 · **WARNING** · `SecurityConfig.java:43,53`; `ScopeGuard.java:13–15` · Role checks occur after MVC path binding. The test route in `AuthFlowTest.java:142–144` binds a UUID before checking the role, so a wrong-role request with a malformed ID receives an MVC error instead of the required role-first 403. Add a pre-binding role check and a live negative assertion. This is a foundation gap; no production scheduling mutation exists yet.

F3 · **SUGGESTION** · `.github/workflows/harness-static.yml:28` · Set `persist-credentials: false` on checkout, as in the other workflows.

GAP · Future scheduling, replay, and optimization routes were unread and are not implemented; their scope and concealment behavior remains **pending (api-live)**. No CRITICAL finding in the reviewed paths.

## Domain transaction reviewer · round 1 · 2026-11-30

- **F1 · WARNING · `services/core-api/src/test/java/de/gmhealthcare/hrm/persistence/SchemaIntegrationTest.java:223` · ADR-0002 §Verification, DM-12, AC-206/259–261/299–302/321/367–368.** The catalog test proves the effective grant allow-list, but no runtime-role probe exercises forbidden writes, `employee.lock_anchor` updates, or `FOR NO KEY UPDATE` and competing `NOWAIT` locks. A grant can match the catalog expectation yet fail the intended lock operation. Prove the listed SQLSTATEs and lock behavior on PostgreSQL 19 as `hrm_runtime`.

- **F2 · WARNING · `services/core-api/src/main/resources/application.yaml:1` · ADR-0002 §11/Verification, AC-110/114/313/317/372–374.** The slice 3 owed checks include a validated 2-second lock-timeout property and live `55P03`/`40P01` probes. No property type, lock-timeout setup, or probe exists. Add the property with startup rejection for missing/nonpositive values and run the timeout and deadlock probes on PostgreSQL 19, or record an explicit owner-approved deferral.

- **F3 · SUGGESTION · `services/core-api/src/test/java/de/gmhealthcare/hrm/persistence/CommitFaultProbeTest.java:93` · D7, AC-459–476.** The fault seam characterizes `DataSourceTransactionManager`, while production uses JPA transactions. Keep the result labelled as JDBC transaction behavior; the future Optimization write path needs its own `JpaTransactionManager` failed-commit/failed-rollback probe before relying on this exception chain.

**GAP:** I did not execute database checks, inspect the auth/HTTP error code, or verify concurrency, replay and audit behavior of the future manual/Optimization write paths. The current grant catalog test, `PUBLIC` negative control, separate demo database/volume, forward migrations and mapped `department` validation were read and showed no further finding.

## Security reviewer · round 2 · 2026-11-30

- **F1 closed:** Login accepts credentials only from a bounded form body. Live tests confirm query-only and wrong-content-type requests return 401 without a user lookup.
- **F2 closed:** The filter checks the role before MVC binds the path or body. A live test confirms malformed input receives the same 403 as a valid ID for the wrong role.

No new finding in the fix paths. Future scheduling and optimization endpoints remain **pending (api-live)**.

## Domain transaction reviewer · round 2 · 2026-11-30

- **F1 — closed.** `SchemaIntegrationTest` now checks forbidden writes as `hrm_runtime` with SQLSTATE 42501, rejects a nonzero `lock_anchor` with 23514, and proves ordered `FOR NO KEY UPDATE` plus competing `NOWAIT` returning 55P03. Its six tests passed on PostgreSQL 19.

- **F2 — still open in part.** The 2-second validated property and direct PostgreSQL 55P03/40P01 probes pass. The test constructs `LockWaitProperties` manually on direct JDBC connections; no production write transaction calls it. AC-110/114/317 still lack a live writer’s 503 response, single log event, unchanged database state and closed Problem body. AC-313 also requires a pooled application connection. These need the first production write path or an explicitly recorded deferral. The two lock integration tests and full Maven suite passed.

**GAP:** Delta review covered only F1/F2 and the named fix files. I did not rerun Maven or review unrelated changes.

## Architecture reviewer · round 1 · 2026-11-30

| ID | Severity | Location | Constraint / consequence | Verification of fix |
| --- | --- | --- | --- | --- |
| ARC-F1 | CRITICAL | `services/core-api/src/main/java/de/gmhealthcare/hrm/access/web/AuthController.java:4`, `AccessFilter.java:4` | `spring-backend-architecture` rule 1: web classes directly depend on `access.persistence.AccessStore`. This bypasses the application boundary and lets future HTTP paths couple to storage details. Move credential and caller-snapshot use behind `access.api`; verify web has no persistence imports with an executable boundary rule. |
| ARC-F2 | WARNING | `.github/workflows/foundation.yml:4` | S5 / OPT-AC-07: a change limited to `contracts/**` triggers the contract workflow but skips the foundation workflow. Thus a contract revision can break the Angular app or Spring response integration without running those gates. Include `contracts/**` in both foundation path filters; verify with a contract-only PR. |
| ARC-F3 | SUGGESTION | `services/core-api/src/test/java/de/gmhealthcare/hrm/architecture/ArchitectureTest.java:13` | ADR-0005 explicitly leaves cross-context imports through `api` unenforced. Add the rule when the first cross-context production call appears, as the ADR states; a negative-control import should fail it. |

**GAP:** I did not rerun Maven, Angular builds, browser smoke, or hosted CI. The inspected evidence reports local success; hosted CI awaits a push. I did not audit every generated client artifact or SQL column.

## Independent correctness reviewer · round 1 · 2026-11-30

**Review: 2 WARNINGs, 0 CRITICAL.**

1. `.github/workflows/foundation.yml:5` omits `contracts/**` from its triggers. A contract-only change skips the Angular build and Spring response conformance jobs, although both consume generated contract artifacts. Add the contract paths.

2. `AuthController.java:59` maps every credential-lookup exception to 500/503. The approved login contract requires non-database credential-evaluation exceptions to return the uniform 401 `AUTHENTICATION_FAILED`; only database failures use 500/503. An injected `IllegalStateException` from `store.credentials` demonstrates the mismatch.

I inspected the plan, application/auth code, relevant tests, Compose and CI configuration. I did not rerun Maven, npm, Docker or browser checks, and did not audit every migration column against SPEC-01.

## Domain transaction reviewer · round 3 · 2026-11-30

**F2 — closed for slice 3.** `LockWaitIntegrationTest` now proves the 2-second setting, `deadlock_timeout` ordering, and 55P03/40P01 on pooled `hrm_runtime` connections. The plan and evidence explicitly retain AC-110/114/317/374’s production writer and HTTP behavior for the first manual write slice. ADR-0002’s slice 3 wording calls for database *probes*; its owed table assigns the production lock-timeout check to the manual workflow. I find no decision-blocking source conflict.

**GAP:** No production write transaction exists yet, so 503, rollback, audit and response-body behavior remain owed. I reviewed only F2’s changed test and the named plan/evidence/ADR passages; I did not rerun tests.

## Architecture reviewer · round 2 · 2026-11-30

| ID | Verdict | Evidence |
| --- | --- | --- |
| ARC-F1 | **Closed** | `AuthController`, `AccessFilter` and `SecurityConfig` now depend on `access.api.AccessService`. `ArchitectureTest` enforces that `access.web` does not depend on `access.persistence` and includes a failing negative control. |
| ARC-F2 | **Closed locally** | `foundation.yml` includes `contracts/**` in both pull request and push path filters. A hosted contract-only run remains unverified until a push. |

I inspected only these two fixes and did not rerun tests or CI.

## Independent correctness reviewer · round 2 · 2026-11-30

Correctness round 2, restricted to prior C-F1/C-F2: both closed by source inspection. C-F1 `.github/workflows/foundation.yml:5-18` now includes `contracts/**` in both PR and main push path filters, so contract-only revisions start both integration jobs. Hosted run still owed until push. C-F2 `AuthController.java:65-75,142-149` distinguishes database failure (SQL/DataAccess/transaction cause chain) from other credential-lookup exceptions; non-DB maps to uniform 401. `AuthFlowTest.java:298-327` injects IllegalStateException through the access service and compares live HTTP body/headers with ordinary wrong-password 401. No remaining CRITICAL/WARNING on these two IDs. I inspected these exact paths, did not rerun tests or broaden review.
