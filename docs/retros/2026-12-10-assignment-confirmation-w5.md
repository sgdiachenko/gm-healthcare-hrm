# Retro: SPEC-05 assignment confirmation, W5 verify, review and owner decisions — 2026-12-10

Session: Claude Code `02c1a7bd` · Workflow: plan-verifier → plan-verifier + 3 reviewers (+ one `/code-review` general-purpose run), main session fixed everything (single-agent)

## Summary

Tokens: 2,553k in-new / 64,848k cache-read / 336k out (main 43% of in-new, 57% of cost) · Agents: 6 started / 5 launched, 0 launch failures · Active 55 min main / wall 4.7 h · Cost estimate $16.22 (main $9.20) · Biggest cost: plan-verifier round 1 (394k in-new, 106 tool uses, $2.36)

Biggest lesson: the owner saw the built panel only at the visual parity gate (S14), after W4 and before review. They asked for a redesign of the panel (D1–D10, 2026-12-10), so the verifier and reviewer rounds of W5 describe a panel that was then replaced. The review lanes did their job; the order did not let the owner look first.

Scope limit: one session. W1–W4 and the design revision of 2026-12-10 (session `4e2b5a3e`) are not in these numbers.

## Metrics

- Main session: 1096k in-new · 49,792k cache-read · 148k out (cache hit 98%), 134 assistant turns, active 55 min / wall 4.7 h
- Subagents: 1457k in-new · 15,056k cache-read · 188k out
- **All: 2,553k in-new · 64,848k cache-read · 336k out** (thinking inside output: 135k)
- Agent launches: 5 in 2 batches, plus the `/code-review` run started by the skill; started 6; **launch failures 0**
- **Cost: $16.22**; main $9.20 (list prices from `assets/prices.json`, an estimate, not a bill)

### Launch order table (script output)

| # | batch | agent | task | model | prompt | shared prompt sentences | result |
|---|---|---|---|---|---|---|---|
| 1 | 1 | plan-verifier | Verify SPEC-05 slice | sonnet-5-5 | 656 chars | — | started |
| 2 | 2 | plan-verifier | Verify open rows, round 2 | sonnet-5-5 | 565 chars | 0% | started |
| 3 | 2 | domain-transaction-reviewer | Review write transaction | sonnet-5-5 | 605 chars | 25% | started |
| 4 | 2 | architecture-reviewer | Review contract and data flow | sonnet-5-5 | 470 chars | 25% | started |
| 5 | 2 | security-reviewer | Review authorization and data exposure | sonnet-5-5 | 460 chars | 25% | started |

### Per agent

| agent | task | active | tool uses | errors | resumed | tokens (in-new · cache-read · out) | cache hit | cost |
|---|---|---|---|---|---|---|---|---|
| plan-verifier:a1d64d | Verify SPEC-05 slice | 7m | 106 | 0 | 0× | 394k · 7,409k · 63k | 95% | $2.36 |
| plan-verifier:aba8fc | Verify open rows, round 2 | 4m | 46 | 0 | 0× | 200k · 1,737k · 43k | 90% | $1.10 |
| domain-transaction-reviewer:ac3e86 | Review write transaction | 2m | 39 | 0 | 0× | 215k · 1,163k · 18k | 84% | $0.84 |
| architecture-reviewer:a95c45 | Review contract and data flow | 3m | 35 | 0 | 0× | 258k · 2,042k · 26k | 89% | $1.11 |
| security-reviewer:aaa22e | Review authorization and data exposure | 2m | 40 | 0 | 0× | 178k · 1,248k · 16k | 88% | $0.73 |
| general-purpose:a5f1d1 | `/code-review medium` | 3m | 21 | 0 | 0× | 212k · 1,458k · 21k | 87% | $0.89 |

## Launch order

```mermaid
flowchart LR
  B1["batch 1: plan-verifier (round 1)"] --> M["main session: fixes, owner decisions"]
  M --> B2["batch 2, in parallel"]
  B2 --> V2["plan-verifier (round 2)"]
  B2 --> D["domain-transaction-reviewer"]
  B2 --> A["architecture-reviewer"]
  B2 --> S["security-reviewer"]
  B2 --> C["/code-review (general-purpose)"]
  V2 --> E["main session: fixes, no third round"]
  D --> E
  A --> E
  S --> E
  C --> E
```

Critical path: verifier round 1 (7 min), then the main session's fixes (F6: tests for 14 SPEC-01 criteria), then the longest of batch 2 (verifier round 2, 4 min). The agents worked about 21 minutes in total; the rest of the 4.7 h wall is main-session work and owner pauses (hypothesis: the script cannot separate them).

Batch 1 had to precede batch 2: round 2 re-checks the rows round 1 left open. Batch 2 is as parallel as the lanes allow. Nothing sequential could have run in parallel; the `/code-review` run could have joined batch 1 (it needs only the diff), which would have given F22–F24 a round earlier (hypothesis).

## What was hard

- **R1** The first verifier needed 106 tool uses (median of the others 40). Evidence: per-agent table. The plan listed no SPEC-01 criteria for the manual path, so the verifier had to search the 2,000-line data-model spec for them and found 14 with no test (ledger F6). Impact: the biggest agent run and a test-writing step at W5 instead of W2. Agent: plan-verifier (cause: the plan, see R-a below).
- **R2** Reviewers could not check test results. Domain and security both list "surefire summaries / evidence not read" as gaps; security says it "did not verify that the cited `api-live` tests passed". Impact: `api-live` claims stayed `pending` for those lanes, and the main session carried them.

## What was easy

- Reviewer prompts were short (460–656 chars against 1.0–1.3k chars in the previous run) and shared sentences fell to 0–25% (previous run 57–71%). The brief path plus the pre-computed diffs (`core-main.diff`, `stat.txt`) did the work: three reviewers read the same diff file by path instead of each running a search. Pattern to keep: question + brief path + diff paths. This confirms retro 2026-12-06 R4 and R6.
- 0 errors, 0 resumes, 0 launch failures in six agents; round 2 of the verifier cost 46 tool uses against 106 because it got only the open row IDs.
- `/code-review` was the cheapest lane ($0.89, 21 tool uses) and found three WARNINGs the specialists did not (F22, F23, F24).

## Duplication

- Files read by 3–5 agents: the brief (5 agents), `docs/sdd-profile.md` (4), the SPEC-05 spec (4), `ConfirmationTest.java` (4). The brief and the diff files are the intended hand-off; the profile and the spec are the sources each lane needs. Nothing to cut. Hypothesis: `docs/sdd-profile.md` (about 120 lines) is read by four reviewers although the brief already names its checks; a one-line "checks to expect" in the brief would save four reads, a few thousand tokens each.
- Repeated boilerplate: one sentence, ×3, about 186 chars ("…brief.md (diffs:"). Negligible.
- No resumed agent, so no cache-read inflation from resuming (previous runs: see retros of 2026-11-29).

## What was missed

- **R-a** The plan of 2026-12-09 left out 35 SPEC-01 criteria of the manual path; the verifier found 14 untested ones in round 1 (F6), fixed with tests in this PR. Same cause as in the session notes of 2026-12-09: the planner did not read SPEC-01 although the brief named it. Impact: a late test-writing step and 14 criteria that would have shipped untested. Agent: implementation-planner (earlier session).
- **R-b** The three WARNINGs F22–F24 (a request accepting no JSON committed the assignment and answered 500; a session ending mid-POST forgot the command; notifications pushed off screen) were found by `/code-review` only, not by the three specialist lanes. Impact: shows the specialist lanes' read scope (the gaps below) is narrower than the diff.
- **R-c** The panel redesign. At S14 (visual parity gate and exploratory pass, 2026-12-10) the owner first saw the built panel next to the frames; the notification overlap (F5, found at W4) was already a symptom. Decisions D1–D10 replaced the pinned "If confirmed" block, the 44 px buttons and the notification floor, after verification and review had run. Impact: spec revision, new frames, a new plan and a second implementation pass (this PR continues in the plan `2026-12-10-spec05-design-revision`). Agent: none; the order of the owner's look.
- **R-d** F8 (the client adds 1 to the shift version; the contract said versions are compared for equality only) was found by the architecture reviewer in W5, though ADR-0011 was written at W1. The contract text was fixed afterwards (contract 1.1.2). Impact: a contract wording change late in the slice.

### Gap-closure table

| Agent | Gap | Closed by | Status |
|---|---|---|---|
| domain-transaction-reviewer | SPEC-01-AC-123, 124, 126, 190, 229–231, 234, 235, 244, 258, 431, 436, 456 recorded as not verified (F6) | main session: `ConfirmationBoundaryTest`, `ConfirmationFailureTest`; AC-244 partial | closed except AC-244 (open-deferred, evidence "Owner decisions of 2026-12-10") |
| domain-transaction-reviewer | AC-388, 455, 395–397 partial (no `EXHAUST_POOL` run, no failing runs for AC-455) | not closed | open-deferred (F3, owner) |
| domain-transaction-reviewer | no live 40P01 deadlock, proven by injected SQLSTATE only | not closed | open-deferred |
| domain-transaction-reviewer | not read: surefire summaries, `SqlProbe`, `Fixtures`, `Api`, `NoFaultInjectionInMainTest` body | main session ran the checks (evidence "Checks run") | closed for results; test bodies unread (hypothesis) |
| architecture-reviewer | no tests, builds or browser scripts run; mock-to-live parity by reading only | main session checks #34–#37 | closed |
| architecture-reviewer | not read: `core-test.diff`, browser scripts, generated client, example JSON | no other lane read them either | open-deferred (hypothesis: covered by the browser runs) |
| security-reviewer | `core-test.diff` in full, `contract.diff`, mock handlers, CSS, script bodies, most web specs | not closed by an agent | open-deferred |
| security-reviewer | cited `api-live` tests not verified as passed | main session recorded the results in the evidence file | closed by the main session, not by a reviewer |

## Cost hot spots

- By in-new: plan-verifier:a1d64d 394k, architecture-reviewer:a95c45 258k, domain-transaction-reviewer:ac3e86 215k (`/code-review` 212k is next). By output: a1d64d 63k, aba8fc 43k, a95c45 26k. The first verifier is the largest and its size is explained by R1 above; the others are in line with the previous run.
- Main session: 43% of in-new, 77% of cache-read, 57% of cost; thinking is 135k of 336k output (40%). Active time is 55 min against 4.7 h wall.
- Model choice: all agents on `sonnet-5-5`; no job here clearly needed more, none clearly less.

## Comparison with previous runs

Previous run of the same type (`2026-12-06`, shift coverage read, session `f69235b4`): 3,712k in-new, 182,039k cache-read, 611k out, 11 started / 10 launched, $33.60, main active 3.4 h.
This run: 2,553k in-new (−31%), 64,848k cache-read (−64%), 336k out (−45%), 6 started / 5 launched, $16.22 (−52%), main active 55 min.
Cheaper. The single change that explains most of it (hypothesis): two review rounds instead of four batches, because the main session fixed the findings of round 1 without a third round (F7–F10, F22–F24 were closed by the main session, no round-3 reviewers), and the reviewer briefs were short. Not comparable: this session covers W5 only; the previous one covered a whole slice's verify, review and close.

## Recommendations

| R# | Change | Where | Expected effect | Cost | Confidence |
|---|---|---|---|---|---|
| R1 | For a UI slice, show the owner the built screen (mock build, a few minutes) at the end of the first browser-mock wave, before verify, review and the parity gate; record the owner's remarks in the evidence file | `docs/harness/delivery.md` Phase 2 or 3 | design changes come before 20 tests and 4 review lanes, not after | about 15 min of owner time | medium (one case) |
| R2 | The planning brief asks `implementation-planner` for the list of criteria in scope of every source it relies on (SPEC-01 included), and the main session checks the planner's "Not checked" against those sources before saving the plan (this is R-a of the session notes of 2026-12-09) | `docs/harness/delivery.md` Phase 1; `.claude/agents/implementation-planner.md` | no 14-criteria hole found by the verifier at W5 | one paragraph | high |
| R3 | Before recommending an alternative to a planner proposal, grep accepted ADRs and approved specs for the topic (the negative-control case of 2026-12-09) | `docs/harness/delivery.md` Principles | no recommendation against ADR-0002 | one line | medium |
| R4 | Name the test-result paths (surefire summaries, browser run outputs) in the reviewer brief, next to the diffs, so that the reviewers' "tests not verified" gap closes | `docs/harness/delivery.md` Phase 5 (brief template) | `api-live` rows leave the "pending" state in review | few minutes per brief | medium (hypothesis: the paths were missing from these briefs) |
| R5 | Run `/code-review` in the first review batch, in parallel with the verifier (it needs only the diff) | `docs/harness/delivery.md` Phase 4–5 | F22–F24-type findings arrive one round earlier | none | low |
| R6 | Keep short reviewer prompts: question, brief path, diff paths; no restated output format | already in `docs/harness/delivery.md` Phase 5 | none new | none | high (confirmed here) |

## Outcome of the owner's choice (2026-12-13)

Applied: R1 (`docs/harness/delivery.md`, new "UI slices: owner look first" before the parity gate), R2 (`docs/harness/delivery.md` Phase 1 and `.claude/agents/implementation-planner.md`), R3 (`docs/harness/delivery.md` principle 8, the later principle renumbered to 9), R4 (`docs/harness/delivery.md` Phase 5, reviewer briefs list the test-result paths).
Saved as a note only: R5 (`/code-review` stays in the second batch; low confidence). R6 needed no edit.

## Not verified

- Only this session was measured. The numbers for W1–W4 and for the design revision of 2026-12-10 (session `4e2b5a3e`) are not included; a whole-slice figure needs them.
- Hand-backs of the six agents were not read through `--handback`; findings come from the script's gap lists, the evidence file ledger (F1–F26) and the session notes.
- Which reviewer briefs lacked test-result paths (R4) is a hypothesis; the briefs were not re-read.
- The wall time of 4.7 h includes owner pauses; the script cannot split them (active time drops gaps over 5 minutes).
- Costs are list-price estimates, not a bill.
