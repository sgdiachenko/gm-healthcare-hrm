# Change requests

Approved requirement snapshots in `docs/product/` are never silently overwritten. A change to approved behavior is recorded here, decided in Notion (the business source of truth), and lands as a new snapshot revision. Editorial revisions that change no requirement are noted in the snapshot header instead.

Lifecycle: Draft → Review → Approved (new baseline) → Implementation → Verified.

## Template

```markdown
### CR-NNN — <title>
- Author / role:
- Reason:
- Current behavior (approved IDs and text):
- Proposed behavior:
- Impacted FR / BR / AC and contract operations:
- Decision: pending | approved (date, by) | rejected
- Notion page and revision:
- New snapshot: `docs/product/v<x.y>/…` · Spec / PR / test evidence:
```

## Register

| CR | Title | Impacted IDs | Status | Snapshot |
| --- | --- | --- | --- | --- |
| CR-001 | Mode disclosure required only for Mock | AC-022, FR-007 | Verified 2026-12-03 (PR #10) | v0.2.1 |
| CR-002 | Demo seed scale of the ICU department | OPT-FR-01 (synthetic target) | Verified 2026-12-06 (PR #14) | v0.2.2 |
| CR-003 | A shift and all its hours belong to the week it starts in | BR-007, BR-010, AC-019 | Verified, read side 2026-12-06 (PR #14); write side and optimization open | v0.2.3 |
| CR-004 | Shift planning: shift templates and required staff per day | new FR, BR-002 | Draft | - |

## Entries

### CR-001 — Mode disclosure required only for Mock
- Author / role: Product owner (drafted with Claude during UI-SHELL-01).
- Reason: A visible "Live" label adds noise to the product UI and gives the user nothing to act on. Mock mode is the only state that can mislead, so it is the state that needs a label. The UI-SHELL-01 designs omit any Live indicator, in the shell and on sign-in.
- Current behavior (approved IDs and text): AC-022 — "Given live or mock mode, when demonstrating, then mode is clearly disclosed; mock never claims durable persistence, security or concurrency guarantees." FR-007 — "Mock mode must be clearly identified and cannot claim server authorization". SPEC-02-AC-1 and AC-31 apply this to the sign-in view and to live pages by disclosing the live mode in visible text.
- Proposed behavior: Mock mode is always disclosed in visible text by a short pill reading "Mock data"; the full disclosure ("Simulated data. Does not prove persistence or authorization.") is in its tooltip and accessible name. Live mode shows no mode label. The absence of the Mock label is how a user recognizes Live. Mock still never claims durable persistence, security or concurrency guarantees.
- Impacted FR / BR / AC and contract operations: AC-022 (reword the "live or mock" clause); FR-007 (unchanged in substance); SPEC-02-AC-1 and SPEC-02-AC-31 (revised by the same change); SPEC-03-AC-16..19. No contract operations. Verification: `apps/web/scripts/browser-live-auth.mjs` line 29 asserts "Live API mode" and must assert its absence.
- Decision: approved (2026-12-02, by the product owner in the UI-SHELL-01 working session). The approved v0.2 snapshots are not edited; snapshot issued 2026-12-02 as `docs/product/v0.2.1/feature-specification-v0.2.1.md` (baseline v0.2.1). Verified 2026-12-03 after PR #10 merged: `test:browser-live` against the rebuilt demo stack asserts no mode indicator on sign-in or in the shell in Live (run locally before the merge; CI runs the browser-mock, accessibility and intercepted-error scripts), the unit specs cover both modes through `API_MODE`, and the Mock pill is covered by the browser-mock scripts. The manual contrast review of the Mock pill (SPEC-03-AC-37) is owed separately and does not gate this change request.
- Notion page and revision: private draft page "CR-001 — Mode disclosure required only for Mock" (https://app.notion.com/p/42af4f9ac80e81bcbf3ef811a1af67e6), marked approved 2026-12-02.
- New snapshot: `docs/product/v0.2.1/feature-specification-v0.2.1.md` · Spec: `specs/2026-12-02-application-shell.md` (SPEC-03, approved 2026-12-02, OQ-1 resolved)

### CR-002 — Demo seed scale of the ICU department
- Author / role: drafted by Claude (spec revision of SPEC-04) from the owner's decision of 2026-12-03 that the demo seed grows to the final shift coverage mockups.
- Reason: the mockups show a department of 96 people with 24–36 places per shift; lists, search and calendar names are not demonstrated by the current scale.
- Current behavior (approved IDs and text): product scope v0.2, Schedule Optimization scope — "One authorized department and one Berlin calendar week per job; synthetic seed target 20 employees, 3 departments, 7 days." The same target is in API design v0.2 section 10 (OPT-FR-01) and `docs/kickoff.md`; SPEC-01-AC-91 requires the seed to contain 3 departments and 20 employees, and SPEC-01 NFR-2 bounds an apply to at most 20 employees on that seed.
- Proposed behavior: synthetic seed target of 3 departments and 7 days with an ICU department of 96 employees (the original eight included) and the other departments unchanged (108 employees in total); ICU shifts other than the fixture night shift require 24–36 staff. The business-rules fixture is unchanged: ICU night shift 30 Nov 2026 22:00, 3 required, 2 assigned, six stated candidate outcomes, Anna 24 → 32 planned hours.
- Impacted FR / BR / AC and contract operations: OPT-FR-01 scope text (target only); SPEC-01-AC-91, SPEC-01 NFR-2 and the seed rules (SPEC-01-AC-283); SPEC-04-AC-315; no contract operation or schema. Not measured: optimization solve time and result quality at this size.
- Decision: approved (2026-12-03, by the product owner in the shift coverage working session). Verified 2026-12-06 after PR #14 merged: the demo seed (Flyway V005 and V006, pinned by digest tests) carries the ICU department at the approved scale, the coverage read and its browser checks run against it, and CI was green on the PR. Optimization solve time and quality at this size are still not measured; they belong to the Timefold slice.
- Notion page and revision: private draft page "CR-002 — Demo seed scale of the ICU department" (https://app.notion.com/p/42bf4f9ac80e8181b3e1e346e33b67e6), marked approved 2026-12-03.
- New snapshot: `docs/product/v0.2.2/product-scope-v0.2.2.md` · Spec: `specs/2026-12-03-shift-coverage-read.md` (SPEC-04, OQ-23)

### CR-003 — A shift and all its hours belong to the week it starts in
- Author / role: Product owner's choice in the shift coverage working session of 2026-12-04, drafted with Claude.
- Reason: splitting a Sunday night shift between two Berlin weeks shows hours in a week whose calendar does not show the shift.
- Current behavior (approved IDs and text): BR-010 — "Sum elapsed scheduled time of confirmed assignments intersecting reporting period; use Europe/Berlin for display and calendar week boundaries (Monday to Monday), UTC instants for comparisons. Overnight and DST intervals must remain correct. No actual work/timekeeping claims." AC-019 — planned hours use elapsed UTC interval intersections with the local reporting period. BR-007 evaluates limits against "affected reporting periods".
- Proposed behavior: a shift belongs to the Berlin week (Monday to Monday) in which it starts, in the calendar, coverage and gaps, planned hours, the weekly limit and optimization. Its full elapsed duration, DST included, counts in that week. Rest and overlap rules still apply across the week boundary.
- Impacted FR / BR / AC and contract operations: BR-007, BR-010, AC-019; API design wording on weekly coverage ("shifts intersecting period"); SPEC-01 optimization target membership; SPEC-04 and contract examples that show hours in two weeks. No server workload computation exists yet.
- Trade-off: after a Sunday night shift an employee can be planned up to the full limit from Monday although some of that night's hours fall into that calendar week. The demo does not claim legal compliance; no German rule fixing the week was found in a web search (not legal advice).
- Decision: approved (2026-12-04, by the product owner, together with the shift coverage design). Verified for the read side 2026-12-06 after PR #14 merged: coverage, gaps and planned hours assign a shift to the week it starts in, covered by core-api tests on real PostgreSQL (including the adjacent week) and by contract and browser checks. Still open: the weekly limit on writes (SPEC-05) and optimization target membership; this entry becomes fully Verified when those land.
- Notion page and revision: private draft page "CR-003 — A shift and all its hours belong to the week it starts in" (https://app.notion.com/p/42cf4f9ac80e8148b3e7d552ea917f7b)
- Addendum: 2026-12-04, the product owner also approved rewording the "Planned workload limit" policy row, which had been missed.
- New snapshot: `docs/product/v0.2.3/` · Spec: `specs/2026-12-03-shift-coverage-read.md` (SPEC-04, revision pending)

### CR-004 — Shift planning: shift templates and required staff per day
- Author / role: Product owner's request in the shift coverage working session of 2026-12-04, drafted with Claude.
- Reason: shifts and their required headcount only come from demo data. A week without shifts cannot be planned in the application, so shift coverage can only show it as empty.
- Current behavior (approved IDs and text): BR-002 — a shift has a valid interval, one required role, one qualification requirement and a positive headcount. No approved requirement lets a user create or change shifts; the first slice excludes full roster generation beyond filling existing gaps.
- Proposed behavior (to be refined): a separate planning screen where an authorized manager defines shift templates (type, interval, role, qualification) and the required headcount per day, and creates the shifts of a week from them. Filling people stays in shift coverage. Open: roles allowed to plan, copying a week, changing or removing a shift that already has assignments, audit, optimization behaviour.
- Open design question: whether coverage should treat unplanned weeks differently once planning exists, for example offering "Plan this week", while the calendar keeps its place.
- Research note: in German hospitals the required staffing per shift is usually set by ward management together with nursing management, within legal minimums (PpUGV for some areas); not legal advice, current ratios not verified.
- Impacted FR / BR / AC and contract operations: new FR and AC; BR-002; new contract operations. Not part of the manual shift coverage or the first optimization slice.
- Decision: pending
- Notion page and revision: private draft page "CR-004 — Shift planning: shift templates and required staff per day" (https://app.notion.com/p/42cf4f9ac80e813393b7dfae87dab91a)
- New snapshot: none · Spec: none yet
