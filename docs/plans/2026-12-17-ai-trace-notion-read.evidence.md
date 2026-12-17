# Evidence: KAN-3 AI-TRACE-02 — read-only Notion requirements integration (S2: access probe)

Plan: `docs/plans/2026-12-17-ai-trace-notion-read.md` · Phase: S2 close (stopped for owner review before merge)
Verify round: n/a (no FR, BR or AC row is verified by S2; CR-006 and CR-007 are only read for access) · Review round: 1/3 · Extra instructions: owner's brief of 2026-12-17 (probe first; pages only; no blocks, pagination, normalization, hashing or analysis; no Claude token; do not touch PR #22, the baseline, the AC map or CR-007; stop before merge)

## Environment

- Claude Code 2.1.349 · OS: macOS (Darwin) · Runtimes used: Node 24.15.0 (`evals`); no JDK, PostgreSQL, browser or network call to Notion

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | S0 owner prerequisites: Notion integration capabilities screenshot; page access for three pages; GitHub Environment `ai-trace` settings | n/a | manual (owner) | Notion, GitHub UI | Read content only; page access Feature Specification v0.2, CR-006, CR-007; no parent pages or databases; main only; administrator bypass unchecked; no Environment variables; both secrets exist. No value shown or read. The token's identity and access are **not verified** until the hosted run |
| 2 | State re-read before implementation: `gh pr view 22`, `git fetch`, profile row, AC map rows AC-023 to AC-029, CR register | 0 | manual | `gh`, `git` | PR #22 open (`9379f48`, 4 checks green); `main` `629b67a` after PR #25; baseline `docs/product/v0.2.4/`; AC-023 to AC-029 `not started`; CR-006 approved, CR-007 Draft |
| 3 | `npm --prefix evals run typecheck` and `eval:static` after the probe | 0 | static | Node 24.15.0 | 4 files, 228 tests passed (186 before; 42 new: workflow 7, requests 2, results 9, summary rows 1, token handling 11, CLI 2, capability surface 6, plus table-driven cases) |
| 4 | Local run of the probe with a fake `fetch` (no network): four GET requests, three pages, bot identity | 0 | manual | Node 24 | Output lines as designed; identity `unavailable` for a fake body without a bot shape, `unverified` with a bot shape and no pin |
| 5 | Mutations (20 + 3 re-runs): follow or manual redirects; no timeout; no size cap; a blocks request; another origin; print a thrown message; echo the raw timestamp; no version header; POST; read error bodies; no token check; colon in the alphabet; hashing import; identity mismatch ignored; pagination; workflow second secret, job-level secret, any ref, unpinned action, artifact upload | 1 | static | Node 24 | Each failed 1 to 7 tests, except two process notes: the first redirect mutation hit a comment (re-run on the code line: 2 failed) and the size-cap mutation hung the run because the test stream never ended (test changed so the fake stream ends after 64 chunks; re-run: 1 failed). Files restored from backups; `eval:static` back to 227 passed. After the security review, 6 more: unanchored timestamp (head and tail), an extra `fetch` init key, a `console.log` of response data, a table row without the guard, a huge timeout; each failed 1 to 2 tests, except the table row, which survived until a test was added (it also exposed that an unsafe row still carried its raw label; fixed: such a row now reads `unsafe`), then failed 1 |
| 6 | Owner decisions of 2026-12-17 after PR #26 review: identity is a condition of success; environment selector input removed; Q7 resolved as a one-off local read-only call; R9 stays for S3, R10 accepted, H1/H2 open | n/a | manual (owner) | — | Code and tests updated: `identity=match` is the only identity result that succeeds; `mismatch`, `unavailable`, `unverified` fail; fixed `environment: ai-trace`, no inputs |
| 7 | `npm --prefix evals run typecheck` and `eval:static` after those changes | 0 | static | Node 24.15.0 | 231 tests passed after the round-2 review fixes (228 before; identity cases rewritten, tests added for a wrong identity shape and for zero pages). Existing behavioral tests already pin the exact four GET requests (URL set, method, no body, exact header set, exact `init` key set, `redirect: "error"`, signal, no blocks, bounds); no duplicate tests were added |
| 8 | Mutations for the new guards: identity not required (mismatch only); unverified allowed; unavailable allowed; environment selector back; an input added; another environment | 1 | static | Node 24 | Each failed 1 to 2 tests; files restored from backups. After the round-2 review, 4 more: an empty page list succeeding, a weakened job `if`, a person user accepted as the bot, an uppercase id accepted; each failed tests (see log below); `eval:static` back to 231 passed |
| 8a | Q7 one-off local call by the owner: `GET /v1/users/me` with the token from the clipboard through stdin (helper outside the repository, validated UUID only; the first attempt printed `token-malformed` because the clipboard held the command text, not the token; no request was sent) | n/a | manual (owner) | local macOS terminal | The bot UUID was supplied by the owner and pinned in `EXPECTED_BOT_USER_ID`; format checked (lowercase UUID). The token never entered the chat, arguments, files or Claude Code logs. `users/me` worked with the Reader's current capabilities (Read content only), so no permission was widened. Whether the value is the right pin is proven only by the hosted run |
| 8b | `eval:static` after pinning, and mutations: pin emptied; pin uppercase; pin changed by one character | 0 | static | Node 24 | 231 passed. Emptied and uppercase pins each fail 1 test. A one-character change **survives by design**: a static test cannot know the right id; the hosted run (`identity=match` or `mismatch`) is the check |
| 9 | Hosted probe: `gh workflow run ai-trace-notion-probe.yml --ref main` (no input; fixed environment); run `https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50039796982`, merge commit `810cc4a3f7d71b25f4fcda4bca7f8f86c24d5c5c` | 0 | manual (runner) | GitHub-hosted ubuntu runner, Node 24 | Job success, 7 steps successful, 0 artifacts (`gh api`). Lines: `page=feature-spec-v0.2 … http=200 last_edited=2026-12-15T10:33:00.000Z`; `page=cr-006 … http=200 last_edited=2026-12-17T10:26:00.000Z`; `page=cr-007 … http=200 last_edited=2026-12-17T10:26:00.000Z`; `identity=match http=200`; `result=ok pages_ok=3 pages=3 identity=match`. `NOTION_API_TOKEN` masked. The owner cross-checked it through a GitHub connector |
| 10 | Full log of that run, 193 lines, read for leaks (`gh run view --log`): grep for token patterns (`ntn_`, `secret_`, `sk-ant`, `ghp_`, `Bearer`), the token variable names, the bot UUID, names, workspace, e-mail, titles, properties, debug and artifact markers; the job summary via the API | 0 | manual | `gh`, `grep` | 0 token patterns; the only token mentions are three masked `***` inputs; the bot UUID appears 0 times; no name, workspace, title, property or page text (the `workspace` hits are `/github/workspace` paths from checkout); no debug marker; the five probe lines are exactly the expected ones. **The job summary is not readable through the API** (check-run `output.summary` null, 0 annotations): not independently verified from here; the owner can open the Summary tab once |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| Hosted probe run and full log review | Done 2026-12-17 (#9, #10); the job summary was not independently readable | — |
| Bot identity match | The id is pinned (#8a); the match itself is verified only by the hosted run | S2 close |
| Content hash, blocks, verifier, report | Out of scope of S2 by the owner's instruction | S3, S4 |
| `actionlint` | Not installed (KAN-2 H9) | — |

## AC status

No approved FR, BR or AC row is in scope. KAN-3 acceptance (Jira) is checked as the slice proceeds:

| KAN-3 item | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| AC1 read-only access to the two pages from a trusted hosted job | met for access and identity (metadata of three pages, bot match); content comparison owed to S3-S5 | manual (runner) | #9, #10 |
| AC6 security constraints (one secret, fixed host, no redirects, no prose in logs, no artifact, pinned actions, main-only) | met for the probe (static and hosted log review) | static + unit + mutation + manual | #3, #5, #10 |
| AC7 deterministic and tested, canary and capability guard, mutation checks | met for S2 | static | #3, #5 |
| AC2-AC5, AC8, AC9 | not started or not verified | — | S3, S4, S5, S6 |

## Review findings

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | security-reviewer | SUGGESTION | `ai-trace-notion-read.mjs` `TIMESTAMP_IN_LINE` | The timestamp exception was not anchored: `last_edited=<ts>abc` passed the guard | fixed: anchored at both ends; tests for tails and a prefix; mutation checks | 1 |
| F2 | security-reviewer | SUGGESTION | `ai-trace-notion-read.mjs` summary rows | The summary table bypassed `formatLine` | fixed: an unsafe row is replaced by fixed words; test and mutation (this surfaced that the raw label stayed in the row; fixed) | 1 |
| F3 | security-reviewer | SUGGESTION | test strength | `init` keys, timeout and size bounds, `console.log` use were not pinned | fixed: exact `init` key set, `TIMEOUT_MS <= 30 s`, `MAX_BYTES <= 4 MiB`, a single `console.log(line)` | 1 |
| F4 | security-reviewer | SUGGESTION | script, archived pages | An archived or trashed page may answer 200 and counts as reachable | not applied (outside the owner's output allowlist); recorded as plan R9 for S3 | — |
| F5 | security-reviewer | SUGGESTION | workflow environment selector | A selector could name an environment without the secret and fall back to a repository or organization secret of the same name | applied in round 2 by the owner's decision: the selector input is removed and the environment is fixed to `ai-trace` | — |
| F6 | security-reviewer | SUGGESTION | public log | `last_edited_time` of private pages appears in a public log | accepted owner requirement; plan R10 | — |
| F7 | security-reviewer | SUGGESTION | capability guard | Regex lint cannot catch a `process` alias or a `.constructor` trick; the dynamic request-shape test is the stronger guard | accepted; guard is a lint over human-reviewed code | — |

Independent security-reviewer round 1 (static read, nothing executed): 0 CRITICAL, 0 WARNING, safe to commit and open a PR. Not verified by the reviewer: the redirect error shape of undici on Node 24 (a different shape still fails closed as `network`), whether `GET /v1/users/me` works with Read content only, the Notion status for pages not shared with the integration, the exact `last_edited_time` format, anything about a proxy or redirect on the runner: all need the hosted run.

Round 2 (static read, after the owner's decisions; also reviewed the one-off local helper): 0 CRITICAL, 2 WARNING, 6 SUGGESTION, safe to commit and push; helper safe for the owner to run.

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F8 | security-reviewer | WARNING | `ai-trace-notion-read.mjs` result | An empty page list with a matching identity would exit 0 with zero pages checked (reachable only from tests or a future caller) | fixed: zero pages is a failure; test and mutation | 2 |
| F9 | security-reviewer | WARNING | plan R10 | Text said the selector input was kept and removed | fixed | 2 |
| F10 | security-reviewer | SUGGESTION | workflow test | The job `if` was checked with `toContain` | fixed: exact string; mutation | 2 |
| F11 | security-reviewer | SUGGESTION | tests | No identity case for a person user, wrong shape or uppercase id; the default-pin test was weak | fixed: bad-shape cases and a clearer default-pin test; mutations | 2 |
| F12 | security-reviewer | SUGGESTION | helper | A trailing newline from `pbpaste` gives `token-malformed`; run with a clean environment; clear the clipboard; copy the helper out of the scratchpad | fixed (newline stripped, strict pattern still decides); the instructions give `env -i`, the clipboard clear and a temp-directory copy | 2 |
| F13 | security-reviewer | SUGGESTION | evidence F5 | Stale text about the selector | fixed | 2 |
| F14 | security-reviewer | NOTE | pin | Storing the bot UUID in Git is appropriate: an identifier, not a credential; a Git constant is reviewed, tested and triggers the static workflow; token rotation keeps the same bot id | accepted; the owner confirms the pin | 2 |

## Log

- 2026-12-17 S0 reported done by the owner; Q5 and Q6 closed; S2 scope refined by the owner (pages only, identity check, no blocks or hashing).
- 2026-12-17 probe, workflow, tests and mutation runs written on branch `feature/KAN-3-ai-trace-notion-probe` from `main` `629b67a`. Independent security review round 1 done (0 CRITICAL); suggestions F1 to F3 applied, F4 to F7 recorded. 228 tests. No hosted run yet: it needs the merge.
- 2026-12-17 owner decisions after reviewing PR #26: identity is mandatory for success, the environment is fixed, Q7 chosen as a one-off local call. Code, tests, plan and evidence updated on the same branch; security review round 2 and the bot id pin are pending; PR #26 not merged.
- 2026-12-17 security review round 2: 0 CRITICAL; fixes F8 to F13 applied; 231 tests. The bot id pin and the hosted run are pending; PR #26 not merged.
- 2026-12-17 the owner read the bot id locally and supplied the UUID; pinned in `EXPECTED_BOT_USER_ID`; 231 tests. A third independent security review was not run for this one-constant change (no logic changed); the owner can ask for it. The hosted run is owed after the merge; PR #26 not merged.
- 2026-12-17 S2 hosted run passed (`https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50039796982`, merge `810cc4a`); full log reviewed, no leak (#9, #10). S2 verified. KAN-3 stays open (AC2 to AC5, AC8, AC9 and the content comparison are S3 to S6). The three pages answering 200 is not an independent confirmation that nothing else is reachable (plan R21, negative control Q17). Observation O1: `last_edited_time` of CR-006 and CR-007 moved on 2026-12-17 without a text change, probably through connecting the integration (hypothesis); drift detection will use a content hash. S3 plan written, awaiting approval.
- 2026-12-17 consolidation: the Notion playbook was extended (sections 15 to 29: chronology, roles, decision log, changed decisions, failures, security implementation, evidence, file map, replication runbook, metrics, patterns, status matrix, gaps, proposed Definition of Done); four INSIGHTS entries were added (mutation hygiene, ship diagnostics with the first hosted run, the job `if` is not a lock, Atlassian MCP v2). Metrics came from the existing workflow-retro collector (read-only, list-price estimates); no ledger row was written because `/workflow-retro` is a manual skill. A second probe run (50039700044) and its log were also read: identical result, no leak.
- 2026-12-17 retrospectives and cross-agent review: two retro reports (`docs/retros/2026-12-17-ai-trace-kan2-kan3-s2.md`, `docs/retros/2026-12-17-ai-trace-exp-handoff-01-cross-agent-review.md`) and five rows in `docs/retros/ledger.md` were written from the existing collector (Claude sessions cut by time-filtered copies; Codex sessions unpriced). Mixed-scope sessions were not allocated. Duplication checks: no shared message ids between selected sessions; the CR-006 ledger row on the PR #22 branch already counts the two sessions that contain PR #21. Refinements recorded in the Notion playbook section 33: the duration is a heuristic; request-shape tests prove tested behavior, not runtime isolation; a fixed environment does not prove the absence of a same-name higher-level secret; Definition of Done is decided by mandatory acceptance criteria and required evidence modes. An SHA-256 inventory of the EXP-HANDOFF-01 working files and transcripts was prepared outside the repository; nothing was copied or deleted.
