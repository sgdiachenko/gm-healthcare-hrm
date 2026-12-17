# Retro: AI-TRACE-01 research chats and EXP-HANDOFF-01 cross-agent review (Claude Code and Codex) — 2026-12-17

Sessions: Claude Code `bb3afd0e`, `6919acf5` (research chats), `36fbb53d`, `fbf90d93` (EXP-HANDOFF-01, Claude side); Codex `01a27038`, `01a27056`, `01a27060` (independent review rounds) and `01a273f7` with its child `01a274ae` (verification and pilot, mixed scope) · Workflow: Claude Code audit and migration plan versions v2 to v2.7, reviewed in eight Codex rounds by hand-off through the owner; no subagent launched by Claude Code

## Summary

Tokens, Claude Code side (4 sessions): 2,101k in-new / 57,799k cache-read / 495k out · Codex side, review rounds only (3 sessions): 859k in-new / 36,352k cache-read / 114k out · Codex mixed session `01a273f7` (with child): 1,026k / 58,218k / 187k, not allocated · Agents: Claude 0/0, Codex 1 child inside the mixed session · API-equivalent estimate: Claude $15.98 (research chats $1.80, EXP-HANDOFF-01 $14.18); Codex has no rate in `assets/prices.json`, so no estimate is given.

Biggest lesson: the independent reviewer found real defects in each round (reproduced bypasses of the plan's own checker in rounds 7 and 8), but the loop never converged: eight plan versions in about 4 h 10 min, and on the last round the owner asked whether the work was going in circles. The decision that ended it (pause the Confluence cutover, go Notion-first) came from the review results and from an access finding in the pilot, not from a passing review.

Scope limit: sessions that mix AI-TRACE with CR-006 or PR #21 are excluded or flagged (below). Nothing here covers ChatGPT or the owner's own time.

## Which sessions belong to what

Claude Code sessions (74 files in the product project folder; a keyword search plus a topic label per session):

| Session | UTC window | Topic | Counted in AI-TRACE metrics |
| --- | --- | --- | --- |
| `bb3afd0e` | 08.12 07:10–07:57 | Public feedback and the read-only traceability audit | yes (research) |
| `6919acf5` | 09.12 08:54–09:01 | More feedback, AI-TRACE direction | yes (research) |
| `36fbb53d` | 13.12 13:28–22:20 | EXP-HANDOFF-01: migration audit, plan v2 to v2.7 against Codex rounds | yes |
| `fbf90d93` | 13.12 22:26 – 14.12 10:44 | Track A pilot and reports | yes |
| `1a26b51b` | 14.12 13:57 – 16.12 15:26 | CR-006 delivery, includes PR #21 | **no, mixed scope** |
| `8ff18e78` | 15.12 18:22 – 16.12 15:26 | CR-006 delivery (PR #22) | **no, mixed scope** |
| `07cb1c6d` | 16.12 14:16–15:26 | CR-006 retro | no (CR-006) |
| `58a7bd88` | 16.12 15:52 – ongoing | KAN-2, KAN-3 | separate report |

`1a26b51b` and `8ff18e78` are already counted, as one row, in the CR-006 retro row of 2026-12-16 ($68.73, 21 agents), which exists only on the unmerged `feature/assignment-removal` branch of PR #22. PR #21 work happened inside them and cannot be separated, so they are **not** added to AI-TRACE numbers: adding them would double count. The PR #22 branch was only read, never changed.

Codex sessions (13 files, 8 to 16 Dec; the two of 8 Dec are compressed and were opened read-only through a decompressed stream):

| File id | UTC start | Project | Class | Counted |
| --- | --- | --- | --- | --- |
| `01a25606`, `01a25716` | 08.12 14:20, 19:17 | gm-trader-cli (empty subagent files) | unrelated | no |
| `01a2697d`, `01a26e93` | 12.12 09:02, 13.12 08:44 | gm-trader-cli (auto-review helper) | unrelated | no |
| `01a270b8`, `01a270bd` | 13.12 18:44, 18:51 | gm-trader-cli, GM Trader | unrelated | no |
| `01a27a21` | 15.12 14:35 | other project (LinkedIn text) | unrelated | no |
| `01a27038` | 13.12 16:24 | EXP-HANDOFF-01 independent review, first attempt (wrong working directory, then corrected) | independent verification | yes |
| `01a27056` | 13.12 16:57 | second attempt in the repository | independent verification | yes |
| `01a27060` | 13.12 17:07 – 14.12 09:38 | review rounds 1 to 8 | independent verification, architecture and migration-plan review | yes |
| `01a273f7` | 14.12 09:52 – 15.12 06:44 | verification of the Confluence staging, AC-008 pilot, CR-003 status fix, and the CR-006 baseline v0.2.4 and brief | **mixed scope** (documentation migration plus CR-006 product work) | reported, not allocated |
| `01a274ae` | 14.12 13:11 | child `cr006_spec` of `01a273f7` | CR-006 product work | counted once, inside the parent |
| `01a27ef4` | 16.12 13:07 | PR #22 merge-readiness advice | CR-006 delivery | no |

Duplication checks: no assistant message id is shared between any two selected Claude sessions or with any other session in the project; the Codex child thread is linked to its parent and counted once by the collector; the Codex files of other projects are excluded by working directory.

## Metrics (script output)

Claude Code, EXP-HANDOFF-01 (`36fbb53d` + `fbf90d93`): 1,768k in-new / 53,757k cache-read / 438k out; $14.18 (8.47 + 5.71); active 2.3 h; wall 8.9 h and 12.3 h (contiguous, with the night); 25 owner message entries. Research chats (`bb3afd0e` + `6919acf5`): 334k / 4,042k / 57k; $1.80; active 21 min; 4 owner message entries.

Codex (model `gpt-6-sol`, no rate in the price table, so no cost):

| Session | in-new | cache-read | out | active / wall | Owner messages |
| --- | --- | --- | --- | --- | --- |
| `01a27038` | 120,284 | 4,738,176 | 12,018 | 11.3 min / 11.3 min | 2 |
| `01a27056` | 117,335 | 1,253,632 | 8,765 | 4.0 min / 4.0 min | 1 |
| `01a27060` | 621,820 | 30,360,320 | 93,277 | 63.9 min / 990.5 min | 29 |
| review rounds, subtotal | 859,439 | 36,352,128 | 114,060 | 79.2 min active | 32 |
| `01a273f7` with child (mixed) | 1,025,876 | 58,217,677 | 186,522 | 112.6 min + 1.2 min child / 1,252 min | 30 |

### Cost and effort, kept apart

| Measure | Value |
| --- | --- |
| API-equivalent estimated cost | Claude $15.98 for the AI-TRACE-scoped sessions; Codex not priced |
| Actual billed cost | Unknown (flat subscriptions; not measurable) |
| Agent active time | Claude 2.7 h (research 21 min, EXP-HANDOFF-01 2.3 h); Codex review rounds 79 min; mixed Codex session 114 min |
| Wall-clock | Eight review rounds spanned 17:08 to 22:21 UTC on 13 Dec (5 h 13 min); the whole EXP-HANDOFF-01 thread from 13 Dec 13:28 to 14 Dec 10:44 UTC |
| Human effort | Not measured. Owner message entries: Claude side 29, Codex review rounds 32 |
| Independent review cost | Codex review rounds: 859k in-new tokens, unpriced, about 49% of the Claude-side in-new tokens (1,768k) |
| Iterations | 8 plan versions (v2 to v2.7) against 8 review rounds, plus 2 earlier re-runs of round 1; 13 findings in the corrected first review, then 17 in later rounds (F1–F4, N1–N4, B1–B3, R1–R3, S1–S3) |

## Rounds and their effect

Times are UTC; the Claude plan versions are the files `hwm-documentation-migration-plan-v2*` in the owner's documents folder.

| Round | Subject | Verdict and main findings (reviewer's words condensed) | Claude Code response |
| --- | --- | --- | --- |
| 1 (three attempts) | Audit and plan v1 | `01a27038`: stopped, the folder was not a Git repository; after the checkout was named, FAIL measured against current `main`. `01a27056`: PARTIAL, audit rests on a 13 Dec branch while `main` is at 6 Dec. `01a27060`: FAIL, the plan breaks its own one-ID-one-page rule and Wave 0 lacks the full FR and AC text; 13 findings (3 CRITICAL, 8 WARNING, 2 SUGGESTION) | Plan v2 and, after the corrected review, v2.1 |
| 2 | v2.1 | Preflight hashes of 7 files pass; Track A PARTIAL; Track B FAIL (a BR-006 hash does not follow the stated normalization; verifier and permissions unverified); rollback PARTIAL (R5 to R8) | v2.2 and a manifest note on refs |
| 3 | v2.2 | Track A PARTIAL; Track B FAIL (rollback could return authority to stale Notion text; banner versus edit-time check; closing state needs a separate record) | v2.3 delta |
| 4 | v2.3 | F1 to F4: Notion return could drop the approved 108-employee target and CR history; exporting every Confluence change to a public repository is unsafe | v2.4 delta |
| 5 | v2.4 | N1 to N4: an approved restricted change could be lost in rollback; missing Notion block map; contradictory data classes; journal examples without input chains | v2.5 delta |
| 6 | v2.5 | B1 to B3: CRITICAL, the completeness check compares counts, not identities; missing normal journal transition | v2.6 delta |
| 7 | v2.6 | R1 to R3: two **reproduced** bypasses of the checker (a new baseline accepted without the revision-advance and intent; a revision-advance accepted without the owner's approval record); intent needs the merge SHA before the merge exists | v2.7 delta |
| 8 | v2.7 | S1 to S3: a changed Confluence content hash accepted at the same page version; a wrong base ancestry accepted; squash and rebase conflict with the ancestor rule | Not fixed: the owner asked whether the work was going in circles and switched to a one-hour Track A pilot |

After round 8 the owner's pilot found a real constraint: Confluence refused a private test page (permission denied) and the page was created open to the whole space; the AC-008 read-back matched Git and the unit test passed in Docker (1 test, 0 failures). On 15 Dec the owner paused the cutover and chose the Notion-first delivery.

## Cases where the independent reviewer found a defect and Claude Code changed the work

1. Rounds 1 and 2: the plan contradicted its own uniqueness rule, lacked the full FR and AC text before the authority switch, and used a hash that did not follow its normalization. Result: v2.1 and v2.2.
2. Round 4: the plan could lose the approved target and the CR history on return to Notion, and could publish private material through the repository. Result: v2.4.
3. Rounds 6 and 7: a completeness check by counts (a lost revision and a duplicate of another gave the right total) and two checker bypasses that the reviewer reproduced and the author's 24 cases had not covered. Result: v2.6 and v2.7 with negative fixtures.
4. 14 Dec: the verification found the CR-003 status stated differently in Notion and in the Git register (read side, write side, optimization). It was corrected in both after the owner asked the reviewer to move from a finding to a fix; the Git register now reads "Verified, read side (PR #14), manual write side (PR #17); optimization open".
5. The pilot (14 Dec): the private-page request was refused, which showed that an access assumption in the plan was wrong.

## Cases where the reviewer's own conclusion was wrong, stale or based on another revision

1. Attempt 1 of round 1 returned FAIL for "the current main": the audit had been made from a 13 Dec branch, the open checkout was at the 6 Dec state, and the working directory was first not a repository. Attempt 2 returned PARTIAL for the same plan after separating the current head from the audited state. The first verdict was partly an artifact of the revision, not of the plan.
2. Round 1, main review: the reviewer selected the wrong Notion connection, reported the Notion claims as unverified, then (17:53) acknowledged the wrong conclusion, selected the right connection, read the pages and supplemented the report (the corrected review has 13 findings, C1 to C3, W1 to W8, S1 to S2).
3. Round 2 preflight: Claude Code held an obsolete review with 10 findings (SHA-256 `b995b642…`) while the corrected review has 13 (`13b0b874…`); both files exist today, the obsolete one in the ChatGPT working folder. The cause of the mismatch is unverified. Claude Code did not invent the missing three findings.
4. A ref mismatch: Claude Code reported a remote `main` of `f743641…` while the reviewer pinned `18af876…` and the audit head `5b06dda…`; they share one tree (`994a16e…`). The reviewer wrote that differing refs are not a reason to blame the other side. The owner's hypothesis, that one side checked `main` and the other the last merged branch, matches what the transcripts show but was not tested.
5. 14 Dec: the reviewer reported the CR-003 inconsistency but fixed it only after the owner's "go from the conclusion to the correction".
6. Round 8 findings S1 to S3 were never re-checked: the plan was abandoned, so they remain unconfirmed as defects of a plan that no longer exists.

## Hard and easy

- **R1 · revision and artifact identity.** Most wasted effort came from reviewers and author reading different revisions or different versions of a file (cases 1, 3, 4). Later rounds fixed it with a preflight: manifest hashes of every artifact, commit and tree SHAs, 7 to 40 artifacts checked each round.
- **R2 · no stop rule.** Eight rounds, each with real findings, but each fix created the next finding in the new mechanism (a checker with journal states grew from 24 to 41 cases). There was no agreed point to stop and weigh "keep migrating" against "deliver on the existing source".
- **R3 · easy pattern.** Reproduction-based findings (a bypass the reviewer ran) were accepted without argument and led to a negative fixture; claim-based findings led to discussion.

## Evidence that was preserved or lost

- 37 physical working files, 36 unique artifacts by SHA-256 (1,104,142 bytes counting the duplicate: plan versions v2 to v2.7, manifests, inventories, fixtures, checks, reports and reviews) exist: 35 in the owner's documents folder, the original review in the ChatGPT working folder and a copy of the corrected review in the downloads folder. Hash check on 17 Dec: 47 of 48 physical files (37 working + 11 transcripts) match the inventory; the one that changed is the Claude session that was still active. The 11 transcripts are 11 unique files.
- Eight reviewer artifacts from the temporary folder are gone: the round reports (their SHA-256 values are in the Codex transcripts) and the AC-008 pilot report. The text of at least one report is in the transcript as a patch (the first write was recovered at about 15.8k characters); the final bytes did not reproduce the recorded hash, because later edits changed the file, so recovery is partial.
- A SHA-256 inventory of the working files and of the relevant transcripts, a runbook for a private encrypted archive and a transcript classification were prepared in a private folder outside the repository (Notion playbook sections 32 and 34). The raw transcripts were not copied; three Codex transcripts contain credential-like strings (counts only), which the owner should treat as possibly live.

## Cross-agent review governance (owner-approved rules, 17 Dec; not yet applied to templates or agents)

1. **Review preflight.** Before a round, record the pinned commit SHA (and tree), the SHA-256 of every artifact under review, the workspace or working directory, and the exact scope. A verdict without these is not about a known revision.
2. **Findings cite evidence.** Each finding names the concrete proof: file and line, a command and its output, or a reproduction. A finding without evidence is a question, not a defect.
3. **Targeted re-verification.** After a fix, re-check the changed findings and what they touch. Repeat the full review only when the scope or the baseline changed.
4. **Human Decision Gate.** After three consecutive PARTIAL or FAIL results without sufficient progress, the owner decides: continue, change course or stop. The gate lists the open blocking findings.
5. **The gate is not approval.** It does not waive or hide a blocking finding and does not turn PARTIAL or FAIL into PASS.
6. **Reviewers can be wrong.** An independent reviewer's conclusion is checked like any other claim (see "Cases where the reviewer's own conclusion was wrong").

These refine R1 to R3 above. Applying them to `docs/harness/delivery.md` and a reviewer brief is a separate change.

## Comparison with previous runs

No comparable ledger row: the earlier rows are Claude Code product slices. First retro of a cross-agent review; these rows become the baseline.

## Recommendations (proposals only; nothing applied)

| R# | Change | Where | Expected effect | Cost | Confidence |
| --- | --- | --- | --- | --- | --- |
| R1 | Start every cross-agent review with a pinned revision (commit and tree), an artifact hash list and the named connection or working directory | A reviewer brief template under `docs/harness/reviewers/` | Avoid verdicts about the wrong revision | Small | High |
| R2 | After three rounds that end PARTIAL or FAIL, stop and ask the owner to continue or change course, with the open CRITICAL list | `docs/harness/delivery.md` (bounded loops already exist for verify and review) | Avoid open-ended review loops | Small | Medium |
| R3 | Ask reviewers to reproduce a claimed defect and add a negative fixture | Reviewer brief template | Fewer arguable findings | Small | High |
| R4 | Keep review artifacts outside temporary folders from the first round | Working agreement; private evidence folder | Do not lose evidence | Small | High |
| R5 | Record in the ledger which sessions are mixed scope and which ledger row already counts them | `docs/retros/ledger.md` | No double counting across branches | Small | Medium |

## Agreed cross-agent review governance (2026-12-18; practice, not a harness change)

1. Review preflight: a pinned commit SHA and tree, the artifact hash list, the named workspace or connection and the exact scope.
2. Findings cite concrete evidence (file and line, command and output, a reproduced case, a hash).
3. Targeted re-verification of fixed findings and changed ranges instead of repeating the full review without need.
4. A Human Decision Gate after three consecutive PARTIAL or FAIL results without sufficient progress; it is not an approval and does not allow ignoring blocking findings.
5. An independent reviewer can be wrong, so its conclusions are checked against primary evidence.

The harness directions that follow from this (H-4 reviewer brief, H-7 stop rule, H-1 Definition of Done, and the P1 and P2 items) are listed with priorities in the KAN-2 and KAN-3 S2 retro report; none is implemented here.

## Not verified

- Codex launch prompts and some hand-backs may be encrypted; only the visible message text was read, and only to classify and date the sessions. No transcript text is copied into this report beyond short labels and hashes.
- Owner effort, the ChatGPT conversations and the owner's relay of messages between agents are not measured.
- The reviewer's words are condensed; the round reports themselves are mostly gone.
- Wall-clock for the Claude sessions includes pauses (the collector drops gaps over 5 minutes only for active time).
- Whether the obsolete review reached Claude Code through the relay, and why, was not established.
