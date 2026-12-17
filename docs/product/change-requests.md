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
| CR-003 | A shift and all its hours belong to the week it starts in | BR-007, BR-010, AC-019 | Verified, read side 2026-12-06 (PR #14), manual write side 2026-12-10 (PR #17); optimization open | v0.2.3 |
| CR-004 | Shift planning: shift templates and required staff per day | new FR, BR-002 | Draft | - |
| CR-005 | Session time limits and a warning before the session ends | FR-007, AC-018 (session); new AC | Draft | - |
| CR-006 | Remove a confirmed assignment | FR-008, BR-013, AC-023–029; product scope item 5 and Assignment policy | Approved 2026-12-14; implementation pending | v0.2.4 |
| CR-007 | Delete an employee (discovery draft) | none assigned (no FR, BR or AC until the owner approves a behavior) | Draft | - |
| CR-008 | Removal reason is optional by default and required per department by setting | FR-008, BR-013, AC-023, AC-024; product scope item 5 and Assignment policy | Draft | - |
| CR-009 | Change the roster of a shift that has started or ended (removal and addition with a mandatory reason) | FR-008, BR-013, AC-025, AC-019; product scope item 5 and Assignment policy | Draft, deferred (idea record) | - |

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
- Impacted FR / BR / AC and contract operations: BR-007, BR-010, AC-019; API design wording on weekly coverage ("shifts intersecting period"); SPEC-01 optimization target membership; SPEC-04 and contract examples that show hours in two weeks. At approval, no server workload computation existed; SPEC-05 later added the manual write path.
- Trade-off: after a Sunday night shift an employee can be planned up to the full limit from Monday although some of that night's hours fall into that calendar week. The demo does not claim legal compliance; no German rule fixing the week was found in a web search (not legal advice).
- Decision: approved (2026-12-04, by the product owner, together with the shift coverage design). Verified for the read side 2026-12-06 after PR #14 merged: coverage, gaps and planned hours assign a shift to the week it starts in, covered by core-api tests on real PostgreSQL (including the adjacent week) and by contract and browser checks. The weekly limit on manual assignment writes was verified in SPEC-05 after PR #17 merged on 2026-12-10 (AC-009, live PostgreSQL tests including concurrent writes). Optimization target membership remains open; this entry becomes fully Verified when it lands.
- Notion page and revision: private draft page "CR-003 — A shift and all its hours belong to the week it starts in" (https://app.notion.com/p/42cf4f9ac80e8148b3e7d552ea917f7b)
- Addendum: 2026-12-04, the product owner also approved rewording the "Planned workload limit" policy row, which had been missed.
- New snapshot: `docs/product/v0.2.3/` · Spec: `specs/2026-12-03-shift-coverage-read.md` (SPEC-04, revision pending)

### CR-004 — Shift planning: shift templates and required staff per day
- Author / role: Product owner's request in the shift coverage working session of 2026-12-04, drafted with Claude.
- Reason: shifts and their required headcount only come from demo data. A week without shifts cannot be planned in the application, so shift coverage can only show it as empty.
- Current behavior (approved IDs and text): BR-002 — a shift has a valid interval, one required role, one qualification requirement and a positive headcount. No approved requirement lets a user create or change shifts; the first slice excludes full roster generation beyond filling existing gaps.
- Proposed behavior (to be refined): a separate planning screen where an authorized manager defines shift templates (type, interval, role, qualification) and the required headcount per day, and creates the shifts of a week from them. Filling people stays in shift coverage. Open: roles allowed to plan, copying a week, changing or removing a shift that already has assignments, audit, optimization behaviour.
- Open design question: whether coverage should treat unplanned weeks differently once planning exists, for example offering "Plan this week", while the calendar keeps its place.
- Addition of 2026-12-09 (SPEC-05 working session): the owner proposed changing the required headcount of one shift directly in shift coverage, from a control next to the shift heading in the panel. Open: one shift or the template for that day; allowed roles; a value below the number of people already assigned; the shift `version` and the review-and-confirm window of SPEC-05; audit and a reason; legal minimums. Design note: an edit action next to the "assigned / required" figure, not a settings (gear) icon, which reads as settings for the whole screen.
- Research note: in German hospitals the required staffing per shift is usually set by ward management together with nursing management, within legal minimums (PpUGV for some areas); not legal advice, current ratios not verified.
- Impacted FR / BR / AC and contract operations: new FR and AC; BR-002; new contract operations. Not part of the manual shift coverage or the first optimization slice.
- Decision: pending
- Sequencing (owner, 2026-12-15): CR-004 is the next feature after CR-006 (assignment removal). CR-006 delivery continues first. The role model for who may set required headcount is decided from a role research of 2026-12-15 (clinic roles and German particularities), not invented; the research result is pending and is not part of any approved row.
- Owner hypotheses of 2026-12-15 (not requirements; no evidence collected yet, to be checked with practitioners, before any of them enters a spec):
  - A unit manager may only propose a change of required staffing; a higher role (for example Pflegedienstleitung) approves it. The approver is notified in the application header and can open the proposal in a window and approve it.
  - A global parameter states which positions may change the roster on their own.
  - A table of functions with the roles that may edit, may only view or have no access, possibly with its own settings page.
  - Open: who actually sets such parameters in a clinic (clinical management or IT/HR administration; the role research of 2026-12-15 found a separate administrator role in one vendor product only, medium confidence).
- Role research of 2026-12-15 (secondary sources, medium to low confidence, not legal advice): the unit leader (Stationsleitung) or a roster planner usually assigns and changes people; required staffing is usually set above the unit with nursing management and controlling (low confidence, no source); published rosters need works council consent under BetrVG section 87 paragraph 1 number 2. US, NL and Nordic practice and most vendor products were not checked.
- Notion page and revision: private draft page "CR-004 — Shift planning: shift templates and required staff per day" (https://app.notion.com/p/42cf4f9ac80e813393b7dfae87dab91a); section "Addition of 2026-12-09" added the same day
- New snapshot: none · Spec: none yet

### CR-005 — Session time limits and a warning before the session ends
- Author / role: Product owner's request in the SPEC-05 working session of 2026-12-07, drafted with Claude.
- Reason: the application sets no session lifetime of its own. A session ends after a period without requests with no warning, so a manager who spends long on one screen meets sign-in on the next action; a session that keeps receiving requests never ends.
- Current behavior (approved IDs and text): no approved row sets a session lifetime or a warning. `services/core-api/src/main/resources/application.yaml` sets only cookie attributes under `server.servlet.session`, so the Spring Boot default idle timeout of 30 minutes applies (every request renews it) and there is no absolute limit. After expiry the next protected request answers 401 `AUTHENTICATION_REQUIRED` and the client clears principal-scoped state and shows sign-in with the return URL (ADR-0006, SPEC-02-AC-43, SPEC-04-AC-110).
- Proposed behavior (to be refined): an explicit idle timeout and an absolute session lifetime of about one working shift (8–10 h), both typed configuration; before the idle expiry the shell warns and offers "Stay signed in", which renews the session with one action and leaves at least 20 seconds to respond (WCAG 2.2 SC 2.2.1 Timing Adjustable); after expiry the existing sign-in with return URL. Open: the values; whether activity in another tab counts; what happens while an assignment write is sending or checking (SPEC-05-AC-43, -65); whether the absolute limit warns too; how the client learns the remaining time (a field on the session read is a contract change, a client timer mirrors configuration); mock behavior.
- Research note: check the session-timeout requirements of OWASP ASVS and common practice in German hospital systems when the values are chosen; not done yet.
- Impacted FR / BR / AC and contract operations: FR-007 (states), AC-018 (session part), new AC; SPEC-02, SPEC-03 (the warning lives in the shell) and ADR-0006; possibly `getSession`. Routed to `security-reviewer`. Not part of SPEC-05; a candidate for the public demo deploy slice, where idle sessions also hold server resources.
- Decision: pending
- Notion page and revision: private draft page "CR-005 — Session time limits and a warning before the session ends" (https://app.notion.com/p/431f4f9ac80e81408854c861dfa3e53e), created 2026-12-09
- New snapshot: none · Spec: none yet

### CR-006 — Remove a confirmed assignment
- Author / role: Product owner's request in the SPEC-05 working session of 2026-12-09, drafted with Claude.
- Reason: once an assignment is confirmed, nobody can take the person off the shift in the application. Rosters change after confirmation (sick leave, swaps, a wrong choice), so coverage cannot be corrected and the staffing gap of that shift stays hidden.
- Current behavior (approved IDs and text): product scope v0.2.2, item 5 — "Manual assignment: one confirmed candidate per action; no automatic replacement or undo." Business rules v0.2.3, Assignment row — "One candidate per manual confirmation; separate explicit batch apply for optimization; no undo or automatic replacement". SPEC-01: assignment rows are immutable and insert-only, with no status, no undo and no update path (NFR-10, BR-008).
- Approved scope (2026-12-14): a `STAFFING_MANAGER` may remove one person from a future shift within the manager's department scope, using an action on that person in the Assigned tab and explicit review and confirmation. A reason category is required: unavailable, mistaken assignment, or other; no medical details are collected. The server checks the shift version and active assignment, revalidates authorization and state, records the removal and audit atomically, and updates assigned headcount, staffing gap, and the person's planned hours in the Berlin week in which the shift starts. Started or ended shifts cannot be changed by this action. Optimization proposals based on the earlier state become stale. Telling the person stays out of scope. The headcount change in CR-004 is separate.
- Technical refinement pending: choose a persistence model that preserves audit history and frees active-assignment uniqueness and overlap constraints after removal (ADR); refine request identity, exact replay, stale-state responses and UI states in a technical specification. The approved business scope is not implementation evidence.
- Research note: in German hospitals changes to a published roster are routine (sick leave, swaps) and are usually recorded with a reason; not verified against a specific standard or works agreement.
- Impacted FR / BR / AC and contract operations: product scope item 5 and the Assignment business rule; BR-003, BR-008, BR-009, BR-010; new FR and AC; a new contract operation; SPEC-01 (insert-only assignments, audit); SPEC-04 (Assigned tab) and the SPEC-05 window, busy layer and notification. Not part of SPEC-05.
- Decision: scope and exact FR-008, BR-013 and AC-023–029 wording approved by the product owner on 2026-12-14 in the project conversation. New Git snapshot v0.2.4 prepared; implementation and verification pending.
- Notion page and revision: private page "CR-006 — Remove a confirmed assignment" (https://app.notion.com/p/431f4f9ac80e8100bcaaf32bb5318907), created 2026-12-09 and marked scope approved 2026-12-14.
- Notion pin: page=431f4f9a-c80e-8100-bcaa-f32bb5318907 section="Approved behavior" norm=v1 sha256_16=a9b19ec18162f940 observed=2026-12-17T10:26:00.000Z pinned=2026-12-17 by=product_owner
- New snapshot: `docs/product/v0.2.4/` · Spec: pending in Claude Code
- See CR-008 (reason optionality).

### CR-007 — Delete an employee (discovery draft)
- Author / role: Product owner's request of 2026-12-17, drafted with Claude as the draft-requirements pilot of AI-TRACE-01 and a candidate real feature.
- Reason: the employee directory cannot take a person out of the system; rosters change and a directory that only grows is not realistic. Discovery only.
- Current behavior (approved IDs and text): feature specification v0.2.4: "Employee directory is read-only for this slice … no employee-management CRUD"; FR-001 views synthetic employees; the contract has no employee write operation; assignments are insert-only (SPEC-01) and CR-006 (approved, implementation pending) adds removal with an auditable history.
- Proposed behavior: none. Open questions are recorded in the Notion page: delete versus deactivate versus archive, future and historical assignments, insert-only history, audit trail, privacy, retention, authorization, impact preview, explicit confirmation, concurrency, reversibility. GDPR and German law questions need separate research; no legal conclusion is drawn.
- Impacted FR / BR / AC and contract operations: to be verified in a repository impact map after the owner decides (candidates: FR-001, FR-008, BR-013, AC-027, SPEC-01, SPEC-04, optimization proposals). No ID is assigned.
- Decision: pending
- Notion page and revision: https://app.notion.com/p/439f4f9ac80e81b095bcee460ad130e7 (Draft, created 2026-12-17); the revision is pinned when AI-TRACE-02 reads it
- New snapshot: none · Spec / PR / test evidence: none; no implementation is authorized

### CR-008 — Removal reason is optional by default and required per department by setting
- Author / role: Product owner's request in the CR-006 delivery session of 2026-12-14, drafted with Claude.
- Reason: research of 2026-12-14 (web search, not legal advice; sources are secondary unless noted).
  - Germany: no rule was found that requires a recorded reason for a Dienstplan change. Confidence: medium; absence of a finding is not proof that none exists.
  - Vendors: most make reason capture configurable or absent. Quinyx audit log records who, when and action only; UKG unassign has no reason step; Parim has an administrator toggle "explanation required on cancellation" for published shifts; Dayforce reason codes tie to premium pay. Confidence: medium; vendor documentation was read, products were not tried. The Quinyx, UKG and Dayforce points are unverified against current product versions.
  - Benefit: no evidence was found that capturing reasons improves staffing efficiency. A pilot is therefore a hypothesis to measure, not a fact.
  - Data protection: a mandatory field on a person's work is personal data, and necessity under §26 BDSG is stronger when the field has a consumer (someone who uses it). Categorical values only keep health data out (DSGVO Art. 9); free text is forbidden. Confidence: medium; secondary sources, unverified by legal counsel.
  - Works council: a mandatory reason is behaviour data, so BetrVG §87 Abs. 1 Nr. 6 applies. The scope follows the Betrieb and the system (a Gesamtbetriebsrat is competent under §50), and a pilot needs an agreement (Betriebsvereinbarung). Confidence: medium; unverified against a specific works agreement.
  - Owner's wish: one department or clinic can record reasons as a pilot while others do not.
- Current behavior (approved IDs and text): BR-013 requires exactly one reason category on every removal. AC-023 — the review must "require one of the three reason categories". AC-024 — the audit record "includes actor, target, timestamp, outcome and reason category". FR-008 — removal "with a required reason category". Product scope item 5 and the Assignment policy row ("with a required reason category") carry the same requirement (v0.2.4).
- Proposed behavior:
  - The reason category (`UNAVAILABLE`, `MISTAKEN_ASSIGNMENT`, `OTHER`) is optional by default (not specified).
  - Each department has a boolean setting `removal_reason_required`, default false. When true, the server rejects a removal without a category.
  - The setting is data (seed or migration). No administrator screen or role is added in this slice, and changes to the setting are not audited by the application in this slice.
  - The departments response exposes the setting so the client can show the choice as required or optional.
  - No free text and no medical details in either mode. The audit record carries the category when one is given.
  - A clinic or site-level setting is out of scope: no clinic entity exists, only departments.
- Impacted FR / BR / AC and contract operations: FR-008, BR-013, AC-023, AC-024, product scope item 5 and the Assignment policy row. Contract: a new field on the department in the `listDepartments` response (`DepartmentSummary`), and the reason field of the removal request becomes optional. ADR-0012 (reason columns nullable, new department column). SPEC-01 (department table column).
- Owner direction (2026-12-15), not a decision: whether the reason is required is to be configured in a place of its own, for all departments or for individual departments, instead of being fixed in the rule. The mechanism (a department column, a global setting or something else) is to be rethought later; CR-008 stays a draft and v0.2.4 BR-013 (required) governs until it is decided.
- Decision: pending. The business decision is not made. It must be decided by the product owner in the business source of truth, which is Notion today; the Confluence HWM pages are staged copies and no cutover has happened (see `docs/product/v0.2.4/README.md`). Approval creates snapshot v0.2.5. Until it is approved, v0.2.4 BR-013 (reason category required) stays in force, and anything built on the optional reason is conditional on this CR.
- Notion page and revision: pending (not created)
- New snapshot: none yet (v0.2.5 on approval) · Spec: none yet
- Trace-chain links to fill for migration automation: Notion decision page → v0.2.5 row (FR-008, BR-013, AC-023, AC-024) → spec (SPEC id and AC IDs) → design frame (board frame names) → OpenAPI (`DepartmentSummary` field, removal request) → code and test → `ac-map`. Fill each link when the item exists; none exists today.

### CR-009 — Change the roster of a shift that has started or ended (idea record, deferred)
- Author / role: Product owner's remarks in the CR-006 delivery session of 2026-12-15, drafted with Claude.
- Status: deferred by the owner on 2026-12-15 ("do not complicate it for now"). This is a record of ideas to work through later, not a proposal for the current slice. CR-006 and SPEC-06 keep the v0.2.4 rule: a removal is allowed only while the shift start is strictly in the future by server time (BR-013).
- Reason: during a shift a person can suddenly be unavailable and the manager must correct the roster at once. A later review (management, works council) must be able to see why a roster was changed after the fact.
- Current behavior (approved IDs and text): BR-013 allows removal only while the shift start is strictly in the future. AC-025 groups "shift has started" with the rejected cases. The rationale for the start boundary is not written in BR-013.
- Owner's ideas (2026-12-15), none decided:
  - A shift that has started or has ended can also be changed, including historical shifts, so that the record can be corrected.
  - For such a change the reason is mandatory (never optional), so that anyone who asks later can see why the removal happened.
  - Adding a person to a shift that has started or ended becomes possible too. Then the addition also needs a reason selector (why the person was added).
  - A person may turn out to have worked over the limit already. When someone is added to a historical shift, no "worked hours over the limit" validation should apply (the hours are history, not a plan).
- Open questions:
  - Today, may a person be assigned to a shift that has already started? (SPEC-05 and the assignment rules; the assignment flow is not part of this slice.)
  - Which rules still apply to a historical addition: overlap, rest time, qualification, absence? (The owner named only the weekly limit.)
  - How planned hours (BR-010, AC-019) change for a shift in progress or in the past.
  - How the audit marks a change made after the start, and whether the change needs a different permission or a second approver.
  - Reason lists for addition (new values) and a second works-council consultation (a mandatory reason is behaviour data; see CR-008).
  - Whether the confirmation window shows a different warning for a past or running shift.
- Impacted FR / BR / AC and contract operations (if approved): FR-008, BR-013, AC-025, BR-010 and AC-019 (hours), the assignment confirmation rules (SPEC-05), the 409 `SHIFT_STARTED` code of the removal operation (SPEC-06 R8), the audit record (reason for addition), the confirmation request (reason on addition).
- Decision: pending and deferred. It must be decided by the product owner in the business source of truth (Notion today). Approval would create a new snapshot.
- Notion page and revision: pending (not created)
- New snapshot: none yet · Spec: none yet
