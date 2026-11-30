# Evidence: Claude Code and Codex harness parity

Plan: `docs/plans/2026-11-30-codex-harness-adaptation.md` · Phase: close
Verify round: 2/2 · Review round: 2/3 · Extra instructions: none

## Environment

- Branch: `chore/codex-harness-adaptation` from `6674527`.
- Runtimes used: Node.js for static evals; no application runtime or PostgreSQL.

## Checks run

| Step | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| S1 | `npm --prefix evals ci` | 0 | static | Node.js | First command of required `&&` chain; installed 98 packages. |
| S1 | `npm --prefix evals run eval:static` | 0 | static | Node.js | 2 files, 89 tests passed. |
| S2 | `npm --prefix evals ci` | 0 | static | Node.js | First command of required `&&` chain; installed 98 packages. |
| S2 | `npm --prefix evals run eval:static` | 0 | static | Node.js | 2 files, 89 tests passed. |
| S3 | `npm --prefix evals ci` | 0 | static | Node.js | First command of required `&&` chain; installed 98 packages. |
| S3 | `npm --prefix evals run eval:static` | 0 | static | Node.js | 2 files, 89 tests passed. |
| S4 | `python3 -m json.tool .codex/hooks.json` | 0 | static | Python 3 | Codex hook JSON parses. |
| S4 | `bash .claude/skills/pr-self-review/assets/gate.sh hook` with `ls` and `gh pr create --fill` payloads | 0 each | static | Bash, jq | `ls` allowed; PR creation denied without a report. No PR command executed. |
| S4 | `npm --prefix evals ci` | 0 | static | Node.js | First command of required `&&` chain; installed 98 packages. |
| S4 | `npm --prefix evals run eval:static` | 0 | static | Node.js | 2 files, 89 tests passed. |
| S5 | `npm --prefix evals ci` | 0 | static | Node.js | First command of required `&&` chain; installed 98 packages. |
| S5 | `npm --prefix evals run eval:static` | 0 | static | Node.js | 2 files, 95 tests passed. |
| S5 | `npm --prefix evals run typecheck` | 0 | static | Node.js | TypeScript runner typechecked. |
| S6 review fixes | `bash -n .claude/skills/pr-self-review/assets/gate.sh` | 2 then 0 | static | Bash | A first draft had a shell pattern syntax error; corrected before the required command chain. |
| S6 review fixes | `gate.sh hook` with five harmless JSON payloads | 0 each | static | Bash, jq, Python 3 | Argument-text and later-command override denied; leading assignment and `env` assignment allowed with accurate no-report message; `ls` allowed. No PR command executed. |
| S6 review fixes | `npm --prefix evals ci` | 0, 0 | static | Node.js | Required chain run after fixes and repeated after registry wording correction. |
| S6 review fixes | `npm --prefix evals run eval:static` | 0, 0 | static | Node.js | 2 files, 96 tests passed in each run. |
| S6 review fixes | `npm --prefix evals run typecheck` | 0 | static | Node.js | TypeScript runner typechecked. |
| S6 review fixes | `git diff --check` | 0 | static | Git | Tracked diff has no whitespace errors. |
| S7 close | `npm --prefix evals ci` | 0 | static | Node.js | Required command chain after evidence, report and registry alignment. |
| S7 close | `npm --prefix evals run eval:static` | 0 | static | Node.js | 2 files, 96 tests passed. |
| S8 self-review record | `npm --prefix evals ci` | 0 | static | Node.js | Required command chain after recording the self-review. |
| S8 self-review record | `npm --prefix evals run eval:static` | 0 | static | Node.js | 2 files, 96 tests passed. |
| S8 self-review record | `bash .claude/skills/pr-self-review/assets/gate.sh check` | 0 | local gate | Bash, jq | Self-review report matches final working tree and has no CRITICAL findings. |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| Fresh Codex instruction and role discovery | Codex CLI read-only fresh session exited 0 and listed root and nested `AGENTS.md`, the delivery skill link and Codex role TOML. A second fresh session delegated to `architecture-reviewer`; the first spawn hit a transient thread-store error, then retry succeeded and returned the canonical skill-list path and first skill. Neither run verified hook interception. | first code slice for end-to-end hook and review |
| Fresh Claude Code invocation | `claude --print` exited 1: `Not logged in · Please run /login`. No Claude skill or agent execution could be observed. | owner environment after login |
| Codex hook trust and interception | Static config and direct script payloads checked; a real Codex PreToolUse interception of a PR command was not exercised because no PR operation is authorized. | before first PR |
| Model-backed evals | Existing runner uses Claude Agent SDK; Claude CLI is not logged in. | after Claude login |
| GitHub Actions run and branch protection | No PR was opened, so no server-side run or protection result exists. CI checks only static wiring and cannot prove a local self-review report. | first PR |

## AC status

No product acceptance criteria change in this harness slice.

## Log

- 2026-11-30: Owner approved the adaptation plan in chat; separate local branch created. No commit, push or PR authorized.
- 2026-11-30 S1: Moved delivery phase rules to `docs/harness/delivery.md`; Claude entry point and project instructions now reference it. Required command chain exited 0.
- 2026-11-30 S2: Added 15 Codex skill symlinks to the canonical Claude skill folders. Sandbox blocked the first `.agents/` write; the scoped escalation succeeded. Required command chain exited 0.
- 2026-11-30 S3: Moved three reviewer bodies to `docs/harness/reviewers/` and added Claude/Codex entry points. Sandbox blocked the first `.codex/` write; the scoped escalation succeeded. Codex reviewers keep shell access for targeted file reads; their no-edit rule is advisory unless the parent session uses read-only permissions. Required command chain exited 0.
- 2026-11-30 S4: Added Codex PreToolUse configuration for the existing `gate.sh`, updated manual entry point and CI limitation. Direct payload checks confirmed allow/deny output. Required command chain exited 0.
- 2026-11-30 S5: Added cross-client static assertions and CI path triggers; required command chain exited 0 (95 tests). Typecheck exited 0. Codex fresh-session file discovery and read-only reviewer delegation succeeded; Claude CLI smoke failed because it is not logged in.
- 2026-11-30 Phase 4/5: Plan verification found S1–S4 structurally met and S5 evidence incomplete at its snapshot. Architecture and security reviews found five WARNINGs and runtime gaps; original hand-backs are in `.reports.md`.
- 2026-11-30 S6: Fixed five review findings: reviewer skill loading, Codex code-review fallback, override parsing and audit message, CI self-trigger. Corrected the skill registry's stale `gate.sh unchanged` claim. Required command chain exited 0 twice (96 tests). Delta reviews closed all five findings with no new findings.
- 2026-11-30 S7: Saved S5/S6 evidence and reviewer hand-backs; required command chain exited 0 (96 tests). Plan-verifier round 2 marked S1–S6 met for the planned static scope, with runtime gaps retained. Aligned PR report instructions with the missing-report override behavior.
- 2026-11-30 S8: Ran the `pr-self-review` skill on the open diff. Local report verdict `approve`, no open findings; the five independent-review warnings are closed. The gate check passed before this evidence update; fingerprint will be refreshed after the final required command chain. No PR action was taken.
- 2026-11-30 Close: No product AC changed; no Notion update is needed until a future PR. No commit, push or PR performed.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | architecture | WARNING | `docs/harness/reviewers/architecture.md:3` | Codex reviewer skill loading was implicit. | closed in S6; shared checklist loads Claude frontmatter skill list | 1–2 |
| F2 | architecture | WARNING | `docs/harness/delivery.md:31` | Codex code-review lane had no independent fallback. | closed in S6; fallback and GAP rule added | 1–2 |
| F3 | security | WARNING | `.claude/skills/pr-self-review/assets/gate.sh:135` | Override text in a command argument bypassed the gate. | closed in S6; harmless payload denied | 1–2 |
| F4 | security | WARNING | `.claude/skills/pr-self-review/assets/gate.sh:181` | Missing report was silently treated as a recorded override. | closed in S6; hook states no report was updated | 1–2 |
| F5 | security | WARNING | `.github/workflows/harness-static.yml:4` | CI path filter omitted its own workflow. | closed in S6; path and static assertion added | 1–2 |
| GAP1 | architecture | GAP | Codex runtime | Fresh reviewer was delegated, but full specialist review and `/review` fallback on a code slice were not exercised. | owed to first code slice | 2 |
| GAP2 | security | GAP | Codex runtime | Hook trust and interception were not exercised in a live PR flow. | owed before first PR | 2 |
| GAP3 | verification | GAP | Claude runtime | CLI is not logged in; model-backed evals and Claude role activation were not run. | owed after login | 1 |
