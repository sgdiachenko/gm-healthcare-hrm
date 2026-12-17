# Insights — repository root (harness, docs, cross-module)

Append-only log of verified, non-obvious findings. Format and rules: `.claude/skills/engineering-insights/SKILL.md`.

Maintenance: append-only. Entries are agent drafts reviewed by a person in Git. Review monthly for stale or contradicting entries; delete or rewrite only in a separate reviewed commit, never during capture.

## Entry template

New entries use this shape (entries before 2026-11-29 use the earlier one-line format and stay unchanged):

### YYYY-MM-DD — short title
- **Context:** what task or symptom led here
- **Finding:** what was non-obvious
- **Evidence:** file, command or test that shows it
- **Action:** what to do or avoid next time

### 2026-12-17 — Retro metrics: dedupe by message id, the Claude collector has no `--until`, and mixed sessions may already sit in a ledger row on another branch
- **Context:** consolidating the AI-TRACE cost and effort with the existing `workflow-retro` collector and `docs/retros/ledger.md`.
- **Finding:** transcript lines repeat per content block (642 lines for 284 message ids in one session), so a manual sum of usage double counts; the collector keeps one entry per message id, and subagent usage lives in separate `subagents/agent-*.jsonl` files and is counted once. The Claude collector accepts `--until` without error but ignores it (only the Codex path applies it), so a session cannot be cut by time with the collector alone; running the unchanged collector on a time-filtered copy of the transcript plus the original subagent files gives reproducible slices. Two sessions that held PR #21 inside CR-006 delivery were already counted in the CR-006 ledger row that exists only on the unmerged branch of PR #22, so adding them to AI-TRACE totals would double count; mixed scope must be flagged, not split proportionally. Ledger rows appended on two branches will conflict at the end of the file.
- **Evidence:** `docs/retros/2026-12-17-ai-trace-kan2-kan3-s2.md` ("Not verified") and the five ledger rows of 2026-12-17.
- **Action:** use the collector for numbers, check the message-id overlap between selected sessions and the existing ledger rows before adding a row, keep Codex rows unpriced (`—`) when the price table has no rate, and resolve a ledger merge conflict by keeping both rows in date order.

### 2026-12-17 — Agent session transcripts are sensitive data: classify before export, scan for credentials, store encrypted, revoke on suspicion
- **Context:** preserving the EXP-HANDOFF-01 evidence; a pattern scan of the relevant Claude Code and Codex transcripts (counts only).
- **Finding:** transcripts keep tool-call arguments and request headers, so three of them held credential-like bearer strings (seven distinct strings of 364 characters each) next to requests to a note-taking API, besides e-mail addresses and private planning text. Safe metadata around each hit (the host, the helper name, the tool's configured connectors) is enough to guess which authorization it belongs to; a pattern is not proof that a token is active, and a suspected token is never tested by using it. The transcripts live in tool folders whose retention the owner does not control.
- **Evidence:** the evidence inventory and transcript policy kept privately outside the repository; `docs/retros/2026-12-17-ai-trace-exp-handoff-01-cross-agent-review.md` (counts only).
- **Action:** treat session transcripts as sensitive: classify them (credential-like, private content, hash only) before any export; scan for credential patterns and report counts; archive hashes and, with approval, a sanitized message-text extract; keep copies in an encrypted container whose passphrase only the owner types, with access and retention rules; revoke or reconnect the connector authorizations the metadata points to when exposure is suspected, then run a read-only smoke check; never publish raw transcripts and keep unrelated project ids out of public reports. This is a recommendation from one observed case, not a harness change.

### 2026-12-17 — Cross-agent review: pin the revision and the artifact hash, name the connection and directory, and agree a stop rule
- **Context:** EXP-HANDOFF-01 (8 to 14 Dec): Claude Code plans reviewed in eight Codex rounds.
- **Finding:** the same plan got FAIL, PARTIAL and FAIL from three first attempts because the reviewer's working directory was not a repository, then because the open checkout was at an older revision than the audited branch, then because the wrong Notion connection hid the pages. A later round found that the author held an obsolete review (10 findings) while the corrected one had 13. Rounds that began with a preflight (manifest hashes, commit and tree SHAs) did not repeat these errors. Findings the reviewer reproduced (two checker bypasses) were accepted at once; each fix then opened the next finding, and after round 8 the owner asked whether the work was going in circles.
- **Evidence:** `docs/retros/2026-12-17-ai-trace-exp-handoff-01-cross-agent-review.md`.
- **Action:** begin each review with a pinned commit and tree, an artifact hash list, the named connection and workspace and the exact scope; require findings to cite evidence and ask for reproduced defects with a negative fixture; re-verify the fixed findings instead of repeating the full review without need; after three consecutive PARTIAL or FAIL results without sufficient progress hold a Human Decision Gate (a decision request, not an approval, and not a reason to ignore blocking findings); check an independent reviewer's conclusions against primary evidence; keep review artifacts out of temporary folders.

### 2026-12-17 — Mutation-testing a security guard: mutate code, make a test fail instead of hang, and treat a surviving mutation as a finding
- **Context:** KAN-3 S2 probe tests (`evals/src/ai-trace-notion-probe.test.ts`), about 39 mutation designs run by hand against `ai-trace-notion-read.mjs` and its workflow.
- **Finding:** three traps appeared. A replace-first-occurrence mutation of `redirect: "error"` hit the header comment, so the suite "passed" and proved nothing; mutate an exact code line and assert that the old text occurs once. Removing the response-size cap made a fake endless stream hang the whole vitest run instead of failing a test; fake streams must end (the fake now closes after 64 chunks, so a missing cap fails). A mutation that survived (the summary-row guard) led to a new test that exposed a real leak: a row marked unsafe still carried its raw label. A one-character change of a pinned identifier survives by design, because only a hosted run can know the right value. Regex capability guards stop accidents, not an adversary; the request-shape test with a fake `fetch` (exact URLs, method, headers, init keys, redirect policy) is the stronger guard.
- **Evidence:** `docs/plans/2026-12-17-ai-trace-notion-read.evidence.md` (rows 5, 8, 8b and findings F2, F8); PR #26.
- **Action:** run each mutation against a code line with a `count == 1` assertion, restore from a backup after every run, give every fake stream or timer an end, and record surviving mutations as findings or as "survives by design" with the reason.

### 2026-12-17 — Opaque CI tools: ship a failure-only diagnostic with the first hosted run, because a dispatch-only workflow can run only after the merge
- **Context:** KAN-2. The first hosted run of the Claude Code smoke failed after 26 ms and the public log showed only a sanitized result.
- **Finding:** a `workflow_dispatch` workflow runs from the workflow file of its own ref, and the Environment is limited to `main`, so the first real run is possible only after the merge. The diagnostic that classifies the failure came in a second pull request and the next successful run only 14 h 45 min later. An allowlisted classifier (fixed class, clamped numbers, no free text) would have named the failure class at the first run without enabling `show_full_output`, debug output or an artifact.
- **Evidence:** runs 49881687617 (failure) and 50026217475 (pass); PR #23 and #24.
- **Action:** when the first hosted run of an unfamiliar tool is planned, put a failure-only diagnostic of the same kind in the same pull request, and decide beforehand what a failed run must print.

### 2026-12-17 — A job-level `if` on the ref is not an access lock, and a selectable environment can fall back to a same-name secret
- **Context:** security reviews of the KAN-2 workflow (PR #23) and the Notion probe (PR #26).
- **Finding:** a dispatch runs the workflow file of its own ref, so a branch can carry a copy without the `if`; the lock is the Environment's deployment branch policy plus the ruleset, and the `if` is defense in depth. Per GitHub's secret precedence, `secrets.NAME` resolves from the environment first, then the repository, then the organization, so an `environment` input that names an environment without the secret could pick up a same-name secret from a higher level (not exercised; `gh api` listed no repository-level secret, the organization level is not visible). A fixed `environment:` therefore removes the selector risk but does not by itself prove that no same-name repository or organization secret exists. Any collaborator with write access can still dispatch and spend the token until a reviewer is required on the Environment (H1).
- **Evidence:** plan D3 and H1 of `docs/plans/2026-12-16-ai-trace-ci-smoke.md`; PR #26 round 2 (the input was removed and the environment fixed).
- **Action:** fix `environment:` in a workflow that holds a secret, remove dispatch inputs, assert both in the static test, and describe the `if` as defense in depth only.

### 2026-12-17 — Atlassian MCP v1 to v2 in Claude Code: change the URL and sign in again; the login needs a real terminal or the MCP menu
- **Context:** maintenance item H11 (a deprecation warning on the v1 endpoint).
- **Finding:** per Atlassian's upgrade guide, on 2027-03-01 existing v1 use switches automatically to v2 tools (it is not described as a removal); v1 credentials do not carry over, because v2 is a separate OAuth resource. A local-scope server was migrated with `claude mcp remove NAME -s local` and `claude mcp add-json NAME '{"type":"http","url":"https://mcp.atlassian.com/v2/mcp"}' -s local`. `claude mcp login NAME` started from the prompt prefix failed (not an interactive terminal); signing in through the in-session MCP menu worked, and the running session needed a reconnect there. The v2 consent screen asks for broad per-product scopes that the client cannot narrow.
- **Evidence:** `docs/plans/2026-12-16-ai-trace-ci-smoke.evidence.md` row 23; read-only smoke of KAN-1, KAN-2 and KAN-3.
- **Action:** migrate by URL, keep the server name and scope, keep an owner-only copy of the configuration file first, authenticate through the MCP menu, then run a read-only smoke test; do not print credentials.

### 2026-12-17 — Notion API from CI: page access, bot identity and a moving `last_edited_time`
- **Context:** AI-TRACE-02 S2 probe (`evals/scripts/ai-trace-notion-read.mjs`), hosted run 50039796982, internal integration with only "Read content" and three connected pages.
- **Finding:** `GET /v1/pages/{id}` answered 200 for the three connected pages and `GET /v1/users/me` worked with the Read-content capability alone and returned the bot user, so an expected bot id can be pinned and checked without any user-information capability. The `last_edited_time` of CR-006 and CR-007 moved to the minute the integration was connected although the text did not change (three data points, hypothesis), so it cannot signal drift; compare a content hash instead. A token that is copied to the clipboard and then overwritten by pasting the next command into the terminal fails the strict token pattern (`token-malformed`) before any request is sent: paste the command first and copy the token last.
- **Evidence:** run log and `docs/plans/2026-12-17-ai-trace-notion-read.evidence.md` (#9, #10); the owner's one-off local call (#8a). The page answers say nothing about resources the probe did not ask for: the integration's Access list is the authority for scope.
- **Action:** never treat `last_edited_time` as a change detector for approved requirements; pin the bot id as a constant (an identifier, not a credential) and make a matching identity a condition of success; give a one-off local call the token through stdin only and clear the clipboard afterwards.

### 2026-12-16 — Claude Code in CI: `subtype: success` with `is_error: true` hides the reason; the duration is a heuristic that separates a local failure from a network one
- **Context:** the first hosted run of the KAN-2 smoke workflow (`anthropics/claude-code-action/base-action` v1 `bbf0250c`, Claude Code 2.1.345, Agent SDK 0.3.337) failed after 26 ms with one turn, cost 0 and an empty `modelUsage`, then "--json-schema was provided but Claude did not return structured_output".
- **Finding:** the structured-output message is raised after any failed result; it does not mean the schema was wrong. The action prints only a sanitized result summary without `result` text or `api_error_status`. The CLI answers `Not logged in · Please run /login` in 8–27 ms when it holds no usable credential (empty or whitespace token), but a rejected token takes about 2 s (`api_error_status` 401) and usage limits and 5xx errors need a round trip too. The same flags, model and schema succeed with a working login, and `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` and the empty variables the action sets change nothing. On a failed run the action still publishes `execution_file` (the SDK messages, full transcript included).
- **Evidence:** run log read in full; action and SDK source at the pinned commit; reproductions with an isolated CLI 2.1.345 and SDK 0.3.337 (checks #12–#19 in `docs/plans/2026-12-16-ai-trace-ci-smoke.evidence.md`). The cause inside the secret is inferred from the signature, not read. 2026-12-17: after the merge and a probable secret re-creation, the same flags passed (run 50026217475, 3.5 s, 4 turns, cost above 0); that is consistent with the inference but does not confirm it, because the old value was never read.
- **Action:** on a failed hosted run, read `duration_ms`, `modelUsage` and the diagnostic line from `ai-trace-smoke-diagnose.mjs` before changing flags. Never enable `show_full_output`, step debugging or an artifact upload to see the error: the diagnostic prints a class and allowlisted codes only. Treat the duration as a diagnostic heuristic, not as proof of a cause: it narrowed the failure to the no-credential path, and the cause itself stayed unconfirmed. Do not treat upstream issue reports as the cause without matching the duration.

### 2026-12-16 — Claude Code in CI: an unscoped `Read` reaches outside the checkout, and the action's `claude_args` is safe to scope by path
- **Context:** KAN-2 smoke workflow on `anthropics/claude-code-action/base-action` (v1 = `bbf0250c`).
- **Finding:** `--tools "Read,Glob,Grep"` with `--allowedTools "Read,Glob,Grep"` still read `/etc/hosts` in a local `claude -p` run; scoping the rules as `Read(./docs/**)`, `Glob(./docs/**)`, `Grep(./docs/**)` refused `/etc/hosts`, a grep of `/etc`, a symlink out of `docs/` and the parent directory, and left the real task working. The scope does not confine the session to `docs/`: a `Grep` without a path and a `Read` of a file in the checkout root still worked, so keep the checkout itself free of anything private (sparse checkout, `persist-credentials: false`). The action splits `claude_args` with `shell-quote` and keeps parentheses and `*` in quoted rules (its `parse-sdk-options.ts` at that commit, run on the workflow's arguments, returned the three scoped rules). The action forces `enableAllProjectMcpServers: true` in the user settings, so MCP must be shut with `--strict-mcp-config` and an empty `--mcp-config`. It hides the transcript unless `show_full_output` is true or `ACTIONS_STEP_DEBUG` is `true`. Its own `setup-node` call sets Node 18 unless `NODE_VERSION` is set, so a later step that needs Node 24 must run its own `setup-node` after the action. A new `workflow_dispatch` workflow is listed only once it is on the default branch, and the `ai-trace` environment accepts `main` only, so the first runner run happens after merge. A job `if` on the ref is not a lock (a dispatch runs the file of the ref it starts from); the environment's branch policy plus the `main-protection` ruleset are.
- **Evidence:** `claude -p` runs of 2026-12-16 (scratch copy of `docs/`, `permission_denials` and results recorded in `docs/plans/2026-12-16-ai-trace-ci-smoke.evidence.md`); `gh api` reads of `base-action/action.yml` and `base-action/src/*.ts` at the pinned commit; `gh api repos/…/environments/ai-trace/deployment-branch-policies`.
- **Action:** scope file tools by path in CI; keep `--setting-sources user`, `--strict-mcp-config` and a docs-only sparse checkout; do not enable step debugging on this workflow; when bumping the action, rerun the parser check and the local flag run.

### 2026-12-15 — Specification drift: agents and templates named an old baseline folder after v0.2.4 was issued
- **Context:** the independent audit before the CR-006 (assignment removal) delivery found `plan-verifier` still reading `docs/product/v0.2.3/` and `v0.2.2/`, while `AGENTS.md`, `docs/sdd-profile.md` and `docs/harness/delivery.md` named v0.2.4. Input for AI-TRACE-01.
- **Finding:** the folder was written by hand in 12+ active files. The v0.2.4 commit (30a4587) updated the Codex agents and the doc pointers but not the Claude agents (`plan-verifier`, `implementation-planner`, `spec-creator`, `researcher`), the plan template, the `ddd-conventions` skill or the shared `domain-transaction` reviewer checklist. The only guard (`harness-docs.test.ts`) forbade `v0.2.2`/`v0.2.3` in Codex agents alone. FR-008, BR-013 and AC-023–029 do not exist in v0.2.2 or v0.2.3 (0 matches), so a verifier following its own instructions could not have found the CR-006 rows.
- **Evidence:** `grep -c` of FR-008, BR-013 and AC-023 in each folder of `docs/product/`; `git log` of the agent files; after the fix `npm --prefix evals run typecheck` and `npm --prefix evals run eval:static` exit 0 (112 tests), and the new test failed on the stale `docs/harness/reviewers/domain-transaction.md` before it was corrected.
- **Action:** the "Approved baseline" row of `docs/sdd-profile.md` is the single definition; agents, skills, templates and reviewer checklists refer to it and name no version folder (`evals/src/harness-docs.test.ts`, "one approved baseline"). When a change request issues a new snapshot folder, change that row and the listed pointers together. Closing checklist: `docs/harness/delivery.md`, Phase 6, "Two-sided check before the merge".

### 2026-12-06 — Uploading to a GitHub comment from automation: capture the file input before it opens a dialog
- **Context:** README screenshots had to be attached to issue #13 through the logged-in browser.
- **Finding:** the comment box has no `input[type=file]` in the DOM; the "add files" button creates one and calls `click()` (a native dialog the automation cannot use). Overriding `HTMLInputElement.prototype.click` to append that input to `document.body` makes it findable, and `file_upload` then works, once per input (click the button again for the next batch). The URLs appear in the textarea as `<img>` tags, and they return 200 anonymously only after the comment is posted.
- **Evidence:** issue #13, five uploads of 2026-12-06; `curl -L` on the five URLs returned 200 `image/png` with the file sizes.
- **Action:** hook `click` first, then the button, then `find` the file input; post the comment; check the URLs anonymously before editing the README.

### 2026-12-04 — GitHub attachments for README images need a created issue
- **Context:** README images were moved out of Git to `github.com/user-attachments` URLs.
- **Finding:** files dragged into an unsubmitted new-issue draft got URLs that returned 404 without login; after the issue was created the same URLs returned 200.
- **Evidence:** `curl -L` on the five URLs before and after issue #13 was created, checksums equal to the removed files.
- **Action:** create the issue first, then verify every URL anonymously before deleting local images.

### 2026-12-04 — A design canvas can change under you between publishes
- **Context:** publishing regenerated boards to the Claude Design canvas.
- **Finding:** the canvas page re-saved `canvas.json` and a board (cosmetic changes) a minute before a publish; the version id also changes after asset uploads.
- **Evidence:** publish warning on version `1796374977-ff0b`; `list_files` checksums differed only for those two files.
- **Action:** when the version differs from your last publish, compare checksums and base `canvas.json` on the live copy.

## What Works

- **2026-11-28** · evals — First model-backed runs (single run each, claude-haiku-5-5 under test, claude-sonnet-5-5 judge): `hrm-postgres` 5/5 practices, `domain-transaction-reviewer` 5/5, `security-reviewer` 5/5, `spring-backend-architecture` 4/5 in two runs (a different practice missed each time), workflow 6/6. Do: use `eval:repeat` before comparing skill versions; one run is not a pass rate. Evidence: `evals/results/history.jsonl` (local, gitignored).

## What Doesn't Work

## Codebase Patterns

## Tool & Library Notes

- **2026-11-28** · harness — Agents have no `hrm-` prefix, so a session started with `--add-dir` to another repository that defines agents with the same names (for example `implementer`, `plan-verifier`) loads both. Do: start HRM sessions without `--add-dir`, or add other repositories only for read-only comparison. Evidence: this session's agent list with dev-digest and GM Vocabulary added.

- **2026-11-28** · harness — Agent definitions are read at session start: changing an agent's `tools` mid-session does not affect a launch in the same session (the plan verifier launched in that session still lacked `Write`). Do: verify agent edits in a fresh session. Evidence: first harness session, 2026-11-28; workflow evals in fresh sessions pick up current definitions.
- **2026-11-28** · harness — Project `.claude/settings.json` `enabledPlugins: false` disables a user-scope plugin only inside this repository. Do: check with `claude plugin list` from the repo and from another directory. Evidence: `claude plugin list` run in and outside the repository on 2026-11-28.

- **2026-11-28** · harness — The PR self-review gate (`gate.sh`) allows everything while the branch has no commits: `git rev-parse --abbrev-ref HEAD` fails, so `report_path` returns early. Do: do not rely on the gate before the first commit. Evidence: `.claude/skills/pr-self-review/assets/gate.sh` `evaluate()`; `gate.sh base` exit 128 on 2026-11-28.

### 2026-11-29 — Large spec revisions hit spec-creator's turn limit; resuming costs more than a fresh run
- **Context:** SPEC-01 revisions 3 and 3.4 of the foundation slice (fix lists of 12–31 items on a 1.6k-line spec).
- **Finding:** both runs used about 105 tool uses, stopped at `maxTurns: 40` and needed a resume via SendMessage. The resumed runs re-read 8.9M and 8.6M cached tokens, against 3.5M for a comparable revision (rev 3.3) that finished without a resume.
- **Evidence:** `node .claude/skills/workflow-retro/assets/collect.mjs` for sessions c3758510 and 03818b61 (spec-creator a30292, a3a887, ab58c3); `docs/retros/2026-11-29-foundation-data-model.md` H2, D-4.
- **Action:** `maxTurns` is now 80 and the agent returns `## Done / remaining` near the limit. For a fix list over about 15 items, split it into launches by item range; continue with a fresh agent and the remaining-items list rather than resuming a large context.

### 2026-11-30 — Opus subagents plus three review rounds exhausted the monthly spend limit in one slice
- **Context:** slice 2 (contract-first OpenAPI) ran brainstorm, planner, four `spec-creator` revisions, two verifier rounds and three review rounds with four lanes each; six agents were on `model: opus`.
- **Finding:** subagents used about 5–6M tokens in total (per-run usage in the task notifications: reviewers 160k–450k per round, `spec-creator` 230k–365k per revision). The monthly spend limit was hit three times mid-slice. The main drivers were re-reading the ~1,900-line SPEC-01 in every round and fixing SUGGESTIONs, which triggered SPEC revisions 3.6–3.8 and further rounds.
- **Evidence:** task notifications in session 1767a56e (2026-11-29/30); `docs/plans/2026-11-29-contract-openapi.evidence.md` review ledger F1–F92.
- **Action:** all agents now default to `model: sonnet` (pass `model: opus` on a single launch only when the owner asks). Give reviewers narrow SPEC ranges; repeat review rounds only for WARNING/CRITICAL; batch SUGGESTIONs into one main-session pass. New agent definitions load only in a new session.

### 2026-12-09 — Capturing canvas boards locally: render the board body and inline the logo blob
- **Context:** the 16 SPEC-05 frames were captured as PNG assets after the design freeze (`docs/design-frames.md`).
- **Finding:** a board `.dc.html` renders only inside the canvas: its styles sit in `<helmet>`, its body between `</helmet>` and `</x-dc>`, and the logo is `<img src="/_blob/ba9473819ff2038fa9f6f00ecd4cef4c">`, which resolves only on the canvas, so a local render shows an empty logo box. Rendering helmet plus body with Playwright `page.setContent` at the board's `$preview` size, with `{{…}}` holes replaced and the logo (read with `read_asset`) inlined as a data URI, gives 1× captures like the SPEC-04 frozen assets. The repo's Playwright expected Chromium headless shell revision 1255, which was not installed on this machine; launching with `executablePath` of the installed revision 1234 worked.
- **Evidence:** asset `0e0c5efda9411482fb893ede6d0e03a6` (`confirm-1280-review.png`) next to `95ee3c6e8fd69863766ad28d409183a6` (`coverage-1280-candidates.png`); on 2026-12-09 `~/Library/Caches/ms-playwright` held headless shell 1200, 1228 and 1234, and `chromium.launch()` failed naming 1255.
- **Action:** for frame captures, extract helmet and body, inline every `/_blob/` image, render at 1× and upload with `upload_asset`; run `npx playwright install chromium` in `apps/web` or pass `executablePath` of an installed headless shell. Keep the render scripts outside the repository (no screenshots in the repo).

### 2026-12-10 — Redrawing the page behind a frame from the built screen: serialize the live DOM with inline computed styles
- **Context:** the SPEC-05 frames had to show the shipped SPEC-04 page behind the window, and the panel had to show a new accordion that was not built yet.
- **Finding:** hand edits of board markup would not reach the built geometry: besides the known text differences, the calendar title row, row heights and panel header were 6–8 px off. Walking the live `app-shell` of the browser-mock build and writing each element with its computed styles inline (sizes from `getBoundingClientRect`, custom elements as `span`, inputs and `::before` dots as spans, fixed and sticky made absolute and relative) renders within 1 px of the app. Four traps: browser default margins, padding and borders of `h2`, `p`, `dl`, `dd` and `button` must be written as explicit zeros; a `<div>` inside a `<p>` closes the paragraph when the board is parsed; the page's own z-indexes (sticky header 30, drawer) cover the board's window scrim (20) unless the inserted page gets `isolation:isolate`; a new design can be prototyped by inserting inline-styled markup into the live DOM before serializing. A fifth trap showed only on the canvas: fixed sub-pixel widths on one-line text wrapped there ("24 h → 32 h of 40" with "h" on the next line) although local 1× and 2× renders were clean; one-line text must size to its own content with `white-space:nowrap`.
- **Evidence:** board render of `confirm-1280-panel-preview` against the app capture after insertion: 1,559 differing pixels, all 1 px text offsets; boards published as canvas version `1796901443-9eb4`, captures in `docs/design-frames.md`. Boards grow from about 60 KB to 220–330 KB.
- **Action:** to bring a frame in line with the built page, serialize from the browser-mock build (`open` in `apps/web/scripts/coverage/support.mjs` with the scene's answers) instead of editing board markup, keep the board's window and notification parts, diff the render against an app screenshot, and stress-test every board with 0.3–0.6 px extra letter-spacing at 2× for text that wraps inside a one-line box before publishing. Keep the scripts outside the repository.

## Recurring Errors & Fixes

### 2026-11-28 — Agent worktrees start from `main`, not from the current branch
- **Context:** `doc-writer` (isolation: worktree) wrote ADR-0001 during the foundation slice on branch `plan/foundation-data-model`.
- **Finding:** the worktree was created from `main` (`d1c0ea6`), so the branch's committed SPEC-01 and plan were absent; the agent read them from the main checkout by absolute path, and its file had to be copied back. `.claude/worktrees/` was also not git-ignored.
- **Evidence:** `git -C .claude/worktrees/agent-afa3ca327d92fd380 log` showed `d1c0ea6`; `git check-ignore .claude/worktrees` failed before the fix.
- **Action:** give worktree agents absolute paths to branch-only files and integrate their output by copying into the branch; keep `.claude/worktrees/` in `.gitignore`; remove the worktree and its branch after integration.
- **Correction 2026-11-29:** the failure recurred in the same slice (doc-writer runs a3ec22 and a076a2: write failures, 5 resumes, $7.79 of doc-writer's $8.96). `doc-writer` no longer uses `isolation: worktree` and edits the main checkout; the action above still applies to `implementer` and `test-writer`. Evidence: `docs/retros/2026-11-29-foundation-data-model.md` H1.

- **2026-11-28** · evals — In the Claude Agent SDK, `allowedTools` only auto-approves; with `bypassPermissions` every other tool still runs. Workflow evals read files with `cat` via Bash, so the trace saw no reads and 3 of 6 cases failed. Do: pass `disallowedTools` for tools a case does not allow (done in `evals/src/runtime/run-claude.ts`). Evidence: SDK `sdk.d.ts` option docs; workflow tier 3/6 → 6/6 with unchanged expectations.
- **2026-11-28** · evals — A decoy fixture must satisfy every rule of the skill under test: the first `ConfirmAssignmentHandler` decoy lacked a department-scope check, and the model correctly flagged it. Do: review decoys against the skill before blaming the model. Evidence: `.claude/skills/spring-backend-architecture/evals/fixtures/`.

- **2026-11-28** · harness — An unquoted `: ` inside a skill `description` (for example `Trigger terms: …`) is invalid YAML. Claude Code still listed the skill, but strict parsers (gray-matter in `evals/`) fail. Do: quote descriptions that contain `: `. Evidence: `npm run eval:static` failure on `engineering-insights`, fixed 2026-11-28.

## Session Notes

- **2026-11-29** · foundation slice 1 closed as PR #2 (SPEC-01 rev 3.4, ADR-0001/0002 accepted); first `/workflow-retro` (`docs/retros/2026-11-29-foundation-data-model.md`) changed doc-writer isolation, spec-creator turns, reviewer delta rules and `/hrm-delivery` review coverage, raw reports and close steps.
- **2026-12-09** · SPEC-05 design frozen after five review rounds: 16 frames captured as canvas assets (`docs/design-frames.md`), decisions on the canvas (UX decisions page, SPEC-05 row 4, Components → Feedback), CR-006 drafted; spec pass 2 next.
- **2026-12-10** · SPEC-05 panel redesigned with the owner (the chosen card opens with "If confirmed" and the actions "Clear choice" and "Review assignment"); 17 frames redrawn with the page behind taken from the built screen, one new frame for SPEC-04-AC-119; SPEC-05 revision and code next.

## Open Questions
