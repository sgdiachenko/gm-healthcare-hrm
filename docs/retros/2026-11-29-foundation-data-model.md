# Retro: /hrm-delivery foundation slice 1 (SPEC-01 Data Model, ADR-0001–0003) — 2026-11-29

Sessions: `c3758510` (2026-11-28 → 29, plan to W4 review) and `03818b61` (2026-11-29, resume to PR #2).
Workflow: implementation-planner → 2× brainstorm → spec-creator → 3 review rounds (3 reviewers each) with spec-creator revisions between them → 3× doc-writer (ADRs) → plan-verifier + 3 reviewers (W4) → spec-creator 3.3 → doc-writer → plan-verifier round 2 → extra delta round (3 reviewers) → spec-creator 3.4 → doc-writer → `/pr-self-review` → PR #2.

## Summary

Tokens: 12.8M in-new / 256.7M cache-read / 2.41M out (thinking 1.36M, 56% of output). Agents: 33 started / 33 launched, 0 launch failures. 29 of them are slice agents; rows 1–4 of session 1 were harness work before the slice.
Wall / active: main 22.8h / 3.3h. Most of the wall time was owner pauses and an overnight stop.
Estimated cost: **$113.31** at API list prices. Main session $38.38 (34%), spec-creator $33.93 (30%), reviewers $26.52 (23%), doc-writer $8.96 (8%).
Biggest lesson: review rounds kept finding new WARNINGs in a 1,623-line spec, because each reviewer read only part of it. The design converged only after 6 revisions and 65 struck criteria.

## Metrics

The tables below come verbatim from `node .claude/skills/workflow-retro/assets/collect.mjs --session <id>`. The boilerplate, overlap and self-reported gap lists are summarized in the findings below.

### Session c3758510

- Main session: 5114k in-new · 189131k cache-read · 395k out (cache hit 97%), 358 assistant turns, active 2.8h / wall 19.5h.
- Subagents: 5318k in-new · 31173k cache-read · 1462k out.
- **All: 10433k in-new · 220304k cache-read · 1857k out** (thinking inside output: 1086k).
- Agent launches: 27 in 15 batch(es); started 27; **launch failures 0**.
- **Cost: $90.00**; main $35.65.

| agent | task | active | wall | tool uses | errors | resumed | tokens | cache hit | cost |
|---|---|---|---|---|---|---|---|---|---|
| hrm-plan-verifier:afe337 | Verify harness dry-run slice | 57s | 57s | 17 | 1 | 0× | 30k in-new · 174k cache-read · 7.7k out | 85% | $0.17 |
| web-fetch:ad3452 | Fetch MindStudio insights articles | 37s | 37s | 5 | 0 | 0× | 56k in-new · 4.5k cache-read · 8.9k out | 7% | $0.01 |
| web-fetch:a8d8a5 | Fetch memory and skills articles | 30s | 30s | 5 | 0 | 0× | 55k in-new · 4.5k cache-read · 7.2k out | 8% | $0.01 |
| web-fetch:acfea5 | Fetch Anthropic and hooks docs | 69s | 69s | 5 | 0 | 0× | 72k in-new · 59k cache-read · 10k out | 45% | $0.01 |
| implementation-planner:a5199d | Plan foundation data model slice | 9m | 9m | 38 | 0 | 0× | 117k in-new · 878k cache-read · 56k out | 88% | $1.88 |
| brainstorm:ae22dc | Options for proposal staleness guard | 5m | 5m | 9 | 0 | 0× | 48k in-new · 86k cache-read · 32k out | 64% | $0.90 |
| brainstorm:a725ca | Options for overlap exclusion constraint | 7m | 7m | 24 | 0 | 0× | 61k in-new · 558k cache-read · 35k out | 90% | $1.11 |
| spec-creator:a3fe35 | Write SPEC-01 Data Model draft | 10m | 36m | 51 | 0 | 0× | 345k in-new · 2566k cache-read · 244k out | 88% | $7.13 |
| domain-transaction-reviewer:a219db | Review SPEC-01 domain and transactions | 3m | 36m | 15 | 0 | 0× | 267k in-new · 700k cache-read · 90k out | 72% | $3.28 |
| architecture-reviewer:a18039 | Review SPEC-01 architecture | 11m | 11m | 16 | 0 | 0× | 110k in-new · 389k cache-read · 70k out | 78% | $2.02 |
| security-reviewer:a52620 | Review SPEC-01 security | 74s | 7m | 12 | 0 | 0× | 67k in-new · 227k cache-read · 42k out | 77% | $1.22 |
| spec-creator:a38a3b | Revise SPEC-01 after review round 1 | 3m | 28m | 34 | 1 | 0× | 719k in-new · 2211k cache-read · 206k out | 75% | $8.15 |
| domain-transaction-reviewer:a65419 | Delta re-review SPEC-01 domain | 11m | 11m | 19 | 0 | 0× | 142k in-new · 1347k cache-read · 66k out | 90% | $2.29 |
| architecture-reviewer:a38af3 | Delta re-review SPEC-01 architecture | 7m | 7m | 18 | 0 | 0× | 129k in-new · 993k cache-read · 46k out | 89% | $1.76 |
| security-reviewer:a4b930 | Delta re-review SPEC-01 security | 7m | 7m | 25 | 0 | 0× | 103k in-new · 710k cache-read · 42k out | 87% | $1.50 |
| spec-creator:a30292 | Revise SPEC-01 after review round 2 | 16m | 22m | 106 | 0 | 1× | 406k in-new · 8934k cache-read · 158k out | 96% | $6.99 |
| architecture-reviewer:a9b06d | Round 3 check W1-W3 architecture | 4m | 4m | 20 | 0 | 0× | 68k in-new · 537k cache-read · 24k out | 89% | $0.94 |
| domain-transaction-reviewer:ac6219 | Round 3 check W1 W5 domain | 5m | 5m | 15 | 0 | 0× | 76k in-new · 403k cache-read · 33k out | 84% | $1.12 |
| security-reviewer:af8a8a | Round 3 check W4 security | 4m | 4m | 14 | 0 | 0× | 56k in-new · 265k cache-read · 23k out | 83% | $0.79 |
| doc-writer:afa3ca | Write ADR-0001 contract-first delivery | 82s | 82s | 26 | 0 | 0× | 58k in-new · 563k cache-read · 12k out | 91% | $0.32 |
| doc-writer:a3ec22 | Write ADR-0002 scheduling consistency | 4m | 7.9h | 30 | 2 | 3× | 1543k in-new · 1152k cache-read · 23k out | 43% | $4.20 |
| doc-writer:a15782 | Write ADR-0003 async optimization | 3m | 3m | 39 | 0 | 0× | 138k in-new · 2066k cache-read · 30k out | 94% | $0.85 |
| plan-verifier:a55680 | Verify foundation slice 1 | 3m | 3m | 32 | 0 | 0× | 144k in-new · 1589k cache-read · 23k out | 92% | $0.75 |
| domain-transaction-reviewer:a55d45 | Review ADR-0002 and ADR-0003 domain | 6m | 6m | 12 | 0 | 0× | 128k in-new · 552k cache-read · 38k out | 81% | $1.51 |
| architecture-reviewer:acc215 | Review ADR-0001 and ADR-0003 architecture | 3m | 3m | 16 | 0 | 0× | 68k in-new · 287k cache-read · 21k out | 81% | $0.82 |
| security-reviewer:adceb0 | Review ADR-0002 security aspects | 6m | 6m | 15 | 0 | 0× | 113k in-new · 389k cache-read · 37k out | 78% | $1.38 |
| spec-creator:ab58c3 | SPEC-01 revision 3.3 after W4 | 11m | 11m | 83 | 0 | 0× | 198k in-new · 3528k cache-read · 76k out | 95% | $3.22 |

### Session 03818b61

- Main session: 284k in-new · 12605k cache-read · 76k out (cache hit 98%), 96 assistant turns, active 31m / wall 3.3h.
- Subagents: 2089k in-new · 23799k cache-read · 481k out.
- **All: 2374k in-new · 36404k cache-read · 557k out** (thinking inside output: 278k).
- Agent launches: 6 in 4 batch(es); started 6; **launch failures 0**.
- **Cost: $23.31**; main $2.73.

| agent | task | active | wall | tool uses | errors | resumed | tokens | cache hit | cost |
|---|---|---|---|---|---|---|---|---|---|
| doc-writer:a076a2 | Apply W4 ADR updates | 11m | 2.2h | 47 | 4 | 2× | 726k in-new · 6512k cache-read · 113k out | 90% | $3.59 |
| plan-verifier:a41b30 | Verify round 2 open rows | 3m | 3m | 27 | 0 | 0× | 107k in-new · 1367k cache-read · 26k out | 93% | $0.67 |
| domain-transaction-reviewer:a9256a | Delta review rev 3.3 domain | 16m | 16m | 29 | 1 | 0× | 200k in-new · 2967k cache-read · 71k out | 94% | $3.02 |
| architecture-reviewer:ab0f57 | Delta review rev 3.3 architecture | 11m | 11m | 32 | 1 | 0× | 207k in-new · 2684k cache-read · 56k out | 93% | $2.69 |
| security-reviewer:afe304 | Delta review rev 3.3 security | 9m | 9m | 27 | 1 | 0× | 167k in-new · 1671k cache-read · 50k out | 91% | $2.18 |
| spec-creator:a3a887 | SPEC-01 revision 3.4 | 10m | 23m | 105 | 0 | 1× | 683k in-new · 8598k cache-read · 165k out | 93% | $8.44 |

## Launch order

```mermaid
flowchart LR
  B3[B3 implementation-planner] --> B4[B4 2x brainstorm]
  B4 --> B5[B5 spec-creator draft]
  B5 --> B6[B6 DTR + ARC + SEC round 1]
  B6 --> B7[B7 spec-creator rev 2]
  B7 --> B8[B8 DTR + ARC + SEC round 2]
  B8 --> B9[B9 spec-creator rev 3]
  B9 --> B10[B10 ARC + DTR + SEC round 3]
  B10 --> B11[B11 doc-writer ADR-0001]
  B11 --> B12[B12 doc-writer ADR-0002]
  B12 --> B13[B13 doc-writer ADR-0003]
  B13 --> B14[B14 plan-verifier + DTR + ARC + SEC W4]
  B14 --> B15[B15 spec-creator rev 3.3]
  B15 --> C1[S2 B1 doc-writer W4 ADRs]
  C1 --> C2[S2 B2 plan-verifier round 2]
  C2 --> C3[S2 B3 DTR + ARC + SEC extra delta]
  C3 --> C4[S2 B4 spec-creator rev 3.4]
  C4 --> C5[doc-writer rev 3.4 alignment, resume of a076a2]
  classDef crit stroke-width:3px
  class B5,B7,B9,B12,B15,C1,C3,C4 crit
```

Every batch depended on the one before it, so the critical path is the whole chain. The heavy marks show the longest steps: spec-creator revisions, the resumed doc-writer runs and the extra delta round.

- **B1–B2 (session 1):** harness dry run and web fetches, before the slice.
- **B3–B5:** plan, two decision options, then the SPEC-01 draft.
- **B6–B10:** three review rounds, each followed by a spec-creator revision.
- **B11–B13:** the three ADRs, written one at a time.
- **B14–B15:** W4 verification and review, then SPEC-01 revision 3.3.
- **Session 2 B1–B4:** ADR updates, verify round 2, the extra delta review, SPEC-01 revision 3.4, then the doc-writer resume that aligned the ADRs.

## What was hard

| R# | Evidence | Impact | Agent |
|---|---|---|---|
| H1 | doc-writer:a3ec22 was resumed 3× with a wall time of 7.9h, 1543k in-new and a 43% cache hit (usage limit and machine sleep, evidence :57). doc-writer:a076a2 was resumed 2× with 4 errors: it could not write the main checkout because its worktree started from `main`, which has no ADRs (evidence :169). | $7.79 of doc-writer's $8.96 went to the two resumed runs. The un-resumed ADR runs cost $0.32 and $0.85. Each resume needed a manual copy-back. The root `INSIGHTS.md` ("Agent worktrees start from `main`") already recorded this on 2026-11-28, and it happened again. | doc-writer |
| H2 | spec-creator:a30292 (106 tool uses) and spec-creator:a3a887 (105) both hit `maxTurns: 40` (`.claude/agents/spec-creator.md:8`) and needed 1 resume each, re-reading 8.9M and 8.6M of cached context. ab58c3 finished 83 tool uses without a resume. | The two longest spec revisions cost $15.43. The resume added a round trip and a status question. | spec-creator |
| H3 | The review loop did not converge. After 3 rounds plus W4, the owner-authorized extra delta round still found 13 WARNINGs (review-extra.md :7–21). SPEC-01 went through 6 revisions, has 1,623 lines, 317 live and 65 struck criteria. Every reviewer reported reading only part of the spec (GAP rows, for example afe304 and a9256a). | 15 specialist reviewer runs cost $26.52, and the last round still found material issues such as E1 PUBLIC grants, E2 DM-22 missing on reads and E7 Spring startup order. *Hypothesis:* partial reading by every reviewer, plus each fix opening new surface, kept findings coming. | DTR, ARC, SEC, spec-creator |
| H4 | The gate went BLOCKED right after commit `4babcd6`. The fingerprint includes `git rev-parse HEAD` (`gate.sh:70`), so a commit of exactly the reviewed tree makes the report stale. | One extra re-stamp step before `gh pr create`. Small, but it will happen on every PR. | main / pr-self-review |
| H5 | Close-time self-review found two harness skills (`spring-boot-best-practices` rule 11, `hrm-postgres` locking) restating spec decisions that rev 3.3/3.4 had changed. | Implementing agents in slice 3 would have followed stale rules. Fixed in this session. | main |

## What was easy

| R# | Evidence | What made it easy |
|---|---|---|
| E-1 | plan-verifier a55680 (3m, $0.75) and a41b30 (3m, $0.67) needed no follow-up questions. | They got plan, evidence and diff paths plus a fixed output shape (verdict and open rows), and round 2 was limited to the open row IDs. |
| E-2 | doc-writer:afa3ca wrote ADR-0001 in 82s for $0.32; a15782 wrote ADR-0003 in 3m for $0.85. | One ADR per launch, named sources, a template in `docs/adr/README.md`. Their stale-docs sections led directly to main-session fixes. |
| E-3 | brainstorm ae22dc and a725ca ($2.01 total): the owner took their recommendations as decisions (evidence "W1 decisions"). | Each run had one narrow decision question. |
| E-4 | 0 launch failures across 33 launches; parallel batches stayed at 3 or fewer. | Batches were small. |
| E-5 | The main-session small fixes (X5, OD-4, X12, X15–X18, AC-351, skills) needed no extra verifier round. | The plan's small-fix rule (at most 3 files) plus targeted grep checks. |

## Duplication

| R# | Evidence | Assessment |
|---|---|---|
| D-1 | `specs/2026-11-28-data-model.md` was read by 19 agents in session 1 and 6 in session 2. | Mostly needed, since it is the object under review. Each reviewer re-reads the brief and the large spec, though. Session 2 passing diffs (`spec-rev33.diff`, `adr-w4.diff`) helped (3 readers each, instead of the whole file). |
| D-2 | Boilerplate repeated in 3 or more prompts: "Do not re-raise items closed in rounds 1–3"; "Return findings as CRITICAL / WARNING / SUGGESTION with `file:line`, plus what you did not read (GAP)"; "closed / still open (why) / new finding introduced by the fix". | The severity and GAP format is already in each reviewer file (for example `security-reviewer.md:17`), so the prompt repeats it. The "do not re-raise closed items" and the delta answer shape are not in the agent files yet. |
| D-3 | Reviewer findings were merged by the main session into review-round1, review-w4 and review-extra, and then restated to the owner in each triage question. | Expected for owner triage, but the raw reports were never saved (see M-1). |
| D-4 | Resumed contexts: a30292 had 8.9M cache-read against ab58c3's 3.5M for a similar revision without a resume; a076a2 had 6.5M against 0.6–2.1M for fresh doc-writers. | Resuming large contexts cost more than a fresh agent given a report path. |

## What was missed

| R# | Evidence | Impact |
|---|---|---|
| M-1 | The individual A1–A6, S1–S6 and D1–D7 reviewer reports were not saved (verification.md :134). doc-writer:a076a2 and domain-transaction-reviewer:a9256a (GAP-1) could not check D6 or the reason behind OD-5. | A later phase could not audit an earlier one. `gate.sh` already exempts `docs/plans/<slug>.reports.md` from the fingerprint, but `/hrm-delivery` never writes that file. |
| M-2 | The OD-8 placement in ADR-0003 overclaimed the startup order (E7). Only the extra delta round caught that Spring starts the web server and `@Scheduled` before `ApplicationReadyEvent`. | A framework-fact gap that round 3 and W4 missed. The fix is still documentation knowledge until slice 3 (AC-352–AC-354). |
| M-3 | doc-writer:a15782 flagged the hung-worker gap in the lock-coverage matrix and the drift in `spring-boot-best-practices` :37. The first became OD-6/OD-7. The skill drift stayed open until the close self-review. | A gap reported by an agent had no owner for one phase. |
| M-4 | The first prompts did not tell doc-writer about the worktree base, although INSIGHTS already had the lesson. | The same failure happened twice in one slice. |

Gap closure for the gaps agents reported themselves (one row per agent; bullets of one agent are grouped by outcome):

| Agent | Gap | Closed by | Status |
|---|---|---|---|
| hrm-plan-verifier:afe337 | S3 done-when fits AC-014, not AC-015 | main (plan revision before approval) | closed |
| implementation-planner:a5199d | S1 feeds S3/S5/S6; naming drift; doc-writer worktree | plan order, S8 glossary, INSIGHTS | closed (worktree: recurred, see H1) |
| brainstorm:ae22dc | set membership, boundary week, cross-department snapshot, stale category | SPEC-01 OQ-1/OQ-2, owner decisions; stale category → OQ-7 | closed / open-deferred (slice 2) |
| brainstorm:a725ca | 409 code mapping, FK update action, assignment time columns, status partiality | SPEC-01 DM rows; code naming → OQ-7 | closed / open-deferred (slice 2) |
| spec-creator:a3fe35 | OQ-1–OQ-5; Mermaid not rendered; glossary | owner (OQ closed); main (S8 glossary); self-review (mermaid lane) | closed |
| domain-transaction-reviewer:a219db | Hibernate lock clause, duplicate-insert constraint order; static evidence only | owed to slice 3 (assumption check, evidence 2026-11-29) | open-deferred (slice 3) |
| architecture-reviewer:a18039 | contract, mock, Angular, module enforcement, PG/Hibernate behavior | slice 2 (contract), slice 3 (D8, Testcontainers) | open-deferred |
| security-reviewer:a52620 | evidence file not read; no ADRs; no contract | ADRs written later (W4 review); contract → slice 2 | closed / open-deferred |
| spec-creator:a38a3b | OQ-7 contract names; Mermaid; ac-map count | OQ-7 → slice 2; ac-map updated at close | open-deferred (slice 2) / closed |
| domain-transaction-reviewer:a65419 | concurrency-tests.md not read; ADRs not read; doc-knowledge claims | ADR review in W4; claims → slice 3 | closed / open-deferred |
| architecture-reviewer:a38af3 | Hibernate lock clause; module tool | slice 3 | open-deferred |
| security-reviewer:a4b930 | partial spec read; no ADR; no contract; Spring Security behavior; AI tools | W4 and extra rounds; slice 2/3; P1 | open-deferred |
| spec-creator:a30292 | evidence ledger rows stale | main session | closed |
| architecture-reviewer:a9b06d | no spec-creator hand-back; skill edits out of scope | not closed explicitly; skill drift closed at self-review | closed (late) |
| security-reviewer:af8a8a | spec-creator text not seen; ADRs not read | W4 ADR review | closed |
| doc-writer:afa3ca | DM-15 status; overview and README rows | main S7 | closed |
| doc-writer:a3ec22 | DM-1/DM-3 status, OQ bodies, overview, README | main S7 and status fixes | closed |
| doc-writer:a15782 | AC-222 references; skill :37 drift; README/overview; hung-worker gap | rev 3.x; skill at close (H5); S7; OD-6/OD-7 | closed (skill late, M-3) |
| doc-writer:a076a2 | struck IDs in ADRs; reviewer reports missing; AC-312/313 and OPT-AC-07 owners | rev 3.4 alignment; nobody (M-1); OD-9, OD-10 | closed / D6 open-deferred with no owner |
| domain-transaction-reviewer:a9256a | D6 not checkable; partial read; doc-knowledge facts | nobody; slice 3 | D6: open, no owner (finding M-1) |
| architecture-reviewer:ab0f57 | Spring facts unverified; partial read | slice 3 assumption check | open-deferred (slice 3) |
| security-reviewer:afe304 | partial read of SPEC and ADRs | nobody this slice | open-deferred: no slice reviews the unread parts (part of H3) |
| spec-creator:a3a887 | OQ-7 S-9; OQ-11 extended | owner direction 2026-11-29; slice 2 / before Timefold | open-deferred (owned) |

## Comparison with previous runs

This is the first retro, so there is no baseline. Its row becomes the baseline in `docs/retros/ledger.md`.

## Recommendations

| R# | Change | Where | Expected effect | Cost | Confidence |
|---|---|---|---|---|---|
| R1 | Drop `isolation: worktree` from doc-writer. It writes docs only, runs one at a time, and the main session reviews its diff with `git diff`. Keep the worktree note in INSIGHTS for implementer and test-writer. | `.claude/agents/doc-writer.md:22`; INSIGHTS action line | No copy-back, no write failures, no stale base. Would have avoided most of the $7.79 spent in resumed doc-writer runs (H1). | 1 line | high |
| R2 | Raise spec-creator `maxTurns` from 40 to 80, and make it hand back a "done / remaining" list when it nears the limit. | `.claude/agents/spec-creator.md:8` | No mid-revision stop on 100-tool-use revisions (H2). | 1–2 lines | medium |
| R3 | Save every reviewer, verifier and planner hand-back verbatim to `docs/plans/<slug>.reports.md` (already exempt from the gate fingerprint) before merging findings. | `.claude/skills/hrm-delivery/SKILL.md` Phase 5 (and Phase 4) | Later phases can audit earlier ones (M-1); no "D6 not checkable". | 2 lines | high |
| R4 | For a spec over about 800 lines, give the reviewers disjoint full-read section ranges whose union covers the whole file, and record a coverage table in the evidence file. A reviewer's GAP for an unassigned range becomes a finding for the main session. | `/hrm-delivery` Phase 5 | Findings come earlier instead of in an extra round (H3). | 3 lines; more reviewer tokens per round, fewer rounds | medium (hypothesis) |
| R5 | Close step: grep `.claude/skills/**` for decisions the slice changed (DM, OD IDs, key terms) before `/pr-self-review`; skills cite spec IDs rather than restating values. | `/hrm-delivery` Phase 6 | Skill drift is caught before review (H5, M-3). | 1 line | medium |
| R6 | Document the post-commit re-stamp: if `git status` is clean after commit and nothing else changed, recompute the fingerprint and append "re-stamped after commit <sha>". Better: commit first, then run the self-review. | `.claude/skills/pr-self-review/SKILL.md` step 6 | No BLOCKED gate surprise (H4). | 1–2 lines | high |
| R7 | Move "do not re-raise items closed in earlier rounds" and the delta answer shape (closed / still open / new) into the three reviewer files. | `.claude/agents/{security,architecture,domain-transaction}-reviewer.md` | Shorter prompts, consistent delta output (D-2). | 3 lines | high |
| R8 | Close step says "ask the owner to type `/workflow-retro`": the skill is not model-invocable. | `/hrm-delivery` Phase 6 | No failed Skill call. | 1 line | high |
| R9 | INSIGHTS entry: spec-creator hits `maxTurns` on large revisions and a resume costs about 2.5× the cache-read of a fresh run, so prefer a fresh agent with the report path. | root `INSIGHTS.md` via `engineering-insights` | Durable lesson for later slices (D-4). | 1 entry | medium |

## Not verified

- **Active time** drops gaps over 5 minutes, so owner pauses are excluded but long agent tool waits may be too.
- **Overlap list** is a path-string heuristic, limited to files that exist now.
- **Prompt sharing** is measured per sentence (over 40 characters), so a reworded rule is not counted.
- **Costs** are API list-price estimates from `prices.json`, not a bill. The main-session cost of session 1 includes harness work done before the slice (agent rows 1–4 and their main turns), and the script cannot separate it.
- **Raw hand-backs** were not read with `--handback`. Findings rely on the script's gap lists, the evidence file and this session's context.
- **H3's cause** (partial reading) is a hypothesis. A control run with full-coverage review was not done.

## Applied (owner choice 2026-11-29)

All nine recommendations were chosen and applied on branch `chore/workflow-retro-foundation-slice1`; `npm --prefix evals run eval:static` exit 0 (88/88) after the changes.

- **R1** `.claude/agents/doc-writer.md`: `isolation: worktree` removed; the input section says it edits the main checkout. `.claude/agents/README.md` and `docs/sdd-profile.md` no longer list doc-writer as a worktree writer.
- **R2** `.claude/agents/spec-creator.md`: `maxTurns: 80`; output gains `## Done / remaining` for revisions with a fix list.
- **R3, R4, R5, R6, R8** `.claude/skills/hrm-delivery/SKILL.md`:
  - Phases 4 and 5: raw hand-backs go to `<slug>.reports.md`.
  - Phase 5: full-coverage read ranges for documents over about 800 lines.
  - Phase 6: skill and agent drift grep; post-commit re-stamp rule; ask the owner to type `/workflow-retro`.
  - `.claude/skills/pr-self-review/SKILL.md` step 6: post-commit re-stamp rule.
- **R7** the three reviewer agent files: delta answer shape, and no re-raising of closed findings.
- **R9** root `INSIGHTS.md`:
  - a new entry on spec-creator turn limits;
  - a dated correction under the worktree entry;
  - a session note.
