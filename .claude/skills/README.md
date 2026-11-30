# Skills

Project skills for GM Healthcare HRM. Backend skills were rewritten for Java/Spring Boot/PostgreSQL; frontend skills target Angular. Claude Code discovers these folders directly; Codex discovers symbolic links to the same folders in `.agents/skills/`. The skill instructions and bundled resources have one copy.

| Skill | Harness stage | Status | Source |
| --- | --- | --- | --- |
| `hrm-delivery` | SDD workflow | adapted | dev-digest `run-plan`, sdd-engineering 2.1.0 `run-plan`, HRM draft |
| `engineering-insights` | Instructions & memory | adapted | engineering-paved-path 2.0.0, GM Vocabulary PR #4; research base and source statuses in `engineering-insights/references/research.md` |
| `ddd-conventions` | Skills | adapted | GM Vocabulary `ddd-conventions`; HRM glossary from approved business rules |
| `frontend-architecture` | Skills | adapted (Angular, TanStack Query) | engineering-paved-path 2.0.0 Angular version; dev-digest React/Next version |
| `spring-backend-architecture` | Skills | rewritten for Spring Boot | dev-digest `onion-architecture`, engineering-paved-path `nestjs-backend-architecture` |
| `spring-boot-best-practices` | Skills | rewritten for Spring Boot | engineering-paved-path `nestjs-best-practices`, dev-digest `fastify-best-practices`, `zod` (validation role) |
| `hrm-postgres` | Skills (HRM-specific) | new | API design sections 4 and 11; dev-digest `postgresql-table-design` (references/table-design.md); replaces `drizzle-orm-patterns` |
| `angular-developer` | Skills | vendored unchanged | official Angular skill (Google, MIT) via engineering-paved-path 2.0.0 |
| `angular-testing` | Skills | rewritten for Angular | dev-digest `react-testing-library` |
| `security` | Skills / Agents | adapted (Spring Security + Angular) | engineering-paved-path 2.0.0 `security`, dev-digest `security` |
| `api-contract-governance` | Skills | merged from four dev-digest API skills, adapted to OpenAPI contract-first | dev-digest `breaking-change`, `response-schema`, `deprecation-policy`, `semver-discipline` |
| `pr-self-review` | Skills | adapted; one shared gate script for Claude Code and Codex | dev-digest `pr-self-review` |
| `mermaid-diagram` | Agents | vendored unchanged | dev-digest |
| `workflow-retro` | SDD workflow, Parallel runs & retros | adapted; `assets/collect.mjs` reused | dev-digest |
| `skill-creator` | Evals & CI | vendored (Apache-2.0); one heading reworded in SKILL.md | Anthropic skill-creator via dev-digest |

## Not adopted or removed

| Source skill | Why | Replaced by |
| --- | --- | --- |
| `react-best-practices`, `next-best-practices` | React/Next.js; HRM uses Angular | `angular-developer`, `frontend-architecture` |
| `fastify-best-practices` | Fastify; HRM uses Spring Boot | `spring-boot-best-practices` |
| `drizzle-orm-patterns` | Drizzle ORM; HRM uses JPA + Flyway | `hrm-postgres`, `spring-boot-best-practices` |
| `zod` | TypeScript runtime validation; server validation is Bean Validation, client types are generated | `spring-boot-best-practices` |
| `nestjs-best-practices`, `nestjs-backend-architecture` | NestJS | Spring skills above |
| `typescript-expert` | Duplicated `angular-developer` for this codebase | `angular-developer` |
| `dependency-checker` | Nothing to analyze before build files exist; revisit after the scaffold | `security` (supply chain), plan review |
| `ears-requirements`, `ux-design-review` | Reference material for spec writing, not separate skills | EARS and the six clarification categories are embedded in `.claude/agents/spec-creator.md`; UX review checklist in `specs/guides/ux-design-review.md` |

## Conventions

Each skill has a `name` matching its folder and a `description` with positive and negative triggers. Adapted skills carry `metadata.adapted-from`. Measure a skill change with `skill-creator` and `evals/` before relying on it.
