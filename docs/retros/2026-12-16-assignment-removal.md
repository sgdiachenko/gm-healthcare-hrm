# Retro: assignment removal (CR-006, SPEC-06) — 2026-12-16

Sessions: 1a26b51b + 8ff18e78 · Workflow: /hrm-delivery code slice — researcher ×4 → brainstorm → doc-writer ×2 → spec-creator ×3 → planner → test-writer → general-purpose (S7) → main-session S3–S5, S8–S13 → plan-verifier ×2 → reviewers ×5 → /code-review

## Summary

Tokens: 7982k in-new / 342511k cache-read / 1452k out (both sessions) · Agents: 21 started / 20 launched (+1 `/code-review` started by the skill), 0 launch failures · Active (main) 7.5 h, wall 48.2 h · Cost $68.73 (estimate at list price): main session $43.49 (63 %), subagents $25.25.
Biggest cost: the main session (808 turns, about 300k tokens of context per turn); among agents `spec-creator:abef45` (SPEC-06 pass 2, $6.25).
Biggest lesson: the verifier's visual rows rested on the main session's stale captures, so verify round 1 closed nothing visual; and two "not covered" items from the test-writer never reached the evidence file's owed list.

## Metrics

Both tables are the script's output (`collect.mjs`), with hand-back rows kept as is.

### Session 1a26b51b (research, ADR, spec, plan, S1–S7)

Totals: main 2079k in-new · 122464k cache-read · 396k out (cache hit 98 %), 396 turns, active 3.5 h / wall 29.3 h. Subagents 3293k in-new · 73840k cache-read · 620k out. All 5371k · 196304k · 1015k; thinking inside output 306k. Cost $43.21, main $21.40. 13 launches in 11 batches, 0 failures.

| agent | task | active | wall | tool uses | errors | resumed | tokens | cache hit | cost |
|---|---|---|---|---|---|---|---|---|---|
| researcher:af794d | Research removal practice and norms | 56s | 56s | 10 | 1 | 0× | 37k in-new · 44k cache-read · 4.2k out | 54% | $0.14 |
| brainstorm:afaa28 | Brainstorm removal persistence model | 73s | 73s | 12 | 0 | 0× | 46k · 112k · 9.5k | 71% | $0.22 |
| doc-writer:a08882 | Draft ADR for assignment removal | 2m | 2m | 22 | 1 | 0× | 74k · 466k · 14k | 86% | $0.37 |
| researcher:a199cc | Research need for removal reason | 51s | 51s | 7 | 0 | 0× | 36k · 42k · 4.3k | 54% | $0.14 |
| researcher:af1535 | Research per-unit policy settings | 30s | 30s | 3 | 0 | 0× | 29k · 14k · 2.5k | 33% | $0.10 |
| doc-writer:add4ff | Draft CR-008 and update ADR-0012 | 65s | 65s | 17 | 1 | 0× | 51k · 229k · 9.8k | 82% | $0.25 |
| spec-creator:a8ad9b | Spec pass 1 assignment removal | 11m | 37m | 91 | 0 | 1× | 454k · 4497k · 90k | 91% | $2.48 |
| researcher:ab521b | Research clinic roles and German law | 54s | 54s | 7 | 0 | 0× | 38k · 45k · 4.6k | 54% | $0.15 |
| spec-creator:abef45 | SPEC-06 revision and pass 2 | 17m | 66m | 248 | 3 | 3× | 997k · 22887k · 147k | 96% | $6.25 |
| implementation-planner:a3ccdc | Plan CR-006 implementation | 4m | 4m | 29 | 0 | 0× | 144k · 986k · 30k | 87% | $0.76 |
| test-writer:a54ae1 | S2 failing removal tests (live PostgreSQL) | 16m | 16m | 48 | 3 | 0× | 320k · 9510k · 107k | 97% | $2.82 |
| spec-creator:a6fca3 | S6 SPEC-01 revision for removal | 10m | 10m | 130 | 0 | 0× | 401k · 17229k · 78k | 98% | $3.50 |
| general-purpose:a336f6 | S7 web data layer and logic (tests first) | 15m | 2.0h | 74 | 1 | 1× | 667k · 17777k · 119k | 96% | $4.64 |

### Session 8ff18e78 (S8–S14: verify, review, close)

Totals: main 1804k in-new · 140929k cache-read · 349k out (cache hit 99 %), 412 turns, active 4.0 h / wall 18.9 h. Subagents 807k in-new · 5278k cache-read · 88k out. All 2611k · 146207k · 437k; thinking 126k. Cost $25.52, main $22.09. 7 launches in 4 batches, 8 started (the 8th is `/code-review`), 0 failures.

| agent | task | active | wall | tool uses | errors | resumed | tokens | cache hit | cost |
|---|---|---|---|---|---|---|---|---|---|
| plan-verifier:a78154 | Verify CR-006 slice | 14m | 60m | 44 | 0 | 0× | 147k in-new · 1017k cache-read · 18k out | 87% | $0.65 |
| plan-verifier:a8a469 | Verify CR-006 round 2 | 11m | 66m | 14 | 0 | 0× | 71k · 218k · 6.4k | 75% | $0.26 |
| security-reviewer:aa608d | Security review CR-006 | 12m | 67m | 20 | 0 | 0× | 80k · 349k · 8.0k | 81% | $0.32 |
| architecture-reviewer:ac9f5d | Architecture review CR-006 | 13m | 68m | 38 | 0 | 0× | 109k · 981k · 13k | 90% | $0.50 |
| domain-transaction-reviewer:ae4129 | Domain/transaction review CR-006 | 12m | 68m | 18 | 0 | 0× | 119k · 291k · 13k | 71% | $0.45 |
| domain-transaction-reviewer:a9fbeb | Domain review round 2 | 10m | 1.7h | 15 | 0 | 0× | 73k · 199k · 12k | 73% | $0.32 |
| architecture-reviewer:ab9500 | Architecture review round 2 | 9m | 1.7h | 18 | 0 | 0× | 39k · 149k · 5.4k | 79% | $0.17 |
| general-purpose:acb9a4 | /code-review medium | 10m | 1.7h | 21 | 0 | 0× | 168k · 2073k · 13k | 92% | $0.76 |

Repeated prompt boilerplate, session B: the review-brief path ×5 (~550 chars), "Review round 1 of at most 3, slice …" ×3, the evidence path ×3. Session A: none.

## Launch order

```mermaid
flowchart LR
  subgraph A["Session 1a26b51b"]
    A1["b1 researcher + brainstorm"] --> A2["b2 doc-writer ADR-0012"]
    A2 --> A3["b3 researcher: reason"] --> A4["b4 researcher: per-unit policy"]
    A4 --> A5["b5 doc-writer CR-008 + spec-creator pass 1"]
    A5 --> A6["b6 researcher: roles, law"]
    A5 --> A7["b7 spec-creator pass 2 (66 min wall, 3 resumes)"]
    A7 --> A8["b8 planner"] --> A9["b9 test-writer S2"]
    A9 --> A10["b10 spec-creator S6"] --> A11["b11 general-purpose S7"]
  end
  A11 -. "main: S3-S5, S8-S13" .-> B1
  subgraph B["Session 8ff18e78"]
    B1["b1 plan-verifier r1"] --> B2["b2 plan-verifier r2"]
    B2 --> B3["b3 domain + architecture + security"]
    B3 --> B4["b4 domain r2 + architecture r2"] --> B5["/code-review"]
  end
  style A7 stroke-width:3px
  style A8 stroke-width:3px
  style A9 stroke-width:3px
  style A11 stroke-width:3px
```

Critical path (thick): spec pass 2 → planner → test-writer → S7 → main S8–S13 → verify → review. Every batch of session A beyond the first has one or two agents; only batch 3 of session B has three (peak parallel 3).

## What was hard

- **H1 · stale captures in the verifier's visual rows.** Round 1 returned "not closed": V2–V7 rested on captures that did not show the state (evidence Log S14: the `assigned-empty` pair predates the fix, three captures were taken after the window had closed, one mid-animation). The verifier has Read/Grep/Glob/Write only, so it can compare images but cannot take them. Impact: second verify round, captures redone by the main session. Agent: plan-verifier:a78154 (its hand-back: "The app captures show no window").
- **H2 · demo seed versus clock found at S11.** The seed held only the weeks of 30 Nov and 7 Dec, and the API clock is `Clock.systemUTC()`, so a live removal on 15 Dec answered 409 `SHIFT_STARTED` (evidence Log S11). The plan's risk list names Docker and a controllable clock (risks R4 and R5 in the planner's hand-back) but not the seed dates. Fix at the time: libfaketime override outside the repo; the future-week seed became a separate commit later (`cc04689`). Agent: implementation-planner:a3ccdc.
- **H3 · spec pass 2 on a frame-heavy spec.** `spec-creator:abef45`: 248 tool uses, 3 resumes, 66 min wall, 22.9M cache-read, $6.25; its own words: "I used Read and Grep only. There was no shell, so I did not run the Python extraction and read the frames with Grep fragments instead." It found eight frame-versus-SPEC-05 contradictions (OQ-18 to OQ-25). The "Try again" emphasis (Primary or Outline) was not among them; the verifier found it as V6 and the owner decided it on 2026-12-16, after both review rounds, which changed two windows, SPEC-05, SPEC-06 and the browser scripts (evidence Log).
- **H4 · test-writer red run.** 3 errors; at the first run with V007, three test bugs surfaced (evidence check #4: history version, an overlap probe, a count). Normal for tests written before the migration; no action.
- Main session: 4 pre-PR gate hits ("No PR self-review report") and 2 classifier denials (reason "Destructive or Unwanted Actions"). The gate did its job; I did not read what each command was, so I make no claim on whether they were avoidable.

## What was easy

- **Narrow research and drafting.** Four researchers: 30–56 s, 3–10 tool uses, $0.10–$0.15 each; brainstorm 73 s ($0.22); ADR draft 2 min ($0.37). Pattern: one question, named sources, and an output with a mandatory "Not found / not checked" section. Copy this.
- **Reviewers with a brief.** Five lanes, 9–13 min, 15–38 tool uses, $0.17–$0.50, all closed by round 2 with no CRITICAL or WARNING open. The script found no self-reported gaps in session B, where the W5 retro had "tests not verified" in the reviewers' lists: the W5 change (R4, test-result paths in the brief) worked, `review-brief.md` lists `mvn-verify.log` and the surefire summaries. The 8 agents cost $3.43 together (5 % of the total) and produced F1–F15, the visual rows and the V5/V6 conflict.
- **Prompt length.** 1.5–2.3 k chars for reviewers, with the brief by path (W5 R6 held).
- **Owner look before verification** (W5 R1 applied): the S10 look in the mock build produced three fixes before the 4 review lanes ran, and the owner accepted with "ок".

## Duplication

- Files read by ≥2 agents are mostly lane overlap (V007 read by six, `AssignmentRemovalTransaction.java` by five). Each lane judges the same core file from its own side; passing a digest would not replace that. Not a finding.
- Spec-creators re-read the same specs (SPEC-04, SPEC-05, SPEC-01): `a8ad9b`, `abef45` and `a6fca3` all list `specs/2026-12-03-shift-coverage-read.md` or `2026-12-07-assignment-confirmation.md`. `a6fca3` read the 2103-line SPEC-01 for a revision of 38 criteria (130 tool uses, 17.2M cache-read, $3.50). Hypothesis: a brief with the criterion ranges to touch would cut this.
- **Resume versus fresh:** cache-read per tool use, resumed `abef45` 92k, fresh `a6fca3` 133k, fresh `a54ae1` 198k, resumed `a336f6` 240k. Resuming was not costlier per step here, so this run does not support moving to "fresh agent + report path" for spec-creator. Only one resumed agent of each kind was measured.
- Review prompts share 29–45 % of their sentences, mainly the brief path and the round line; about 550 characters in all. Too small to move.

## What was missed

### Gap-closure table

| agent | gap | closed by | status |
|---|---|---|---|
| researcher:af794d | vendor docs (UKG, ATOSS), BAG and TVöD texts not read | nobody; informs CR-008 only | open-deferred (CR-008) |
| brainstorm:afaa28 | replay of removed confirm; reason in audit; fingerprint bump | spec-creator:a8ad9b recommendations, owner approval of SPEC-06 | closed |
| doc-writer:a08882 | SPEC-01 conflicts with ADR-0012 | S6, SPEC-01 rev 3.12 | closed |
| doc-writer:a08882 | ADR-0002 pointer to ADR-0012 | grep: ADR-0002 header names ADR-0012 | closed |
| doc-writer:a08882 | `ddd-conventions` cites v0.2.3 | grep: no match any more | closed |
| doc-writer:add4ff | CR-008 Notion page, error code for missing reason | nobody recorded | open-deferred (CR-008) |
| spec-creator:a8ad9b | OQ 1–5 (replay, audit column, form version, 404, `SHIFT_STARTED`) | owner approved SPEC-06 on 2026-12-15 | closed |
| spec-creator:abef45 | OQ-18 to OQ-25b, OQ-26 | owner approved SPEC-06 on 2026-12-15 (I did not trace each OQ) | closed (assumed) |
| implementation-planner:a3ccdc | V004 name collision | owner chose V007 | closed |
| implementation-planner:a3ccdc | frames not opened | S12, 17 of 17 pairs | closed |
| implementation-planner:a3ccdc | AC-51 fingerprint unit test | moved to Timefold slice | open-deferred (Timefold) |
| test-writer:a54ae1 | AC-29 deadlock 40P01 not covered | grep: `40P01` only in Confirmation tests; not in evidence "Skipped or owed" | **open, no owner** |
| test-writer:a54ae1 | AC-40 concurrent insert during migration not covered | no mention in evidence or ac-map | **open, no owner** |
| test-writer:a54ae1 | AC-33 failing runs for the other races | F1, F2, F15 (forced-order tests) | closed |
| plan-verifier:a78154 | VoiceOver (AC-100, AC-116) | owner manual walkthrough | open-deferred (owner) |
| plan-verifier:a78154 | AC-028 five checks | Timefold slice | open-deferred (Timefold) |
| main session | `confirm-1280-unknown-notfound` frame and Controls board | design chat | open-deferred (owner) |
| main session | `region-state.ts` default "Retry" versus frames "Try again" | nobody | open-deferred (owner) |

### Other findings

- **M1 · hand-back intake loses items.** The two open rows without an owner (AC-29, AC-40) came from a test-writer "Not covered" list that was not copied to `## Skipped or owed` in the evidence file, which names only the Timefold checks, CR-008, VoiceOver and AC-104. I checked by grep only; whether either matters for the removal path is not assessed here (the confirmation tests already exercise 40P01).
- **M2 · stale status text.** The evidence header still reads "Verify round 0/2 · Review round 0/3 … S14 next", and its closing line says "Nothing is committed", while the Review ledger shows two review rounds and `git log` shows `1bbb43e`. The verifier listed the header as discrepancy 4. My own memory note `assignment-removal-state` was also stale on the commit (to update after this retro).
- **Planner and SPEC-01 (W5 R2 applied):** the planner's hand-back says SPEC-01 was "not read" and its criteria are known "only through SPEC-06 and ADR-0012", yet the plan holds S6 (SPEC-01 rev 3.12). The verifier found no untested-criteria hole of the W5 kind. Hypothesis: R2 of W5 helped; one run is not proof.
- **Designs given to agents:** the planner worked from text and `design-frames.md` without opening the `remove-*` frames; the gap was closed at S12 by 17 rendered pairs, after implementation. Spec pass 2 got the frames as Grep fragments (see H3).
- **Scope of the unplanned changes:** `confirm-card.ts`, `confirm-window.ts`, `shift-details.ts`, `coverage-page.css`, `support.mjs` and two docs were outside the owned paths (evidence "Unplanned changes"); the verifier asked the owner to accept them. Reuse of the SPEC-05 window made some of them unavoidable; the plan did not list the shared files.

## Cost hot spots

- By in-new tokens: `spec-creator:abef45` 997k, `general-purpose:a336f6` 667k, `spec-creator:a8ad9b` 454k. By output: `abef45` 147k, `a336f6` 119k, `test-writer:a54ae1` 107k. By cost: `abef45` $6.25, `a336f6` $4.64, `spec-creator:a6fca3` $3.50.
- The three spec-creators together cost $12.23: 48 % of the subagent spend and 18 % of the total. Their output is a 598-line spec with 229 criteria, approved without structural changes, so the size is justified by the result; what is questionable is the way frame facts are read (H3, R3).
- Main session: $43.49, 63 % of all. 808 turns; cache-read 263M, about 300–340k tokens re-read per turn (session A 309k, session B 342k). It did S3–S5 and S8–S13 itself (database, backend, UI, browser scripts, live runs, parity gate). Per step, S7 as a subagent ($0.063 per tool use) and a main turn ($0.054) cost about the same, so moving work out of the main session is not shown to save money; the open question is the size of the context. Hypothesis, not measured.
- Thinking share of output: 306k of 1015k (30 %) in session A and 126k of 437k (29 %) in session B.
- Models: all agents ran on `sonnet-5-5`. No lookup-only agent was on a larger model; the one job that looks big for its task is the SPEC-01 revision (see Duplication).

## Comparison with previous runs

| Row | Scope | In-new | Cost | Agents |
|---|---|---|---|---|
| 2026-12-03 UI-SHELL-01 | whole slice, web only | 3121k | $26.77 | 14/14 |
| 2026-12-06 shift coverage read | S17–close, one session | 3712k | $33.60 | 11/10 |
| 2026-12-10 SPEC-05 W5 | W5 only | 2553k | $16.22 | 6/5 |
| **2026-12-16 CR-006** | whole slice, contract + DB + backend + web + two live runs | **7982k** | **$68.73** | 21/20 |

Costlier: 2.6× the cost of the 2026-12-03 whole slice and 2.0× the 2026-12-06 row. Not like-for-like, since W5 and 12-06 are partial and 12-03 was web only. The single largest explanation I can source is scope: this slice includes a 229-criterion spec, a migration with concurrency tests, a new endpoint and the web flow, with the main session doing most of the build ($43.49 alone exceeds the whole 12-03 slice). Hypothesis that fewer, shorter main sessions would cut this: not testable from these rows.

## Recommendations

| R# | Change | Where | Expected effect | Cost | Confidence |
|---|---|---|---|---|---|
| R1 | Visual rows need a capture manifest: for each pair, the state asserted when the image was taken (window open, animation settled) and a capture time after the last commit touching that component; the verifier brief lists the manifest path and rejects a pair without it | `docs/harness/delivery.md` (parity gate and verify brief) | verify round 1 does not return stale visual rows; one round less | a short script option and a paragraph | medium (one case) |
| R2 | When a slice has a start-time or "now" rule, the planner's risk list must state the seed dates versus the clock and how the live run gets a future shift | `.claude/agents/implementation-planner.md`, `docs/harness/delivery.md` Phase 1 | the S11 blocker shows at planning, with the seed slice ordered before it | one checklist line | medium |
| R3 | Before a frame-heavy spec pass, the main session writes a frame-facts table (padding, colour, role, button emphasis per frame) with a script and passes its path; the spec-creator diffs it against the neighbouring spec | spec-creator brief in `docs/harness/delivery.md` Phase 1; `docs/design-frames.md` | contradictions such as "Try again" emphasis come out before approval, not after review | script plus a brief line | low to medium (hypothesis: the table would have caught V6) |
| R4 | Copy every agent's "Not covered / not checked" lines into the evidence file's `## Skipped or owed` with an owner slice or "accepted by owner" before the next phase | `docs/harness/delivery.md` (hand-back intake) | no gap without an owner (AC-29, AC-40 case) | a few minutes per hand-back | high on the finding, medium on effect |
| R5 | Closing step refreshes the evidence header (rounds, phase, "committed") and the resume line | `docs/harness/delivery.md` close | no stale "Nothing is committed" next to a commit | one line | high |
| R6 | Start a new main session at plan approval and before S14, resuming from the evidence file; the file already has a "Resume point" line | `docs/harness/delivery.md` principles | smaller re-read context per turn (hypothesis: about 300k per turn today) | none | low |

Applied and confirmed from the W5 retro: R1 (owner look first), R4 (test paths in the brief), R6 (short prompts). Not confirmed either way: W5 R2 (planner and SPEC-01), W5 R3 (grep ADRs before recommending).

## Outcome of the owner's choice (2026-12-16)

Applied: R1 (`docs/harness/delivery.md` Phase 4, capture manifest), R2 (`docs/harness/delivery.md` Phase 1 and `.claude/agents/implementation-planner.md`, seed dates against the clock), R4 (`docs/harness/delivery.md` Phase 2, hand-back intake into `Skipped or owed`), R5 (`docs/harness/delivery.md` Phase 6, evidence header and resume line), R6 (`docs/harness/delivery.md` Phase 1, new main session after approval and before Phase 4; flagged as low confidence). `npm --prefix evals run eval:static`: 112 tests passed.
Saved as a note only: R3 (frame-facts table before a frame-heavy spec pass; needs a script, low to medium confidence). Revisit when the next UI spec starts.

## Not verified

- Only sessions 1a26b51b and 8ff18e78 are measured. Session 36fbb53d (2026-12-13/14, 4.5 MB) and the design chat for the `remove-1280-*` frames are not included, nor are today's sessions after 14:16 (including this one); the true whole-slice figure is higher.
- Hand-backs read through `--handback`: `spec-creator:abef45` and `plan-verifier:a78154`. The rest comes from the script's gap lists and the evidence file.
- Subagent wall times (60–68 min for 10–14 min of active work, identical within a batch) are not explained; hypothesis: the wall runs to the moment the main session read the result.
- Which OQs of spec pass 2 were settled how is assumed from the owner's approval of SPEC-06 on 2026-12-15; not traced one by one.
- AC-29 and AC-40 status comes from grep over tests, evidence and `ac-map.md`; I did not run anything.
- The main session's 4 gate hits and 2 classifier denials were not examined.
- Costs are list-price estimates, not a bill; subscription cost is N/A.
