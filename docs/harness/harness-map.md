# Harness map — GM Healthcare HRM

How each stage of the AI engineering harness is implemented here. Status: **done** (exists in this repository), **adapted** (exists, rewritten for the HRM stack), **pending** (planned, with the condition that unblocks it), **not adopted** (reason given).

| Stage | Practice | HRM artifact | Status |
| --- | --- | --- | --- |
| Instructions | Real project, existing instructions, Claude Code version | `AGENTS.md` (canonical), `CLAUDE.md` imports it; Claude Code 2.1.332 checked | done |
| Instructions & memory | Explore codebase; `AGENTS.md` structure; justified do-not-touch | `AGENTS.md`, `docs/sdd-profile.md` Guardrails (applied migrations, `hrm-pgdata`, `.env`) | done; module `AGENTS.md` pending scaffold |
| Instructions & memory | `engineering-insights` skill and verification | `.claude/skills/engineering-insights/`, root `INSIGHTS.md` (seven sections, first verified entries) | done; module files created with the first module entry |
| Instructions & memory | One small feature through delivery phases | `docs/harness/delivery.md` with plan and evidence templates; Claude `/hrm-delivery` entry point | pending: first real foundation slice |
| Skills | `AGENTS.md` portability | Native `AGENTS.md` loading in both clients; skill symlinks are separate from instruction-file loading | done; fresh-session instruction discovery still owed |
| Skills | Codex project discovery | `.agents/skills/` links to the 15 canonical `.claude/skills/` folders | wired; fresh-session Codex activation owed |
| Skills | `frontend-architecture` | `.claude/skills/frontend-architecture/` (Angular, TanStack Query) | adapted |
| Skills | Backend architecture skill | `.claude/skills/spring-backend-architecture/` | adapted (Spring Boot modular monolith) |
| Skills | `pr-self-review` + gate | One gate script in `.claude/skills/pr-self-review/`; PreToolUse hooks in `.claude/settings.json` and `.codex/hooks.json`; manual `gate.sh check` | adapted; Codex hook trust and end-to-end interception owed |
| Skills | Architecture audit with skills | — | pending: needs application code |
| Skills | `/spec` entry point | `spec-creator` + `/hrm-delivery` Intake | done (no separate `/spec`) |
| Skills | Evidence-backed skill experiment | `EVAL_CONFIG=baseline` in `evals/` | pending: run baseline vs candidate with `eval:repeat` |
| Agents | researcher, planner, implementer, agent README | `researcher`, `implementation-planner`, `implementer`, `.claude/agents/README.md` | adapted |
| Agents | test-writer, architecture-reviewer, plan-verifier, doc-writer, security-reviewer, brainstorm | `test-writer`, `architecture-reviewer`, `plan-verifier`, `doc-writer`, `security-reviewer`, `brainstorm` (+ `domain-transaction-reviewer`) | adapted |
| Agents | Test agents; end-to-end handoff | Reviewers checked by evals (`domain-transaction-reviewer`, `security-reviewer`) and dispatch in workflow evals | partial: run all agents on the first real slice |
| Agents | Cross-client specialist reviews | `docs/harness/reviewers/` is the one checklist source; `.claude/agents/` and `.codex/agents/` contain native entry points | wired; fresh-session Codex role check owed |
| Tools & MCP | Measure MCP overhead; MCP only for a needed action | No project MCP. Notion MCP read tools allowed for `researcher` only. Separately, GitHub Actions call the Notion API directly (not MCP): a Reader token for requirement checks and, for AI-TRACE, a Writer token in its own environment that only publishes the Verification Report of enabled CRs (`docs/sdd-profile.md`) | done (decision); `/context` measurement owed |
| SDD workflow | `spec-creator` | `spec-creator`, `specs/README.md`, EARS and six clarification categories embedded in the agent, `specs/guides/ux-design-review.md` | adapted (approved IDs preserved) |
| SDD workflow | `implementation-planner` | `implementation-planner` | adapted |
| SDD workflow | `workflow-retro` + ledger | `.claude/skills/workflow-retro/`, `docs/retros/ledger.md` | adapted |
| SDD workflow | Plan and run approved workflow | `docs/harness/delivery.md`; Claude `/hrm-delivery`, Codex `$hrm-delivery` | adapted; Codex discovery pending validation |
| Evals & CI | Skill Creator evals, eval runner, activation/dispatch evals | `skill-creator` vendored; `evals/` runner with HRM suites (skills, agents, workflow, static) | adapted; model-backed tiers run locally |
| Evals & CI | Evals in GitHub Actions | `.github/workflows/harness-static.yml` (static tier on PRs) | partial: model-backed tiers in CI need an approved provider secret and budget |
| Evals & CI | Hook for `engineering-insights` | — | not adopted yet: manual capture first, as recommended practice |
| Parallel runs & retros | Two parallel features, bounded multi-agent run, retro | Worktree agents and limits in `/hrm-delivery` | pending: after the foundation slice |
| Parallel runs & retros | Memory curation, observability | `engineering-insights` maintenance rules; `workflow-retro` metrics | partial |
| Distribution | Plugin marketplace, release, team handoff | Consumer side: HRM keeps its harness in-repo and records which marketplace versions it was adapted from | not adopted for this repository: the marketplace lives in `gm-ai-marketplace*`; HRM-specific Spring skills are candidates for a future plugin |

## Verification · 2026-11-28

| Check | Result |
| --- | --- |
| Frontmatter: `name` matches file or folder for 11 agents and 15 skills | pass |
| Reviewers, verifier, planner, researcher, brainstorm have no Edit/Bash (`disallowedTools`) | pass |
| Every skill preloaded by an agent exists in `.claude/skills/` | pass |
| Routing coverage invariant (`pr-self-review/routing.md`) and registry coverage (both READMEs) | pass |
| No NestJS, MongoDB, Fastify, pnpm or DevDigest-path references outside vendored skills and provenance notes | pass |
| `claude plugin list` in HRM: four angular-nestjs plugins disabled at user scope | pass |
| `jq` validates `.claude/settings.json`; `gate.sh hook` allows `ls` | pass |
| `gate.sh` blocks `gh pr create` without a report | not yet: fails open until the first commit (recorded in `INSIGHTS.md`) |
| Fresh-session discovery: workflow evals start new SDK sessions with project settings; `hrm-postgres` activates, `domain-transaction-reviewer` dispatches | pass (6/6) |
| `evals/`: typecheck, static tier (109 tests), model-backed suites | pass; per-suite results and the runner fix in `INSIGHTS.md` |
| Interactive `/agents`, `/memory`, `/hrm-delivery`, `/pr-self-review` in a new terminal session | owed to owner |

## Verification · 2026-11-30 Codex adaptation

| Check | Result |
| --- | --- |
| Five implementation steps and review fixes: `npm --prefix evals ci && npm --prefix evals run eval:static` after each | pass, both exit codes 0 per step; final static tier 96 tests |
| Codex fresh-session root/nested instructions, skill link and role file discovery | pass (read-only CLI smoke) |
| Codex fresh-session `architecture-reviewer` delegation | pass after one transient thread-store retry; reported canonical skill list and first skill |
| Shared PR gate: harmless allow, deny and override payloads | pass; no PR command executed |
| Claude Code fresh-session skill/agent execution | blocked: CLI reports `Not logged in`; model-backed evals not run |
| Codex hook trust/interception and GitHub Actions run | owed before the first PR; static config and script behavior checked only |
