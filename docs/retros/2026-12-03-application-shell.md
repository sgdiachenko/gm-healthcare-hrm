# Retro: UI-SHELL-01 application shell — 2026-12-03

Session: Claude Code `1f829b08` · Workflow: brainstorm → 3× Explore → brainstorm → spec-creator (+4 resumes) → doc-writer ×3 → spec-creator / doc-writer → implementation-planner → architecture + security reviewers → plan-verifier, then PR #10 (merged). The build was done by the main session (single-agent mode, as planned).

## Summary

Tokens: 3,121k in-new / 136,288k cache-read / 534k out (main 72% of in-new) · Agents: 14 started / 14 launched, 1 launch failure (retried once) · Active 2.3 h main / wall 13.5 h (includes user pauses) · Cost estimate $26.77 (main $22.62) · Biggest cost: the main session's long context; among agents `spec-creator:adde60` ($0.99, resumed 4×) · Biggest lesson: the shell was delivered against text criteria, and **nobody compared the running app with the mockups until the owner did after the PR was open** (avatar, sign-out icon and the Inter font were missing).

## Metrics

- Main session: 2238k in-new · 132852k cache-read · 374k out (cache hit 98%), 275 assistant turns, active 2.3h / wall 13.5h
- Subagents: 883k in-new · 3436k cache-read · 161k out
- **All: 3121k in-new · 136288k cache-read · 534k out**  (thinking inside output: 140k)
- Agent launches: 14 in 10 batch(es); started 14; **launch failures 1**
- **Cost: $26.77**; main $22.62
- "in-new" = fresh input + cache writes; cache-read is re-read context, billed far cheaper. Cost appears only for models with rates in assets/prices.json.

### Launch order table (script output)

| # | batch | agent | task | model | prompt | shared prompt sentences | result |
|---|---|---|---|---|---|---|---|
| 1 | 1 | Explore | Explore Angular app structure | sonnet-5-5 | 1.0k chars | 0% | ✔ started |
| 2 | 1 | Explore | Explore design assets and tokens | sonnet-5-5 | 835 chars | 0% | ✔ started |
| 3 | 1 | Explore | Explore docs and workflow | sonnet-5-5 | 1.0k chars | 0% | ✔ started |
| 4 | 2 | brainstorm | Brainstorm app shell concepts | sonnet-5-5 | 5.7k chars | — | ✔ started |
| 5 | 3 | spec-creator | Draft SPEC-03 application shell | sonnet-5-5 | 4.5k chars | — | ✔ started |
| 6 | 4 | doc-writer | Draft ADR-0007 application shell | — | 2.7k chars | — | ❌ The server-side auto mode classifier gave no verdict for Age |
| 7 | 5 | doc-writer | Draft ADR-0007 application shell | sonnet-5-5 | 2.7k chars | — | ✔ started |
| 8 | 6 | doc-writer | Create v0.2.1 baseline revision | sonnet-5-5 | 2.4k chars | — | ✔ started |
| 9 | 7 | spec-creator | Update specs for short Mock pill | sonnet-5-5 | 2.8k chars | 0% | ✔ started |
| 10 | 7 | doc-writer | Update baseline pointers across docs | sonnet-5-5 | 2.6k chars | 0% | ✔ started |
| 11 | 8 | implementation-planner | Plan UI-SHELL-01 slice | sonnet-5-5 | 2.3k chars | — | ✔ started |
| 12 | 9 | architecture-reviewer | Architecture review of app shell | sonnet-5-5 | 1.2k chars | 0% | ✔ started |
| 13 | 9 | security-reviewer | Security review of app shell | sonnet-5-5 | 1.4k chars | 0% | ✔ started |
| 14 | 10 | plan-verifier | Verify UI-SHELL-01 slice against plan | sonnet-5-5 | 1.4k chars | — | ✔ started |

### Per agent (script output)

| agent | task | active | wall | tool uses | errors | resumed | tokens | cache hit | cost |
|---|---|---|---|---|---|---|---|---|---|
| Explore:a7dcb0 | Explore Angular app structure | 2m | 2m | 6 | 0 | 0× | 40k in-new · 117k cache-read · 6.6k out | 74% | $0.18 |
| Explore:a036d8 | Explore design assets and tokens | 2m | 2m | 13 | 0 | 0× | 55k in-new · 293k cache-read · 8.0k out | 84% | $0.25 |
| Explore:a0c52c | Explore docs and workflow | 2m | 2m | 10 | 0 | 0× | 80k in-new · 311k cache-read · 8.0k out | 79% | $0.31 |
| brainstorm:a60ae1 | Brainstorm app shell concepts | 86s | 86s | 11 | 0 | 0× | 28k in-new · 35k cache-read · 9.8k out | 55% | $0.17 |
| spec-creator:adde60 | Draft SPEC-03 application shell | 6m | 37m | 59 | 0 | 4× | 220k in-new · 861k cache-read · 35k out | 80% | $0.99 |
| doc-writer:ad8bc6 | Draft ADR-0007 application shell | 37s | 37s | 15 | 1 | 0× | 38k in-new · 150k cache-read · 5.7k out | 80% | $0.17 |
| doc-writer:a03ec4 | Create v0.2.1 baseline revision | 62s | 62s | 10 | 0 | 0× | 41k in-new · 69k cache-read · 11k out | 63% | $0.22 |
| spec-creator:a63639 | Update specs for short Mock pill | 51s | 51s | 19 | 0 | 0× | 36k in-new · 104k cache-read · 9.4k out | 74% | $0.19 |
| doc-writer:a8938c | Update baseline pointers across docs | 53s | 53s | 28 | 0 | 0× | 32k in-new · 136k cache-read · 9.5k out | 81% | $0.19 |
| implementation-planner:aa3685 | Plan UI-SHELL-01 slice | 2m | 2m | 23 | 0 | 0× | 61k in-new · 210k cache-read · 17k out | 78% | $0.34 |
| architecture-reviewer:a24231 | Architecture review of app shell | 61s | 61s | 25 | 1 | 0× | 44k in-new · 142k cache-read · 8.8k out | 76% | $0.21 |
| security-reviewer:a9136a | Security review of app shell | 47s | 47s | 16 | 0 | 0× | 35k in-new · 75k cache-read · 6.2k out | 68% | $0.16 |
| plan-verifier:a8b274 | Verify UI-SHELL-01 slice against plan | 3m | 3m | 41 | 0 | 0× | 96k in-new · 769k cache-read · 21k out | 89% | $0.53 |
| general-purpose:a7034e | /code-review | 33s | 33s | 4 | 0 | 0× | 74k in-new · 164k cache-read · 3.8k out | 69% | $0.24 |

Collector limits: active time drops gaps over 5 min; the overlap list is a path heuristic; hand-backs were read from the conversation, not with `--handback`; the Chrome and Claude Design tool calls of the main session are inside the main totals and not separable.

## Launch order

```mermaid
flowchart LR
  B1["B1 · 3× Explore (parallel)"] --> B2["B2 · brainstorm"]
  B2 --> B3["B3 · spec-creator (resumed 4×)"]
  B3 --> B4["B4 · doc-writer ADR ❌ classifier"]
  B4 --> B5["B5 · doc-writer ADR (retry)"]
  B5 --> B6["B6 · doc-writer v0.2.1"]
  B6 --> B7["B7 · spec-creator ‖ doc-writer pointers"]
  B7 --> B8["B8 · implementation-planner"]
  B8 --> MAIN["main · implement S1–S9, checks, screenshots"]
  MAIN --> B9["B9 · architecture ‖ security reviewers"]
  B9 --> B10["B10 · plan-verifier"]
  B10 --> PR["fixes → pr-self-review → PR #10 → merged"]
  CR["/code-review (forked, parallel to Design edits)"] --> PR
```

Critical path: spec-creator (37 min wall with resumes while design decisions were still changing) → ADR → planner → implementation. Sequential without a dependency: B6 (baseline v0.2.1) touched different files than B4/B5 (ADR) and could have run in parallel. Parallel and fine: B1, B7 (disjoint files), B9, and `/code-review` in parallel with the Design updates.

## What was hard

| ID | Evidence | Impact |
| --- | --- | --- |
| H1 | `spec-creator:adde60` resumed 4×: 59 tool uses, 220k in-new, 861k cache-read, $0.99 vs `spec-creator:a63639` (a fresh run of a similar edit) 36k in-new, 104k cache-read, $0.19. The resumes carried decisions that kept changing: Live pill → no indicator, pill copy changed three times, sign-in paragraph merged, AC-36 order. | About 5× the cost of a fresh agent; each round also rewrote the spec. |
| H2 | One launch failure: `doc-writer` ADR-0007, "auto mode classifier gave no verdict"; retried once and it started. | Small; one lost round. |
| H3 | About 20 tool errors in the main session (script output): three owner rejections of English plan text in plan mode (the owner asked for Ukrainian in chat), a malformed Artifact call, regex and string mismatches (3), Claude Design publish refused twice ("haven't viewed the latest version"), a blocked `sleep`. | Many small retries. The rejections cost owner time, the rest cost turns. |
| H4 | `verification` by `plan-verifier:a8b274`: 3 min, 41 tool uses, 769k cache-read; verdict PARTIAL (27 met, 17 partial, 1 not met, 3 not verified). | The slice was not closed until tests for AC-18, 26, 27, 28 were added and labels fixed. |
| H5 | Port 4200 belongs to the Docker demo, so `start:mock` failed and `test:browser-mock` drove the old Live build. | One debug round; recorded in `apps/web/INSIGHTS.md`. |

## What was easy

- Narrow read-only agents with a named question, named files and a fixed output shape: `brainstorm` (86 s, 11 tools, $0.17), `security-reviewer` (47 s, 16 tools, $0.16), `architecture-reviewer` (61 s, 25 tools), `/code-review` (33 s, 4 tools). All were used as returned.
- The three parallel `Explore` agents (2 min each, 6–13 tool uses).
- Mechanical, asserted scripts (Python replace with asserts, one regex per pattern) for the 27 Claude Design files: one publish, no rework of the markup.
- The self-review gate and the CI-equivalent checks before the commit: CI on PR #10 passed on the first and on the second push.

## Duplication

- Files read by several agents: `app.routes.ts` (8 agents), `session-landing.html` (6), `apps/web/INSIGHTS.md` (5), `specs/2026-12-02-application-shell.md` (5). The reviewers, verifier and `/code-review` each re-found the same 8 shell files; a changed-file list or a diff path in the brief would remove the discovery reads (hypothesis: small saving, each agent is cheap).
- Repeated prompt boilerplate: none (script).
- The same finding travelled through several reports: the AC-022 live-disclosure reading (brainstorm → spec OQ-1 → CR-001 → ADR → plan) and the "Mock demo mode" script assertions (spec, planner, doc-writer, me). They were recorded consistently but restated each time.
- Resumed context: see H1. The main session re-read 132.9M cache tokens over 275 turns (98% cache hit); its in-new share is 72% and its cost 84.5%.

## What was missed

| ID | Evidence | Caught by / when | Impact |
| --- | --- | --- | --- |
| M1 | I put AC-020 into the spec-creator brief as the source of the 1024 px rule; AC-020 is the loading/error/empty-state row. The agent said it had not re-read the row (OQ-6) and copied the ID. | Me, while checking the wording, one step later. | Wrong trace for five criteria until corrected. |
| M2 | The spec said "none found by grep" for landing-guidance assertions; `browser-mock-smoke.mjs:73` asserted it. The planner also found `.portrait-mode` (a second Live label on sign-in) that the brief and spec missed. | `implementation-planner` | Caught before code; owner defaults confirmed. |
| M3 | No agent was given the mockup images; the planner and doc-writer list "prototype not inspected" under "Not checked". The avatar, the Sign out icon and the Inter font (declared in CSS, never shipped) were missing. | The owner, after PR #10 was opened, by comparing the screenshots with the design. | One more commit, retaken screenshots, a PR description edit. |
| M4 | The first Claude Design update changed 27 frames but not the canvas notes in `canvas.json`; the notes still described the Mock banner, "API mode" and the bottom collapse button. A note I lengthened covered its neighbour, and a new frame covered another note. | The owner ("чому не оновив …"). | One more publish cycle. |
| M5 | The pill label "Mock data" was recommended with the reason "the data is not real", which is also true for Live (synthetic seed users). The owner then expected the Docker Live demo to show the pill. | The owner. | Confusion; resolved by explanation, the label was kept. |
| M6 | The architecture-reviewer checklist already says "after an unconfirmed logout keep the retry action available across direct navigation and browser Back" (`docs/harness/reviewers/architecture.md:11`, added after the previous retro). The reviewer did not flag that the retry exists only on `/home`; `/code-review` did. | `/code-review` | Fixed in-slice; the checklist line did not reach the review. |

### Gap-closure table (script "gaps the agents reported themselves" plus verifier items)

| Agent | Gap | Closed by | Status |
| --- | --- | --- | --- |
| doc-writer:ad8bc6 | SPEC-03 header, OQ-1 and self-check disagree on status; CR-001 calls SPEC-03 draft | me (edits) | closed |
| doc-writer:ad8bc6 | Landing says "GM HWM", spec says "GM Healthcare HRM" | owner ("GM HWM") | closed |
| doc-writer:ad8bc6 / planner | Prototype and mockups not inspected | owner, late (M3) | closed late |
| doc-writer:a03ec4 | `ac-map.md`, `kickoff.md`, `contracts/AGENTS.md:31` not examined | doc-writer:a8938c and me | closed |
| doc-writer:a8938c | ADR-0001 keeps the old AC-022 wording | ADR-0007 consequence (accepted ADR not edited) | closed |
| doc-writer:a8938c | Agent frontmatter says "approved v0.2"; `kickoff.md` counts not recounted; `docs/architecture/overview.md` not searched | nobody | open-deferred |
| planner | Live label on sign-in, extra script assertions, sign-in route title | owner defaults | closed |
| planner | Demo API start sequence unknown | owner allowed local start; run | closed |
| plan-verifier | Commands not run by the verifier | me (re-ran all checks) | closed |
| plan-verifier | AC-37 manual contrast review | nobody | open-deferred (owner) |

## Comparison with previous runs

Compared with the only earlier Claude Code row of the same collector (2026-11-29, foundation-data-model: 12,807k in-new, 33 agents, $113.31, wall 82,080 s): this run is cheaper (3,121k in-new, 14 agents, $26.77, wall 48,600 s) and smaller in scope. The two Codex rows (2026-11-30, 2026-12-01) are not comparable (different host, no cost). Most of the difference is the agent count and the size of the slice (hypothesis). Repeated lesson: M6 is the 2026-12-01 R1 again (retry after an unconfirmed logout), applied in the checklist but not applied in practice.

## Recommendations

| ID | Change | Where | Expected effect | Cost | Confidence |
| --- | --- | --- | --- | --- | --- |
| R1 | Add a **visual parity gate** to UI slices: before the PR, capture the running app at the plan's viewports, put each next to its mockup frame, list every difference, and pass the image paths to the planner and plan-verifier. | `docs/harness/delivery.md` (UI slice), `.claude/agents/plan-verifier.md` | Would have caught M3 (avatar, icon, font) before the PR. | Small docs edit | High |
| R2 | The spec-creator reads each cited baseline row verbatim before writing a trace and does the "no assertions found" grep itself with a real search, never copying IDs or claims from the brief. | `.claude/agents/spec-creator.md` | Prevents M1 and M2. | Small agent edit | High |
| R3 | Do not run spec-creator until the owner has approved the mockup frames and open design questions; collect the remaining owner decisions in one `AskUserQuestion` and give them to a fresh agent with the spec path instead of resuming. | `docs/harness/delivery.md` (Phase 0 to 1) | Avoids H1 (about 5× cost) and rewrites of the spec. | Small docs edit | Medium |
| R4 | In the review brief, list the checklist lines from `docs/harness/reviewers/*.md` that match the change (for example the unconfirmed-logout line) and name the changed-file list. | `docs/harness/delivery.md` (review step) | Closes M6; trims discovery reads. | Small docs edit | Medium |
| R5 | State in `AGENTS.md` that plans, plan-mode summaries and `ExitPlanMode` text are collaboration and are written in Ukrainian; the plan file and repository docs stay English. | `AGENTS.md` (language line) | Avoids the three owner rejections (H3). | Trivial | High |
| R6 | A short Claude Design checklist: after editing frames, search the canvas notes for statements that the change made stale, check that a note still fits its box, read the index before publishing. | root `INSIGHTS.md` (Tool & Library Notes), or the harness map | Avoids M4. | Small | Medium |
| R7 | Add a Live vs Mock glossary (Live = real API and database with synthetic seed users; Mock = API simulated in the browser) where the demo is described. | root `README.md` | Avoids M5. | Small | Medium |
| R8 | Ask the planner and implementer to write an AC-to-test table in the evidence file when a step ends, with tests named by AC id. | `.claude/skills/hrm-delivery/templates/plan.md` | Fewer PARTIAL rows from the verifier (H4). | Small | Medium |
| R9 | When reading Claude Design artifacts, save to disk and grep instead of printing whole listings and files into the main context. | root `INSIGHTS.md` | Lower main-session in-new tokens (hypothesis: the artifact dumps are a visible part of the 72%; not measured). | Small | Low |

## Decisions after the retro (owner, 2026-12-03)

| ID | Decision | Status |
| --- | --- | --- |
| R1 | Visual parity gate | **Applied**: new paragraph before Phase 4 in `docs/harness/delivery.md`; `.claude/agents/plan-verifier.md` compares supplied image pairs and marks visual rows `not verified` without images. |
| R2 | spec-creator reads cited baseline rows verbatim and uses a real `Grep` for absence claims | **Applied**: new paragraph in `.claude/agents/spec-creator.md`. |
| R3 | Design freeze before the spec | **Applied in a revised form (owner, 2026-12-03):** the owner proposed spec-first; discussion settled on one spec file with two passes: pass 1 behavior, states and measurable constraints (`draft`), then the mockups, then a design freeze, then pass 2 on the same file adds the presentation criteria from the frames, with one final approval. Written into Phase 0 of `docs/harness/delivery.md`. Not applied: resuming `spec-creator` per design tweak, and a separate behavior-only approval step. |
| R4–R9 | Review-brief checklist, plan-mode language rule, Claude Design checklist, Live/Mock glossary, AC-to-test table, no full artifact dumps | **Saved as notes only** (not selected). |

Checks after the edits: `evals` typecheck and `eval:static` pass (98 tests).

## Not verified

- USD is an estimate from `assets/prices.json`; subscription cost is N/A. The share of the main session's tokens caused by artifact dumps (R9) is a hypothesis, not a measurement.
- Wall time (13.5 h) includes the owner's pauses and the overnight gap; active time is the script's 5-minute-gap estimate.
- Only session `1f829b08` is covered; the cleared earlier session (the first two answers before `/clear`) is not in these numbers.
- Agent hand-backs were taken from the conversation, not from `collect.mjs --handback`.
- Whether the architecture reviewer saw the checklist line (M6) is inferred from the agent file and its report, not from its transcript.
