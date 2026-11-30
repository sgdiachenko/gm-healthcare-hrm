# Agents

Claude Code agents are project-scoped Markdown definitions. Names follow the standard SDD roles. A folder with an agent's name holds only its evals (`<name>/evals/`); agent definitions stay as top-level `.md` files. The three specialist reviewer checklists are shared with Codex in `docs/harness/reviewers/`; Codex role entry points live in `.codex/agents/`.

| Agent | Harness stage | Role | Model · tools | Adapted from |
| --- | --- | --- | --- | --- |
| `researcher` | Agents | Read-only repo, vendor-docs and project-Notion research with evidence and clarification mode | sonnet · Read, Grep, Glob, Web, Notion read | GM Vocabulary `researcher` (Angular/NestJS) |
| `brainstorm` | Agents | Options and trade-offs before planning; ADR handoff | sonnet · read-only + web | GM Vocabulary / dev-digest `brainstorm` |
| `spec-creator` | SDD workflow | Refining specs under `specs/` that trace to approved v0.2 IDs; EARS; never rewrites the baseline | sonnet · Read, Write/Edit (specs only) | GM Vocabulary `spec-creator` |
| `implementation-planner` | Agents, SDD workflow | Slice plans in the `/hrm-delivery` template; execution-mode question; ADR tasks | sonnet · read-only | GM Vocabulary `implementation-planner`, sdd-engineering 2.1.0 |
| `implementer` | Agents | One step or work package in a worktree; Spring/PostgreSQL/Angular skill sets | sonnet · write + Bash, `isolation: worktree` | GM Vocabulary `implementer`, sdd-engineering guardrails |
| `test-writer` | Agents | Tests first or missing coverage; Testcontainers for DB claims | sonnet · write (tests only) + Bash, worktree | GM Vocabulary `test-writer` |
| `doc-writer` | Agents | ADRs, design docs, diagrams; verified claims | sonnet · write (docs only), main checkout | GM Vocabulary `doc-writer` |
| `plan-verifier` | Agents | Requirement-to-evidence matrix ranked by evidence mode; writes only its report | sonnet · Read, Grep, Glob, Write | dev-digest `plan-verifier` + HRM draft |
| `architecture-reviewer` | Agents | Layering, module boundaries, OpenAPI compatibility, Angular data flow | sonnet · read-only | HRM draft + GM Vocabulary `architecture-reviewer` |
| `security-reviewer` | Agents | Exploitable authorization, session, CSRF and data-boundary issues | sonnet · read-only | HRM draft + GM Vocabulary `security-reviewer` |
| `domain-transaction-reviewer` | Agents (HRM-specific) | Scheduling rules, Timefold, locking, migrations, concurrency tests | sonnet · read-only + Skill | HRM draft domain reviewer + API design section 11 |

## Orchestration

`/hrm-delivery` is the Claude Code entry point for the only orchestrator (the `run-plan` pattern). Phase-to-agent mapping is in `docs/harness/delivery.md`; triggers are in `docs/sdd-profile.md` Routing.

## Adding an agent

1. Check that no existing agent covers the role.
2. Create `.claude/agents/hrm-<role>.md` with `name`, `description` (when to use, when not), `model`, `tools` and `disallowedTools` that enforce the role (reviewers and verifiers never get Edit or Bash), and preloaded `skills`.
3. Add a row here and a routing row in `docs/sdd-profile.md`.
4. Verify in a **fresh** session (definitions load at session start) with one small real task; record the result in `INSIGHTS.md` if non-obvious.
