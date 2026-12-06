# GM Healthcare HRM

Build a demo-ready healthcare staff scheduling application for a fictional German network. Use synthetic records throughout. The project is independent portfolio work.

- Read [Kickoff](docs/kickoff.md) for the current milestone and the task-specific sources it names.
- Use the approved snapshots under `docs/product/v0.2.3/` (feature specification and business rules) and `docs/product/v0.2.2/` (product scope) for behavior. Keep stable FR, BR and AC IDs. Use [API design v0.2](docs/architecture/api-design-v0.2.md), especially section 11, for contract rationale; `contracts/openapi.yaml` is the executable contract (see `contracts/AGENTS.md`). Raise concrete conflicts between approved sources for a decision.
- Run every slice through the single [HRM delivery workflow](docs/harness/delivery.md): `/hrm-delivery` in Claude Code, `$hrm-delivery` in Codex. [The SDD profile](docs/sdd-profile.md) holds paths, checks, evidence modes, reviewer routing and guardrails; use the project reviewer roles. Do not use `sdd-engineering` or other repositories' planners and verifiers here. Reuse verified repository commands and record their actual results.
- For schema, Flyway, SQL, transactions or tests on real PostgreSQL, use the `hrm-postgres` skill. Never run `docker compose down -v` or remove the `hrm-pgdata` volume.
- Claude Code agents live in `.claude/agents/` (registry: its README), project skills in `.claude/skills/` (registry: its README); cross-client entry points and the stage map are in `docs/harness/harness-map.md`. Read the touched module's `INSIGHTS.md` before work (root `INSIGHTS.md` for harness and docs) and record verified findings with the `engineering-insights` skill. Run the `pr-self-review` skill before any PR.
- Design and validate the HRM harness before the shared foundation and manual shift coverage. Then deliver the approved minimal Timefold optimization. Copilot, Spring AI, Controlled Generative UI and A2UI are P1.
- Keep server-side scheduling and authorization authoritative. Preserve exact version/identity checks, explicit manager confirmation, transactional revalidation and audit. Mark mock evidence as mock.
- Plan with small, owned changes and named evidence. Use independent review for changes with material domain, contract, architecture or authorization risk. Report partial coverage and environmental blockers explicitly.
- Use Ukrainian for collaboration and English for repository documentation, code, and demo scripts. Preserve the approved business terminology.

## Modules

Each module adds a line here when it is created: `<module>/` — purpose — `<module>/AGENTS.md`. Module instructions load when you work in that folder; read the module's `INSIGHTS.md` before changing it.

- `contracts/` — OpenAPI 3.1 contract, generated Angular client and zod schemas, labelled mock and contract tests — `contracts/AGENTS.md`
- `apps/web/` — Angular SPA and labelled browser mock — `apps/web/AGENTS.md`
- `services/core-api/` — Spring Boot API, Flyway schema and PostgreSQL integration tests — `services/core-api/AGENTS.md`
