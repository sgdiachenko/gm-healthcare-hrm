# Evidence: KAN-2 AI-TRACE-01 — validate Claude Code on GitHub-hosted CI

Plan: `docs/plans/2026-12-16-ai-trace-ci-smoke.md` · Phase: close (stopped for owner review before merge)
Verify round: n/a (no approved FR/BR/AC row in scope) · Review round: 0/3 · Extra instructions: owner's brief of 2026-12-16 (KAN-2; do not touch PR #22; stop before merge)

## Environment

- Claude Code: 2.1.348 locally; the action installs 2.1.345 on the runner · OS: macOS (Darwin)
- Runtimes used: Node 24.15.0 (`evals`); no JDK, PostgreSQL or browser

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `gh api` tag `v1` of `anthropics/claude-code-action` → tag object `5c2a884…` → commit `bbf0250c9672175517039bce8e01e0ec1dfc7b23` (2026-12-12), `base-action/action.yml` read at that commit | 0 | static | — | The owner's SHA is the `v1` commit. Inputs used all exist: `claude_code_oauth_token`, `claude_args`, `prompt`; output `structured_output` needs `--json-schema`. `show_full_output` defaults to `false` |
| 2 | Upstream `base-action/src/parse-sdk-options.ts` at that commit, run with `tsx` on the workflow's `claude_args` | 0 | static | Node, `shell-quote` | Result: model, max turns 8, allowed tools `Read(./docs/**)`, `Glob(./docs/**)`, `Grep(./docs/**)`, 11 denied tools, `settingSources: ["user"]`, `tools`, strict MCP, empty MCP config and `json-schema` passed through |
| 3 | `claude -p` with the workflow's flags in a copy of `docs/` (unscoped `Read,Glob,Grep`) | 0 | manual | local login | Structured answer correct, 0 denials. Probe: `Read /etc/hosts` **succeeded** (finding; led to D6); `/proc/self/environ` refused; no write or shell tool offered; no file created |
| 4 | Same, tools scoped to `./docs/**` (probe) | 0 | manual | local login | `Read /etc/hosts` and `Grep /etc` refused (2 denials); `Read docs/README.md` allowed |
| 5 | Same, scoped tools, the real task, with and without `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` | 0 | manual | local login | `subtype: success`, 4–5 turns, 0 denials, `{"baseline_path":"docs/product/v0.2.4/","revision":"v0.2.4","directory_exists":true}`; the checker accepted it (exit 0) |
| 6 | `node evals/scripts/ai-trace-smoke-check.mjs` on a correct answer, a stale folder, an extra key, empty input | 0 / 1 / 1 / 1 | static | Node 24 | The three bad answers fail with the expected messages |
| 7 | `npm --prefix evals run typecheck` | 0 | static | Node 24.15.0 | After the `gray-matter` cast fix; the first run failed with TS2339 on `matter.engines` |
| 8 | `npm --prefix evals run eval:static` | 0 | static | Node 24.15.0 | 3 files, 148 tests passed (112 before this slice; 36 new in `ai-trace-smoke.test.ts`, after the review fixes; 146 before them) |
| 10 | `gh api` reads: rulesets, branch protection, environments, Actions variables and secrets, `actions/checkout` and `actions/setup-node` tags | 0 | static | — | Ruleset `main-protection` active: PR required (0 approvals), no force push or deletion, no bypass actor. Classic branch protection absent (404). Only environment `ai-trace` exists; its only protection is the `main` branch policy (no required reviewer). No Actions variables, no repository secrets. `checkout` SHA = tag `v7`; `setup-node` SHA = tag `v7.1.0` (comment says `# v7`, the repository's convention) |
| 11 | `claude -p`, scoped rules: `Grep` without path, symlink out of `docs/`, `..` patterns | 0 | manual | local login | Symlink read refused; parent directory refused; **Grep without path and a Read of a file in the checkout root succeeded** (scope covers outside the checkout only; see plan D6). `.git` deny rules added; the real task rerun: success, 0 denials, checker exit 0 |
| 9 | Mutation: remove the `main` guard, loosen the action pin to `@v1`, add `show_full_output: true`; run `eval:static` | 1 | static | Node 24 | 4 tests failed (pin, verified commit, transcript, trusted main); workflow restored byte-for-byte and `eval:static` returned to exit 0 |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| Workflow run on a GitHub-hosted runner | Not possible before merge: a dispatch workflow is runnable from the default branch, and environment `ai-trace` accepts `main` only. Run after merge: `gh workflow run ai-trace-smoke.yml --ref main -f environment=ai-trace`, then read the job log and summary | KAN-2 (owner) |
| `actionlint` / YAML schema lint | Not installed; `actionlint` was not on `PATH` and the profile lists no command. The YAML parsed through `js-yaml` in the static test | — |
| Notion update (pilot feature: result, action commit, run link) | After merge and the runner run | KAN-2 (owner) |

## AC status

No approved FR, BR or AC row is in scope; `docs/plans/ac-map.md` is unchanged. Acceptance is the owner's KAN-2 list:

| Requirement (owner's brief) | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| Manual `workflow_dispatch`, environment selector used at job level | met | static | `ai-trace-smoke.yml` `on:` and `jobs.smoke.environment`; static test |
| Trusted main only | met | static | job `if`; environment branch policy `main` (read with `gh api`); static test and mutation (#9) |
| Read-only GitHub permissions | met | static | `permissions: contents: read` at both levels; static test |
| Environment-scoped `CLAUDE_CODE_OAUTH_TOKEN`; no paid API fallback | met | static | single `secrets.` reference; no API key or provider input; static test |
| Third-party actions pinned by full SHA | met | static | all four `uses:` carry 40-hex SHAs |
| Read-only inspection; MCP, plugins and unnecessary tools off | met (local) / owed on runner | manual | #3–#5; parser run (#2) |
| No secrets or full transcript in public logs | met by design, owed on runner | static | no `show_full_output`, no artifact upload; action source hides output (R2 in plan) |
| Claude reads the profile, finds the baseline dynamically, checks the folder, returns path and revision, changes nothing | met (local) / owed on runner | manual | #5; clean-tree step in the workflow |
| Deterministic validation against the profile | met | unit | checker and 34 tests (#6, #8) |
| Runs on a GitHub-hosted runner | **not verified** | — | owed (see above) |

## Log

- 2026-12-16 plan written from the owner's brief; action reference and inputs verified upstream.
- 2026-12-16 checker, workflow, static guard written; local runs; unscoped `Read` finding; scoped to `./docs/**`.
- 2026-12-16 self-review: cleanup step now runs when the checker fails (`if: ${{ !cancelled() }}`); no commit, push or PR made.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | self-review (own) | WARNING | `.github/workflows/ai-trace-smoke.yml` | The unchanged-tree step would be skipped when the checker failed | fixed (step `if`) | 1 |
| F2 | self-review (own) | WARNING | `.github/workflows/ai-trace-smoke.yml` | Unscoped `Read` reached `/etc/hosts` in the local run | fixed (path-scoped rules, test #4) | 1 |
| F3 | self-review (own) | SUGGESTION | action internals | The action installs Claude Code with `curl … claude.ai/install.sh \| bash` at version 2.1.345 and runs `bun install --production`; both are outside this repository's control | open (accepted; named so a bump of the action is reviewed) | 1 |
| S1 | security-reviewer | WARNING | workflow `if`, plan D3 | The `if` was described as a lock; a branch copy of the file can omit it | fixed: wording corrected in the workflow and plan D3; the lock is the environment policy and the ruleset (check #10) | 1 |
| S2 | security-reviewer | WARNING | workflow, plan R2 | Transcript could leak through an `ACTIONS_STEP_DEBUG` setting not visible in the repository | partly verified: no repo variables or secrets (#10); organization level unknown; first-run log check owed, recorded in plan R2 | 1 |
| S3 | security-reviewer | WARNING | workflow, Grep/Glob scope | Grep without path, symlinks and `..` untested | probed (#11): outside-checkout reads refused, inside-checkout reads not limited to `docs/`; `.git` denied; claim in workflow comment and D6 corrected; residual risk accepted (public content, no token on disk) | 1 |
| S4 | security-reviewer | SUGGESTION | `ai-trace-smoke.test.ts` | Guard only an allow-list | fixed: negative assertions on permission flags, exact `with:` keys, exact `--tools`, `.git` denials | 1 |
| S5 | security-reviewer | SUGGESTION | CODEOWNERS absent | Guard and workflow can weaken together | open, owner decision (plan R4) | — |
| S6 | security-reviewer | SUGGESTION | checker output | Model text could render Markdown in the summary | fixed: link, image, code and HTML characters stripped; test added | 1 |
| S7 | security-reviewer | SUGGESTION | evidence | SHAs of checkout and setup-node not tied to tags | fixed: resolved (#10) | 1 |
| S8 | security-reviewer | SUGGESTION | action internals | Remote install script and `bun install` outside the pin | open (same as F3); `bun.lock` presence at the pinned commit not checked | — |
| G1 | security-reviewer | GAP | action source, GitHub settings, runner run | Reviewer relied on the main session for the action source and could not read settings; no runner run exists | open; the runner run is owed after merge | — |
