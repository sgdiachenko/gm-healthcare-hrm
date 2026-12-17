# Retro: AI-TRACE-01 hosted CI smoke (KAN-2) and Notion read probe (KAN-3 S2) — 2026-12-17

Session: Claude Code `58a7bd88` · Workflow: single main session with five sequential `security-reviewer` launches (read-only static reviews); no `/hrm-delivery` phases, no parallel batch

## Summary

Tokens: 1,288k in-new / 54,394k cache-read / 358k out (main 82% of in-new, 91% of cost) · Agents: 5 started / 5 launched, 0 launch failures · Active 1.7 h main (+ 16.5 min reviewers) / wall 19.4 h · API-equivalent estimate $12.24 (main $11.18, reviewers $1.05) · Biggest cost: the main session (analysis, reproductions, mutation runs, documents)

Biggest lesson: the first hosted run of an opaque tool failed with no readable reason, and the failure-only diagnostic arrived in a second pull request 14 h 45 min later. Four pull requests merged (#23, #24, #25, #26), two hosted smoke runs (one failure, one pass) and two probe runs (both pass).

Scope limit: one session, cut at 2026-12-17T11:15:49Z (the owner's message reporting the S2 hosted pass). Later turns of the same session (the S3 plan, the consolidation, this retro) are separate scopes and are not in these numbers. The Claude collector has no `--until`; the slice was made by running the unchanged collector on a time-filtered copy of the transcript (see "Not verified"). Mixed-scope sessions are not part of this report.

## Cost and effort, kept apart

| Measure | Value | Basis |
| --- | --- | --- |
| API-equivalent estimated cost | $12.24 (main $11.18, five reviewers $1.05) | Collector, list prices in `assets/prices.json`; an estimate, not a bill |
| Actual billed cost | Unknown, not applicable to a flat subscription. The hosted model run reported $0.00297 (API-equivalent, from the SDK) | Not measurable here |
| Agent active time | Main 1.7 h; reviewers 16.5 min (58 s, 3 min, 89 s, 5 min, 6 min) | Collector (gaps over 5 min dropped) |
| Wall-clock time | 19.4 h (includes the night between the two days and the owner's reviews) | Collector |
| Human effort | Not measured. Proxy only: 20 owner message entries in this scope | Transcript count, not time |
| Independent review cost | $1.05 for 5 reviews (8.6% of the scope), same model family as the implementer | Collector |
| Implementation iterations | 4 pull requests, 9 commits (not counting merges), 2 follow-up rounds on the diagnostic, 3 rounds on the probe | Git, evidence files |
| Verification iterations | 5 independent review rounds, 24 mutation designs in KAN-2 and about 39 in S2, 4 hosted runs, 12 static CI runs, static tests 112 to 231 | Evidence files, GitHub |

## Metrics (script output, scope cut at 11:15:49Z)

- Main session: 1056k in-new · 53,971k cache-read · 315k out (cache hit 98%), 237 assistant turns, active 1.7 h / wall 19.4 h
- Subagents: 232k in-new · 422k cache-read · 43k out
- **All: 1288k in-new · 54,394k cache-read · 358k out** (thinking inside output: 109k)
- Agent launches: 5 in 5 batches; started 5; **launch failures 0**
- **Cost: $12.24**; main $11.18 (list prices, an estimate, not a bill)

Duplication check: assistant lines repeat per content block in the transcript (642 lines for 284 message ids in this session), and the collector keeps one entry per message id; manual line sums double count and were discarded. Parent and subagent usage live in separate transcripts (`subagents/agent-*.jsonl`) and are counted once each. No message id is shared with any other session in this study.

### Per agent (script output)

| agent | task | active | wall | tool uses | errors | resumed | tokens | cache hit | cost |
|---|---|---|---|---|---|---|---|---|---|
| security-reviewer:a319da | Security review of KAN-2 workflow | 58s | 58s | 10 | 0 | 0× | 43k in-new · 77k cache-read · 7.7k out | 64% | $0.19 |
| security-reviewer:af0d34 | Security review of KAN-2 diagnostic | 89s | 89s | 6 | 0 | 0× | 43k in-new · 50k cache-read · 12k out | 53% | $0.23 |
| security-reviewer:a0db7e | Round 2 security review KAN-2 | 3m | 12.0h | 6 | 0 | 0× | 48k in-new · 151k cache-read · 7.5k out | 76% | $0.21 |
| security-reviewer:a2516a | Security review of KAN-3 S2 probe | 5m | 17m | 6 | 0 | 0× | 49k in-new · 55k cache-read · 9.1k out | 53% | $0.22 |
| security-reviewer:a2680f | Round 2 security review KAN-3 S2 | 6m | 42m | 7 | 0 | 0× | 48k in-new · 89k cache-read · 7.3k out | 65% | $0.20 |

## Launch order

```mermaid
flowchart LR
  M[main session: implement, test, mutate] --> R1[batch 1: workflow review, PR 23]
  R1 --> R2[batch 2: diagnostic review, PR 24 round 1]
  R2 --> R3[batch 3: diagnostic round 2]
  R3 --> R4[batch 4: probe review, PR 26 round 1]
  R4 --> R5[batch 5: probe round 2]
```

All five launches were sequential, one per batch; each started after the main session had a stable tree. The critical path is the main session, not the reviewers (16.5 min of reviewer work against 1.7 h of main work).

## What was hard

- **R1 · the first hosted failure.** Run 49881687617 failed after 26 ms with a structured-output message that was a consequence, not the cause. Finding the likely cause took the action source, the SDK types and local reproductions (no credential 8–27 ms, fake token about 2 s); the root cause was never read and stays a hypothesis. Evidence: evidence rows 12–17 of `docs/plans/2026-12-16-ai-trace-ci-smoke.evidence.md`. Impact: a second pull request and about 15 h before the next hosted run. Agent: main.
- **R2 · mutation runs.** One mutation hit a comment and one removed a size cap and hung the test run (a fake stream never ended). Evidence: S2 evidence row 5. Impact: two re-runs and a test change. Agent: main.
- **R3 · tool errors in the main session (3):** a macOS `sed -i` error, an Atlassian call that needed a `cloudId`, and a reconnect after the MCP v1 to v2 migration. None blocked work.

## What was easy

- **R4 · reviewer tasks.** Named files, numbered checks, a fixed output shape (CRITICAL, WARNING, SUGGESTION with file and line, "could not verify", a verdict): 6 to 10 tool uses, 1 to 6 min, 0 errors, hand-backs used with small fixes. Copy this shape.
- **R5 · state re-reads before each slice** (PR #22, baseline row, AC map, CR status) cost a few commands and prevented acting on an old snapshot.

## Duplication

- Files read by two or more reviewers: the workflow, the test files and the scripts, as each round re-reads whole files because the reviewer has no diff. Cost about $0.2 per round, so the duplication is cheap; it still means a round-2 reviewer cannot tell what changed.
- No repeated prompt boilerplate was detected (prompts 2.1k to 3.7k characters, each with its own scope).
- The same finding was restated in the evidence file, the pull request text, the Notion playbook and the chat. Four places for one fact is the documented cost of the "index plus Git" rule.

## What was missed

- **R6 · found later than it should have been.** The unanchored timestamp exception, the table rows that bypassed the line guard, and the empty-page-list success were found by review or by a surviving mutation, not at authoring time. The identity condition and the fixed environment were added only after the owner's review of PR #26.
- **R7 · an earlier snapshot of this session's metrics was taken mid-turn** and published as "before the consolidation"; the reproducible slices in this report replace it.

### Gap-closure table (reviewer gaps)

| Agent | Gap | Closed by | Status |
| --- | --- | --- | --- |
| a319da | No runner run existed; GitHub settings not readable by the reviewer | Hosted run 2; settings read with `gh api` by the main session; settings themselves OWNER-REPORTED | closed (partly) |
| af0d34 | Whether the action sets the execution-file output when the CLI returns `is_error` | Nobody: the diagnostic was skipped in the passing run | open-deferred |
| af0d34 | The first failure's "Not logged in" signature is inferred | Nobody: the secret cannot be read | open-deferred |
| a0db7e | Byte-for-byte equality outside the diff; mutation claims; test execution | Main session (PR diff, mutation and test runs) | closed |
| a2516a | `users/me` works with Read content only | Hosted probe runs | closed |
| a2516a | `last_edited_time` format | Hosted probe runs (`.000Z` seen) | closed |
| a2516a | The redirect error shape of undici on Node 24 | Nobody | open-deferred |
| a2516a | Notion status for a page that is not shared | Nobody (negative control proposed, plan Q17) | open-deferred |
| a2680f | Mutation claims and tests cannot be executed by a read-only reviewer | Main session | closed |

## Comparison with previous runs

No like-for-like baseline: the previous ledger rows are `/hrm-delivery` product slices (spec, plan, implement, verify, review) with 5 to 33 agents; this run is a harness and CI slice with one main session and five sequential reviewers. First retro of this type; this row becomes the baseline. Cost per merged pull request in this scope: about $3.06 (4 pull requests), which is not comparable with the product slices.

## Recommendations (proposals only; nothing applied)

| R# | Change | Where | Expected effect | Cost | Confidence |
| --- | --- | --- | --- | --- | --- |
| R1 | Require a failure-only diagnostic in the plan for the first hosted run of an unfamiliar tool | `.claude/skills/hrm-delivery/templates/plan.md`, `docs/harness/delivery.md` | Avoid a day lost to an unreadable first failure | Small text change | Medium |
| R2 | Give a round-2 reviewer the changed line ranges or the previous finding list | `docs/harness/reviewers/security.md` (brief template) | Cheaper, more focused re-review | Small | Medium |
| R3 | Support `--until` for Claude transcripts in the collector, as the Codex path does | `.claude/skills/workflow-retro/assets/collect.mjs` | Reproducible scoping without a filtered copy | Small code change plus a test | High |
| R4 | Add a scope or mixed-scope note convention to the ledger | `docs/retros/ledger.md` header | Avoid double counting of mixed sessions | Small | Medium |
| R5 | Keep the numbered-check reviewer brief as a template | `docs/harness/reviewers/security.md` | Reproduce the easy pattern | Small | High |

## Agreed harness improvement proposals (HP-1 to HP-7; agreed by the owner on 2026-12-17, not implemented)

Not to be confused with H1 to H11 in the KAN-2 plan, which are security hardening risks and maintenance items. HP-1 to HP-7 were called H-1 to H-7 in the chat of 2026-12-17.

None of these changes a global template, skill, agent or the collector in the pull request that carries this report. Each becomes its own small reviewed pull request with the checks named here.

| Priority | Id | Direction | Related R# | Checks when implemented |
| --- | --- | --- | --- | --- |
| P0 | HP-4 | Reviewer brief template: files, constraints, numbered checks, "could not verify", changed ranges for round 2, pinned revision and hashes, findings that cite evidence | R2, R5 | A dry run on a past diff; static tests |
| P0 | HP-7 | Human Decision Gate after three consecutive PARTIAL or FAIL results without sufficient progress; not an approval and not a license to ignore blocking findings | (cross-agent report R2) | Review by the owner |
| P0 | HP-1 | Definition of Done wording: mandatory acceptance criteria and required evidence modes decide completion; hypotheses, accepted residual risks and optional deferred improvements are recorded but do not block | R1 | `eval:static` (harness-docs) |
| P1 | HP-2 | Plan template: failure-only diagnostic for the first hosted run of an unfamiliar tool; a line for the Playbook entry | R1 | `eval:static`; a dry run on one plan |
| P1 | HP-6 | CI invariants of the security review: fixed environment, one secret per step, no unverified same-name secret fallback | none | Review on the next workflow PR |
| P1 | HP-3 | pr-self-review checklist line: evidence and Playbook entry updated or N/A (not blocking) | R4 | Gate on a clean tree |
| P2 | HP-5 | Collector `--until` for Claude transcripts and a mixed-scope note in the ledger | R3, R4 | A unit test that reproduces the slices (1288k in-new, 12.24 USD) |

## Not verified

- Actual billing is unknown; all USD values are API-equivalent estimates at list prices.
- Human time is not measured; owner message entries are a count, not an effort.
- The Claude collector ignores `--until` (it does not error). This report was produced by running the unchanged collector on a time-filtered copy of the transcript plus the original subagent transcripts; the numbers for the slice at 11:22:10Z (S3 plan) and 11:47:15Z (consolidation brief) were produced the same way: All 1328k in-new / 58,208k cache-read / 392k out, $13.06; All 1438k / 72,438k / 454k, $15.38.
- The five reviewers are the same model family as the implementer, so they are independent of the author's context, not of the model.
- Collector limits apply: active time drops gaps over 5 minutes, the overlap list is a path-string heuristic, and prompt sharing is measured per sentence.
- Codex sessions, ChatGPT conversations and the owner's own review time are not in these numbers.
