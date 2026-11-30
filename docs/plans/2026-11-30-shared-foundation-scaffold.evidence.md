# Evidence: Slice 3 — shared foundation scaffold

Plan: `docs/plans/2026-11-30-shared-foundation-scaffold.md` · Phase: close
Verify round: 2/2 · Review round: 2/3 (domain F2 required round 3) · Extra instructions: none

## Environment

- macOS ARM64; Node 24.15.0, npm 11.15.0; Java 25.0.5.1 (Adoptium), Maven 3.9.11; Spring Boot 4.0.10; PostgreSQL `postgres:19.0-alpine3.23` (Compose and Testcontainers 2.0.5); Chrome on macOS via Playwright 1.65.1.
- Local Java/Maven were downloaded to `/private/tmp`, outside the repository. Docker containers for normal and demo databases use distinct named volumes. The normal database port was set to 55432 because 5432 was occupied; no volume was deleted.
- Flyway 11.14.1 warns that PostgreSQL 19 is newer than its verified 18. Normal/demo migrations and Testcontainers tests passed on 19. The compatibility warning remains a risk.

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `docker compose --profile demo config --quiet` | 0 | `static` | Docker Desktop | Both service definitions valid. |
| 2 | `HRM_PG_PORT=55432 docker compose up -d postgres`; `docker compose --profile demo up -d postgres-demo` | 0 | `api-live` setup | PostgreSQL 19 | Normal/demo healthy, separate volumes. First normal start on 5432 failed because port was occupied; retry on 55432 passed. |
| 3 | `spring-boot:run` with normal and `demo` profiles (local JDBC ports 55432/5433) | 0 (started, then stopped) | `api-live` | Java 25, PostgreSQL 19 | Flyway applied V001–V003 normal, V001–V004 demo. This earlier startup preceded the mapped entity; positive/negative Hibernate validation is now recorded at #18–19. First sandboxed run failed `SocketException: Operation not permitted`; escalated local run passed. |
| 4 | `docker compose --profile demo exec -T postgres-demo psql ... < check_seed_uuids.sql` | 0 | `api-live` | PostgreSQL 19 | All populated UUID columns passed RFC 9562 scan. |
| 5 | `mvn -f services/core-api/pom.xml verify` (local Maven uses `/private/tmp/hrm-m2`) | 0 | `unit` + `api-live` | Java 25, Testcontainers PostgreSQL 19 | Initial 19-test gate before verification fixes. `AuthFlowIT` was renamed to `AuthFlowTest` so standard Maven includes it. Final 24-test gate is #19. |
| 6 | `node src/test/contract/validate-responses.mjs target/live-auth-responses.json` | 0 | `api-live` + `contract` | Node 24, bundled OpenAPI | 6 live auth responses conform; optional-null negative control rejected. |
| 7 | `node src/test/contract/validate-responses.mjs target/contract-spike-responses.json` | 0 | `contract` | Node 24, bundled OpenAPI | Test-only read, confirm 201/replay 200+Location, Problem conform; optional-null rejected. Does not prove production scheduling endpoints. |
| 8 | `node scripts/check-uuids.mjs` from `services/core-api/` | 0 | `static` | Node 24 | 82 seed/test UUID literals checked; non-RFC negative control rejected. |
| 9 | `npm --prefix contracts audit signatures` | 0 | `contract` | Node 24 | 182 verified signatures, 71 attestations. |
| 10 | `npm --prefix contracts run check` | 0 | `contract` | Node 24 | Lint, bundle, generate, typecheck; 317 tests passed. A sandboxed first run could not bind loopback (`EPERM`); retry with loopback permission passed. |
| 11 | `npm --prefix apps/web ci` | 0 | `static` | Node 24 | Clean lockfile install; 0 vulnerabilities after PostCSS 8.5.34 update. Prior audit identified high dev-only PostCSS advisory; production-only audit had 0. |
| 12 | `npm --prefix apps/web run build`; `npm --prefix apps/web run build:mock` | 0 / 0 | `contract` | Angular 22.3.0 | Generated client and zod imports compile; distinct live and mock outputs. |
| 13 | `npm --prefix apps/web test -- --watch=false` | 0 | `unit` | Vitest 5.1.2 | 2 shell tests passed. |
| 14 | `npm --prefix apps/web run test:browser-mock` with `start:mock` at 127.0.0.1:4200 | 0 | `browser-mock` | Chrome, Playwright 1.65.1 | Visible `Mock data` and `API ready`; browser fetch `/api/v1/auth/csrf` returned 204 and `X-HRM-Data-Source: mock`. First script used a path without `/api/v1` and failed; corrected and repeated after clean install. |
| 15 | `npm --prefix evals run typecheck`; `npm --prefix evals run eval:static` | 0 / 0 | `static` | Node 24 | Harness typecheck and 98 static tests passed; harness files themselves were not changed. |
| 16 | `git ls-remote` for official `actions/checkout`, `actions/setup-node`, `actions/setup-java` v7/v7/v5 tags | 0 | `static` | GitHub | Pinned new/edited workflows to returned immutable SHAs; comments retain version aliases. Hosted CI remains owed until an authorized push. |
| 17 | `mvn -Dtest=SchemaIntegrationTest test` (local Maven, `/private/tmp/hrm-m2`) | 0 | `api-live` | Testcontainers PostgreSQL 19 | Full effective runtime privilege allow-list, role/schema/sequence checks and a failing `PUBLIC` negative control. Two focused runs reported by implementing agent; full gate repeated below. |
| 18 | `mvn -Dtest=HibernateSchemaValidationTest test` (local Maven, `/private/tmp/hrm-m2`) | 0 | `api-live` | Testcontainers PostgreSQL 19 | Mapped `department` entity validates against migrated schema on positive startup; dropping mapped `name` column in fresh test DB makes Hibernate startup fail with `Schema validation: missing column [name]`. First sandboxed attempt could not access Docker; escalated retry passed. |
| 19 | `mvn -f services/core-api/pom.xml verify` (local Maven, `/private/tmp/hrm-m2`) | 0 | `unit` + `api-live` | Java 25, Testcontainers PostgreSQL 19 | Final 24 current JUnit tests passed: full runtime grants, Hibernate validation positive/negative, scope/role and MVC/database fault HTTP probes, auth/session, commit seam, ArchUnit and adapter. First post-fix full run failed the ArchUnit access/shared cycle; moved advice into Access and reran successfully without weakening the rule. |
| 20 | `node src/test/contract/validate-responses.mjs target/live-auth-responses.json`; same command for `target/contract-spike-responses.json`; `node scripts/check-uuids.mjs` (from `services/core-api/`) | 0 / 0 / 0 | `contract` + `api-live` + `static` | Node 24 | Six live auth and four test-only adapter responses conform; optional-null negative control rejected. UUID scan now covers 85 seed/test literals. |
| 21 | `npm --prefix contracts run check` | 0 | `contract` | Node 24 | Final lint/bundle/generation/typecheck and 317 tests passed. First sandboxed attempt failed loopback bind `EPERM`; rerun with loopback access passed. |
| 22 | `npm --prefix evals run typecheck`; `npm --prefix evals run eval:static`; `npm --prefix apps/web run build` | 0 / 0 / 0 | `static` + `contract` | Node 24, Angular 22 | 98 harness static tests and live web production build passed after final code edits. |
| 23 | `mvn -Dtest=LockWaitIntegrationTest,LockWaitPropertiesTest test` (local Maven, `/private/tmp/hrm-m2`) | 0 | `unit` + `api-live` | Java 25, Testcontainers PostgreSQL 19 | Validated 2s setting accepts the approved value and rejects absent/zero/negative values; live runtime connections set `lock_timeout` before locking; 55P03 wait expiry and 40P01 deadlock probes passed. |
| 24 | `mvn -f services/core-api/pom.xml verify` (local Maven, `/private/tmp/hrm-m2`) | 0 | `unit` + `api-live` | Java 25, Testcontainers PostgreSQL 19 | After review fixes, 30 current tests passed. Includes login form-only and role-before-binding negatives, runtime-role forbidden SQL probes, lock wait/deadlock tests, Hibernate and ArchUnit. |
| 25 | `node scripts/check-uuids.mjs` from `services/core-api/`; `node services/core-api/src/test/contract/validate-responses.mjs services/core-api/target/live-auth-responses.json`; `git diff --check` | 0 / 0 / 0 | `static` + `contract` + `api-live` | Node 24 | 85 UUID literals; six live auth responses conform with optional-null negative control; no whitespace errors. |
| 26 | `mvn -Dtest=LockWaitIntegrationTest test` (local Maven, `/private/tmp/hrm-m2`) | 0 | `api-live` | Hikari pooled runtime connections, Testcontainers PostgreSQL 19 | The same 2s `SET LOCAL` helper runs on a pooled `hrm_runtime` connection before locking; `deadlock_timeout` is below it; 55P03 and 40P01 probes passed. This is a foundation probe, not a manual confirmation HTTP transaction. |
| 27 | `mvn -f services/core-api/pom.xml verify` (local Maven, `/private/tmp/hrm-m2`) | 0 | `unit` + `api-live` | Java 25, Testcontainers PostgreSQL 19 | After ARC-F1/C-F2 fixes and pooled-lock test, 33 current Surefire tests passed with 0 failures/errors. An older `AuthFlowIT` report is stale and excluded from this count. |
| 28 | `node src/test/contract/validate-responses.mjs target/live-auth-responses.json`; `node scripts/check-uuids.mjs`; `git diff --check`; `npm --prefix evals run eval:static` | 0 / 0 / 0 / 0 | `contract` + `api-live` + `static` | Node 24 | Six live auth responses conform, 85 UUID literals and negative control pass, no whitespace errors, 98 harness static tests pass. |
| 29 | `npm --prefix evals run typecheck`; `npm --prefix evals run eval:static`; `docker compose --profile demo config --quiet` | 0 / 0 / 0 | `static` | Node 24, Docker Desktop | Final harness and Compose checks after review suggestions and documentation drift fix; 98 static tests pass. |
| 30 | `npm --prefix contracts run check` | 0 after local-access retry | `contract` | Node 24 | Final contract lint/bundle/generation/typecheck and 317 tests pass. First sandboxed run failed `listen EPERM 127.0.0.1` (60 pass, 257 skipped); identical rerun with loopback access passed. |
| 31 | `npm --prefix apps/web run build`; `npm --prefix apps/web run build:mock`; `npm --prefix apps/web test -- --watch=false` | 0 / 0 / 0 | `contract` + `unit` | Angular 22.3.0, Vitest 5.1.2 | Live/mock bundles and two shell tests pass after final contract generation. |
| 32 | `npm --prefix contracts audit signatures` | 0 after network-access retry | `contract` | npm 11, Sigstore | 182 signatures and 71 attestations verified. First sandboxed repeat failed DNS `ENOTFOUND tuf-repo-cdn.sigstore.dev`; identical rerun with network access passed. |
| 33 | GitHub PR #7 initial `foundation` / `contract` / `harness-static` runs | core-api 0, web 1, contract 0, static 0 | hosted CI | GitHub Actions, Ubuntu, Java 25, Node 24 | `web` failed only in browser mock smoke: Playwright waited 30s for visible `Mock data`; builds, unit tests, Chromium install and all other jobs passed. Local Chrome smoke repeated successfully after adding failure diagnostics. The CI browser cause remains under investigation. |
| 34 | GitHub PR #7 diagnostic rerun; `CI=true npm --prefix apps/web run start:mock` + Chrome browser smoke locally | web 1; local smoke 0 after fix | hosted CI + `browser-mock` | Ubuntu CI, macOS Chrome with CI cache disabled | Browser console showed Angular NG0203 `_HttpClient` injection error from separate `contracts/node_modules` and `apps/web/node_modules` Angular copies. A TS path alias moved the error to `_HttpHandler` and was reverted. The app now copies generated artifacts into an ignored web build directory before builds/tests; sequential live/mock builds, unit tests and CI-like browser smoke pass locally. Hosted rerun owed. |
| 35 | GitHub PR #7 final code run: `foundation` core-api/web, `contract`, `harness-static` | 0 / 0 / 0 / 0 | hosted CI | GitHub Actions Ubuntu, Java 25, Node 24, Playwright Chromium | All four jobs passed on commit `9ea6774`. `web` includes the browser mock smoke; `core-api` includes Maven/Testcontainers and response validation. Runs: foundation 46471658189, contract 46471658293, harness 46471658207. A later evidence-only commit requires its own triggered CI checks. |

## Decision 8 and fault probe

- `openapi-generator-cli` 7.17.0 generated `interfaceOnly` sources from the real bundle but failed compilation with Boot 4/Jackson 3 because it imported Jackson 2 `com.fasterxml.jackson.databind.annotation.JsonDeserialize`. ADR-0004 verification records the failed criterion and hand-written-controller fallback. Test-only adapter and production auth captures both pass the response validator.
- `CommitFaultProbeTest`: normal commit persists; `AFTER_COMMIT` throws SQLSTATE 08006 after durability; direct `INSTEAD_OF_COMMIT` followed by failed rollback retains 08006 and 57P01 in the exception tree. On this stack, Spring `TransactionTemplate` with `DataSourceTransactionManager` did not call rollback after a commit exception; connection cleanup could still commit the row. This is a test-only JDBC transaction seam, not optimization behavior evidence. The Timefold write path owes its own `JpaTransactionManager` failed-commit/failed-rollback probe.

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| Production scheduling/optimization endpoint conformance and full workflow | Those endpoints are contract/mock only in slice 3 | manual workflow / Timefold |
| Hibernate mapping coverage for all future domain entities | Slice 3 validates the first mapped `department` entity and a missing-column negative control | implementing slices |
| Browser live workflow and measured Timefold run | Feature workflow not built | manual workflow / Timefold |
| Hosted GitHub CI status | Closed for the final code commit at #35; recheck any later commit to this PR | PR #7 |
| OAS breaking diff | 1.0.0 contract not on `main` | first post-1.0.0 contract change |
| Pool/commit failure logging and full SQLSTATE matrix | Targeted live HTTP MVC 400/404/405, SQL 500/503 and login/snapshot DB 500 now pass with closed Problem and log marker checks; later transaction paths do not yet exist | manual workflow / Timefold |
| ADR-0002 §Verification production writer lock/503 obligations (SPEC-01 AC-110/114/317/374) | Slice 3 has typed 2s config and pooled runtime 55P03/40P01 probes, but no production write transaction exists in the owner-approved slice 3 scope; no HTTP rollback/audit claim is made | first manual workflow write slice; reconcile ADR wording when that slice plans |
| Production JPA commit/rollback fault probe | Slice 3's fault seam uses `DataSourceTransactionManager`; it does not establish JPA exception-chain or post-commit behavior | Timefold write slice |

## AC status

| AC | Verdict | Mode | Evidence / remaining scope |
| --- | --- | --- | --- |
| AC-003 | partial | `api-live` | #3–5 schema and constraints; full shift domain validation owed to manual workflow. |
| AC-018 | partial | `api-live` | #19–20 four auth operations, CSRF/session/cookies, disabled user, closed errors and test-only scoped read/write denial over live HTTP; future production operations must reuse the guard and prove concealment. |
| AC-022 | partial | `browser-mock` + `api-live` | #6, #12–14 mock worker and shell label; live auth omits mock header. Workflow disclosure and later operations owed. |
| OPT-AC-07 | partial | `contract` + `api-live` + `browser-mock` | #5–14 generated client, four live auth responses, browser smoke; remaining operations, workflow and measured run owed. |
| SPEC-01 AC-453/454 | met for current seed/test tree and fresh demo DB | `static` + `api-live` | #4, #5, #8 scan seed/test literals and demo DB. Future client-supplied UUID 400 checks belong to implemented operations. |
| SPEC-01 AC-459–476 | partial | `api-live` | #5 fault seam and uncertainty characterized; optimization start/receipt semantics owed to Timefold. |

## Log

- 2026-11-30 intake/plan approved by owner; F66 SHA pinning separately approved.
- 2026-11-30 implementation: Angular/Spring/Compose/Flyway scaffold, auth foundation, mock browser, CI, ADR-0005 Proposed.
- 2026-11-30 checks: local gates above; known failed attempts and fixes recorded at the relevant rows.
- 2026-11-30 review: verifier V1–V5 met for scaffold; security, domain, architecture and correctness CRITICAL/WARNING findings closed after bounded delta rounds. Suggestions F3/F6 applied; F9 waits for the first production cross-context call. PR #7 hosted CI passed on the final code commit after the Angular runtime fix. Notion impact is a status update after merge; no product change request.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | security | WARNING | `AuthController` login | Query-only credentials accepted | closed; form-body-only negatives pass | 2 |
| F2 | security | WARNING | `SecurityConfig`, `ScopeGuard` | Wrong-role rejection occurred after MVC binding | closed; pre-binding 403 test passes | 2 |
| F3 | security | SUGGESTION | `.github/workflows/harness-static.yml` checkout | Disable persisted checkout credentials | applied after last review round; static check #28 | 1 |
| F4 | domain | WARNING | `SchemaIntegrationTest` runtime probes | Missing runtime-role forbidden SQL and lock probes | closed; PostgreSQL 19 probes pass | 2 |
| F5 | domain | WARNING | `LockWaitProperties`, `LockWaitIntegrationTest` | Missing typed 2s setting and live 55P03/40P01 probes | closed for slice 3 in round 3; production HTTP owed | 3 |
| F6 | domain | SUGGESTION | `CommitFaultProbeTest` | Label JDBC transaction manager; future JPA probe | applied in evidence and owed table | 1 |
| F7 | architecture | CRITICAL | `access.web`, `ArchitectureTest` | Web depended directly on persistence | closed; AccessService boundary and negative ArchUnit fixture, #27 | 2 |
| F8 | architecture | WARNING | `.github/workflows/foundation.yml` | Contract-only change skipped foundation CI | closed locally; `contracts/**` in both filters; hosted run owed | 2 |
| F9 | architecture | SUGGESTION | `ArchitectureTest` | Cross-context API-only rule when first call exists | deferred to first cross-context production call per ADR-0005 | 1 |
| F10 | correctness | WARNING | `.github/workflows/foundation.yml` | Same CI trigger gap as F8 | closed locally with F8 | 2 |
| F11 | correctness | WARNING | `AuthController` credential lookup | Non-DB exceptions mapped as DB failures | closed; uniform 401 live negative test, #27 | 2 |
| GAP-1 | security | GAP | future scheduling and optimization endpoints | Scope/concealment unimplemented and unread | owed to implementing slices | 1 |
| GAP-2 | domain | GAP | production write transaction | 503/rollback/audit/response unimplemented and unread | owed to manual workflow | 3 |
| GAP-3 | architecture | GAP | generated client artifacts and SQL columns | Not audited exhaustively by architecture reviewer | contract checks and domain tests run; deeper future operation review owed | 1 |
| GAP-4 | correctness | GAP | full migration to SPEC-01 column audit | Not audited exhaustively by correctness reviewer | schema tests and domain review cover foundation; future migrations reviewed in owner slices | 1 |
