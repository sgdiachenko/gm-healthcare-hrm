# Verification: Slice 3 — shared foundation scaffold

Plan: `2026-11-30-shared-foundation-scaffold.md` · Evidence: `2026-11-30-shared-foundation-scaffold.evidence.md` · Independent round: 2/2 · Date: 2026-11-30

## Verdict

**Slice-owned verification met in round 2; the baseline ACs remain partial as planned.** The stack, contract fallback, PostgreSQL migrations, four live auth operations, generated Angular client and labelled browser worker have executable evidence. Round 1 found V1–V5; the implementation and tests now close them within the scaffold scope, as detailed below. Full future-operation and hosted CI evidence remains owed. The evidence file reports successful local commands; I inspected the tests and code but did not rerun the full suite.

## Round 1 plan-step matrix (historical)

| Step | Verdict | Evidence mode | Basis and open work |
| --- | --- | --- | --- |
| S1 compatibility and contract integration | **met** | `contract`, `api-live` (test adapter), `static` | Evidence #5–8, #10, #12; `docs/adr/0004-contract-toolchain.md` decision-8 verification records the generated Spring candidate's compile failure and the hand-written fallback. `services/core-api/src/test/java/de/gmhealthcare/hrm/contract/ContractAdapterSpikeTest.java:24` and `src/test/contract/validate-responses.mjs` cover read, 201/replay 200 with `Location`, Problem and optional-null negative control. `apps/web/src/app/shared/api/api-bootstrap.ts` imports generated client and zod; production build passed. PostgreSQL 19 runs but Flyway 11.14.1 warns it is newer than its verified 18; retain the compatibility risk. This adapter is not business-endpoint evidence. |
| S2 PostgreSQL schema, roles and seed | **partial** | `api-live`, `static` | Evidence #1–5, #8 and `SchemaIntegrationTest.java:28–140` show Flyway on fresh normal/demo PostgreSQL 19, isolated seed, negative inserts, UUID scans and some grant checks. `application.yaml` sets `ddl-auto=validate`, but there are no mapped production entities; the startup result does not prove entity/schema validation. The grant test checks table `SELECT/INSERT/UPDATE/DELETE` and two column examples only; SPEC-01 AC-327–330 require every column, other table privileges, role attributes/memberships, schema/sequence rights and a `PUBLIC` negative control. See V1–V2. |
| S3 live auth, security and Problem | **partial** | `api-live`, `unit`, `contract` | Evidence #5–7 and `AuthFlowTest.java:64–230` prove four live operations, session rotation/invalidation, disabled-user denial, login CSRF and six OpenAPI-validated response captures. `ProblemWriterTest.java` covers some fault mapping in isolation. No live role/department forbidden-scope response is exercised; the current production API has no scoped domain operation. Default Spring MVC failure paths and database faults over real HTTP are not captured. Several planned header/cookie/error cases likewise lack live negative assertions. See V3–V4. |
| S4 Angular shell and browser mock | **met** | `contract`, `browser-mock`, `unit` | Evidence #11–14; `apps/web/src/main.ts`, `src/mock/bootstrap.ts`, `src/app/shared/api/api-bootstrap.ts`, `src/app/app.config.ts`, `src/app/app.html`, `scripts/browser-mock-smoke.mjs` establish generated client/zod imports, XSRF configuration, same-origin `setupWorker`, visible mock label and a real intercepted `/api/v1/auth/csrf` with mock header. Mock behavior is not security or persistence evidence. |
| S5 instructions, CI and reproducible checks | **partial** | `static`, `contract`, `api-live`, `browser-mock` | Module `AGENTS.md`/`INSIGHTS.md`, root registry, profile commands, Proposed ADR-0005, ArchUnit negative control and SHA-pinned workflows exist. Evidence #9–16 reports local checks, but `docs/plans/ac-map.md` still describes slice 3 UUID/auth/browser checks as future owed work; it has not been reconciled with the current evidence. CI has not run on GitHub. See V5. |

## Round 1 requirement and owed-check matrix (historical)

| Requirement | Verdict | Established mode | Remaining evidence / owner |
| --- | --- | --- | --- |
| AC-003 | **partial** | `api-live` schema constraints (`SchemaIntegrationTest.java:134`) | Domain input validation and persistence rejection across live shift operations: manual workflow slice. The current negative inserts do not exercise invalid start/end or nonpositive required headcount. |
| AC-018 | **partial** | `api-live` auth/session, disabled user and 401; `contract` shape | Live forbidden-department/role denial for a read and write is not yet shown (V3); full future-operation security remains manual workflow/Timefold. |
| AC-022 | **partial** | `browser-mock` worker/label; `api-live` auth response with no mock header | Visible disclosure through the workflow and later-operation live header checks remain manual workflow/Timefold. Browser mock makes no durable/security claim. |
| OPT-AC-07 | **partial** | `contract` generated client/validator, `api-live` four auth operations, `browser-mock` smoke | Eleven production operations, browser-live workflow, JUnit/Timefold fixture, measured run and complete CI gate remain manual workflow/Timefold; hosted CI awaits authorized push. |
| SPEC-01 AC-453 | **met for current seed/test tree** | `static` | `services/core-api/scripts/check-uuids.mjs` scans literals with a failing negative control; evidence #8 reports 82 checked. Rerun whenever seed/tests change. |
| SPEC-01 AC-454 | **met for current fresh demo database** | `api-live` | `SchemaIntegrationTest.java:56` runs `check_seed_uuids.sql` over the fresh demo schema; evidence #4 also records the Compose demo scan. Rerun after seed migrations change. |
| SPEC-01 AC-459–476 | **partial preparation only** | `api-live` test-only probe | `CommitFaultProbeTest.java:42–102` characterizes normal, after-commit and instead-of-commit/failed-rollback behavior on PostgreSQL 19. No optimization start transaction, reread, response, permit or concurrency behavior exists; all criterion outcomes remain Timefold slice. |

## Round 1 open plan-owned rows (historical; round 2 disposition below)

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

## Round 2 delta: V1–V5 only

The main-session evidence reports `mvn -f services/core-api/pom.xml verify` **exit 0, 24 JUnit tests** on Testcontainers PostgreSQL 19 (#19), focused database checks (#17–18), and the two response validators plus UUID scan **exit 0** (#20). I inspected the changed sources for the five prior open rows. I did not rerun those commands; their exit codes are reported evidence, not an independently observed run.

| Row | Final verdict | Mode | Delta evidence and boundary |
| --- | --- | --- | --- |
| V1 — effective grants, SPEC-01 AC-327–330 | **met** | `api-live` | `services/core-api/src/test/java/de/gmhealthcare/hrm/persistence/SchemaIntegrationTest.java`, `assertExactRuntimeGrants` now inventories every application/Flyway table, checks effective table and every-column privileges for the full privilege sets, role attributes and memberships, schema `CREATE`, sequence privileges and relation ownership. `publicGrantNegativeControlIsDetected` adds `PUBLIC SELECT` on `flyway_schema_history` in the separate normal test database and requires the catalog assertion to fail; evidence #17 and #19. This verifies the current schema/role, not future migrations. |
| V2 — Hibernate mapped schema | **met for scaffold** | `api-live` | `services/core-api/src/main/java/de/gmhealthcare/hrm/workforce/persistence/DepartmentEntity.java` maps the `department` anchor. `services/core-api/src/test/java/de/gmhealthcare/hrm/persistence/HibernateSchemaValidationTest.java` starts against Flyway-migrated PostgreSQL 19, then drops mapped `name` in its disposable database and requires Hibernate startup validation to fail; evidence #18–19. Each future entity needs its own mapping coverage. |
| V3 — role/department scope boundary | **met for scaffold** | `api-live` | `services/core-api/src/main/java/de/gmhealthcare/hrm/access/api/ScopeGuard.java` implements scoped read and role-then-scope write guards. `services/core-api/src/test/java/de/gmhealthcare/hrm/access/AuthFlowTest.java`, `ProbeController` and `liveScopeAndRoleDenialsUseDistinctClosedProblems`, exercise these production guards on a **test-only** live HTTP read/write: out-of-scope and absent resources share a 404 body except server trace ID, and a department manager's write yields 403; CSRF is checked. Future production operations must call the guard and scope their SQL; test-only coverage does not establish that integration. |
| V4 — MVC/database failure and headers | **met for scaffold** | `api-live` + `contract` | `services/core-api/src/main/java/de/gmhealthcare/hrm/access/web/ClosedProblemAdvice.java` maps MVC, scope and generic failures; `ProblemWriter.java` emits closed bodies. `AuthFlowTest.java`, `liveMvcAndDatabaseFaultsHaveClosedNonLeakingBodies` and `liveLoginAndSecuritySnapshotDatabaseFailuresUseStaticProblem`, assert real HTTP 400/403/404/405/500/503, no exception text, trace ID, no `WWW-Authenticate`/CORS/session cookie, no `Retry-After` on temporary database failure, and no SQL marker in captured logs. Evidence #19–20 also reports six production auth responses validated against `contracts/dist/openapi.json` and an optional-null negative control. The additional `/probe/*` responses are test-only paths and receive closed-shape assertions, not operation-specific OpenAPI validation. The full SQLSTATE, pool, transaction and future endpoint matrix remains owed to implementing slices. |
| V5 — acceptance ledger | **met** | `static` | `docs/plans/ac-map.md:9,24,28,35` now records slice 3's reached modes and preserves manual/Timefold/hosted-CI obligations. `docs/plans/2026-11-30-shared-foundation-scaffold.evidence.md` #17–20 records final checks and marks SPEC-01 AC-453/454 met for the current seed/test tree and fresh demo database. Hosted GitHub CI remains owed after an authorized push. |

### Final step and AC disposition

| Item | Final verdict | Established mode | Owed |
| --- | --- | --- | --- |
| S1 | **met** | `contract`, test-adapter `api-live`, `static` | Production operation matrix in later slices; PostgreSQL 19/Flyway warning retained as risk. |
| S2 | **met for scaffold** | `api-live`, `static` | Future JPA mappings and migration changes need the same checks. |
| S3 | **met for scaffold** | `api-live`, `contract`, `unit` | Operation-specific authorization and error matrix for future manual/Timefold operations. |
| S4 | **met** | `browser-mock`, `contract`, `unit` | Browser-live workflow in manual slice. |
| S5 | **met locally** | `static`, `contract`, `api-live`, `browser-mock` | Hosted CI after authorized push; ADR-0005 owner acceptance is separate. |
| AC-003 | **partial** | `api-live` schema | Invalid shift time/headcount and domain path: manual workflow. |
| AC-018 | **partial** | `api-live` auth and test-only scope probe | Production scoped reads/writes and optimization job states: manual/Timefold. |
| AC-022 | **partial** | `browser-mock`, auth `api-live` | Workflow disclosure and later live headers: manual/Timefold. |
| OPT-AC-07 | **partial** | `contract`, `api-live`, `browser-mock` | Eleven operations, browser-live, Timefold fixtures/measured run and hosted CI. |
| SPEC-01 AC-453/454 | **met for current sources/database** | `static`, `api-live` | Recheck after seed/test changes. |
| SPEC-01 AC-459–476 | **partial preparation only** | test-only `api-live` probe | All optimization start/commit outcome criteria: Timefold. |

### Round 2 unread scope

This round was limited to V1–V5. I did not review the unchanged migrations or schema definitions against every SPEC-01 rule, run the local checks, inspect generated artifacts, validate every new test-only probe against the OpenAPI operation matrix, or conduct specialist security/architecture/domain review. The round 1 S1/S4 results were carried forward without rereading those modules.
