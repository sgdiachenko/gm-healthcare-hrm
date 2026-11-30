# Retro: shared foundation scaffold — 2026-11-30

Sessions: Codex `01a22b9b`, `01a22bf4` and their 10 agent threads · Workflow: `/hrm-delivery` slice 3

## Summary

Tokens: 2,170,618 in-new · 85,199,104 cached input · 317,952 output. Ten agent threads started; launch-attempt count is unavailable. Main active time: 129 min across 8 h 24 min wall time (includes user pause). Biggest in-new agent: `auth` (231,845). Main-session work used 53% of in-new tokens.

## Metrics

The repository `workflow-retro/assets/collect.mjs` selected an older Claude Code slice 2 transcript, so these figures come from a one-time read-only parser of the Codex JSONL `token_usage_record` and timestamps under `~/.codex/sessions/2026/11/30/`. `In-new = input - cached input + cache-write input`. Each row is one thread; a repeated agent role is a separate thread. Active time excludes inter-event gaps over 5 minutes.

| Thread | Role | Model | In-new | Cached input | Output | Thinking | Tool calls | Active / wall (min) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `01a22b9b` | `main` | gpt-6-sol | 475,723 | 17,831,040 | 72,694 | 25,936 | 143 | 45.3 / 97.2 |
| `01a22bbd` | `/root/architecture_review` | gpt-6-sol | 54,237 | 375,040 | 4,742 | 2,313 | 6 | 5.5 / 5.5 |
| `01a22bbd` | `/root/security_review` | gpt-6-sol | 34,251 | 720,128 | 4,466 | 2,012 | 12 | 5.5 / 5.5 |
| `01a22bc2` | `/root/plan_verify` | gpt-6-sol | 49,691 | 811,648 | 5,487 | 1,837 | 10 | 3.7 / 3.7 |
| `01a22bf4` | `main` | gpt-6-sol | 682,784 | 48,862,720 | 138,894 | 32,437 | 411 | 83.8 / 407.4 |
| `01a22c22` | `/root/auth` | gpt-6-sol | 231,845 | 7,771,648 | 41,100 | 12,158 | 70 | 20.1 / 337.6 |
| `01a22c22` | `/root/contract_spike` | gpt-6-sol | 68,596 | 3,629,440 | 20,946 | 6,159 | 49 | 9.3 / 29.9 |
| `01a22c32` | `/root/verifier` | gpt-6-sol | 67,127 | 1,634,944 | 9,813 | 1,837 | 19 | 3.6 / 9.9 |
| `01a22c3a` | `/root/domain_review` | gpt-6-sol | 174,198 | 1,109,760 | 6,909 | 2,638 | 12 | 5.0 / 310.8 |
| `01a22c3a` | `/root/security_review` | gpt-6-sol | 153,349 | 612,480 | 4,500 | 1,655 | 8 | 1.7 / 307.9 |
| `01a22d2e` | `/root/architecture_review` | gpt-6-sol | 101,986 | 985,216 | 4,428 | 1,289 | 13 | 5.7 / 46.8 |
| `01a22d2e` | `/root/correctness_review` | gpt-6-sol | 76,831 | 855,040 | 3,973 | 1,126 | 9 | 5.2 / 46.8 |

No price card covers these models, so cost is unreported. The JSONL gives thread usage, but launch attempts, exact prompt overlap and reliable tool-error counts are not available from this parser.

## Launch order

```mermaid
flowchart LR
  P[Plan main] --> B1[Architecture + security plan review]
  B1 --> I[Implementation main]
  I --> B2[Auth + contract spike]
  B2 --> V[Verifier]
  V --> B3[Domain + security review]
  B3 --> B4[Architecture + correctness review]
  B4 --> C[Fixes and close]
```

The path through verification and three domain delta rounds determined closure. Auth and contract work could run in parallel because their owned paths were distinct. Reviewer delta rounds followed the warning fixes.

## What was hard

- **R1 — repeated foundation review.** The verifier found V1–V5, then review found security, domain, architecture and correctness gaps. `docs/plans/2026-11-30-shared-foundation-scaffold.reports.md` records three domain rounds and two rounds for other open WARNING/CRITICAL findings. The repeated work was necessary to close actual defects, but pushed the review critical path.
- **R2 — long context in resumed threads.** The `auth` thread shows 7.77M cached input versus 232k in-new and 20,253 s wall versus 1,203 s active. Domain and security review threads have a similar pause-heavy wall/active split. This is associated with the user pause and resumed work; a causal token-cost claim is a hypothesis.
- **R3 — retro tooling misses Codex.** `collect.mjs` returned Claude Code session `1767a56e` for slice 2. Without checking the session ID, the retro would have attributed unrelated numbers to slice 3.

## What was easy

- Narrow delta briefs with exact finding IDs let architecture and correctness close ARC-F1/F2 and C-F1/F2 by source inspection in round 2. Their hand-backs state no unrelated scope was reread; `reports.md` preserves that boundary.
- The approved plan and evidence modes kept the missing production write HTTP proof assigned to the manual workflow while the PostgreSQL 55P03/40P01 probes closed slice 3 F2.

## Duplication

- Architecture ARC-F2 and correctness C-F1 independently found the same missing `contracts/**` CI trigger. One fix closed both; the two lanes still checked different risks.
- Multiple agents read the plan/evidence and relevant skill rules. That overlap was required for independent verification. Exact repeated-file counts and shared prompt sentences are unavailable from the Codex parser.

## What was missed

| Agent | Gap | Closed by / owner | Status |
| --- | --- | --- | --- |
| Security reviewer | Future scheduling and optimization scope/concealment | Manual workflow / Timefold | open-deferred |
| Domain reviewer | Production write 503, rollback, audit and response | Manual workflow | open-deferred |
| Architecture reviewer | Hosted CI; exhaustive generated artifact and SQL column audit | Hosted CI after push; implementing slices review new columns | open-deferred |
| Correctness reviewer | Exhaustive migration-to-SPEC column audit and hosted CI | Implementing slices; hosted CI after push | open-deferred |
| Verifier | V1–V5 scaffold evidence | Implementers, verified in round 2 | closed |

No open blocking gap remains for the approved slice 3 scope. No design or screenshot hand-off was needed for the scaffold.

The first hosted web CI run exposed one miss after the local close: direct imports from `contracts/generated/` loaded a second Angular runtime in the clean Ubuntu environment, causing `NG0203` before the shell rendered. Local builds and a cached browser smoke had passed. The client is now copied into an ignored web build directory before build/test; CI-like local browser smoke passes. The new hosted run remains the closing proof for this fix. This is R4.

## Cost hot spots

By in-new tokens: main implementation 682,784; main planning 475,723; auth 231,845. By output: main implementation 138,894; main planning 72,694; auth 41,100. Main sessions used 1,158,507 of 2,170,618 in-new tokens (53%). Agent output was 106,364 of 317,952 (33%). Model choices were inherited; this retro cannot show that a different model would give the same result.

## Comparison with previous runs

The ledger contains a foundation design retro recorded from Claude Code with a different collector and workflow scope. A numeric cost comparison would be misleading; this is the first Codex code-slice retro baseline.

## Recommendations

| ID | Change proposed | Where | Expected effect | Cost | Confidence |
| --- | --- | --- | --- | --- | --- |
| R1 | Add a pre-review checklist for role-before-binding, web-to-persistence imports, contract-triggered foundation CI and pooled lock probes, keyed to the existing rule IDs. | `docs/harness/delivery.md` or reviewer briefs | Catch these specific defects before the first full review. | Small docs change | Medium |
| R2 | On a long pause, restart a reviewer with its prior F# and fix paths when its context is large; keep the prior report as hand-off. | `docs/harness/delivery.md` | Reduce context rereads during delta review. | Small docs change | Low; pause confounds the evidence |
| R3 | Extend the retro collector to recognize Codex JSONL and thread relationships, and reject a transcript from another workflow. | `.claude/skills/workflow-retro/assets/collect.mjs` | Make future metrics complete and avoid wrong-session attribution. | Moderate script/test change | High |
| R4 | Make the web browser smoke run with build caching disabled before the first hosted push, and check that generated Angular code resolves to one runtime copy. | `docs/sdd-profile.md` web/e2e checks | Catch duplicate Angular dependency resolution locally. | Small check update | High |

These are proposals only; no agent, skill or workflow prompts were edited by this retro.

## Not verified

Exact launch attempts/failures, tool-error totals, file-read overlap, prompt-sentence duplication, prices and causal effect of pauses on token use. The one-time parser counted recorded Codex threads and their final usage; it did not normalize repeated agent runs as distinct launch attempts.
