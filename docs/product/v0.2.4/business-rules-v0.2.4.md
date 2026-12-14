# 📏 Business Rules v0.2 — Shift Coverage Management

Source: [Notion](https://app.notion.com/p/424f4f9ac80e81bf938de804cd0d089a?pvs=204)
Source last edited: 2026-11-28T09:30:54.209Z
Captured: 2026-11-28
Approval: v0.2 approved 2026-11-28.
Revision v0.2.3: 2026-12-04, CR-003 approved by the product owner ([change requests](../change-requests.md)). Only BR-007, BR-010 and the "Planned workload limit" policy row change. Every other row is unchanged from `docs/product/v0.2/business-rules-v0.2.md`, which this file supersedes.
Revision v0.2.4: 2026-12-14, CR-006 approved by the product owner ([change requests](../change-requests.md)). BR-013 and the Assignment policy row add controlled removal; the active-assignment interpretation below applies to BR-003, BR-006, BR-007 and BR-010. This file supersedes `docs/product/v0.2.3/business-rules-v0.2.3.md`; every other approved rule row is retained.

Historical v0.2 status and next-step prose below describes its original approval date. Current implementation evidence and owed checks are in the [AC map](../../plans/ac-map.md).

Approved v0.2 · 28 November 2026 · v0.1 policy choices retained; optimization amendment agreed in chat. Business baseline approved; Git snapshot and implementation pending. Synthetic demonstration policies, not verified German labor-law or clinical staffing requirements.


## Purpose and traceability

[Product Scope v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e813d94aada76d3938283) owns functional requirements FR-001–007 and OPT-FR-01–03. This page defines business invariants and proposed policy choices. Feature specification and OpenAPI will translate approved rules into scenarios, error contracts and tests. Hard rules must not be overridden by UI, AI or ranking.

## Core vocabulary

| Term | Definition |
| --- | --- |
| Shift | Scheduled interval within a department with required role, qualification and headcount |
| Required headcount | Number of eligible staff needed for a shift |
| Coverage | Count of distinct active, confirmed assignments for the shift |
| Staffing gap | Maximum of zero and required headcount minus coverage |
| Eligible employee | Active employee satisfying all applicable hard rules at evaluation time |
| Availability | Explicit interval(s) during which an employee can work |
| Planned workload | Total scheduled duration of confirmed assignments within the selected reporting period; not actual hours worked |
| Confirmation | Intentional manager approval of a proposed assignment; not an automatic action |

## P0 rule register

| ID | Rule | Proposed invariant | FR |
| --- | --- | --- | --- |
| BR-001 | Department access | Authorized manager can read and assign only within their permitted departments; candidate belongs to the selected department for P0. Do not expose other departments' records or exclusion details. | FR-002, 004, 005, 007 |
| BR-002 | Shift demand | Shift has valid start/end, one required role and one qualification requirement for P0, positive integer headcount. | FR-003 |
| BR-003 | Coverage | Count distinct confirmed assignments. Gap = max(0, required - assigned); reject new assignment when capacity is full. | FR-003, 005, 006 |
| BR-004 | Qualification | Candidate is active and holds required role and qualification valid for the entire shift. | FR-001, 004, 005 |
| BR-005 | Availability | Candidate is explicitly available for the entire shift. Absence overrides availability. Missing availability is not eligible. Adjacent availability intervals may form continuous coverage. | FR-004, 005 |
| BR-006 | No overlap | Candidate must have no overlapping confirmed assignment, including one outside the currently displayed week. Compare half-open intervals \[start, end); touching intervals do not overlap, but rest rules may still reject them. | FR-004, 005 |
| BR-007 | Rest and planned workload | Evaluate agreed configurable demo minimum rest and planned-hours limits against assignments before and after the target shift; the planned-hours limit applies to the reporting period in which the target shift starts. Use the approved demo thresholds and Berlin week definition below. | FR-004, 005, 006 |
| BR-008 | Explicit assignment | Only an authorized manager can confirm one employee for one shift per manual action. An explicit optimization apply may confirm an immutable batch of additions under OPT-BR-01/02 and BR-009. No automatic writes, replacements or AI override. | FR-005, 007 |
| BR-009 | Consistency | Recheck every applicable hard rule on current authoritative state when saving. Reject stale or conflicting requests without partial changes. Concurrent writes must not overfill a shift or double-book an employee across shifts. Repeated identical requests must not create duplicate assignments. | FR-005, 007 |
| BR-010 | Workload and time | Sum the whole elapsed scheduled time of confirmed assignments of shifts that start within the reporting period; use Europe/Berlin for display and calendar week boundaries (Monday to Monday), UTC instants for comparisons. Overnight and DST intervals must remain correct; rest and overlap rules apply across period boundaries. No actual work/timekeeping claims. | FR-003, 006 |
| BR-011 | Explainability | Return eligible candidates and authorized, stable exclusion reasons; if none eligible, show an empty state. Planned hours are context, not an AI ranking or eligibility override. | FR-004, 007 |
| BR-012 | Outcome and audit | After confirmed success refresh coverage and workload. Rejected business write leaves data unchanged; if response is lost, outcome is unknown until reconciliation. Record actor, target, timestamp and outcome for successful live assignments; no real personal data. | FR-005, 006, 007 |
| BR-013 | Controlled removal | Only a `STAFFING_MANAGER` authorized for the shift's department may remove one active confirmed assignment while the shift start is strictly in the future according to server time. The manager must explicitly confirm and choose exactly one reason category: unavailable, mistaken assignment, or other; do not collect medical details. Recheck current shift version, assignment state and authorization in the same transaction as removal and audit. A rejected removal changes nothing. Successful removal reduces active coverage and the employee's planned hours for the Berlin week in which the shift starts, and invalidates optimization proposals built from the earlier state. It does not change the shift's required headcount or create a replacement. | FR-003, 005, 006, 007, 008 |

For BR-003, BR-006, BR-007 and BR-010, “confirmed assignments” means active confirmed assignments. A removed assignment no longer contributes to coverage, overlap, rest or planned hours. Preserve its immutable history for audit; the persistence mechanism belongs in the technical specification and ADR.

BR-001 and BR-009 require real server verification. A mock simulates outcomes but cannot establish security, atomicity or durable audit guarantees.

## Approved policy values — synthetic MVP

| Decision | Approved MVP choice | Status |
| --- | --- | --- |
| Coverage model | One role + one qualification requirement per shift; configurable positive headcount; no overstaffing | Approved |
| Department scope | Same department only; managers may select permitted departments | Approved |
| Candidate ranking | Hard constraints only; show planned hours, deterministic order (name + ID) | Approved |
| Availability | Explicit continuous coverage of whole shift; missing data excludes | Approved |
| Assignment | One candidate per manual confirmation; separate explicit batch apply for optimization. A `STAFFING_MANAGER` may explicitly remove one active assignment from a future shift in their authorized department with a required reason category. No automatic replacement or solver-driven removal. | Approved under CR-006 |
| Minimum rest | Configurable demo value of 11 elapsed hours between shifts; evaluate both neighboring assignments | Approved demo policy, not legal claim |
| Planned workload limit | Configurable demo value of 40 scheduled elapsed hours per Berlin calendar week; count the whole elapsed time of each shift in the week in which it starts and test that week | Approved demo policy, not legal claim |

The two numeric policy values are approved configurable demo fixtures, not legal defaults. No claim of GDPR or labor-law compliance. Minimal Timefold gap-filling optimization is P0 after the manual slice; full roster regeneration and preference scoring remain deferred.

## Concrete example — synthetic fixture

ICU night shift: 30 November 2026 22:00 → 1 December 2026 06:00 Europe/Berlin. Required role: nurse; qualification: ICU; headcount 3; confirmed staff 2. Gap = 1.

| Candidate | Relevant data | Expected result |
| --- | --- | --- |
| Anna | Active ICU nurse, available for whole shift, 24 planned hours, no conflict, rest satisfied | Eligible; projected 32 planned hours |
| Ben | Active nurse without ICU qualification | Excluded: qualification |
| Clara | ICU nurse, absence during part of target shift | Excluded: absence |
| David | ICU nurse, overlapping confirmed assignment | Excluded: overlap |
| Eva | ICU nurse, last shift ended at 16:00, rest below proposed 11-hour minimum | Excluded: rest |
| Felix | ICU nurse, 36 planned hours in affected week, other rules satisfied | Excluded: projected 44 hours above proposed 40-hour limit |

After manager confirms Anna and authoritative checks succeed: coverage becomes 3/3; gap becomes 0; planned hours become 32. If another manager filled the last position first, do not create an extra assignment. Reconcile current coverage and candidate eligibility; request fresh confirmation if needed. Fixture assumes all unmentioned conditions pass.

## Verification scenarios to carry into the feature spec

- Happy path; full shift; invalid time interval; inactive employee; missing or expired qualification; partial/no availability; overlapping absence; overlapping assignment and adjacent intervals; insufficient rest before/after; exactly-at-limit and above-limit planned hours; overnight/week-boundary/DST calculations.
- No eligible staff; confirmation canceled; stale shift; concurrent last-slot claims; simultaneous assignments of the same employee to different shifts; duplicate request and lost response; cross-department read/write; no sensitive data in exclusion reasons.
- UI loading/empty/error/conflict recovery; successful refresh of shift, candidates and dashboard. Verify real backend invariants independently when live API exists; mock evidence is labeled.

## Decision provenance

Business rationale is grounded in existing [Competitor Research — Healthcare Workforce Management](https://app.notion.com/p/423f4f9ac80e81b68961f872a0c68897) and [AI-assisted Shift Planning — Engineering Case](https://app.notion.com/p/423f4f9ac80e8106b9fed4cd49c816c8). Vendor-reported functions inform hypotheses, not our exact rules or legal thresholds. [Planerio scheduling](https://planerio.com/automatic-shift-schedule/), [Pradtke coverage indicators](https://gracehelp.pradtke.de/timeoffice-web-hilfe/3.1.0/besetzungskennzahlen) and [SIEDA hospital scheduling](https://www.sieda.com/dienstplan-software-klinik/) are references from existing research.

## Revision and next step

v0.1: first formal rule draft; seven MVP policy choices accepted by the product owner on 26 November 2026. v0.2 (28 November): approved additive optimization rules below; BR-008 clarified for manual vs batch, original constraints retained. Capture approved versioned Git snapshots and validate OpenAPI. Follow [Documentation Strategy & Governance](https://app.notion.com/p/424f4f9ac80e81b495ebc574b2427248). No repo changes or implementation yet.

## v0.2 — Approved optimization business rules

| ID | Rule | Invariant |
| --- | --- | --- |
| OPT-BR-01 | Shared hard constraints | Every proposed and committed assignment satisfies BR-001–012 as applicable, including capacity, availability, qualification, absence, overlap, rest and all affected-week workload limits. Evaluate proposed assignments together. Fixed assignments remain unchanged. Coverage gaps are allowed; never sacrifice hard constraints for coverage. Soft objectives improve coverage and balance workload inside hard limits. |
| OPT-BR-02 | Reviewed proposal integrity | Bounded solver produces best-found proposal, not guaranteed optimum; no feasible improvement or zero additions means no apply. Authorized owner confirms the exact immutable proposal version. Relevant reviewed state must still match; revalidate whole batch against current data. If stale/conflicting, reject all and require fresh review. One application per proposal, exact replay returns same committed receipt; no duplicate writes or audit. |

For v0.2, reject changes affecting the reviewed planning context, including target shift revisions, selected employees' relevant eligibility facts, assignments and projected workload, and applicable policy values. Use server-side revision/fingerprint of relevant facts (not client-supplied values); exact persistence representation is reviewed in Data Model. Context outside department may be checked server-side without exposing unauthorized details. No new write endpoints for those facts in P0.

Business policy thresholds remain configurable synthetic values: 11 elapsed hours rest and 40 scheduled elapsed hours per Berlin calendar week. The original 12 rule IDs are retained; BR-013 is added under CR-006. [API Contract Design v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81d4a200c414e9c2526e) owns technical mechanism; [Feature Specification v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e817f914cea2324ef4136) owns acceptance.
