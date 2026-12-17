# SDD profile

Project profile for the GM Healthcare HRM harness. The [HRM delivery workflow](harness/delivery.md) and project reviewer roles read it instead of guessing paths, commands or routing. A missing check command is never guessed: record the check as `skipped (no command in profile)`.

## Orchestration

- One orchestrator: [HRM delivery workflow](harness/delivery.md), invoked as `/hrm-delivery` in Claude Code or `$hrm-delivery` in Codex. The main session plans, implements, runs checks and integrates.
- The approved snapshots under `docs/product/v0.2.4/` (feature specification, business rules and product scope) are the specification. Slices reference their FR, BR and AC IDs; they never create new requirement IDs or a parallel spec.
- Design frames and screenshots are not committed. Keep them as private canvas assets and list them in [design-frames.md](design-frames.md); images that `README.md` shows are public GitHub attachments, not files in Git.
- All role and skill instructions live in this repository. Claude Code discovers `.claude/agents/` and `.claude/skills/`; Codex discovers links to the same skills under `.agents/skills/` and project roles under `.codex/agents/`. Project Claude settings disable the `gm-ai-marketplace-angular-nestjs` plugins (`sdd-engineering`, `architecture-review`, `engineering-paved-path`, `research-tools`) so only the in-repo versions load there. Start HRM sessions without `--add-dir` to other repositories unless a task compares their harness.

## Paths

| What | Path |
| --- | --- |
| Approved baseline | `docs/product/v0.2.4/` (feature specification, business rules and product scope; business decision source: Notion CR-006). This row is the one place that defines the current baseline for agents, skills and templates; they refer to it and do not name a version folder. When a change request issues a new snapshot folder, change this row and the pointers listed in `evals/src/harness-docs.test.ts` (baseline pointers) together |
| Changes to approved requirements | `docs/product/change-requests.md` |
| Technical specs | `specs/` |
| Documentation index | `docs/README.md` |
| API design and decisions | `docs/architecture/api-design-v0.2.md` (section 11 first) |
| ADRs | `docs/adr/` (see its README) |
| Slice plans, evidence, verification | `docs/plans/` (see its README) |
| Acceptance map across slices | `docs/plans/ac-map.md` |
| Contract | `contracts/openapi.yaml` (module instructions: `contracts/AGENTS.md`) |
| Angular SPA | `apps/web/` |
| Spring Boot API | `services/core-api/` |
| Flyway migrations | `services/core-api/src/main/resources/db/migration/`; demo seed in `db/seed/` |
| Local PostgreSQL | `compose.yaml`, service `postgres`, named volume `hrm-pgdata`; `demo` profile has `hrm-demo-pgdata` |
| Claude Code CI smoke (KAN-2) | `.github/workflows/ai-trace-smoke.yml` (manual dispatch, `main` only, environment-scoped subscription token, read-only tools); deterministic checker `evals/scripts/ai-trace-smoke-check.mjs`; failure-only diagnostic `evals/scripts/ai-trace-smoke-diagnose.mjs`; static guard `evals/src/ai-trace-smoke.test.ts`; plan `docs/plans/2026-12-16-ai-trace-ci-smoke.md`. Not a product check: the runner run is manual and owed until the workflow is on `main` |
| Notion read probe (KAN-3, S2) | `.github/workflows/ai-trace-notion-probe.yml` (manual dispatch, `main` only, environment-scoped `NOTION_API_TOKEN`, no Claude token); `evals/scripts/ai-trace-notion-read.mjs` (page metadata and bot identity only; prints ids, status classes, a validated timestamp and an identity status); static guard `evals/src/ai-trace-notion-probe.test.ts`; plan `docs/plans/2026-12-17-ai-trace-notion-read.md` |
| Requirements verifier (KAN-3, S3; fixture mode only, no workflow yet) | `evals/scripts/ai-trace-normalize.mjs` (normalization v1, section fingerprint, open-question counter), `ai-trace-notion-content.mjs` (bounded content reader, separate from the metadata-only probe), `ai-trace-verify.mjs` (pure verdict rules, one result, summary and log renderers), `ai-trace-requirements.mjs` (run and CLI `--fixtures`, no live mode, no token); static guard and fixtures `evals/src/ai-trace-requirements.test.ts`; plan decision log in `docs/plans/2026-12-17-ai-trace-notion-read.md`; the hosted workflow `.github/workflows/ai-trace-requirements.yml` (manual dispatch, `main` only, environment `ai-trace`, only `NOTION_API_TOKEN`) runs `evals/scripts/ai-trace-requirements-live.mjs` (S4) |
| Automatic Verification Report (AI-TRACE-01) | `.github/workflows/ai-trace-pr-event.yml` (unprivileged signal, no permissions) starts `.github/workflows/ai-trace-report.yml` (`workflow_run`, default branch; job `verify` in environment `ai-trace` with the Reader token, job `publish` in environment `ai-trace-writer` with `NOTION_WRITER_TOKEN`); `evals/scripts/ai-trace-report.mjs` (pure: statuses, freshness, Notion block, marker), `ai-trace-github.mjs` (pull request read as data, GET only), `ai-trace-notion-write.mjs` (the only Notion writer, CR-006 only), entries `ai-trace-report-collect.mjs` and `ai-trace-report-publish.mjs`; static and fixture guard `evals/src/ai-trace-report.test.ts`. A pull request names its CR with the line `Verification-CR: CR-006`; evidence is current only for the SHA in its `Evidence revision:` line. Not `pull_request_target` (blocked by default in public repositories since 2026-12-02) |
| Browser acceptance | `apps/web/scripts/browser-mock-smoke.mjs`, `browser-mock-a11y.mjs`, `browser-mock-errors.mjs`, `browser-live-auth.mjs`, `coverage/{acceptance,volume,shell,confirm,mock,live,confirm-live}.mjs` |

## Stack versions

Pin after compatibility checks in the slice that introduces the tool; keep deferred UI and optimization dependencies at `TBD`.

- Java 25.0.5.1; Spring Boot 4.0.10 (managed Spring Security 7.0.9, Hibernate 7.2.25, Flyway 11.14.1, Testcontainers 2.0.5). The POM pins the Boot parent; its BOM pins transitive versions.
- PostgreSQL: `postgres:19.0-alpine3.23` for Compose and Testcontainers. Flyway 11.14.1 warns that 19 is newer than its verified 18; fresh normal/demo migrations and Testcontainers checks passed on 19.
- Timefold Solver Community Edition: TBD
- Node.js: 24 LTS (local and CI; `evals/package.json` engines)
- Angular 22.3.0, TypeScript 6.0.3, Tailwind 4.1.12, Angular Material/CDK 22.3.0 and TanStack Angular Query 5.108.4 (authentication slice); FullCalendar and Chart.js: TBD until their workflow slice.
- OpenAPI generator for the Angular client: orval 8.50.0 (Angular HttpClient functions + zod 4.6.7; ADR-0004, Proposed)
- Contract toolchain (`contracts/package.json`, exact pins): Redocly CLI 2.84.0, MSW 3.0.8, Ajv 8.20.0 with ajv-formats 3.0.1, TypeScript 6.0.3, vitest 5.1.2, `@angular/core` and `@angular/common` 22.3.0 with rxjs 7.8.2 for the client compile check only. Angular for `apps/web/` is pinned in slice 3.
- Playwright 1.65.1 for the mock, controlled-error and live browser scripts with Chromium; `@axe-core/playwright` 4.14.1 (axe-core 4.14.1) for the accessibility audit.

## Modules and checks

Commands become real only when they exist in the scaffold's build files or CI. Replace each `TBD` with the verified command and keep this table in step with CI.

| Module | Path | Full checks | Targeted checks |
| --- | --- | --- | --- |
| docs | `docs/` | static: links and IDs resolve (targeted `grep`); diff review | — |
| harness | `.claude/`, `.agents/`, `.codex/`, `AGENTS.md`, `evals/` | `npm --prefix evals ci` · `npm --prefix evals run typecheck` · `npm --prefix evals run eval:static` (no model calls) | `npx --prefix evals vitest run <suite path>` (model-backed; local) |
| contract | `contracts/` | `npm --prefix contracts ci` · `npm --prefix contracts audit signatures` · `npm --prefix contracts run check` (in order: `run lint` → `run bundle` → `run generate` → `run typecheck` → `npm --prefix contracts test`); mode `contract` (mock); `run check` starts with `fixtures:check`, and `run fixtures` rewrites the generated ICU examples and seed V005 | `npm --prefix contracts test -- <file>` (after `run bundle`, and `run generate` for `test/mock.test.ts`; tests read `dist/openapi.json`) |
| core-api | `services/core-api/` | `mvn -f services/core-api/pom.xml verify` (JUnit and Testcontainers PostgreSQL 19; mode `unit` / `api-live`); then from `services/core-api/`: `node src/test/contract/validate-responses.mjs target/<file>` for `live-auth-responses.json`, `contract-spike-responses.json`, `coverage-read-responses.json`, `confirm-write-responses.json`, `confirm-failure-responses.json` and `removal-responses.json` (requires `npm --prefix contracts ci` and `run bundle` first) | `mvn -f services/core-api/pom.xml -Dtest=SchemaIntegrationTest test` |
| database | `compose.yaml`, `services/core-api/src/main/resources/db/` | `docker compose config --quiet`; Flyway runs in core-api Testcontainers tests; from `services/core-api/`: `node scripts/check-uuids.mjs` | `docker compose --profile demo config --quiet` |
| web | `apps/web/` | `npm --prefix apps/web ci`; `npm --prefix apps/web run typecheck`; `npm --prefix apps/web run lint`; `npm --prefix apps/web run build`; `npm --prefix apps/web run build:mock`; `npm --prefix apps/web test -- --watch=false` | `npm --prefix apps/web run build` |
| e2e | `apps/web/scripts/` | With `npm --prefix apps/web run start:mock -- --host 127.0.0.1 --port 4200` running: `npm --prefix apps/web run test:browser-mock` and `npm --prefix apps/web run test:browser-mock-a11y` (axe WCAG 2.2 A/AA, focus order, emulated 200% zoom) and `test:browser-coverage-mock` (`browser-mock`). With `npm --prefix apps/web run start -- --host 127.0.0.1 --port 4201` running: `npm --prefix apps/web run test:browser-mock-errors` and `test:browser-coverage` (intercepted `browser-mock`; it also runs `scripts/coverage/remove.mjs`, the SPEC-06 removal criteria), and with the demo API on port 8080: `npm --prefix apps/web run test:browser-live` (`browser-live`). With the demo stack (`docker compose --profile demo up --build -d web-demo`): `npm --prefix apps/web run test:browser-coverage-live`, and `test:browser-live` with `HRM_LIVE_URL=http://127.0.0.1:4200` (`browser-live`; not in CI). `npm --prefix apps/web run test:browser-confirm-live` writes: run it against `HRM_WEB_PORT=4210 HRM_DEMO_PG_PORT=5443 docker compose -p <new name> --profile demo up --build -d web-demo` (`browser-live`; not in CI). `test:browser-remove-live` writes too and needs the same fresh stack plus an API whose clock is before the seeded night shift of 30 Nov 2026 (the seed holds only 30 Nov and 7 Dec, and BR-013 refuses a started shift): a throwaway compose override outside the repository runs the API image under libfaketime (`FAKETIME="@2026-11-29 09:00:00"`, `FAKETIME_DONT_FAKE_MONOTONIC=1`); no clock code in `src/main` (`browser-live`; not in CI). CI installs Chromium. | Same commands |

Maven: keep it outside `/private/tmp` (that folder is cleaned and `mvn` then exits 127), for example `~/tools/apache-maven-<version>` on `PATH`; download it from the Apache archive and check the SHA-512 first. (Retro 2026-12-06, R7.)

## Evidence modes

Each check and each AC verdict names its mode. Rank, weakest first:

| Mode | What it can establish |
| --- | --- |
| `static` | Document, schema or contract shape; lint and validation |
| `unit` | Pure domain rules (JUnit, Vitest) |
| `contract` | OpenAPI validity, examples, generated client compiles, mock conforms to the contract |
| `api-live` | Spring Boot on real PostgreSQL (Testcontainers or compose): persistence, transactions, concurrency, authorization, CSRF, Timefold execution |
| `browser-mock` | UI behavior against the contract-compatible mock only |
| `browser-live` | UI against the live API |
| `manual` | A recorded human walkthrough; never a substitute for an automated check that could run |

Claims about concurrency, replay, audit atomicity, authorization or Timefold need `api-live`. A lower mode records the AC as `partial` with the owed check named in `docs/plans/ac-map.md`.

## Routing

| Role | Trigger | Evidence expected |
| --- | --- | --- |
| `plan-verifier` | After every slice, before review | AC verdicts with evidence mode, unplanned changes, owed checks |
| `domain-transaction-reviewer` | Scheduling rules or eligibility; Timefold; any change in `db/migration/**`, the `postgres` service in `compose.yaml`, persistence/repository/`@Transactional`/locking code, SQL, or PostgreSQL tests; Data Model slices | Rule-by-rule correctness, lock order and re-read, invariants under locks, atomic audit/receipt, replay, migration safety, real concurrency in tests |
| `architecture-reviewer` | New or changed contract, generated client, Angular data flow, module boundary, significant dependency | Contract consistency, ownership, UI states, cache/reconciliation, targeted tests |
| `security-reviewer` | CI workflow permissions, secrets, triggers or third-party actions; session, CSRF, authorization, department/role scope, employee data exposure, confirmation/apply, future AI tool boundary | Scope checks, redaction, negative tests |
| Host code review: Claude `/code-review`; Codex `/review` or an independent reviewer when unavailable | Code slices, on the slice diff | Correctness bugs not covered by the specialist lanes; record a `GAP` and leave the slice open if no independent reviewer is available |

Supporting agents: `researcher` (facts), `brainstorm` (options), `spec-creator` (refining specs), `implementation-planner` (plans), `implementer` and `test-writer` (worktree writers), `doc-writer` (ADRs and docs, in the main checkout).

Mark lanes that do not apply as `n/a` with a reason. Reviewers inspect evidence; the main session runs checks. The specialist checklists are in `docs/harness/reviewers/` and are loaded by the corresponding Claude Code and Codex roles. Claude Code's `disallowedTools` restricts its reviewer tools; Codex roles inherit the parent sandbox and need a read-only parent session for sandbox-enforced read-only review.

## Skill lanes

| Change | Skills |
| --- | --- |
| Domain naming, contexts, hard rules | `ddd-conventions` |
| Backend structure | `spring-backend-architecture` |
| Backend code and tests | `spring-boot-best-practices` |
| Schema, Flyway, SQL, transactions, locking, PostgreSQL tests | `hrm-postgres` |
| Angular structure and state | `frontend-architecture` |
| Angular code | `angular-developer` (vendored official skill) |
| Frontend and browser tests | `angular-testing` |
| Security-relevant code | `security` |
| Contract changes | `api-contract-governance` |
| Specs | Technical specs only; EARS and six clarification categories inside `spec-creator`; `specs/guides/ux-design-review.md`; business changes via `docs/product/change-requests.md` |
| Diagrams | `mermaid-diagram` |
| Pre-PR | `pr-self-review` |
| Memory and retros | `engineering-insights`, `workflow-retro` |
| Harness authoring and evals | `skill-creator` |

Registry with sources and harness stages: `.claude/skills/README.md`, `.claude/agents/README.md`.

## Guardrails

- Never run `docker compose down -v`, `docker volume rm` or `docker volume prune` (also denied in `.claude/settings.json`); they destroy `hrm-pgdata`.
- Never edit an applied Flyway migration; add a new forward migration. Never apply migrations to the compose database by hand; Flyway applies them on startup or in tests.
- Use synthetic records only. Never read or commit `.env`.
- No commits, pushes or PRs unless the owner authorizes them for the task.
- ADRs stay `Proposed` until the owner accepts them.

## Working in parallel

Stabilize the contract, dependency manifests and scaffold before splitting work. One integration owner updates shared files and merges. Each work package gets source paths, owned paths, dependencies, a done condition and expected checks. Use separate Git worktrees for disjoint packages; give concurrent runtimes separate ports and databases (Testcontainers per test run). Rerun cross-module checks after integrating a wave. Worktree writers: `implementer`, `test-writer`; use them for parallel packages only after the foundation slice, when commands exist.

Pass reviewers the brief path, changed files and line ranges, not whole plans. Each fix carries a test that fails without it, or one line explaining why none is possible. Record module lessons in a module `INSIGHTS.md` once the module exists and there is a real finding.
