# GM Healthcare HRM · Claude Code handoff

GM Healthcare HRM is an independent Angular portfolio project for healthcare staff scheduling with synthetic data. This handoff captures the approved v0.2 requirements and the sources for designing a new HRM-specific Spec-Driven Development workflow in Claude Code.

## Start a session

Open the GM Healthcare HRM project directory in Claude Code in Plan Mode, without extra directories:

```sh
claude --permission-mode plan
```

Then run `/hrm-delivery <slice>` to plan, implement, verify and review one slice. `CLAUDE.md` imports `AGENTS.md`. The harness consists of:

| Piece | Path | Role |
| --- | --- | --- |
| Orchestrator | `.claude/skills/hrm-delivery/` | Phases, gates, plan and evidence templates |
| Agents (11) | `.claude/agents/` | Research, options, specs, planning, implementation, tests, docs, verification, three reviewers ([registry](.claude/agents/README.md)) |
| Skills (15) | `.claude/skills/` | Spring Boot, PostgreSQL, Angular, security, API contract governance, delivery, memory, retros ([registry](.claude/skills/README.md)) |
| Profile | `docs/sdd-profile.md` | Paths, checks, evidence modes, routing, skill lanes, guardrails |
| Project settings | `.claude/settings.json` | Disables marketplace plugins so only in-repo versions load; PR self-review gate hook; denies volume-destroying Docker commands |
| Evals | `evals/` | Static harness checks plus model-backed skill, agent and workflow evals ([README](evals/README.md)) |
| Harness map | `docs/harness/harness-map.md` | Which harness stage each artifact implements, and what is pending |

To compare other repositories' harnesses again, add them with `--add-dir` for that session only; their agents load alongside the HRM agents.

## Project materials

Full documentation index: [docs/README.md](docs/README.md).

| Need | Start here |
| --- | --- |
| Current milestone and first-session brief | [Kickoff](docs/kickoff.md) |
| Approved scope, scheduling rules and acceptance | [Product scope](docs/product/v0.2/product-scope-v0.2.md) · [Business rules](docs/product/v0.2/business-rules-v0.2.md) · [Feature specification](docs/product/v0.2/feature-specification-v0.2.md) |
| Approved HTTP design and unresolved foundation work | [API design](docs/architecture/api-design-v0.2.md), especially section 11 |
| Target architecture, delivery order and P1 direction | [Architecture overview](docs/architecture/overview.md) |
| Paths, checks and reviewer routing | [SDD profile](docs/sdd-profile.md) |

The snapshots preserve the approved v0.2 requirements, rule IDs and acceptance criteria with their Notion provenance. The kickoff gives the delivery order and task-specific reading paths. Use the Notion index for visuals, full discovery research and later workstreams. The data model, executable OpenAPI, application scaffold and runtime checks are upcoming work.
