# evals

Shared eval engine for the GM Healthcare HRM Claude Code harness. Each skill's or agent's suite (cases, fixtures, `*.eval.ts`) lives in its own folder: `.claude/skills/<name>/evals/`, `.claude/agents/<name>/evals/` (agents are single files, so the folder carries only evals). This package holds the runner, the workflow tier and the static tests. Covers **skills** (`.claude/skills/*`), **subagents** (`.claude/agents/*`) and **workflow** behavior (`CLAUDE.md` → `AGENTS.md`, project settings). Vitest + the Claude Agent SDK. By default sessions run on the Claude Code login (the API key is stripped from spawned processes); an OpenRouter runner is optional.

## Tiers

| Tier | What it measures | Files | Model calls |
| --- | --- | --- | --- |
| static | Harness wiring: frontmatter, read-only roles, preloaded skills, routing and registry coverage, settings, links, 29-row AC map | `src/harness-docs.test.ts`, `src/records/stats.test.ts` | none |
| skills | A skill's content in isolation (injected as system prompt, no tools) against seeded fixtures | `.claude/skills/<name>/evals/` | 1 session + 1 judge per case |
| agents | A subagent with its declared tools, from the repository root, against diff fixtures | `.claude/agents/<name>/evals/` | 1 session + 1 judge per case |
| workflow | Real on-disk harness: skill activation, subagent dispatch, files read | `evals/workflow/` | 1 session per case |

Quality cases are scored by a judge model against human-written practices, after a cheap grounding gate. Fixtures contain no hints about the seeded problems.

## Suites

| Suite | Seeded problems |
| --- | --- |
| `.claude/skills/spring-backend-architecture/evals` | Framework imports in domain code, controller using a repository and returning an entity, a second implementation of a hard rule in optimization apply; two decoy files |
| `.claude/skills/hrm-postgres/evals` | Edited applied migration, employee locked before shift, rules checked against pre-lock cache, external call inside the transaction; a correct forward migration as decoy |
| `.claude/agents/domain-transaction-reviewer/evals` | Weekly limit ignores Berlin week boundaries for overnight shifts; closed-interval overlap |
| `.claude/agents/security-reviewer/evals` | Candidate listing without department scope, cross-department detail leak, CSRF exemption |
| `evals/workflow/hrm-workflow` | `hrm-postgres` activation (positive and negative), reviewer dispatch, profile, business-rule and insights reads |

## Run

```sh
cd evals && npm ci
npm run eval:static                 # no model calls
npm run eval:skills                 # model-backed
npm run eval:agents
npm run eval:workflow
EVAL_CONFIG=baseline npm run eval:skills   # same cases without the artifact (lift baseline)
npm run eval:repeat -- .claude/skills/hrm-postgres/evals -n 2 --label candidate
npm run eval:scaffold               # which skills and agents still have no evals
```

Defaults: model under test `EVAL_MODEL` (`claude-haiku-5-5`), judge `EVAL_JUDGE_MODEL` (`claude-sonnet-5-5`), `EVAL_MAX_TURNS` 8. Results go to `evals/results/` (gitignored). OpenRouter: export `OPENROUTER_API_KEY`, then `npm run proxy:up`; never commit keys.

## Rules

- Expected findings are written by a person before the run; never edit expectations to get a pass.
- A synthetic pass rate is not production reliability. Repeat runs before comparing versions (`eval:repeat`, `eval:delta`).
- Workflow evals run with a read-only tool allow-list against the live repository.
- Adding a suite: `npm run eval:scaffold <skill>` or `--agent <name>`, write fixtures and `*.cases.ts`, run it, record the result in the slice evidence or `INSIGHTS.md` if non-obvious.

## CI

`scripts/ci-detect.mjs` maps changed files to suites; `scripts/ci-report.mjs` summarizes results. `.github/workflows/harness-static.yml` runs the static tier on every pull request. Model-backed tiers run locally until a provider secret and cost budget are approved.
