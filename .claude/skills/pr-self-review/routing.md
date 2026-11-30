# Routing — changed files → lanes → skills

| Lane | Globs | Skills | Also route to agent (via /hrm-delivery) |
| --- | --- | --- | --- |
| contract | `contracts/**` | `api-contract-governance`, `ddd-conventions` | `architecture-reviewer` |
| database | `services/core-api/src/main/resources/db/migration/**`, `compose.yaml`, `**/*Repository*.java`, `**/persistence/**` | `hrm-postgres` | `domain-transaction-reviewer` |
| backend | `services/core-api/**/*.java`, `services/core-api/**/application*.y*ml`, build files | `spring-backend-architecture`, `spring-boot-best-practices`, `ddd-conventions`, `security` | `domain-transaction-reviewer` (rules, writes, Timefold) |
| frontend | `apps/web/src/**` | `frontend-architecture`, `angular-developer`, `angular-testing`, `ddd-conventions`, `security` | `architecture-reviewer` |
| e2e | Playwright location (set at scaffold) | `angular-testing` | — |
| security | auth, session, CSRF, scope, error mapping, logging, AI tools (any lane) | `security` | `security-reviewer` |
| ci | `.github/**`, `.gitignore` | `security` (CI rules in [severity.md](severity.md#ci-invariants)) | `security-reviewer` when permissions, secrets, triggers or third-party actions change |
| dependencies | `build.gradle*`, `pom.xml`, `package.json`, lockfiles | `security` (supply chain) | — |
| specs and docs | `specs/**`, `docs/**`, `**/AGENTS.md`, `**/INSIGHTS.md` | `mermaid-diagram`, `ddd-conventions` (specs: `specs/guides/`) | `plan-verifier` (traceability) |
| harness | `.claude/**`, `.agents/**`, `.codex/**`, `docs/harness/**`, `AGENTS.md`, `CLAUDE.md` | `skill-creator` (frontmatter and trigger quality) | — |

## Skills with no lane

`hrm-delivery` (orchestrator), `pr-self-review` (this skill), `engineering-insights` (step 7), `workflow-retro` (after runs).

## Coverage invariant

`ls .claude/skills` must equal the skills named in the table plus the list above. A missing skill is a `SUGGESTION` with the row to add.
