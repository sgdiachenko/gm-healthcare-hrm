# Retro: shift coverage read side (S17, S18, owner review) — 2026-12-06

Session: Claude Code `f69235b4` · Workflow: plan-verifier → plan-verifier + 3 reviewers (+ one `/code-review` general-purpose run) → 2 reviewers → 2 reviewers → owner review of the PR → architecture-reviewer, then PR #14 merged. The build and all fixes were done by the main session (single-agent); agents only verified and reviewed.

## Summary

Tokens: 3,712k in-new / 182,039k cache-read / 611k out (main 60% of in-new) · Agents: 11 started / 10 launched, 0 launch failures · Active 3.4 h main / wall 17.3 h (includes the night between two days) · Cost estimate $33.60 (main $26.33, agents $7.27) · Biggest cost: the main session's long context, then plan-verifier round 1 ($1.93) · Biggest lesson: the agents' rounds were cheap and closed their findings, but most of the rework (12 commits, 13 hours later) came from the owner's visual and keyboard review of a draft PR, which no check had exercised.

Scope limit: this is one session. W1–W4 (earlier sessions) are not in these numbers.

## Metrics

- Main session: 2238k in-new · 168291k cache-read · 391k out (cache hit 99%), 303 assistant turns, active 3.4h / wall 17.3h
- Subagents: 1474k in-new · 13748k cache-read · 221k out
- **All: 3712k in-new · 182039k cache-read · 611k out** (thinking inside output: 231k)
- Agent launches: 10 in 5 batches; started 11; **launch failures 0**
- **Cost: $33.60**; main $26.33 (list prices from `assets/prices.json`, an estimate, not a bill)

### Launch order table (script output)

| # | batch | agent | task | model | prompt | shared prompt sentences | result |
|---|---|---|---|---|---|---|---|
| 1 | 1 | plan-verifier | Verify shift coverage slice | sonnet-5-5 | 1.3k chars | — | started |
| 2 | 2 | plan-verifier | Re-check open verification rows | sonnet-5-5 | 1.2k chars | 10% | started |
| 3 | 2 | domain-transaction-reviewer | Domain and transaction review | sonnet-5-5 | 1.2k chars | 63% | started |
| 4 | 2 | architecture-reviewer | Architecture review of slice | sonnet-5-5 | 1.1k chars | 71% | started |
| 5 | 2 | security-reviewer | Security review of slice | sonnet-5-5 | 1.2k chars | 57% | started |
| 6 | 3 | domain-transaction-reviewer | Round 2: domain fixes | sonnet-5-5 | 1.1k chars | 27% | started |
| 7 | 3 | architecture-reviewer | Round 2: web fixes | sonnet-5-5 | 1.3k chars | 30% | started |
| 8 | 4 | domain-transaction-reviewer | Round 3: lost-connection fix | sonnet-5-5 | 1.0k chars | 20% | started |
| 9 | 4 | architecture-reviewer | Round 3: directory refusal latch | sonnet-5-5 | 512 chars | 25% | started |
| 10 | 5 | architecture-reviewer | Review owner-change data flow | sonnet-5-5 | 1.9k chars | — | started |

The eleventh started agent is the `/code-review medium` general-purpose run (`ae863b`), launched by the skill, not by a Task call.

### Per agent

| agent | task | active | tool uses | errors | resumed | tokens (in-new · cache-read · out) | cache hit | cost |
|---|---|---|---|---|---|---|---|---|
| plan-verifier:a1ae76 | Verify shift coverage slice | 6m | 124 | 1 | 0 | 285k · 6988k · 52k | 96% | $1.93 |
| plan-verifier:a57779 | Re-check open verification rows | 3m | 51 | 0 | 0 | 140k · 1227k · 29k | 90% | $0.76 |
| domain-transaction-reviewer:a2e8c9 | Domain and transaction review | 2m | 50 | 0 | 0 | 155k · 670k · 21k | 81% | $0.66 |
| architecture-reviewer:ad88b1 | Architecture review of slice | 3m | 78 | 0 | 0 | 181k · 1492k · 26k | 89% | $0.86 |
| security-reviewer:a03817 | Security review of slice | 2m | 74 | 0 | 0 | 129k · 679k · 19k | 84% | $0.58 |
| general-purpose:ae863b | `/code-review medium` | 3m | 30 | 0 | 0 | 268k · 1533k · 20k | 85% | $1.03 |
| domain-transaction-reviewer:a60037 | Round 2: domain fixes | 83s | 36 | 2 | 0 | 88k · 520k · 12k | 85% | $0.40 |
| architecture-reviewer:aeca64 | Round 2: web fixes | 88s | 24 | 0 | 0 | 67k · 174k · 12k | 72% | $0.31 |
| domain-transaction-reviewer:a8bad4 | Round 3: lost-connection fix | 78s | 22 | 0 | 0 | 68k · 235k · 12k | 78% | $0.31 |
| architecture-reviewer:afdf6e | Round 3: directory refusal latch | 27s | 7 | 0 | 0 | 32k · 40k · 3.4k | 56% | $0.12 |
| architecture-reviewer:a6cfcf | Review owner-change data flow | 2m | 20 | 0 | 0 | 60k · 190k · 14k | 76% | $0.31 |

## Launch order

```mermaid
flowchart TD
  B1["batch 1 (12-05 22:29): plan-verifier round 1"] --> B2
  B2["batch 2 (22:43): plan-verifier round 2 + domain + architecture + security (+ code-review)"] --> B3
  B3["batch 3 (22:55): domain + architecture, round 2"] --> B4
  B4["batch 4 (23:05): domain + architecture, round 3"] --> GATE["S18 closed 23:54 (791218f)"]
  GATE --> OWNER["12-06 10:56 to 14:03: owner review of PR #14, 12 commits"]
  OWNER --> B5["batch 5 (12:47): architecture-reviewer on the owner-change data flow"]
  B5 --> LAST["2 commits after it: balance at right, AbortSignal and cache"]
  LAST --> MERGE["merge 14:11"]
```

Critical path: the owner review (about 3 h of owner time with the main session fixing), not the agents; every agent batch took 27 s to 6 min. Batch 2 ran four reviewers in parallel with no dependency between them; rounds 3 and 4 each ran two. Nothing was sequential that could have been parallel. Wall time is mostly the overnight pause between 23:54 and 10:56 (about 11 h).

## What was hard

- **R1.** The slice's biggest cost was rework after review: 12 commits between 10:56 and 14:03 on 12-06 came from the owner opening the draft PR in a browser (Enter with autofilled values, whole page "reloading", long names, sort note, balance position, dashed selection, week controls below 1024 px). The browser scripts were green (82 + 5 + 7 named assertions, 57 axe scans) because none drove autofill, a long seed name, a held key or a week change with a screen recording. Evidence: commit list above; owner messages of 12-06. Impact: about 3 h of owner time and roughly the extra $6.80 against the previous slice. Agent: none (main session and process).
- **R2.** A wrong claim by the main session: "Enter works" was stated from code reading, and the owner showed it did not with autofill; it was fixed in `31a673f` after a headless-browser repro. Evidence: the owner's repeated message, `sign-in.spec.ts`, `syncFilledFields`. Impact: one extra round and trust cost.
- **R3.** Reviewers (architecture-reviewer, security-reviewer, plan-verifier) have no command access, so they could not diff the contract against `main` or run a test; they reported that as gaps (table below). The verifier needed 124 tool uses and the only agent error of note (1) in round 1.
- **R4.** The environment: the main-session error list starts with `core-verify` exit 127 (Maven in `/private/tmp` was cleaned) and a stale self-review report blocking a combined refresh-and-merge command.

## What was easy

- Rounds 2 and 3 were targeted: a prompt of 512 to 1.3k characters with the finding ID and the fix commit, an answer in 27 s to 88 s, 7 to 36 tool uses, $0.12 to $0.40 each. This is the pattern to copy: name the finding, the file and the test that must fail on the old code.
- Review round 1 gave one fixed and testable finding each (F1–F8, F10), accepted by the owner without changes; the deferred set (F11, F12, F14–F20, F22) was decided in one answer.
- No launch failure in 10 launches; the 2026-12-03 slice had one.

## Duplication

- Files read by 4 to 7 agents: `coverage-page.ts` and `coverage-controller.ts` (7 agents each), `specs/2026-12-03-shift-coverage-read.md` (5), `coverage-queries.ts` and `team-hours-controller.ts` (5), the brief (4). For the two web files that is expected (the web reviewers need them), but the spec of about 850 lines was read in different slices by five agents. Impact: moderate; the brief already names sections per lane.
- Shared prompt sentences in batch 2 were 57–71% (output format, the brief path, the SPEC-04 full-read assignment). They belong in the three reviewer agent files. Hypothesis: a saving of about 400 characters per launch, not a cost issue.
- Resumes: none, so no resume cost.
- The same finding was restated by the main session in the evidence ledger, the PR description and chat; each was needed by a different reader.

## What was missed

Gap-closure table from the agents' own gaps:

| agent | gap | closed by | status |
|---|---|---|---|
| domain-transaction a2e8c9 | nothing executed: tests, `fixtures:check`, V004 digest, query plans unverified | main-session checks (evidence #71 onward, V005/V006 digests pinned as F13) | closed |
| domain-transaction a2e8c9 | V005 SQL text and fixtures generator not read | digest pin (F13) plus `SeedExampleEquivalenceTest` | closed for content, open for a line-by-line read (no one) |
| architecture ad88b1 | no diff of `openapi.yaml` against `main` | hosted CI contract job green on `4f47faf` | closed |
| architecture ad88b1 | mock-to-live equivalence not verified | `SeedExampleEquivalenceTest` (evidence rows 71, 212) | closed |
| security a03817 | web files other than page, controller, queries, panel state; shell; CSRF handler; data-source config unread | nobody | open-deferred (only F11 was raised) |
| plan-verifier round 2 | NFR-4 keyboard, SPEC-01-AC-390 partial | F9, F10 fixed | closed |
| plan-verifier round 2 | S16 unmet without owner acceptance | owner on 12-06 | closed, but 11 h later than the agents |

Later phases that found what an earlier one should have:

- **R5.** F23 (CRITICAL: the old week showed under the new week when one read failed) and F24–F28 came only from the owner-change review in batch 5, after the owner-driven change had been built. The change was a design decision of the owner (keep the shown week), so there was no review before it, which is reasonable, but it shows data-flow changes in the web controller need a review of their own.
- **R6.** Two commits came after batch 5 and had no independent review: `2949676` (balance at the right edge, a style change) and `4f47faf` (AbortSignal cancellation and "cache only what the user has seen": new data-flow code, new `seenWeeks` effect). It had unit tests and browser checks, and CI was green, but the same kind of code produced a CRITICAL an hour before. Hypothesis: a review of `4f47faf` would find at least one WARNING; not verified.
- The design boards diverged from the built screens and were updated after the merge: 44 boards and two new ones (this session, canvas version `1796559852-93f1`). The record of what differs was in chat only.
- Mockups: no agent saw them (no images are supplied by the brief; visual parity is manual by design), so the long-name and balance-position differences could only be found by the owner.

## Comparison with previous runs

| Run | Cost | In-new | Agents started | Wall | Lesson |
|---|---|---|---|---|---|
| 2026-11-29 foundation | $113.31 | 12,807k | 33 | 82,080 s | partial reading of a long spec kept rounds open |
| 2026-12-03 UI-SHELL-01 | $26.77 | 3,121k | 14 | 48,600 s | no visual comparison until the owner did it |
| 2026-12-06 shift coverage read | $33.60 | 3,712k | 11 | 62,280 s | no behavioural browser probe before the PR; owner found the gaps |

Costlier than UI-SHELL-01 by $6.83 (26%) with fewer agents, so the difference is the main session (about $3.7 more: 3.4 h active against 2.3 h) and the review rounds (about $3.1 more), not agent count. The single change that explains most of it is the 12-commit owner-review phase. The lesson of UI-SHELL-01 (visual comparison arrived only with the owner) recurred; this is the second row with it, so it is promoted to a recommendation (R1), not a note.

## Recommendations

| R# | Change | Where | Expected effect | Cost | Confidence |
|---|---|---|---|---|---|
| R1 | Before opening a PR that changes a screen, run a short exploratory browser probe with the live seed: long names, autofill and Enter, fast week changes, keyboard only, widths 600 / 1024 / 1280; record each probe in the evidence file | `docs/harness/delivery.md` (S16 or Close for UI slices), `apps/web/AGENTS.md` | fewer owner-found rounds on the draft PR | 15–30 min per UI slice | medium (2 runs show the pattern) |
| R2 | State behaviour claims about forms and keyboard only after a browser run; a claim from code reading is written as "not run" | `apps/web/AGENTS.md` or `INSIGHTS.md` | no repeat of "Enter works" | none | high |
| R3 | Any commit that changes web data flow (queries, cache, cancellation, placeholder data) after the last review gets an independent review before merge, or the PR lists it as unreviewed | `docs/harness/delivery.md` Close | catch what F23 shows | one cheap reviewer run ($0.3) | medium |
| R4 | Give the command-less reviewers the pre-computed facts they lacked: contract diff against `main`, `git diff --stat`, test results path, in the brief | brief template in `docs/plans/` and the three reviewer agent files | fewer gaps reported | few minutes | medium |
| R5 | Add a "design sync" step to the Close of UI slices: boards updated for changes the owner asked for, listed in `docs/design-frames.md` | `docs/harness/delivery.md`, `docs/design-frames.md` | boards do not drift | about 20 min | medium |
| R6 | Keep the shared output-format sentences in the reviewer agent files, not in each launch prompt | `.claude/agents/{domain-transaction,architecture,security}-reviewer.md` | about 400 chars per launch | low | low |
| R7 | Use a durable Maven location (a project-local wrapper or the home directory) and name it in the profile | `docs/sdd-profile.md` | no exit 127 and no re-download | low | medium |
| R8 | Record in the self-review skill that a report refresh and a `gh pr merge` must be separate commands (the gate hook reads the tree before the command) | `.claude/skills/pr-self-review/SKILL.md` | no blocked merge | one line | high |
| R9 | Note in the Close row that `/workflow-retro` is run by the user (the skill cannot be called by the model) | `docs/harness/delivery.md` | the step is not lost | one line | high |

## Outcome of the owner's choice (2026-12-06)

Applied: R1, R3, R5 (`docs/harness/delivery.md`), R2 (`apps/web/AGENTS.md`), R4 and R6 (`docs/harness/delivery.md` Phase 5), R7 (`docs/sdd-profile.md`), R8 (`.claude/skills/pr-self-review/SKILL.md`).
Two adjustments: R6 is a rule in the Phase 5 text, not an edit of the reviewer agent files, because their output format already lives in `docs/harness/reviewers/*.md` and the repetition was in the launch prompts; R4 is in Phase 5 as well, with no change to the agent files.
Saved as a note only: R9 (the Close row stays as it is; `/workflow-retro` is run by the user, as happened here).
Static harness checks after the edits: `evals` typecheck exit 0, `eval:static` exit 0 (98 tests).

## Not verified

- Only session `f69235b4` was collected; the earlier W1–W4 sessions and the Codex transcripts are not in the numbers.
- Wall time includes a night; active time drops gaps over 5 minutes. The owner's own time is not measured.
- Cost is an estimate at list prices; the subscription is not a bill.
- The count "12 commits from owner review" is from `git log` of 12-06 from `9e708fe` to `4f47faf` (one of them only updates the README images); the causes are from the owner's messages in this session.
- R6 in "What was missed" (a review of `4f47faf` would find a WARNING) is a hypothesis.
- Overlap list is a path-string heuristic; prompt sharing is per sentence.
