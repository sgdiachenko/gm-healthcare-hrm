# HRM delivery workflow

This is the single source for the delivery phases in Claude Code and Codex. Claude Code invokes `.claude/skills/hrm-delivery/SKILL.md` as `/hrm-delivery`; Codex invokes the `hrm-delivery` skill as `$hrm-delivery`. Both entry points execute these phases.

The main session orchestrates. Reviewer checklists define what each role checks; this document defines the order, gates, hand-offs and loops. Read `docs/sdd-profile.md` first; it gives paths, commands, evidence modes, routing and guardrails.

Input: a slice slug or plan path, an optional resume phase, and extra owner instructions supplied through the host entry point.

## Principles

1. **The approved baseline is the spec.** Reference FR/BR/AC IDs from `docs/product/v0.2.4/` (feature specification, business rules and product scope); never invent IDs or rewrite approved rows. A conflict between approved sources goes to the owner as a decision.
2. **Paths, not pastes.** Agents get the brief path and line ranges, never a pasted plan or whole shared files.
3. **Decisions are the owner's.** Waivers, disputed findings, plan or baseline problems and commits are asked, never assumed.
4. **Evidence follows the mode.** Every check and AC verdict names its evidence mode from the profile. Mock or unit evidence never closes a concurrency, authorization, audit or Timefold claim.
5. **Every fix carries a test** that fails without it, or one line saying why none is possible. "Finding no longer applies" is not a done condition.
6. **Integrate early.** Put the first live check (PostgreSQL, contract generation) in the first wave where it can run, not at the end.
7. **Bounded loops.** Verify at most 2 rounds, review at most 3 rounds; then ask the owner. A further review round runs only for open `CRITICAL`/`WARNING` findings; `SUGGESTION`s never trigger one (Phase 5).
8. **Check before you recommend.** Before proposing an alternative to a planner's proposal or an accepted decision, search accepted ADRs and approved specs for the topic and cite what you found. (Retro 2026-12-10, R3.)
9. **Small fixes here.** At most 3 files, no new module or contract change: fix in the main session and rerun the touched module's checks.

## Agents per phase

| Phase | Agent or skill |
| --- | --- |
| Intake | `researcher` (facts), `brainstorm` (real alternatives), `spec-creator` (only when approved rows need a refining spec) |
| Plan | `implementation-planner` (returns the plan; you save it) |
| Implement | main session, or `implementer` per work package in worktrees after the foundation; `test-writer` for tests-first or missing coverage; `doc-writer` for ADRs and docs |
| Verify | `plan-verifier` |
| Review | `domain-transaction-reviewer`, `architecture-reviewer`, `security-reviewer`, the host code-review command |
| Close | `pr-self-review`, `engineering-insights`, `workflow-retro` (after multi-agent runs) |

Claude Code resolves the named phase agents from `.claude/agents/`. Codex resolves the named phase agents and three specialist reviewers from `.codex/agents/`. If a named Codex role is unavailable, delegate a bounded task to a general subagent with the corresponding `.claude/agents/<role>.md` body and scoped brief as its instructions; its Claude frontmatter is not a Codex permission boundary. If delegation is unavailable, the main session may perform intake, planning or implementation and records that deviation. Independent verification and material-risk review still require a separate reviewer. Claude Code uses `/code-review` for the code-review lane; Codex uses `/review` where that command is available. If `/review` is unavailable, delegate an independent general correctness review of the code-slice diff to another agent, recording findings and unread scope. If no independent reviewer is available, record a `GAP` and leave the code slice open. The skill invocation syntax for close is `/name` in Claude Code and `$name` in Codex.

## Phase 0 — Intake (plan before edits)

1. Resolve the slice: `docs/plans/<date>-<slug>.md`. If it exists with an `.evidence.md`, resume from the recorded phase and say so in two lines.
2. Classify the slice: `design` (Data Model, ADR, OpenAPI, docs) or `code`.
3. Read only the baseline rows, API design sections and files the slice touches. Confirm IDs with targeted `grep`.
4. If a decision has real alternatives, run `brainstorm`; if approved rows need technical refinement (Data Model, UI flow, contract, P1), run `spec-creator` and wait for the owner's approval of the spec; if business behavior must change, stop for a change request (`docs/product/change-requests.md`) decided in Notion.
   **UI slices: one spec, two passes.** Keep a single spec file (one ID, one final approval). Pass 1: `spec-creator` writes behavior, states and measurable constraints (WCAG, no sideways scroll at the target widths, target sizes) with status `draft`; where the look matters it points to a design frame instead of fixing pixels or copy. The owner checks the behavior in chat, then the mockups are drawn against that draft. When the owner says the design is frozen, run pass 2 on the same file with the frames listed in `docs/design-frames.md` (private canvas assets, not committed images): it adds the measurable presentation criteria taken from the frames, and the owner approves the whole spec once. Do not resume `spec-creator` for each design tweak; collect the owner's design decisions and run one pass 2. Slices without a screen (Data Model, OpenAPI, ADR) need only one pass.
5. Note ADR triggers: a new dependency, or a changed state, data-flow, caching, persistence or transaction approach needs an ADR task (`docs/adr/README.md`).

## Phase 1 — Plan

Run `implementation-planner` with the scope and the brief; the brief asks for the list of criteria in scope from every source the plan relies on (the data-model spec included), and the main session compares the planner's `Not checked` with those sources before saving the plan (Retro 2026-12-10, R2). Answer its questions (execution mode included), then save the plan from `.claude/skills/hrm-delivery/templates/plan.md`: scope and IDs, decisions, owned paths, ordered steps with `done-when` and evidence mode, checks, routing with `n/a` reasons, owed checks, risks. When a rule depends on "now" (a start-time or deadline rule), the risks name the demo seed dates against the clock and how a live run gets a future shift, with a seed step ordered before the live check (Retro 2026-12-16, R2). Keep AC IDs not covered by this slice in `docs/plans/ac-map.md`. Write `<slug>.brief.md` only when agents will run (it lists the paths every agent needs). Stop for owner approval. After approval, and again before Phase 4, the main session may continue in a new session: Phase 0 step 1 resumes from the evidence file's recorded phase and its resume line (Retro 2026-12-16, R6; low confidence, the context size per turn was not tested).

## Phase 2 — Implement

A plan that scaffolds a module is incomplete without its module-instructions step (see `implementation-planner` planning rules): `<module>/AGENTS.md` from `.claude/skills/hrm-delivery/templates/module-agents.md`, `<module>/INSIGHTS.md`, the root `AGENTS.md` Modules list and the profile commands. The static eval blocks a module without them.

Execute only the approved steps. Single-agent: implement in the main session, loading the skills each step names. Multi-agent: one `implementer` per work package (at most 3–5, disjoint owned paths), then merge and rerun cross-module checks. Use `test-writer` for tests-first steps and `doc-writer` for ADR and doc steps. Use worktrees only after the foundation is stable and owned paths are disjoint (profile, Working in parallel). Record deviations in the evidence file. Hand-back intake: before the next phase starts, copy every "not covered" or "not checked" line of each agent's reply into the evidence file's `Skipped or owed` table with an owner slice, or mark it "accepted by owner"; a gap without an owner is a finding of its own (Retro 2026-12-16, R4).

## Phase 3 — Checks

Run the profile's commands for touched modules. Record in `<slug>.evidence.md` (from `.claude/skills/hrm-delivery/templates/evidence.md`): command, exit code, evidence mode, runtime (JDK, PostgreSQL image tag, browser), and what was skipped and why. For a fix, record the failing run before the fix.

**UI slices: owner look first.** After the first wave that runs in the mock build, show the owner the built screen (a few minutes, mock build) and record their remarks in the evidence file before verification, review and the parity gate; a design change then costs one wave, not a verification and review round. (Retro 2026-12-10, R1.)

**UI slices: visual parity gate.** When the slice changes what a user sees and a mockup exists, capture the running app (Mock and Live where both differ) at the viewports the plan names, and put each capture next to its mockup frame. List every visible difference (icons, avatars, type, spacing, states) and close or accept each one before the PR. Give the planner the mockup image paths in Phase 1 and the verifier both sets of image paths in Phase 4; a text description of a mockup is not enough. Before the PR is opened, also run a short exploratory pass in a real browser on the live seed (not a scripted assertion): a name longer than the column, autofilled fields and Enter, a fast sequence of week or department changes, keyboard only, and widths 600, 1024 and 1280. Record each probe and its result in the evidence file; a behaviour not probed there is reported as not run. (Retro 2026-12-06, R1.)

## Phase 4 — Verify (at most 2 rounds)

Launch `plan-verifier` with the plan, evidence and diff paths. It writes `<slug>.verification.md` and replies with the verdict and open rows. If the verifier reports it could not write, save its reply to that path yourself and say so in the file. Append its reply verbatim to `<slug>.reports.md` as well (see Phase 5). Fix `unmet`/`partial` rows that this slice owns; rerun the verifier with only those row IDs. A plan ↔ baseline conflict is never fixed in code; ask the owner. The verifier can read images but cannot take them, so every visual pair it is given has a capture manifest: for each pair the state asserted when the image was taken (window open, animation settled) and a capture time after the last commit that touched the component; a pair without a manifest line is reported as not verified, not as a result (Retro 2026-12-16, R1).

**Carrying the verdicts over (AI-TRACE).** The automatic Verification Report reads only `docs/plans/ac-map.md` and the slice's `docs/plans/<slug>.evidence.md`; it never reads the verifier's reply and never re-verifies. So after each verifier round the main session copies each in-scope AC verdict, mode reached and owed check from `<slug>.verification.md` into the evidence file's AC results and into the AC's row in `ac-map.md`, unchanged: no new checks, no upgrade, `partial` stays `partial` with its owed check. Do not redo the verifier's work in the report.

## Phase 5 — Review (at most 3 rounds)

Route by the profile's triggers, in parallel in one message: specialist reviewers with the brief path, changed files and line ranges; the host code-review command on the diff for code slices. Before merging, append each reviewer's hand-back verbatim, with agent, round and date, to `docs/plans/<slug>.reports.md` (the PR gate exempts that file), so later rounds and agents can check the original reasoning. Merge findings into the evidence ledger as `F#` and each reviewer's unread scope as `GAP` rows. Triage: `CRITICAL`/`WARNING` are fixed or waived by the owner with a reason; `SUGGESTION`s are listed for the owner; a finding that means the plan or baseline is wrong stops the loop. Round 2+ runs only when a `CRITICAL` or `WARNING` is open, and sends only those open `F#` and the fix files to the reviewers that raised them.

`SUGGESTION`s do not start a review round. The owner picks which to apply; the main session applies them in one pass after the last round, reruns the touched module's checks and records them in the ledger. A SUGGESTION that needs a spec change goes into the same spec revision as the round's WARNING fixes, or waits for the next slice.

Anchors, not whole documents: give each agent the section headings and criterion IDs (for example `Lifecycle, item 3`, `SPEC-01-AC-459–AC-467`) its task needs, not line numbers, which move after every revision; the agent finds them by search and reads only those parts. Large documents (a spec or design doc over about 800 lines): give each reviewer full-read line ranges so that together they cover the whole file, besides each reviewer's own focus, and record the coverage (reviewer → ranges read) in the evidence file. A range no one read is a `GAP` the main session owns, not a silent hole. The reviewers' output format lives in `docs/harness/reviewers/*.md`: do not restate it in the launch prompt. Reviewers have no command access: put what they cannot compute into the brief or name its path (the contract diff against `main`, `git diff --stat`, the test-result files such as the surefire summaries and the outputs of the browser scripts; list these paths in every reviewer brief, Retro 2026-12-10, R4), so they do not report it as a gap. (Retro 2026-12-06, R4 and R6.)

A commit made after the last review round that changes web data flow (queries, cache, cancellation, placeholder data) gets an independent review before the merge; otherwise the PR description lists it as not independently reviewed. (Retro 2026-12-06, R3.)

## Phase 6 — Close

Before the self-review, search `docs/harness/**`, `.claude/skills/**`, `.claude/agents/**`, `.agents/skills/**` and `.codex/agents/**` for the decisions this slice changed (DM, OD and spec IDs, key terms); update rules that restate an old decision, preferring a reference to the spec ID over a copied value. Run the `pr-self-review` skill on the diff and record the Notion impact (none / status update / change request) in the evidence file. Refresh the evidence file's header (phase, verify and review rounds, committed or not) and its resume line (Retro 2026-12-16, R5). Update the plan status, `docs/plans/ac-map.md` (verdict, mode, owed check and owner per AC), ADR statuses and, when the module exists, its `INSIGHTS.md`. Commit only when the owner authorizes it. The gate fingerprint includes `HEAD`, so a commit makes the report stale: if the commit holds exactly the reviewed tree (`git status` clean, nothing edited since the review), recompute the fingerprint, note "re-stamped after commit <sha>" in the report and run `gate.sh check`; any other change needs a new self-review. After merge, the owner or BA/PO updates the Notion business status and evidence index (requirement revision, PR or commit link, verified checks; manual, not on trivial merges). The Verification Report block on a CR page that AI-TRACE serves is published by AI-TRACE: never copy or edit it by hand, and never change Business Approval, Approved behavior or the requirements through it. After a multi-agent run, offer `workflow-retro` through the host-specific invocation. End with a summary: slice, AC verdicts by mode, checks run and skipped, open findings and gaps, next action.

**AI-TRACE (Verification Report).** Enabled CRs are the keys of `WRITABLE_CRS` in `evals/scripts/ai-trace-report.mjs` (today `CR-006` only; the profile row "Automatic Verification Report" describes the mechanism). For a slice that delivers an enabled CR:

1. The PR description has exactly one line `Verification-CR: <CR id>` (the CR of this slice, never another one), and the PR changes exactly one `docs/plans/<slug>.evidence.md`. Check both before `gh pr ready`; a draft PR gets no report.
2. The evidence file has `Evidence revision: <40-hex SHA>`: the commit the recorded checks and the verifier actually ran against, never `HEAD` by default. If they ran on another commit, name that one; if you cannot name it, leave the line out and the report says `NOT_RECORDED`.
3. Order: finish every other commit first (code, plan, `INSIGHTS.md`), run the checks and the verifier on that commit, then commit only the slice's own records: the evidence file, `<slug>.verification.md`, `<slug>.reports.md` (the archive of verifier and reviewer replies; the report never reads it) and `docs/plans/ac-map.md`. Those four are the only files that may change after the revision without making the evidence `STALE`; another slice's `reports.md`, the plan, the spec, code or anything else does. A later commit is not an error: the report then shows `STALE` until new checks record a new revision.
4. `pr-self-review` is independent of this line: its fingerprint includes `HEAD`, so the commit that records the revision needs the usual re-stamp, and the recorded SHA stays the checked one.
5. For any other CR, write `AI-TRACE: N/A (CR not enabled)` in the PR description and do not add `Verification-CR`. Enabling another CR is a separate decision of the owner (code allowlist and a Notion Writer grant), not part of a delivery slice.

**Two-sided check before the merge.** Record both sides in the evidence file and list them in the PR description.

1. *Implementation against the approved requirements.* `plan-verifier` has a matrix row for every in-scope FR, BR and AC, each quoting its row from the baseline named in the "Approved baseline" row of the profile (a row it cannot find there is `not verified`, never assumed); the independent reviewers of Phase 5 ran on the final diff.
2. *Implementation against the business and technical documents.* For each of these, state `updated`, `already correct` or `not applicable` with a reason: the Notion impact (none, status update or change request), `docs/product/change-requests.md`, the spec status and its owed follow-ups, the ADRs the slice relies on (status), `contracts/openapi.yaml` and API design section 11, SPEC-01 and other specs the slice changes, `docs/plans/ac-map.md`, `docs/design-frames.md`, `docs/kickoff.md`, the `ddd-conventions` glossary when a term is new, and the module `INSIGHTS.md`. Also run the harness checks of the profile (`npm --prefix evals run typecheck` and `npm --prefix evals run eval:static`); it fails when an agent, skill, template or reviewer checklist names a baseline folder of its own or a pointer names a baseline other than the one in the profile.

A baseline that changed during the slice (a new snapshot folder from a change request) is handled here too: update the profile row and the pointers together (see the "Approved baseline" row).

**UI slices: design sync.** Before the merge or right after it, bring the private canvas boards in line with every screen change the owner asked for during the slice, and list the changed boards in `docs/design-frames.md` or the PR description. Differences left on purpose are named there. (Retro 2026-12-06, R5.)
