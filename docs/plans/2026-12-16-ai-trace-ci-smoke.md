# Plan: KAN-2 AI-TRACE-01 — validate Claude Code on GitHub-hosted CI

Slug: `2026-12-16-ai-trace-ci-smoke` · Type: design (CI and harness; no product code) · Status: complete 2026-12-17 (PR #23 and #24 merged; the second hosted run passed, see Follow-up 2)
Baseline: the folder in the "Approved baseline" row of `docs/sdd-profile.md` (the smoke test reads it; this slice does not change it) · API design sections: n/a

Sources: Jira KAN-2; Notion AI-TRACE research and pilot feature (owner's pasted brief of 2026-12-16). Input from root `INSIGHTS.md`, 2026-12-15 "Specification drift".

## Scope

- In scope: one manual workflow that runs Claude Code on a GitHub-hosted runner with the environment-scoped subscription token, reads `docs/sdd-profile.md`, returns the approved baseline as structured output, and is checked deterministically against the profile.
- Out of scope: Notion webhooks, Jira writes, requirements synchronization, automatic post-merge traceability (the full AI-TRACE pipeline), any FR/BR/AC verdict. No approved requirement IDs apply; `docs/plans/ac-map.md` is unchanged. PR #22 and its branch are untouched.

## Decisions

- D1 Official action: `anthropics/claude-code-action/base-action@bbf0250c9672175517039bce8e01e0ec1dfc7b23` (tag `v1`, committed 2026-12-12). Verified by `gh api` against the upstream tag object and `base-action/action.yml` at that commit; its inputs (`claude_code_oauth_token`, `claude_args`, `prompt`, `show_full_output`, `plugins`) and `structured_output` output were read there. Owner-given reference confirmed.
- D2 Authentication: the environment secret `CLAUDE_CODE_OAUTH_TOKEN` only, passed as the action input on that one step (not job or workflow `env`). No `anthropic_api_key`, Bedrock, Vertex or Foundry input: no paid API fallback.
- D3 Trusted main: the lock is the `ai-trace` environment's deployment branch policy (`main` only; read with `gh api`, not changed here), together with the active `main-protection` ruleset (changes reach `main` by pull request only; no direct push, force push, deletion or bypass actor; 0 required approvals). The job `if` (`workflow_dispatch` on `refs/heads/main`) is defense in depth only: a dispatch runs the workflow file of the ref it starts from, so a branch could carry a copy without it.
- D4 Environment selector: `workflow_dispatch` input of type `environment`, default `ai-trace`, used at job level.
- D5 Isolation: sparse checkout of `/docs/` and `/evals/scripts/` only (cone mode off), so no `CLAUDE.md`, `.claude/` hooks or plugins load. The session also gets `--setting-sources user`, `--strict-mcp-config` with an empty MCP config, `--disable-slash-commands` and no `plugins` input.
- D6 Tools: `--tools "Read,Glob,Grep"`, allowed as `Read(./docs/**)`, `Glob(./docs/**)`, `Grep(./docs/**)`, with `.git` denied and shell, write, network and delegation tools denied by name. Path scoping chosen because a local run showed unscoped `Read` reads `/etc/hosts`. Measured limit: the rules keep the tools out of paths outside the checkout (`/etc`, a symlink out of `docs/`, the parent directory), but not out of the rest of the checkout; a `Grep` without a path and a `Read` of a file in the checkout root succeeded. The sparse checkout holds only `docs/` and `evals/scripts/` (public repository content), `persist-credentials: false` leaves no token in `.git`, and the subscription token is only in the process environment, which the CLI refuses to read (`/proc`).
- D7 Model and bounds: `claude-haiku-5-5`, `--max-turns 8`, job timeout 10 minutes: the task is trivial and must not burn subscription quota.
- D8 Output: no `show_full_output`; the action prints only a sanitized summary. The execution file stays on the runner and is not uploaded. Answer shape: `baseline_path`, `revision`, `directory_exists`, enforced by `--json-schema`.
- D9 Deterministic validation: `evals/scripts/ai-trace-smoke-check.mjs` reads the "Approved baseline" row of the profile (same row `harness-docs.test.ts` uses), compares path, revision and `directory_exists`, and checks the folder on disk; it receives the model answer through an environment variable. A final step fails if the working tree is not clean.
- D10 Static guard: `evals/src/ai-trace-smoke.test.ts` pins these properties in `eval:static`, in the style of PR #21.
- D11 (follow-up 1) Failure-only diagnostic: after a failed Claude step, `evals/scripts/ai-trace-smoke-diagnose.mjs` reads the action's `execution_file` on the runner and prints one line: a class from a fixed list plus numbers, booleans and allowlisted codes (`subtype`, `api_error_status`, `terminal_reason`). The free-text `result` only selects the class and is never printed; the file is not uploaded; the script exits 0 (a failed summary write is swallowed). The step is tied to the Claude step failing (`failure() && steps.claude.outcome == 'failure'`), not to the output: a missing `execution_file` prints `reason=missing` instead of skipping the step silently. The file is opened `O_RDONLY | O_NOFOLLOW | O_NONBLOCK`, checked with `fstat` and read through that descriptor, which is closed in `finally`; a test pins the script's capability surface to an import allowlist. It does not replace D9: the check step still runs on success only, and the failed Claude step still fails the job. Alternatives rejected: `show_full_output` or step debugging (print the transcript); `upload-artifact` (artifacts of a public repository are readable by anyone); printing the error text (server-written free text); a pre-flight step that receives the secret (a second place the token is exposed).
- ADR tasks: none. No new product dependency or architecture state; the action version is recorded here and in the workflow.

## Owned paths

- `.github/workflows/ai-trace-smoke.yml` — new workflow
- `.github/workflows/harness-static.yml` — trigger on the new workflow
- `evals/scripts/ai-trace-smoke-check.mjs` — deterministic checker
- `evals/scripts/ai-trace-smoke-diagnose.mjs` — failure-only diagnostic (follow-up 1)
- `evals/src/ai-trace-smoke.test.ts` — static guard and checker tests
- `docs/sdd-profile.md` — one Paths row for the smoke workflow
- `INSIGHTS.md` — verified findings
- `docs/plans/2026-12-16-ai-trace-ci-smoke.md` and `.evidence.md` — this slice

## Steps

### S1 — Verify the action and its inputs against upstream
- files: none
- skills: `security` (supply chain)
- covers: D1, D2, D8
- done-when: tag `v1` dereferences to the given commit; every input used exists in `action.yml` at that commit; the `claude_args` parser at that commit turns the workflow arguments into the intended tool lists
- evidence: static — `gh api` reads; the upstream `parse-sdk-options.ts` run on the workflow's `claude_args`

### S2 — Checker and its tests
- files: `evals/scripts/ai-trace-smoke-check.mjs`, `evals/src/ai-trace-smoke.test.ts`
- skills: `engineering-insights`
- covers: D9
- done-when: the checker accepts the real profile's baseline and rejects a stale folder, wrong revision, extra or missing key, non-boolean, missing folder and malformed JSON; changing the profile row changes the expected value
- evidence: unit — `npm --prefix evals run eval:static`

### S3 — Workflow
- files: `.github/workflows/ai-trace-smoke.yml`, `.github/workflows/harness-static.yml`
- skills: `security`
- covers: D1–D8, D10
- done-when: the static guard passes, and fails when the main guard is removed, the action pin is loosened or `show_full_output` is added
- evidence: static — `eval:static` and a mutation run

### S4 — Local Claude Code run with the same flags
- files: none
- covers: D5–D8
- done-when: the CLI, started with the workflow's flags in a copy that holds only `docs/`, returns the baseline as structured output with no permission denial and no change, and refuses a read outside `docs/`
- evidence: manual (local run, model-backed, `claude` 2.1.348; the action installs 2.1.345) — not a runner run

### S5 — Docs and close
- files: `docs/sdd-profile.md`, `INSIGHTS.md`, evidence file
- done-when: profile row and insight added; `npm --prefix evals run typecheck` and `eval:static` pass; `pr-self-review` report written; owner reviews before merge
- evidence: static

## Follow-up 1 — the first hosted run failed (2026-12-16)

Run `https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/49881687617` (workflow `ai-trace-smoke`, `main` at `dd1913f`, Claude Code 2.1.345, Agent SDK 0.3.337): the Claude step failed after 26 ms with `subtype: success`, `is_error: true`, 1 turn, `total_cost_usd: 0`, empty `modelUsage`, 0 permission denials; the action then raised "`--json-schema` was provided but Claude did not return structured_output".

Finding (evidence #12–#19): the structured-output message is a consequence, not the cause. The result carried no model call at all. A 26 ms answer is what Claude Code 2.1.345 gives **locally when it holds no usable credential** (`Not logged in · Please run /login`, 8–27 ms in reproductions). (The duration is a diagnostic heuristic that narrows the cause, not proof of it.) Every network failure takes a round trip (about 2 s here for a rejected token; 220–580 ms in third-party reports of usage limits), and a working login with the same flags, model and schema succeeds. The result text and `api_error_status` are not in the public log, so this is inference from the signature, not a direct reading; the diagnostic below exists to read it on the next run.

| Hypothesis | Verdict | Why |
| --- | --- | --- |
| Structured output (`--json-schema`) incompatibility | ruled out | Same flags, schema and model succeed locally on 2.1.345; the schema error is raised after any failed result |
| Subscription usage limit (upstream issue 1720, 429) | unlikely | Needs a network round trip; 26 ms is below any round trip seen. Not excluded by a direct reading |
| Rejected or expired token (401) | unlikely | Same reason; reproduced at about 2.1 s with `api_error_status` 401 |
| Model `claude-haiku-5-5` unavailable (404) | unlikely | Same reason; the model works with a login on the same CLI |
| `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`, the empty variables the action sets, `--setting-sources user`, SDK launch path | ruled out | Each reproduced locally with a fake token: they reach the network (401), none gives 26 ms |
| No credential reached the CLI (the secret value is blank-like, mis-pasted or otherwise unusable) | **leading** | Only state that reproduces the 26 ms signature. The secret is non-empty to the action (it passed the action's own check and is masked in the log), so the stored value itself is the suspect. Not verifiable from the repository: secret values cannot be read |

Corrective change (smallest): the repository change is observability only: the failure-only diagnostic (D11), `setup-node` made to run after a failure, and regression tests. The flags, model, schema, permissions, environment protection and tool restrictions are unchanged. The fix for the leading hypothesis is the owner's: re-create `CLAUDE_CODE_OAUTH_TOKEN` in the `ai-trace` environment from a fresh `claude setup-token`, then dispatch again.

### F1-S1 — Diagnose from the logs, the action source and local reproductions
- files: none; done-when: hypotheses table above filled from evidence; evidence: manual + static (#12–#17)
### F1-S2 — Diagnostic script
- files: `evals/scripts/ai-trace-smoke-diagnose.mjs`; done-when: classes, allowlists, path and symlink guard, clamped numbers, always exit 0; evidence: unit (#18)
### F1-S3 — Workflow and guard
- files: `.github/workflows/ai-trace-smoke.yml`, `evals/src/ai-trace-smoke.test.ts`; done-when: step runs after a failed Claude step (also without an execution file), no secret, no upload, check step unchanged, `continue-on-error` absent, script capability surface pinned; evidence: static (#18, #20, mutations #19, #21)
### F1-S4 — Docs
- files: plan, evidence, root `INSIGHTS.md`, `docs/sdd-profile.md` row; evidence: static


## Follow-up 2 — the hosted run passed (2026-12-17)

Run `https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50026217475` (workflow `ai-trace-smoke`, manual dispatch on `main` at merge commit `8d238c7`, Claude Code 2.1.345, Agent SDK 0.3.337, model `claude-haiku-5-5`, environment `ai-trace`): the job succeeded in about 34 s. The Claude step reported `subtype: success`, `is_error: false`, `duration_ms` 3503, 4 turns, `total_cost_usd` 0.00297427, `permission_denials_count` 0, one entry in `modelUsage`, and the structured output `{"baseline_path":"docs/product/v0.2.4/","revision":"v0.2.4","directory_exists":true}`. The deterministic checker passed against `docs/sdd-profile.md`, the clean-tree check passed, the failure-only diagnostic step was skipped as designed, and the run has no artifacts (`gh api .../artifacts` total 0). The owner confirmed the result through an independent GitHub connector.

Log review (evidence #22): the full job log was read. It holds the sanitized result summary only; no `sk-ant`/`oat01` or other token pattern, no assistant or tool-result text, `CLAUDE_CODE_OAUTH_TOKEN` and `token:` inputs masked as `***`, `show_full_output: false`, no debug markers. The only model-derived values in the log are the three-field answer in the checker step's `STRUCTURED_OUTPUT` env, which is the baseline path the profile already publishes.

What the pass does and does not show:
- Shown: Claude Code authenticates with the environment secret on a GitHub-hosted runner, reads `./docs/**` under the scoped permissions, returns schema-valid output and changes nothing; the deterministic checks, the main-only environment and the no-artifact rule hold on a real run.
- **Not shown: the root cause of the first failure.** What changed between the two runs is not fully recorded: the diagnostic was merged (PR #24), and the owner asked about `claude setup-token` on 2026-12-17, so the secret was probably re-created, but that is not stated in the repository. The first run predates the diagnostic, so its class was never read. A pass after a probable secret change is consistent with the leading hypothesis (an unusable secret value) but is not a reading of the old value; R5 stays open and the cause is recorded as not confirmed.
- Not exercised on a runner: the diagnostic step itself (skipped), so `reason=missing`, symlink, oversized file and unwritable summary are verified by tests only (#20, #21).

Acceptance of KAN-2 (owner's list, evidence file "AC status"): all items met; the owner closes KAN-2 with this record.

### Deferred hardening and open risks (one list; nothing here blocks KAN-2)

H1 to H11 are security hardening risks and maintenance items of this slice. The harness improvement proposals of the retrospectives are a separate list, HP-1 to HP-7, in `docs/retros/2026-12-17-ai-trace-kan2-kan3-s2.md`.

| ID | Item | Why it is deferred | Trigger to revisit |
| --- | --- | --- | --- |
| H1 | Required reviewer on the `ai-trace` environment (Q1) | Only control that stops another write-access collaborator from dispatching and spending the owner's subscription; owner's GitHub setting, solo pilot | before any collaborator gets write access, or before the Notion/Jira write slices |
| H2 | CODEOWNERS and enforced code-owner review for the workflow, checker, diagnostic and guard (R4) | `main-protection` requires a PR but 0 approvals; the guard and the workflow can be weakened in one PR | same as H1 |
| H3 | Supply chain of the action's install: `curl https://claude.ai/install.sh` piped to `bash` at a pinned CLI version and `bun install --production` | SHA-pinning the action does not pin transitive downloads | each upgrade of the action or CLI; consider a vendored or lockfile-checked install |
| H4 | Organization-level `ACTIONS_STEP_DEBUG` (R2) | not visible from the repository | the first run's log shows no debug output (#22); re-check after any org settings change |
| H5 | Diagnostic residuals from the security reviews: FIFO test cannot time out if `O_NONBLOCK` is removed; EACCES and file growth after `fstat` untested; symlinks in intermediate directories not covered (`RUNNER_TEMP` is runner-owned); capability guard is regex-based, so it stops accidents, not an adversary | low value for the threat model | any change to the diagnostic script |
| H6 | Root cause of the first failure not confirmed (R5) | the secret value cannot be read and the first run predates the diagnostic | if it recurs: read the diagnostic class before touching flags |
| H7 | Token handling: a personal `setup-token` subscription token in CI; usage counts against the owner's plan; unsuitable for a team | pilot scope | before any shared or company use: approved corporate authentication, budgets and rotation |
| H8 | Third-party issue anthropics/claude-code-action#1720 was used only as a hypothesis source | it did not match the observed duration | none |
| H9 | `actionlint` not installed; workflow YAML validated by the static test and by two real runs | no profile command | add when the profile lists one |
| H10 | Jira status-category mismatch: in the `gm-engineering-lab` KAN workflow the `Done` status has the category "In Progress" and `Ready for QA` has the category "Done" | administrative nuance; the global Jira workflow is not changed (owner decision 2026-12-17). KAN-2 was moved to `Done` by name | if reports or automation rely on status categories |
| H11 | **Resolved 2026-12-17.** The agent's Atlassian MCP server `atlassian` (local scope, project `gm-healthcare-hrm`, http, OAuth, no headers) pointed at the deprecated `https://mcp.atlassian.com/v1/mcp`. Atlassian's upgrade guide says that on 2027-03-01 existing v1 use switches automatically to v2 tools (it does not say v1 stops), and that Claude Code configs should be pointed at `https://mcp.atlassian.com/v2/mcp` with one re-authentication; v1 credentials do not carry over | Migrated by removing and re-adding the same server name and scope with the v2 URL (a copy of `~/.claude.json` kept with mode 600); OAuth redone by the owner via `/mcp`; the official `claude.ai Atlassian` connector was already on v2 and was not touched. Evidence #23 | none; the Atlassian V2 consent screen asks for broad per-product scopes (Jira, Confluence, Bitbucket and others, with write and delete) that the client cannot narrow; the smoke test is read-only |

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| Typecheck | harness | `npm --prefix evals run typecheck` | static | yes |
| Static evals | harness | `npm --prefix evals run eval:static` (no model calls) | static | yes |
| Docs links and IDs | docs | targeted `grep`; diff review | static | yes |
| Workflow on a runner | — | `workflow_dispatch` on `main` after merge | manual | done: run 50026217475 passed (Follow-up 2, evidence #22) |

## Review routing

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| plan-verifier | n/a | No FR, BR or AC row in scope; acceptance is the owner's list in KAN-2, checked in the evidence file |
| domain-transaction-reviewer | n/a | No scheduling rule, persistence or transaction |
| architecture-reviewer | n/a | No contract, client, module boundary or product dependency |
| security-reviewer | yes | Workflow permissions, secret, trigger and third-party action. Ran 2026-12-16 at the owner's request (hand-back in the evidence ledger) |
| /code-review | n/a | No product code slice; the self-review applies the `security` skill's CI invariants |

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| none | — | — | The runner check is done (run 50026217475, evidence #22). Deferred hardening is listed in Follow-up 2, H1–H11 |

## Documentation and Notion impact

- Technical docs updated: `docs/sdd-profile.md` (Paths row), root `INSIGHTS.md`. Approved snapshots, ADRs, contract, `docs/kickoff.md`, `ac-map.md`: not applicable (no behavior, contract or requirement change).
- Notion impact: AI-TRACE-01 playbook entry and the pilot feature card updated 2026-12-17 with the run link, merge commit and result; no change request.

## Risks and open questions

- R1 (realized 2026-12-16; resolved 2026-12-17: the second run authenticated and passed) First real run can fail on something a local run cannot show: the runner's Claude Code is 2.1.345 and the OAuth token may have different model access than the local login. Mitigation: it is a smoke test with a clear step-level failure; model is a one-line change.
- R2 A repository or organization `ACTIONS_STEP_DEBUG` setting makes the action print the full transcript (read from its source). Do not enable step debugging for this workflow. Today the repository has no Actions variables and no repository-level secrets (read with `gh api`); an organization-level setting is not visible from here. After the first runner run, read the job log and summary and record that they hold no tool results.
- R3 The repository is public and anyone with write access can dispatch the workflow; the main-only guard, the environment policy and read-only tools bound the exposure, but token usage counts against the owner's subscription.
- R4 The static guard and the workflow can be weakened in one PR; the repository has no CODEOWNERS. `main` requires a PR but no approval (0). Owner's decision whether to add code-owner review for these three files.
- Q1 Should the `ai-trace` environment also require a reviewer? It is the only control that stops a dispatch by another collaborator from spending the token. Not changed here (settings are the owner's).
- R5 The leading cause (an unusable secret value) is inferred from the failure signature, not read: the action hides the error text. If the next run's diagnostic names another class, the table in Follow-up 1 is updated, not the flags guessed at.
- R6 The diagnostic reads a file that holds the full transcript. It stays on the runner and prints allowlisted values only; the tests plant canary strings in every free-text field to keep it so. Any future change to the script needs the same review as the workflow. A static test pins its capability surface: imports only `node:fs` (six names), `node:path`, `node:url`; no process, network, `eval`, dynamic import or whole-environment access; three environment variables; one write, to the job summary.
