# Plan: Claude Code and Codex harness parity

Slug: `2026-11-30-codex-harness-adaptation` · Type: design · Status: implemented; runtime validation gaps recorded (2026-11-30)
Baseline: `docs/product/v0.2/` · API design sections: not applicable; no product or contract behavior changes

## Scope

- In scope: harness discovery, delivery phases, reviewer roles, PR self-review entry point and static checks.
- Out of scope: all FR/BR/AC/OPT behavior and verdicts in `docs/plans/ac-map.md`.

## Decisions

- D1 Keep one substantive source for each workflow and reviewer checklist; Claude Code and Codex use thin native entry points. Owner approved the approach in chat on 2026-11-30.
- D2 Keep the existing `gate.sh` as the PR gate implementation. Codex may invoke it through its own hook and manually; CI retains static checks. Owner approved the approach in chat on 2026-11-30.
- ADR tasks: none; this changes harness wiring, not application architecture.

## Owned paths

- `docs/harness/`, `docs/sdd-profile.md`, `docs/kickoff.md`, `AGENTS.md` — shared workflow and routing references.
- `.claude/skills/hrm-delivery/`, `.claude/agents/`, `.claude/skills/pr-self-review/` — Claude entry points and registry references.
- `.agents/skills/`, `.codex/agents/`, `.codex/hooks.json` — Codex discovery and entry points.
- `evals/`, `.github/workflows/harness-static.yml` — static validation and CI path coverage.
- `docs/plans/2026-11-30-codex-harness-adaptation.*` — plan and actual evidence.

## Steps

### S1 — Shared delivery phases
- files: `docs/harness/delivery.md`, Claude delivery skill, shared routing/docs, plan and evidence.
- skills: `hrm-delivery`, `skill-creator`.
- covers: harness workflow only.
- done-when: Claude entry point and project instructions point to one phase definition; platform-specific invocations are identified.
- evidence: `static` — required eval commands and link review.

### S2 — Codex skill discovery
- files: `.agents/skills/`, skill registry/docs.
- skills: `skill-creator`.
- covers: harness skill discovery only.
- done-when: each project skill has one Codex discovery path without copying its instructions.
- evidence: `static` — required eval commands and symlink checks.

### S3 — Shared reviewer checklists and Codex roles
- files: `docs/harness/reviewers/`, three Claude reviewer entries, three Codex agent TOMLs, registries.
- skills: `hrm-delivery`, `skill-creator`.
- covers: architecture, security and domain-transaction review lanes.
- done-when: each lane has one substantive checklist and two native entry points; Codex role limitations are documented.
- evidence: `static` — required eval commands and role schema checks.

### S4 — PR gate in Codex
- files: `.codex/hooks.json`, PR skill/docs and harness references.
- skills: `pr-self-review`, `security`.
- covers: local PR self-review enforcement only.
- done-when: Codex hook points to the existing script; manual command and CI limits are documented; allow/block payloads are checked without opening a PR.
- evidence: `static` — required eval commands and script checks.

### S5 — Cross-client validation
- files: `evals/`, CI workflow if needed, harness map and evidence.
- skills: `skill-creator`, `pr-self-review`, `engineering-insights`.
- covers: cross-client harness wiring.
- done-when: static evals cover Codex artifacts and remain green; available fresh-session smoke checks and any gaps are recorded.
- evidence: `static` — required eval commands, typecheck and available smoke checks.

After **every** step, run `npm --prefix evals ci && npm --prefix evals run eval:static` and record both actual exit codes. Do not commit, push or open a PR without separate owner authorization.

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| Install eval dependencies | harness | `npm --prefix evals ci` | static | after every step |
| Static harness eval | harness | `npm --prefix evals run eval:static` | static | after every step |
| Typecheck eval runner | harness | `npm --prefix evals run typecheck` | static | final |

## Review routing

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| plan-verifier | yes | Confirm the approved plan maps to evidence and note partial Codex runtime checks. |
| domain-transaction-reviewer | n/a | No scheduling rules, schema or transactions change. |
| architecture-reviewer | yes | Check single-source workflow and reviewer interfaces. |
| security-reviewer | yes | Check PR gate behavior and hook trust/limitations. |
| /code-review | n/a | No application code slice; static tests and script behavior are checked directly. |

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| n/a | n/a | n/a | No product AC changes. |

## Documentation and Notion impact

- Technical docs: harness map, profile, registry and user-facing invocation instructions. Contract and ADR: n/a.
- Notion impact: none.

## Risks and open questions

- Codex custom agents inherit parent sandbox permissions; role instructions alone do not enforce read-only behavior.
- Codex hooks require project trust and hook-specific trust; local hooks are not a server-side merge gate.
- Existing model-backed evals use the Claude Agent SDK and cannot prove Codex behavior.
