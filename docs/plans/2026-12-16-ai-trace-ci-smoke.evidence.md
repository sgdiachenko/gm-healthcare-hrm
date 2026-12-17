# Evidence: KAN-2 AI-TRACE-01 — validate Claude Code on GitHub-hosted CI

Plan: `docs/plans/2026-12-16-ai-trace-ci-smoke.md` · Phase: follow-up 1 close (stopped for owner review before merge)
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
| 12 | `gh run view 49881687617 --log` (full job log, saved locally) | 0 | static | — | Environment `ai-trace`, `main` `dd1913f`; the Claude step: install of 2.1.345 and SDK 0.3.337 fine; init at +0.35 s, `result` 21 ms later: `subtype success`, `is_error true`, `duration_ms 26`, `num_turns 1`, cost 0, `modelUsage {}`, 0 denials; then "--json-schema was provided but Claude did not return structured_output". Repo-unchanged step passed |
| 13 | Upstream `base-action/src/{run-claude-sdk,index,execution-file,validate-env,parse-sdk-options}.ts` at `bbf0250c` | 0 | static | — | `is_error:true` → conclusion failure; with a schema the structured-output error is raised after any failed result; the sanitized summary omits `result` and `api_error_status`; `execution_file` is published on the throw path (`setExecutionFileOutputIfPresent`); the action passes `process.env` to the CLI minus the OIDC variables and rejects an empty token itself |
| 14 | `npm pack @anthropic-ai/claude-agent-sdk@0.3.337`, read `sdk.d.ts` | 0 | static | — | Result message has `api_error_status` (number or null), `terminal_reason` (19 fixed values), `result` (free text), `modelUsage`: basis for the allowlists |
| 15 | CLI 2.1.345 (isolated `npm install`) and SDK 0.3.337 `query()`, workflow flags, **fake** token `sk-ant-oat01-FAKE…` (also with every empty variable the action sets) | 0 | manual | local | `success`/`is_error`/1 turn/cost 0/`modelUsage {}`, **`api_error_status` 401, about 2.1 s**, "Failed to authenticate… invalid". Same fingerprint as the failed run, but not the same duration |
| 16 | Same, no credential (empty or whitespace token, clean config dir) | 0 | manual | local | **8–27 ms**, `api_error_status` none, "Not logged in · Please run /login": matches the failed run's 26 ms. Trailing newline, quotes and an API-key-style value reach the network instead (about 2 s) |
| 17 | Same, real subscription login, workflow flags, with and without `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` | 0 | manual | local login | Both succeed with cost above 0 and `claude-haiku-5-5` in `modelUsage`: flags, schema, model and the env var are not the cause |
| 18 | `npm --prefix evals run typecheck` and `eval:static` after the diagnostic | 0 | static | Node 24.15.0 | 3 files, 177 tests passed (148 before; 29 new: diagnostic step 4, script 25 incl. CLI runs and canary leak test) |
| 19 | Mutation: diagnostic `if: always()`; script prints the free-text result; path check removed | 1 | static | Node 24 | 2, 3 and 4 tests failed respectively; files restored byte-for-byte; `eval:static` back to 177 passed |
| 20 | `npm --prefix evals run typecheck` and `eval:static` after owner-approved S1/S3/S4 (PR #24 round 2) | 0 | static | Node 24 | 3 files, 186 tests passed (177 before; 9 new: missing and empty `execution_file`, oversized sparse file, directory and FIFO, unwritable summary, descriptor-based read, 4 capability-surface tests) |
| 21 | Mutation (after security review round 2 also: `process["env"]`, `getBuiltinModule`, `export * from`, no `O_NOFOLLOW` guard, close not in `finally`, each 1-2 failures): `if` back to the output condition; `if: always()`; no `O_NOFOLLOW`; no `closeSync`; no size check; summary write may throw; network import; `child_process` import; dynamic `import()`; whole `process.env`; `fetch`; extra `node:fs` name; ENOENT not mapped to `missing` | 1 | static | Node 24 | 13 mutations, each failed 1-2 tests (first attempt at the summary mutation was a syntax error, 29 failures, and was redone as a rethrowing catch: 1 failure); files restored from backups, `eval:static` back to 186 passed |
| 22 | Hosted run `https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50026217475` (manual dispatch on `main`, merge commit `8d238c7`): job result, step conclusions, artifacts count, full log scan | 0 | manual (runner) | GitHub-hosted ubuntu runner, Claude Code 2.1.345, SDK 0.3.337, `claude-haiku-5-5` | Job success; Claude step `is_error: false`, 3503 ms, 4 turns, $0.00297427, 0 permission denials; checker passed with `docs/product/v0.2.4/`, `v0.2.4`, `directory_exists: true`; clean-tree check passed; diagnostic skipped; artifacts 0. Log scan: 0 matches for `sk-ant`, `oat01` and other token patterns; no assistant or tool-result text; token inputs shown as `***`; `show_full_output: false`; no debug markers; `execution_file` path printed (a runner path, not content). Owner cross-checked through a GitHub connector |
| 23 | H11 maintenance: Atlassian MCP v1 → v2. `claude mcp list` / `get` (server `atlassian`, local scope, http, no headers, URL `/v1/mcp`); official upgrade guide read; backup of `~/.claude.json` (mode 600); `claude mcp remove atlassian -s local` and `claude mcp add-json atlassian '{"type":"http","url":"https://mcp.atlassian.com/v2/mcp"}' -s local`; status `Needs authentication`; owner re-authorized with `/mcp`; status `Connected` on `/v2/mcp`; read-only `getJiraIssue` for KAN-1 (To Do), KAN-2 (Done, category In Progress), KAN-3 (To Do) | 0 | manual | Claude Code 2.1.349, Atlassian MCP v2 | All three issues read; the deprecation warning is no longer in the server instructions; no credential printed; other MCP servers, the Jira workflow and PR #22 untouched; no separate PR (local configuration only) |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| Second workflow run on a GitHub-hosted runner | Done 2026-12-17: run 50026217475 passed (#22) | — |
| `actionlint` / YAML schema lint | Not installed; `actionlint` was not on `PATH` and the profile lists no command. The YAML parsed through `js-yaml` in the static test | — |
| Notion update (pilot feature: result, action commit, run link) | Done 2026-12-17 (AI-TRACE-01 playbook entry and pilot feature card) | KAN-2 |
| Diagnostic step on a runner | Skipped in the passing run; `reason=missing`, symlink, oversized file and unwritable summary are covered by tests only (#20, #21) | next failing run, if any |

## AC status

No approved FR, BR or AC row is in scope; `docs/plans/ac-map.md` is unchanged. Acceptance is the owner's KAN-2 list:

| Requirement (owner's brief) | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| Manual `workflow_dispatch`, environment selector used at job level | met | static | `ai-trace-smoke.yml` `on:` and `jobs.smoke.environment`; static test |
| Trusted main only | met | static | job `if`; environment branch policy `main` (read with `gh api`); static test and mutation (#9) |
| Read-only GitHub permissions | met | static | `permissions: contents: read` at both levels; static test |
| Environment-scoped `CLAUDE_CODE_OAUTH_TOKEN`; no paid API fallback | met | static | single `secrets.` reference; no API key or provider input; static test |
| Third-party actions pinned by full SHA | met | static | all four `uses:` carry 40-hex SHAs |
| Read-only inspection; MCP, plugins and unnecessary tools off | met | manual | #3–#5; parser run (#2); runner run #22 (0 permission denials, no MCP, tools Read/Glob/Grep) |
| No secrets or full transcript in public logs | met (both runs' logs read in full: only the sanitized summary, #12, #22) | static | no `show_full_output`, no artifact upload; diagnostic prints allowlisted values only (#18, #19); org-level step debugging not visible (plan R2) |
| (follow-up) Failure-only diagnostic from `execution_file`, safe metadata only | met | unit + mutation | #18-#21; no upload, no `show_full_output`, no secret in the step |
| Claude reads the profile, finds the baseline dynamically, checks the folder, returns path and revision, changes nothing | met | manual | #5 (local); #22 (runner: `docs/product/v0.2.4/`, `v0.2.4`, folder exists, clean tree) |
| Deterministic validation against the profile | met | unit | checker and 34 tests (#6, #8) |
| Runs on a GitHub-hosted runner | met (second run); first run failed | manual | run 50026217475 passed (#22). Run 49881687617 failed with no usable credential (inferred from the signature, #12–#17); the secret was probably re-created in between (not recorded here), so the first failure's root cause is **not confirmed** (plan R5, H6) |
| Failed or missing credential is reported without leaking values | met | manual + unit | first run: sanitized summary only (#12); diagnostic classes and canary tests (#18–#21); diagnostic not yet exercised on a runner |

## Log

- 2026-12-16 plan written from the owner's brief; action reference and inputs verified upstream.
- 2026-12-16 checker, workflow, static guard written; local runs; unscoped `Read` finding; scoped to `./docs/**`.
- 2026-12-16 self-review: cleanup step now runs when the checker fails (`if: ${{ !cancelled() }}`); no commit, push or PR made.
- 2026-12-16 first hosted run failed (run 49881687617). Follow-up branch `fix/KAN-2-ai-trace-smoke-diagnostics` from `main` `dd1913f`: log read, action and SDK source read, local reproductions on CLI 2.1.345, diagnostic step and 29 tests added. PR #22 untouched. Independent security-reviewer round 1 (static read, nothing executed): safe to commit, 0 CRITICAL, 2 WARNING (canary tests masked by the line guard; `if` assertion too loose) fixed by lowercase canaries and an exact `if` assertion; S2 (summary write wrapped in try/catch) applied. 2026-12-17: the owner approved S1, S3 and S4 inside PR #24; implemented (`if` on `steps.claude.outcome`, descriptor-based read with `O_NOFOLLOW`, capability-surface guard), checks #20 and #21. Round 2 (static read, 0 CRITICAL, safe to commit): applied the cheap suggestions (`O_NOFOLLOW` undefined guard, `getBuiltinModule`/`process[`/re-export bans, `closeSync` pinned inside `finally`); not applied: a FIFO-test timeout (a synchronous `openSync` hang cannot be interrupted by a vitest timeout, so the `O_NONBLOCK` mutation would hang the run instead of failing it), EACCES and file-growth tests. TOCTOU is closed for the final path component only; intermediate directories are `RUNNER_TEMP`, owned by the runner.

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
- 2026-12-17 PR #24 merged (`8d238c7`); the owner dispatched the workflow on `main` (the secret was probably re-created first; not recorded): run 50026217475 passed (#22). Full log read, no leak. KAN-2 acceptance met; deferred hardening and maintenance H1-H11 recorded in the plan (Follow-up 2). Root cause of the first failure stays unconfirmed. Notion and Jira updated; Jira KAN-2 closed by the owner's instruction.
- 2026-12-17 follow-on: Jira KAN-3 created under KAN-1 for the next slice (plan `docs/plans/2026-12-17-ai-trace-notion-read.md`); Notion draft CR-007 (Delete an employee) created, Draft, discovery only; Draft row and entry added to `docs/product/change-requests.md`. Jira status-category mismatch and the Atlassian V1 endpoint recorded as H10, H11.
- 2026-12-17 H11 resolved (evidence #23): Atlassian MCP server moved from v1 to v2 as a separate maintenance operation; scope of KAN-3 unchanged.
