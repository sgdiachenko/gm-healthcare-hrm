# Evidence: Foundation slice 1 — Data Model and foundation ADRs

Plan: `docs/plans/2026-11-28-foundation-data-model.md` · Phase: close (self-review done; waiting for owner: commit, push, PR)
Verify round: 2/2 · Review round: 3/3 + one extra delta round (owner, 2026-11-29) · Extra instructions: <none>

## Environment

- Claude Code: 2.1.332 · OS: macOS
- Runtimes used: Node.js 24.15.0 for `evals/` checks only; no JDK, PostgreSQL or browser (design slice)

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `npm --prefix evals ci` | 0 | static | Node 24.15.0 | 2026-11-29, S8 done-when |
| 2 | `npm --prefix evals run typecheck` | 0 | static | Node 24.15.0 | 2026-11-29, S8 done-when |
| 3 | `npm --prefix evals run eval:static` | 0 | static | Node 24.15.0 | 88/88; also after each commit of the slice |
| 4 | targeted grep: no `services/`, `contracts/`, `apps/` code, DDL, Flyway or OpenAPI in the diff | 0 findings | static | zsh | S3 absence check (eval fixtures under `.claude/` excepted) |
| 5 | link check of ADR-0001–0003 relative links | all resolve | static | zsh | S4–S7 |
| 6 | grep `pending ADR` in `docs/architecture/overview.md` | legend only | static | zsh | S7 |
| 7 | targeted `grep`: W4 items 1–12 in SPEC-01; AC-299–AC-326 each defined; struck AC-111/262/297 only in revision lines | 0 findings | static | zsh | 2026-11-29, resume step 1 |
| 8 | ADR-0001–0003 after W4 updates: relative links resolve; struck IDs only as "replaces the struck …"; every cited SPEC-01 criterion defined; status `Proposed` | 0 findings | static | zsh | 2026-11-29, resume step 2 |
| 9 | `npm --prefix evals run eval:static` | 0 | static | Node 24.15.0 | 2026-11-29, after the ADR updates (88/88) |
| 10 | SPEC-01 rev 3.4: AC-327–AC-382 each defined once; no live reference to the 19 struck IDs; ADRs after 3.4 alignment: links resolve, struck IDs only as "replaces", all cited criteria defined, `Proposed`; E1–E13 mapped | 0 findings | static | zsh | 2026-11-29 |
| 11 | `npm --prefix evals run eval:static` | 0 | static | Node 24.15.0 | 2026-11-29, after revision 3.4 and ADR alignment (88/88) |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| Every runtime criterion of SPEC-01 (api-live, contract, unit) | design slice; no code | slices 2, 3, manual workflow, Timefold (see `ac-map.md`) |
| SPEC-01 AC-312, AC-313 (lock-timeout probes, api-live) | design slice | manual workflow (OD-9); Timefold extends AC-312 |
| OPT-AC-07 JUnit/Timefold fixtures and Playwright | design slice | Timefold (OD-10) |
| PostgreSQL facts marked unverified in SPEC-01 | no database yet | slice 3 |

## AC status

All in-scope rows: `partial (design only)`, mode `static`, owed checks per row in `docs/plans/ac-map.md`. Verifier report: `2026-11-28-foundation-data-model.verification.md`. No per-row table: a design slice raises no AC verdict, and ac-map holds the per-row owed checks.

## Log

- 2026-11-28 intake: brief written; `implementation-planner` returned requirements review (20 items), three blocking questions and a provisional plan.
- 2026-11-28 owner answers: multi-agent execution (later revised, see below); Data Model as SPEC-01 in `specs/`; staffing manager full rights, department manager read-only.
- 2026-11-28 plan saved.
- 2026-11-28 owner changed D2: single-agent writing, parallel read-only discovery only. Plan approved; W1 started.
- 2026-11-28 W1 done: two `brainstorm` runs in parallel (read-only). Owner chose S1 = O3 (hybrid guard) and S2 = O1 (EXCLUDE constraint). W2 started.
- 2026-11-28 SPEC-01 draft written by `spec-creator` (763 lines, 93 EARS criteria, OQ-1–OQ-9, DM-1–DM-7); no DDL, Flyway or OpenAPI; index row added.
- 2026-11-28 review round 1 in parallel: security (1 CRITICAL, 5 WARNING, 12 SUGGESTION), architecture (13 WARNING, 4 SUGGESTION), domain-transaction (11 WARNING, 13 SUGGESTION). Merged below.
- 2026-11-28 owner decisions OD-1–OD-4 (department guard in criterion and DB; `FOR NO KEY UPDATE`; separate demo database and strict seed rule; apply all suggestions). Fix list: `2026-11-28-foundation-data-model.review-round1.md`. SPEC-01 revision started.
- 2026-11-28 SPEC-01 revision 2 by `spec-creator`: all F1–F24 and suggestions 1–27 applied; 93 original criterion IDs kept, 20 struck with replacements, AC-94–AC-221 added; OQ-2, OQ-6 closed; OQ-10 added. Interpretations for owner and reviewers: replay-before-stale extended to typed `Stale` outcomes (F19); 400 syntax check placed between role and lookup; version check before capacity; ordinals over ORDER BY; qualification rows merged; demo local-only. Main-session follow-ups: glossary and context map (S8), `hrm-postgres` lock rule (done). Review round 2 started (delta).
- 2026-11-28 review round 2: security (all rows closed; 1 new WARNING, 12 SUGGESTION), architecture (all rows closed except S23; 3 new WARNING, 8 SUGGESTION), domain-transaction (all closed except F20 partly; 1 new WARNING merged with architecture, 2 WARNING on F20, 10 SUGGESTION). Fix list W1–W5 and suggestions 1–29: `2026-11-28-foundation-data-model.review-round2.md`. `hrm-postgres` updated (lock statement with ORDER BY, set semantics; separate demo database). Revision 3 started (round 3 is the last allowed review round).
- 2026-11-28 SPEC-01 revision 3 (one continuation after the agent's turn limit): W1–W5 and suggestions 1–29 applied; 21 criteria struck with replacements, AC-222–AC-291 added; DM-15–DM-19. Mapping: W1 → AC-222–AC-226, DM-10 · W2 → AC-227–AC-231, DM-3 · W3 → AC-232–AC-235, DM-16 · W4 → AC-236–AC-241, DM-17 · W5 → NFR-4 switch table, AC-242, AC-243. Review round 3 (delta on W1–W5) started.
- 2026-11-28 review round 3: W1–W5 closed by all three reviewers; three new WARNINGs on wording and evidence (SEC: AC-239 must test cookie present with header missing or different; ARC: start response and row-count proof for a post-commit submit failure; DOM: location of the test-only constraint-drop migration). Review rounds exhausted; the main session applied the three fixes as small fixes in one file (AC-292–AC-296, AC-222 and AC-239 struck; revision 3.1) and updated the layer-map example with the application boundary bean. SPEC-01 ready for owner approval.
- 2026-11-28 owner approved SPEC-01 revision 3.1 with the recommendations: OQ-1, OQ-3, OQ-4, OQ-5, OQ-8 closed as recommended; DM-1–DM-19 accepted; OQ-9 → ADR-0002; OQ-7 → slice 2; OQ-10 → frontend slice. S3 done; next S8 (glossary) and W3 (ADR-0001 → 0002 → 0003, sequential).
- 2026-11-28 S8 done by the main session: glossary and context map updated from SPEC-01 glossary deltas; `doc-writer` routes the Data Model to `specs/`. `npm --prefix evals run eval:static` exit 0 (88/88). Owner authorized commits on this branch during the slice (push and PR at the end).
- 2026-11-28 S4 done: ADR-0001 Contract-first delivery (Proposed) by `doc-writer`; integrated from its worktree (which started from `main`, see INSIGHTS); links resolve; DM-15 status cell aligned to accepted; `.claude/worktrees/` git-ignored. Static eval exit 0 (88/88).
- 2026-11-29 S5 done: ADR-0002 Transactional scheduling consistency (Proposed) by `doc-writer` (three resumptions after a usage limit and machine sleep; final run wrote in the main checkout on this branch). Links resolve. Owner to accept proposed values: lock wait timeout 2 s, per-iteration concurrency-test timeout 15 s, employee lock column `display_name`. SPEC-01 status cells for DM-1, DM-3, DM-8, DM-9, DM-14 aligned to accepted; closed OQ bodies cleaned. Static eval exit 0 (88/88).
- 2026-11-29 S6 done: ADR-0003 Async optimization (Proposed) by `doc-writer`, integrated from its worktree. Proposed values for owner: 2 worker threads, queue 2, permits 4, internal queue 4, execution timeout 30 s, queue timeout 120 s, writer interval 30 s, cleanup interval 1 h. Gap found: no writer moves a RUNNING job with a hung worker to FAILED (SPEC-01 change, owner decision). Fixed: AC-223–AC-225 references to struck AC-222 → AC-294; `spring-boot-best-practices` executor rule aligned with DM-10.
- 2026-11-29 S7 done by the main session: ADR README index with links and statuses; overview rows link ADR-0001–0003 (Proposed). Static eval exit 0 (88/88).
- 2026-11-29 owner accepted the proposed numbers in ADR-0002/0003 as initial values (tuned by measurement) and approved a SPEC-01 change: execution-timeout writer for a hung RUNNING job (revision 3.2: lifecycle item 6, lock-matrix row, AC-297, AC-298). ADR texts updated. Static eval exit 0 (88/88).

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |

## W1 decisions

### S1 — Guard for the reviewed planning context: O3 hybrid (owner, 2026-11-28)

Options: O0 nothing (rejected: a stale apply passes, contradicts OPT-BR-02 and API design 11); O1 per-employee revision (simpler, false 409 after irrelevant assignments such as an adjacent-week apply, every writer must bump it); O2 one context fingerprint (precise but opaque, duplicates shift versions); O3 hybrid (recommended, medium confidence).

Chosen design: apply runs after the lock protocol (job → target shifts by ID → selected employees by ID) and the re-read; exact replay is answered first. (1) Target shifts: the proposal records the `version` of every department-week shift in its snapshot. (2) Policy values: minimum rest and weekly limit recorded in the proposal, compared with running configuration. (3) Selected employees (those in `changes[]`): the proposal records an employee planning-context fingerprint — SHA-256 over a versioned canonical form of the employee's assignments, qualifications, availability and absences intersecting the affected window (Europe/Berlin weeks intersected by the employee's proposed shifts, widened by the recorded minimum rest on both sides, as half-open UTC instants), computed by one domain function from the snapshot at generation and from the revalidation input at apply. Any difference → 409 `PROPOSAL_STALE`; changes outside the window do not reject. Hard rules are still revalidated jointly for the batch. Phantom rule: every writer that inserts assignments or changes a selected employee's facts holds that employee's lock; any writer that creates, deletes or re-times shifts in a department-week needs review first (per-row versions do not cover set membership).

Open for SPEC-01: exact window at the week boundary (plan item 4); the snapshot loads all of a selected employee's assignments in the window across departments (item 5); which row is the employee lock target; whether `PROPOSAL_STALE` carries a safe category (slice 2).

Owed evidence (`api-live`, Timefold slice): OPT-AC-05 with a manual assignment on a target shift, a competing proposal, a selected employee assigned inside the window, and a negative case outside the window; OPT-AC-06 replay before the guard.

### S2 — Overlap guard: O1 EXCLUDE constraint (owner, 2026-11-28)

Options: O0 lock protocol only (sound fallback); O1 exclusion constraint on a copied interval (recommended, about 65%); O2 PostgreSQL 18 `WITHOUT OVERLAPS` temporal key (same guarantee, more moving parts: range column, JPA friction, PostgreSQL 18 floor); O3 trigger (rejected: no concurrency protection under READ COMMITTED).

Chosen design: assignment rows carry `shift_starts_at`, `shift_ends_at` (`timestamptz NOT NULL`) copied from the locked shift row; shift has `UNIQUE (id, starts_at, ends_at)`; composite FK `(shift_id, shift_starts_at, shift_ends_at)` → `shift(id, starts_at, ends_at)` with `ON UPDATE RESTRICT`, `ON DELETE RESTRICT`; `EXCLUDE USING gist (employee_id WITH =, tstzrange(shift_starts_at, shift_ends_at, '[)') WITH &&)`; `btree_gist` created in the first migration. The domain overlap rule stays the single source for eligibility and reason codes. A `23P01` violation first goes through the re-read by `assignmentId` (replay and `ASSIGNMENT_ID_REUSED` win), otherwise maps to the existing 409 (manual: ineligible candidate with `OVERLAP`; apply: `PROPOSAL_STALE`); database detail never reaches the response; the event is logged as a locking defect. Covers BR-006 / BR-009 double-booking only, not rest, weekly limit, capacity, eligibility or scope.

Evidence labelling: lock-protocol evidence comes from the rest and weekly-limit cases of AC-015 and from AC-014 (the constraint masks the overlap case); constraint tests are database-level evidence for BR-006/BR-009 only.

Verified 2026-11-28: `btree_gist` supports `uuid` and is trusted on PostgreSQL 18 and 19; `'[)'` with `&&` allows touching intervals; SQLSTATEs 23505, 23P01, 23503, 23514. Unverified, settled by the slice 3 Flyway run on the pinned image: `btree_gist` present in the Debian image, `tstzrange(...)` usable in the index expression, which violation PostgreSQL reports first on a concurrent duplicate insert.

Open for SPEC-01 and slice 2: name of the ineligible-candidate 409 code; `RESTRICT` vs `CASCADE` (RESTRICT recommended); whether assignment time columns also serve read paths.

## Review ledger (round 1, SPEC-01)

Sources: SEC = security-reviewer, ARC = architecture-reviewer, DOM = domain-transaction-reviewer. Duplicates merged at the highest severity. Status: open unless noted.

| F# | Source | Sev | Location (SPEC-01) | Summary | Status |
| --- | --- | --- | --- | --- | --- |
| F1 | SEC F1, DOM F9, SEC F12 | CRITICAL | :682, :703, :712 | No criterion that the employee's department equals the shift's department before eligibility; reason codes for another department's employee leak (BR-001, BR-011); OQ-2 rationale contradicts BR-001 | closed (round 2) |
| F2 | DOM F1, ARC F6 | WARNING | :633, :602 | Worker's proposal insert takes FK `FOR KEY SHARE` on shifts/employees in undefined order; deadlock with `FOR UPDATE` writers; NFR-1 wrong | closed (round 2) |
| F3 | ARC F7, DOM F5 | WARNING | :529, :630 | No mechanism for "503 leaves no job row" with commit-then-submit | closed (round 2) |
| F4 | DOM F4, ARC F11 | WARNING | :428, :637, :716 | Seed migrations on a persistent volume are writers outside the guard; Flyway profile switches fail validation | closed (round 2) |
| F5 | SEC F2, SEC F3 | WARNING | :687, :566, :653 | Out-of-scope vs unknown ID must be indistinguishable; check order role → scoped lookup → replay → business not pinned | closed (round 2) |
| F6 | SEC F4 | WARNING | :569 | Password criterion admits `{noop}` and legacy hashes | closed (round 2) |
| F7 | SEC F5, ARC F8 | WARNING | :296, :622 | Scope must be applied in queries via Access api; unscoped internal reads named; session vs scope changes | closed (round 2) |
| F8 | SEC F6 | WARNING | :430, :567 | Owner-only job visibility untestable with current seed; need same-department non-owner fixture | closed (round 2) |
| F9 | ARC F1 | WARNING | :620, :667 | Scheduling writes Audit's table; needs `audit.api` append, MANDATORY propagation | closed (round 2) |
| F10 | ARC F2 | WARNING | :622 | Transaction propagation for cross-module operations undefined | closed (round 2) |
| F11 | ARC F3 | WARNING | :664 | Rollback-only / flush timing can turn 409 into 500 | closed (round 2) |
| F12 | ARC F4 | WARNING | :397 | Fingerprint, window and BerlinWeek need one home (Scheduling api / shared) | closed (round 2) |
| F13 | ARC F5 | WARNING | :315 | `can_apply` must also pass shared revalidation at generation | closed (round 2) |
| F14 | ARC F9 | WARNING | :444 | DM-3 lock operation: fail on missing IDs, sort, single statement, MANDATORY, Scheduling-only | closed (round 2) |
| F15 | ARC F10 | WARNING | glossary | Glossary drift (`reasonCodes`, `AssignmentCommand`, minutes, `assignedHeadcount`); S8 must run right after SPEC-01 approval | closed (round 2) |
| F16 | ARC F12, DOM F23 | WARNING | :717, :713 | Result availability decided by `expires_at`, not cleanup | closed (round 2) |
| F17 | ARC F13 | WARNING | :52, :606 | Insert-only persistence for client-ID entities; single version mechanism | closed (round 2) |
| F18 | DOM F2 | WARNING | :628, :488 | Post-lock re-read of shift version, capacity and facts; new concurrent criterion | closed (round 2) |
| F19 | DOM F3 | WARNING | :683, :407 | Apply replay-first on any 23505/23P01 via receipt re-read | closed (round 2) |
| F20 | DOM F6 | WARNING | :497–500 | Concurrency criteria "at most one" too weak; add cross-path and competing-proposal cases | closed (round 3) |
| F21 | DOM F7 | WARNING | :504, :507 | Guard compares snapshot-time values, not COMPLETED-time | closed (round 2) |
| F22 | DOM F8 | WARNING | :510 | Live evidence for joint batch revalidation | closed (round 2) |
| F23 | DOM F10 | WARNING | :754 | Live DST and week-boundary workload evidence for AC-019 | closed (round 2) |
| F24 | DOM F11 | WARNING | :478 | 23P01 criteria need a named fault-injection seam | closed (round 2) |
| S1–S25 | SEC F7–F11, F13–F18; ARC F14–F17; DOM F12–F22, F24 | SUGGESTION | various | ID-reuse static detail; log minimization; server trace_id; failure_code CHECK; restart reconciliation; fingerprint exposure/retention; stale category limits; uniform login failures; DB role without UPDATE/DELETE; GET read-only; demo local-only; single clock; policy via scheduling api; ordinals for receipt arrays; contract naming list; lock/transaction probes; clock pinning for expiry race; minute-alignment expression; can_apply CHECK; context form version; queue-timeout writer; 40P01/55P03 → 503; ER diagram uniqueness; seed-test wording; adjacent qualification rows; fingerprint row-added test | applied in revision 2 (OD-4; mapping below); spot-checked by `plan-verifier` round 2 |

GAP rows: no OpenAPI (slice 2); no code, Spring Security config or Testcontainers run (slice 3 and later); module enforcement undecided (slice 3); Timefold placement (S6); each reviewer read only part of the sources (see their reports).

### Round 1 fix mapping (from `spec-creator`)

F1 → AC-103, AC-115–AC-120, DM-8 · F2 → AC-121, AC-122, AC-128, AC-129, NFR-1, DM-14 · F3 → AC-164–AC-169, DM-10 · F4 → AC-216–AC-219, DM-9 · F5 → AC-193–AC-197, check-order section · F6 → AC-198, AC-199 · F7 → AC-200–AC-204, DM-4 · F8 → AC-197, AC-220 · F9 → AC-123, AC-188 · F10 → AC-123, AC-163, AC-181 · F11 → AC-112, AC-113 · F12 → AC-159–AC-162 · F13 → AC-152, AC-153 · F14 → AC-123–AC-127, DM-3 · F15 → Glossary deltas section · F16 → AC-174, AC-175 · F17 → AC-104–AC-108, AC-172, AC-173, NFR-10 · F18 → AC-130, AC-131 · F19 → AC-112, AC-182 · F20 → AC-132–AC-142, AC-178–AC-181 · F21 → AC-143–AC-149 · F22 → AC-150, AC-151 · F23 → AC-98–AC-102, NFR-11 · F24 → AC-109–AC-111, `WritePathFaultInjection` · suggestions 1–27 → AC-154–AC-221 and sections listed in the spec's revision notes.

## Review ledger (round 2)

| R# | Source | Sev | Summary | Status |
| --- | --- | --- | --- | --- |
| W1 | ARC F3-a, DOM R2-1 | WARNING | Executor permit leaks on submit failure; executor may reject while a permit is held | closed (round 3) |
| W2 | ARC F2-a | WARNING | Single lock statement must `ORDER BY id`; set semantics for duplicate IDs | closed (round 3) |
| W3 | ARC F11-a | WARNING | Replay/mapping boundary must be a separate non-transactional application bean | closed (round 3) |
| W4 | SEC R2-1 | WARNING | CSRF before authentication with cookie token repository; 401 after restart | closed (round 3) |
| W5 | DOM R2-2, R2-3 | WARNING | One protecting fault switch per NFR-4 criterion; AC-137 fixture pinned | closed (round 3) |
| S1–S29 | all three | SUGGESTION | See review-round2 file | applied in revision 3 (OD-4); spot-checked by `plan-verifier` round 2 |

## Review ledger (round 3)

| R# | Source | Sev | Summary | Status |
| --- | --- | --- | --- | --- |
| R3-1 | SEC | WARNING | AC-239 tested the trivial case; must test valid session + cookie with header missing or different, all five POSTs | fixed by main session (AC-292) |
| R3-2 | ARC | WARNING | Start response after a post-commit submit failure undefined; AC-222/223 could pass over an orphan | fixed by main session (AC-293, AC-294) |
| R3-3 | DOM | WARNING | Test-only constraint-drop migration location and isolation undefined | fixed by main session (AC-295, AC-296, Evidence probes) |

Accepted residuals noted by reviewers (no change): host-run demo binds all interfaces (compose is local-only); concealment equality ignores header values and `instance`; cookie tossing on form login/logout (from approved API design 5); AC-272 "exactly once" wording vs CSRF-rejected requests. Pending api-live checks are listed per reviewer report and in SPEC-01's unverified list.

## W4 (verification and ADR reviews)

- 2026-11-29 `plan-verifier`: partial (S8 checks unrecorded, S6 partial, D2 and OD-4 partial, stale references X1–X14). Reviews of ADR-0001–0003: architecture 6, security 6, domain-transaction 7 WARNINGs, no CRITICAL. Owner decisions OD-5 (`lock_anchor` instead of `display_name`), OD-6 (document hung-worker consequence plus `worker.hung` event), OD-7 (execution-timeout writer interval 30 s). Fix list: `2026-11-28-foundation-data-model.review-w4.md`.
- D2 deviation recorded: ADR-0001 and ADR-0003 were written by `doc-writer` in worktrees that started from `main` and were integrated by copy; writers never ran concurrently, so D2's intent (sequential writing) held.
- Round-1 ledger: architecture S23 and domain F20 closed in round 3 (all W rows closed); OD-4 suggestions mapped in the revision reports.

## Resume here (2026-11-29)

Context: the previous session ended on context size; the SPEC-01 revision 3.3 run by `spec-creator` stopped on a usage limit mid-way (it had started replacing AC-111 references with a new AC-317), so `specs/2026-11-28-data-model.md` may hold a partial revision 3.3.

Next steps, in order:
1. Check which items 1–12 of "SPEC-01 revision 3.3" in `2026-11-28-foundation-data-model.review-w4.md` are already in the spec (grep for `lock_anchor`, `worker.hung`, `revision 3.3`, new criterion IDs after AC-298); have `spec-creator` apply only the missing ones and add the revision 3.3 line; update `specs/README.md` to "approved 2026-11-28 (revision 3.3)".
2. `doc-writer`: apply the "ADR updates" section of the same file to ADR-0001, ADR-0002, ADR-0003 (one agent, sequential; worktrees start from `main`, so pass absolute paths and copy the result back).
3. Re-run `plan-verifier` with only its open rows (S6, S8, D2, OD-4, X1–X14) — verify round 2/2.
4. `/pr-self-review`, then push `plan/foundation-data-model` and open the PR; after merge, update the Notion status (API design section 11 gates 2 and 4).

### Resume log (2026-11-29, second session)

- Step 1 checked by the main session (targeted `grep`, static): W4 items 1–12 all present in SPEC-01; revision 3.3 line at `specs/2026-11-28-data-model.md:6`; AC-299–AC-326 each defined once; struck AC-111, AC-262, AC-297 (and earlier AC-222, AC-239) appear only in revision lines and the struck list; `specs/README.md:11` reads "approved 2026-11-28 (revision 3.3)". No `spec-creator` run needed. New OQ-11 (restart marking meets 55P03/40P01) is open for the owner before the Timefold slice; it does not block this slice.
- Step 2 started: `doc-writer` could not write to the main checkout (the agent definition isolates it in a worktree started from `main`, without the ADRs); no file changed. It returned a verified edit plan and two questions. Resumed in its worktree: it copies the ADRs from the main checkout and edits them there, and the main session copies the result back.
- Owner decisions 2026-11-29: **OD-8** restart marking completes before the scheduled writers start, before HTTP serves requests and before the executor accepts a task (ADR-0003 placement; SPEC-01 criterion added when OQ-11 closes). **OD-9** AC-312 and AC-313 are owed by the manual workflow slice; the Timefold slice extends AC-312 to its transactions. **OD-10** the OPT-AC-07 JUnit/Timefold fixtures and Playwright run are owed by the Timefold slice.
- Step 2 done: `doc-writer` applied every ADR item of the W4 fix list plus OD-8–OD-10 in its worktree (ADR-0001 +15 lines changed, ADR-0002 55, ADR-0003 79); the main session checked that the main-checkout ADRs had not changed since the agent read them (`git status` clean) and copied them back. Unverifiable in SPEC-01 (agent note): ADR-0003 section 9 bean placement (from A4, DM-16 and the layer map) and startup ordering (OD-8 only, criterion owed when OQ-11 closes); ADR-0002 wording on the 15 s test timeout. Checks 8 and 9.
- Step 3 started: `plan-verifier` round 2/2 on open rows only.
- Step 3 done: `plan-verifier` round 2/2 verdict partial. Closed: S6, S8, D2, X1–X4, X6–X11, X13, X14, AC-022 owner. Open: OD-4 and X12 (ledger statuses), X5 (AC-293/AC-298 placement), new X15 (plan owed checks), X16 (plan phase), X17 (empty evidence tables), X18 (revision 3.3 approval record), U7 (`review-w4.md` outside owned paths), C9 (`/pr-self-review`), C10 (no independent review of revision 3.3 and the W4 ADR edits).
- Owner decisions 2026-11-29: **SPEC-01 revision 3.3 approved** (X18); **one extra delta review round** by the three specialist reviewers on the revision 3.3 and ADR diffs and the R3-1–R3-3 fixes (C10, X12); **move AC-293/294/297/298 under Job lifecycle** (X5).
- Main-session fixes (verify rounds exhausted, so recorded here instead of a third verifier round): X5 — four criterion lines moved unchanged to the end of "Job lifecycle" (`specs/2026-11-28-data-model.md:808-811`); OD-4/X12 — round-1 and round-2 ledger statuses set to closed/applied; X15, X16 — plan owed-checks table and phase; X17 — empty template tables removed; X18 — `specs/README.md` date; U7 — `review-w4.md` accepted as a slice working file under `docs/plans/` (same kind as the round-1/round-2 fix lists). `eval:static` exit 0 (88/88) after these fixes.
- Extra delta review done (SEC, ARC, DOM in parallel): no CRITICAL; 13 merged WARNINGs E1–E13, 18 SUGGESTIONs S-1–S-18, gaps. Ledger: `2026-11-28-foundation-data-model.review-extra.md`. Waiting for owner triage.
- Owner decisions 2026-11-29: OD-11 fix all E1–E13 (SPEC-01 rev 3.4, ADRs, ac-map); OD-12 apply all S-1–S-18 (S-9 → OQ-7); OD-13 `worker.hung` = timeout with no worker status write; OD-14 permit count derived only. Details in `review-extra.md`. `spec-creator` revision 3.4 started.
- SPEC-01 revision 3.4 written by `spec-creator` (one continuation after the 40-turn limit): E1–E9, E12, E13 and S-1, S-2, S-4, S-6–S-12, S-15–S-18 applied; AC-327–AC-382 new; 19 struck (AC-60, 295, 296, 298, 301, 303, 310–312, 314–316, 318–320, 322–325); DM-23–DM-26 new; OQ-7 and OQ-11 extended. Main-session static check: every new criterion defined once; no live reference to a struck ID in SPEC-01; 28 references to newly struck IDs remain in ADRs and ac-map (for `doc-writer`); `eval:static` exit 0 (88/88).
- Owner 2026-11-29: **SPEC-01 revision 3.4 text approved**; **AC-351 raised to `must`** (API design 10.4 item 5), applied by the main session as a one-word small fix. `doc-writer` ADR update for revision 3.4 started.
- ADRs aligned with revision 3.4 by `doc-writer` (worktree, copied back by the main session after confirming the base matched): struck IDs replaced; S-3, S-5, S-13, S-14 and E1–E13 reflected. Agent-chosen, unverified until slice 3: OD-8 hook `SmartInitializingSingleton.afterSingletonsInstantiated` (ADR-0003 :170; consistent with Spring's refresh order, confirmed by AC-352–AC-354); owner slices for AC-327–AC-336, AC-367, AC-368, AC-372, AC-373 (slice 3) and AC-378 (manual workflow); BR-011 added to ADR-0002 Requirements.
- OD-11 closing check (main session, static, targeted `grep`; checks 10–11): every E1–E13 key criterion defined once in SPEC-01 and cited in at least one ADR or ac-map; E10 in ADR-0001 :64–76 and ac-map :35; E11 in ADR-0002 :186–199 and ac-map :24, :27. ADR links resolve, no struck ID cited as live, all cited criteria defined, ADRs `Proposed`; `eval:static` exit 0 (88/88). E1–E13 and S-1–S-18 closed (S-9 → OQ-7).
- Close: `/pr-self-review` verdict approve (0 CRITICAL, 0 WARNING, 3 SUGGESTION: harness skills `spring-boot-best-practices` rule 11 and `hrm-postgres` locking rule do not yet carry DM-12 `lock_anchor`, DM-23, DM-26, AC-380, OD-14; agent worktree not removed). Gate `check` PASS. Checks: `npm --prefix evals ci` 0, `typecheck` 0, `eval:static` 0 (88/88); contract, core-api, database, web skipped (no command in profile, not touched). Notion impact: status update after merge (API design section 11 gates 2 and 4; SPEC-01 rev 3.4, ADR-0001–0003 Proposed). ADR statuses stay Proposed until the owner accepts them. Commit, push and PR wait for owner authorization.

- Owner 2026-11-29: fix the three self-review SUGGESTIONs before commit. Main session (small fix, 2 files): `spring-boot-best-practices` rule 11 gains derived permit count (DM-20, OD-14), startup ordering (DM-23), fixed-delay scheduler with at least 3 threads and `SKIP LOCKED` (DM-26, AC-380); `hrm-postgres` locking section gains the `lock_anchor` row-lock grant (DM-12, OD-5) and `SKIP LOCKED` for scheduled job writers (AC-380). Leftover `.claude/worktrees/agent-a076a2c413cce17f6` (no longer a registered git worktree, no branch; three ADR copies byte-identical to the main checkout) removed. No test possible (harness text); checked by `eval:static` and a rerun of `/pr-self-review`.
- Owner 2026-11-29: **ADR-0001 and ADR-0002 accepted** (status lines, `docs/adr/README.md` index, `docs/architecture/overview.md` rows, plan phase updated). ADR-0003 stays `Proposed` until OQ-11 is decided and AC-352–AC-354 confirm the OD-8 hook in slice 3. Further changes to ADR-0001/0002 go through a superseding ADR.
- Owner 2026-11-29, direction approved (final decision in the named slice, recorded in SPEC-01 there):
  - **OQ-7 → slice 2 contract:** temporary database failures (connection-acquisition timeout, SQLSTATE class `08`, `57P01`, `53300`) map to `503` (optional `Retry-After`), per API design 10.5; other unexpected failures stay `500` with the static DM-22 body and `traceId`; login while the database is unavailable returns `503`, not `401`.
  - **OQ-11 → SPEC-01 revision before the Timefold slice:** restart marking retries a bounded number of times on lock timeout or another database error (for example 3 attempts at the 2 s lock wait timeout), then fails application startup; it never skips marking (DM-23).
  - **Slice 3 plan input:** first step is an assumption check on real PostgreSQL (tests first): the SQL `@Lock` emits, `RETURNING` with PgJDBC, the default scheduler pool, `deadlock_timeout` vs `lock_timeout`, and the startup-order test AC-352–AC-354 shown failing with marking moved to `ApplicationReadyEvent`; fallback hook `SmartLifecycle` with an early phase.
