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
| 6 | Hosted probe on a GitHub-hosted runner | — | manual (runner) | — | **Owed**: after the owner merges, `gh workflow run ai-trace-notion-probe.yml --ref main -f environment=ai-trace` |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| Hosted probe run and full log review | Needs the merged workflow on `main` | S2 close |
| Bot identity match | No expected bot user id is pinned; the probe reports `unverified` (plan Q7) | owner decision |
| Content hash, blocks, verifier, report | Out of scope of S2 by the owner's instruction | S3, S4 |
| `actionlint` | Not installed (KAN-2 H9) | — |

## AC status

No approved FR, BR or AC row is in scope. KAN-3 acceptance (Jira) is checked as the slice proceeds:

| KAN-3 item | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| AC1 read-only access to the two pages from a trusted hosted job | not verified | manual (runner) | probe implemented (#3, #5); run owed (#6) |
| AC6 security constraints (one secret, fixed host, no redirects, no prose in logs, no artifact, pinned actions, main-only) | met for the probe (static) | static + unit + mutation | #3, #5; hosted log review owed |
| AC7 deterministic and tested, canary and capability guard, mutation checks | met for S2 | static | #3, #5 |
| AC2-AC5, AC8, AC9 | not started or not verified | — | S3, S4, S5, S6 |

## Review findings

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | security-reviewer | SUGGESTION | `ai-trace-notion-read.mjs` `TIMESTAMP_IN_LINE` | The timestamp exception was not anchored: `last_edited=<ts>abc` passed the guard | fixed: anchored at both ends; tests for tails and a prefix; mutation checks | 1 |
| F2 | security-reviewer | SUGGESTION | `ai-trace-notion-read.mjs` summary rows | The summary table bypassed `formatLine` | fixed: an unsafe row is replaced by fixed words; test and mutation (this surfaced that the raw label stayed in the row; fixed) | 1 |
| F3 | security-reviewer | SUGGESTION | test strength | `init` keys, timeout and size bounds, `console.log` use were not pinned | fixed: exact `init` key set, `TIMEOUT_MS <= 30 s`, `MAX_BYTES <= 4 MiB`, a single `console.log(line)` | 1 |
| F4 | security-reviewer | SUGGESTION | script, archived pages | An archived or trashed page may answer 200 and counts as reachable | not applied (outside the owner's output allowlist); recorded as plan R9 for S3 | — |
| F5 | security-reviewer | SUGGESTION | workflow environment selector | A selector could name an environment without the secret and fall back to a repository or organization secret of the same name | not applied (kept for parity with `ai-trace-smoke`; the deployment branch policy is the lock); owner choice, plan R10 | — |
| F6 | security-reviewer | SUGGESTION | public log | `last_edited_time` of private pages appears in a public log | accepted owner requirement; plan R10 | — |
| F7 | security-reviewer | SUGGESTION | capability guard | Regex lint cannot catch a `process` alias or a `.constructor` trick; the dynamic request-shape test is the stronger guard | accepted; guard is a lint over human-reviewed code | — |

Independent security-reviewer round 1 (static read, nothing executed): 0 CRITICAL, 0 WARNING, safe to commit and open a PR. Not verified by the reviewer: the redirect error shape of undici on Node 24 (a different shape still fails closed as `network`), whether `GET /v1/users/me` works with Read content only, the Notion status for pages not shared with the integration, the exact `last_edited_time` format, anything about a proxy or redirect on the runner: all need the hosted run.

## Log

- 2026-12-17 S0 reported done by the owner; Q5 and Q6 closed; S2 scope refined by the owner (pages only, identity check, no blocks or hashing).
- 2026-12-17 probe, workflow, tests and mutation runs written on branch `feature/KAN-3-ai-trace-notion-probe` from `main` `629b67a`. Independent security review round 1 done (0 CRITICAL); suggestions F1 to F3 applied, F4 to F7 recorded. 228 tests. No hosted run yet: it needs the merge.
