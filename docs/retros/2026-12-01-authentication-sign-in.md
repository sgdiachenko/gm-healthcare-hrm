# Retro: Authentication and sign-in — 2026-12-01

Session: Codex `01a230cb` · Workflow: `$hrm-delivery` implementation of SPEC-02 through commit `91d3c02`; PR #8 also contains later commits `63a2be2`, `ade05dc` and `2e57126`.

## Summary

Recorded tokens: 1,281,148 in-new / 66,527,744 cached input / 235,357 output. Agents: 4 started / 4 launches; no launch failures recorded. Main active 134.0 minutes / wall 303.8 minutes. Largest in-new consumer: main (1,020,513). The later PR follow-up has no matching Codex implementation transcript in the available files, so its usage is excluded.

## Metrics

At the time of collection, `.claude/skills/workflow-retro/assets/collect.mjs` read only Claude Code JSONL and selected unrelated session `2adf33c3` without an ID. Its output was **not** used for these metrics. A read-only Python pass over `~/.codex/sessions/2026/12/01/rollout-*244eab1701bd.jsonl` and its four `thread_spawn` children summed each `token_usage_record.usage`, counted recorded tool-call items, and measured timestamp gaps of at most five minutes. The Codex support applied after this retro independently reproduced the token totals and four child-agent rows with `collect.mjs --host codex --session 01a230cb-1e06-78c1-b55a-244eab1701bd`. `In-new = input_tokens - cached_input_tokens + cache_write_input_tokens`. The table covers the Codex run that ended at 15:50 Kyiv time, after commit `91d3c02` at 15:39; it does not cover later commits or the merge. Recorded prices have no `gpt-6-sol` rate, so cost is unavailable.

| Thread | Agent | Model | In-new | Cache-read | Output | Thinking within output | Tool calls | Active / wall min |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `*244eab1701bd` | main | gpt-6-sol | 1,020,513 | 64,260,736 | 218,570 | 75,403 | 556 | 134.0 / 303.8 |
| `*b629` | `/root/verify_plan` | gpt-6-sol | 101,229 | 955,776 | 7,703 | 1,024 | 17 | 2.8 / 8.5 |
| `*718a6204143e` | `/root/review_architecture` | gpt-6-sol | 77,584 | 637,568 | 4,311 | 2,099 | 12 | 2.9 / 2.9 |
| `*072092737553` | `/root/review_security` | gpt-6-sol | 40,734 | 378,112 | 2,655 | 1,508 | 10 | 1.2 / 1.2 |
| `*d62e78f54d00` | `/root/review_correctness` | gpt-6-sol | 41,088 | 295,552 | 2,118 | 1,246 | 7 | 0.9 / 0.9 |
| **All** | **main + four agents** |  | **1,281,148** | **66,527,744** | **235,357** | **81,280** | **602** | **main 134.0 / 303.8** |

The main transcript records four `spawn_agent` calls, five `wait_agent` calls, and two `followup_task` calls. All four child threads started. It also records two main `usage_limit_exceeded` task completions; the exact impact of these interruptions on work time is not separable from user pauses. Tool-error totals and file-read overlap were not normalized by this Codex pass. The main wall-minus-active gap is 169.8 minutes; this is idle/inter-event time, not a measured amount of user waiting.

## Launch order

```mermaid
flowchart LR
  A[Main implementation and checks] --> B[Batch 1: plan verifier, architecture, security]
  B --> C[Correctness reviewer]
  C --> D[Architecture and verifier follow-ups]
  D --> E[Main fixes, visual revisions, evidence and commit]
```

The main transcript timestamps show plan verifier, architecture and security launches at 12:52:39–48 Kyiv time; correctness launched at 12:54:47 after the first three. Architecture received a follow-up at 12:55:30 and the verifier at 13:00:01. The review/fix/evidence path determined closure. There is no evidence that one of the first three review lanes needed another lane's output before starting. Correctness launched about two minutes later, but the transcript does not establish that an earlier launch would have shortened the critical path.

## What was hard

- **R1 — recovery route found in review.** Architecture round 1 found that browser Back could hide the unconfirmed logout retry state (`docs/plans/2026-11-30-authentication-sign-in.reports.md:9–20`). The main session added a live Back regression after the architecture follow-up (`reports.md:35–41`). Impact: a real SPEC-02-AC-38 gap required a second architecture pass and a test change.
- **R2 — a narrow browser error escaped the first code path.** Security round 1 identified debug logging of the login body prefix (`reports.md:21–27`); the evidence says the body was changed to field names only (`evidence.md:83–86`). Impact: credential concealment needed a small correction even though the normal UI flow passed.
- **R3 — implementation and visual work dominated recorded usage.** Main used 1,020,513 of 1,281,148 in-new tokens (79.7%) and 218,570 of 235,357 output tokens (92.9%). The evidence records repeated screenshot/layout corrections, including a stale live image after a production CSS-budget failure (`evidence.md:114–146`). Impact: the cost hotspot was the long main thread, not the four focused reviewers; exact token cost of each visual revision is unavailable.

## What was easy

- The correctness reviewer reported no CRITICAL/WARNING and no second round (`reports.md:29–33`); its recorded seven tool calls were the fewest of the four agents. The scoped review brief named the implementation, evidence modes and risks (`docs/plans/2026-11-30-authentication-sign-in.brief.md:3–11`). Whether its hand-back was used without further source inspection is not recorded.
- Security review found one SUGGESTION and no blocking finding (`reports.md:21–27`); the fix was recorded in the evidence ledger (`evidence.md:83–86`). The focused credential and CSRF brief made the finding actionable.

## Duplication

The Codex JSONL pass did not count path-level reads or shared prompt sentences. Launch prompts are encrypted in the available transcript, so prompt-boilerplate overlap cannot be asserted. Architecture and verifier both tracked partial AC-22/24 coverage (`reports.md:18–19,43–46`); that overlap was useful independent review, while the evidence ledger kept one owner for each owed check (`evidence.md:79–91`). The main later repeated the gap status in evidence and verification; no measured token amount can be attributed to that repetition.

## What was missed

| Agent | Reported gap | Closed by / owner | Status at PR merge |
| --- | --- | --- | --- |
| `/root/review_architecture` | Unconfirmed logout recovery disappears on `/sign-in` navigation | Main, architecture round 2 and live Back regression (`reports.md:9–20,35–41`) | closed |
| `/root/review_architecture` | Principal switch without logout lacks browser-live proof | Later PR follow-up `ade05dc`; evidence #A3 (`evidence.md:148–187`) | closed |
| `/root/review_architecture` | Production protected-read 401/403 lacks browser-live route | Manual workflow owner (`evidence.md:53–55,85`) | open-deferred |
| `/root/review_security` | Debug login-body logging | Main (`reports.md:23–27`; `evidence.md:83–86`) | closed |
| `/root/review_security` | Future department read/write authorization and disclosure | Manual workflow owner (`reports.md:25–27`; `evidence.md:66–73`) | open-deferred |
| `/root/review_security` | Unchanged backend security and transitive dependencies unread | No owner required for this frontend diff (`reports.md:27`) | open-deferred |
| `/root/review_correctness` | Lockfile detail, binary screenshots and external design sources unread | Main visual/provenance record (`reports.md:29–33`; `evidence.md:75–77`); no independent source review | open-deferred |
| `/root/verify_plan` | AC-13/32/34 accessibility and visual checks incomplete after round 2 | Later owner-approved verify round 3 and evidence #A1 (`evidence.md:148–187`) | closed, with emulated zoom |
| `/root/verify_plan` | AC-22 principal switch incomplete after round 2 | Later PR follow-up `ade05dc` and evidence #A2/A3 (`evidence.md:148–187`) | closed |
| `/root/verify_plan` | AC-24 production protected-read browser-live check | Manual workflow owner (`docs/plans/2026-11-30-authentication-sign-in.verification.md:51`) | open-deferred |

The later round-3 verifier still marks AC-24 partial, and its unread-scope section says the supplied HTML, Notion page and screenshots were not visually opened in that round (`verification.md:91–93`). The main session recorded visual comparison and provenance in evidence (`evidence.md:75–77,130–146`). The approved AC-001/018/022 and OPT-AC-07 remain partial for future workflows (`evidence.md:66–73`). No unowned blocking gap is established by the reports.

## Cost hot spots

By in-new tokens: main 1,020,513; verifier 101,229; architecture 77,584. By output: main 218,570; verifier 7,703; architecture 4,311. Thinking was 81,280 of 235,357 output tokens (34.5%). All five recorded threads used `gpt-6-sol`; no evidence shows a smaller model would produce the same review results. USD is unavailable because `assets/prices.json` has no matching model rate.

## Comparison with previous runs

The only prior Codex code-slice ledger row is shared foundation scaffold: 2,170,618 in-new, 85,199,104 cache-read, 317,952 output, 10 agent threads, and main active 129 minutes across two main sessions (`docs/retros/ledger.md:8`). This recorded Authentication and sign-in run is 41.0% lower in-new with four agents and 134 minutes main active. The scope and transcript boundary differ, so this is a smaller recorded slice, not proof that a harness change reduced cost. The later PR follow-up is excluded; a whole-PR cost comparison is unavailable.

## Recommendations

| ID | Proposed change | Where | Expected effect | Cost | Confidence |
| --- | --- | --- | --- | --- | --- |
| R1 | Add unconfirmed-logout route persistence and browser Back to the auth reviewer checklist for any future auth changes. | `docs/harness/delivery.md` or authentication review brief template | Catch this recovery gap before round 1 closes. | Small docs edit | Medium |
| R2 | Add a credential-redaction check for debug browser scripts to the security review brief. | `docs/harness/delivery.md` or `security-reviewer` prompt | Catch logged request bodies during the first security pass. | Small docs edit | High |
| R3 | Extend the retro collector to select Codex threads by parent ID and commit/workflow boundary, and report missing follow-up transcripts explicitly. | `.claude/skills/workflow-retro/assets/collect.mjs` | Reproducible complete Codex metrics and avoidance of unrelated Claude sessions. | Moderate script and fixture work | High |

The owner approved R1–R3 after reviewing the report. R1 and R2 were added to the shared architecture and security reviewer checklists. R3 was added to the collector and skill instructions; its fixture test and the selected SPEC-02 run passed. No application code changed.

## Not verified

Usage, time, launch attempts and errors for the three commits after `91d3c02`, PR merge work, exact tool-error totals, file-read overlap, prompt-sentence duplication, dollar cost, and causal attribution of the main idle gap. The active-time rule excludes gaps over five minutes. Path overlap in the native collector is a working-tree path-string heuristic; its prompt sharing counts only matching sentences over 40 characters. Neither measure is available for this Codex transcript. The final state comes from checked-in evidence and verification reports, not from a transcript covering the later PR follow-up.
