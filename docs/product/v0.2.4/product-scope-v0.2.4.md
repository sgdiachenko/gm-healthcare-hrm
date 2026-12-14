# 📄 Product Scope v0.2 — Shift Coverage Management

Source: [Notion](https://app.notion.com/p/424f4f9ac80e813d94aada76d3938283?pvs=204)
Source last edited: 2026-11-28T09:30:53.036Z
Captured: 2026-11-28
Approval: v0.2 approved 2026-11-28.
Revision: 2026-11-28 editorial (Git only): link and section titles made public-safe; requirements, IDs and behavior unchanged. The Notion source keeps the original titles.
Revision v0.2.2: 2026-12-03, CR-002 approved by the product owner ([change requests](../change-requests.md)). Only the synthetic seed target in the optimization scope changes. Every other wording is unchanged from `docs/product/v0.2/product-scope-v0.2.md`, which this file supersedes.
Revision v0.2.4: 2026-12-14, CR-006 approved by the product owner ([change requests](../change-requests.md)). FR-008 and approved product choice 5 add controlled assignment removal. This file supersedes `docs/product/v0.2.2/product-scope-v0.2.2.md`; every other approved requirement row is retained.

Historical v0.2 status and next-step prose below describes its original approval date. Current implementation evidence and owed checks are in the [AC map](../../plans/ac-map.md).

Approved v0.2 · 28 November 2026 · v0.1 manual slice approved 26 November; minimal Timefold optimization approved 27 November and detailed amendment agreed 28 November in chat. Independent synthetic healthcare workforce management portfolio; not a client specification. Product baseline approved; engineering snapshot, implementation and tests pending.


## Product goal and business problem

A staffing manager in a fictional German healthcare network needs to identify insufficient shift coverage and find qualified, available employees without violating scheduling constraints. The MVP should support a controlled human decision and show its effect on planned staffing and workload. It does not automate the entire roster or prove regulatory compliance.

## Users and stakeholders

| Role | Need |
| --- | --- |
| Staffing manager (primary user) | Find coverage gaps, review eligible replacements, confirm assignments |
| Department manager (proposed scoped manager role) | Review staffing and planned workload within authorized departments |
| Employee (represented in synthetic directory, not an interactive persona yet) | Qualifications, availability and existing assignments are represented accurately |
| PO / BA / QA (simulated project stakeholders) | Agree requirements, review acceptance criteria, track changes and evidence |

## P0 product capabilities

| ID | Capability | Minimum outcome |
| --- | --- | --- |
| FR-001 | Employee Directory | View synthetic employees, departments, roles, qualifications |
| FR-002 | Departments and Roles | Select an authorized department; understand required role/qualification |
| FR-003 | Shift Calendar and coverage | View a week of shifts and identify an uncovered or understaffed night shift |
| FR-004 | Staff Availability and eligibility | See eligible employees and understandable exclusion reasons based on proposed hard constraints |
| FR-005 | Confirm shift assignment | Review and explicitly confirm one eligible candidate; revalidate at commit; show conflict and recovery if data changed |
| FR-006 | Workload and coverage dashboard | See updated assigned headcount and planned hours after successful assignment; not actual worked hours |
| FR-007 | Access and resilient user experience | Sign in and respect department scope with real API; handle loading, empty, error and conflict states. Mock mode must be clearly identified and cannot claim server authorization |
| FR-008 | Remove a confirmed shift assignment | An authorized staffing manager reviews and explicitly confirms removal of one person from a future shift in their department, with a required reason category; show the resulting coverage and planned workload. |

FR-001–007 remain approved for manual staffing. FR-008 is approved under CR-006. OPT-FR-01–03 below extend the scope without changing the original identifiers. Exact constraints, definitions and acceptance criteria belong in Business Rules and Feature Requirements, not duplicated here.

## Primary user journey

1. Manager signs in (real target; explicit demo identity if using mock fallback) and selects an authorized department.
2. Opens weekly shift calendar and coverage summary.
3. Selects an uncovered night shift, reviews required staffing and qualifications.
4. Opens eligible staff list and understands why candidates are eligible or excluded.
5. Selects one candidate, reviews assignment details and confirms.
6. The system revalidates permissions, availability, qualification, overlaps and relevant agreed constraints against current state before saving; stale/conflicting requests are rejected with a recovery path.
7. Calendar and coverage/workload summary update. Manager sees success or a clear error; a rejected business write changes nothing. If a response is lost or times out, reconcile authoritative state before retrying because the outcome may be unknown.

## Business acceptance — draft outcome-level checks

- Given an uncovered shift, the manager can locate it and view candidates.
- Given an employee who violates an agreed hard eligibility rule, that employee is not eligible; the explanation does not expose unauthorized data.
- Given an eligible employee and explicit confirmation, assignment is reflected in coverage and planned workload after success.
- Given a conflicting change since the manager's initial view, the system rejects the stale assignment, reloads relevant information and allows a new decision.
- Given no eligible candidates, display a usable empty state; do not recommend an invalid employee.
- For live API, unauthorized or cross-department requests cannot read or mutate restricted data; mock mode demonstrates UI behavior only.

Detailed acceptance criteria are maintained in Feature Specification v0.2.

## Out of scope for first slice

Full roster generation/rescheduling (beyond filling existing gaps), employee self-service, mobile/Ionic app, shift exchanges, payroll, clock-in/out and actual worked hours, production legal compliance, multi-site enterprise rollout, cloud/Kubernetes, real PII, autonomous AI writes. Read-only AI copilot is optional P1 only after verified deterministic flow. No second CRM app. No additional technology stack exploration.

## Constraints and assumptions

Synthetic data only. Europe/Berlin display zone; overnight shift and daylight-saving boundaries must be considered. Qualification, absence, availability, overlap, rest and work-hour rules are approved synthetic demo policies; no legal compliance is assumed. Distinguish hard constraints from optional ranking/preferences. Target full-stack Angular/Spring Boot as previously agreed with contract-compatible mock fallback if backend setup is blocked. Security and transactional guarantees require real server verification. Planned hours do not equal actual worked hours.

## Market rationale and traceability

[Competitor Research — Healthcare Workforce Management](https://app.notion.com/p/423f4f9ac80e81b68961f872a0c68897) is the evidence register. Initial observations are vendor-reported, not validated customer needs or internal architecture. Swisio's [workforce modules](https://www.swisio.com/de/software) inform FR-001–004; Planerio's [automatic shift scheduling](https://planerio.com/automatic-shift-schedule/) informs qualification/constraint-aware eligibility FR-004; Pradtke's [coverage indicators](https://gracehelp.pradtke.de/timeoffice-web-hilfe/3.1.0/besetzungskennzahlen) and [replacement workflow](https://help.pradtke.de/timeoffice/Content/Inhalt/Timeoffice/Web/bes_TimeofficeWeb.htm) inform FR-003/005/006; SIEDA's [hospital scheduling](https://www.sieda.com/dienstplan-software-klinik/) informs the next rule discussion. Human approval and conflict recovery are our proposed product choices, not claims of parity. No new competitor research is required for this draft.

## Approved product choices

1. Coverage model: required headcount per shift/qualification vs a single required role? Approved first slice: one required role/qualification and configurable required headcount per shift.
2. Department scope: can employees cover another department? Approved first slice: same authorized department only; cross-department staffing deferred.
3. Eligibility: hard rules only, with simple planned-hours context; optional ranking/preferences deferred unless needed for demo.
4. Availability: explicitly available for the entire shift, not absent and no overlap; rest and planned workload policy values are defined in the approved Business Rules.
5. Manual assignment: one confirmed candidate per action. A staffing manager may separately remove one active assignment from a future shift after explicit confirmation; no automatic replacement or solver-driven removal. Optimization has a distinct explicit approval for an immutable batch of additions.

## Next step and change history

v0.1: initial draft based on existing [Healthcare HRM Architecture Lab](https://app.notion.com/p/41ff4f9ac80e814397d4dc26252174de) and [AI-assisted Shift Planning — Engineering Case](https://app.notion.com/p/423f4f9ac80e8106b9fed4cd49c816c8). Approved by the product owner on 26 November 2026. Related baseline: [Business Rules v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81bf938de804cd0d089a). v0.2 (28 November 2026): agreed scope amendment below; original manual FR and journey preserved. Next: approved Git snapshots, OpenAPI YAML and Data Model review. Follow [Documentation Strategy & Governance](https://app.notion.com/p/424f4f9ac80e81b495ebc574b2427248). No implementation or Git snapshot yet.

## v0.2 — Approved Schedule Optimization scope (P0)

After the manual staffing slice, add minimal Timefold optimization embedded in the Java service. One authorized department and one Berlin calendar week per job; synthetic seed target 108 employees (96 of them in the ICU department), 3 departments, 7 days.

| ID | Capability | Minimum outcome |
| --- | --- | --- |
| OPT-FR-01 | Start optimization | Authorized manager launches bounded asynchronous solve, can resume job by ID after navigation/reload |
| OPT-FR-02 | Review proposal | Immutable before/after coverage, planned workload delta, additions, remaining gaps and score/feasibility; fixed existing assignments unchanged |
| OPT-FR-03 | Apply proposal | Explicit manager confirmation of exact reviewed proposal; all additions committed atomically after revalidation or none; reconcile lost response |

No solver-driven deletion, reassignment, full roster regeneration, cross-department optimization or LLM requirement. No automatic apply. If no valid improvement, show no changes/remaining gaps. Hard constraints unchanged; maximize coverage then consider workload balance within hard limits (no statutory overtime claim). Best-found feasible result within configured budget, not global optimum.

Approved business rules: [Business Rules v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81bf938de804cd0d089a); acceptance criteria: [Feature Specification v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e817f914cea2324ef4136); engineering rationale: [API Contract Design v0.2 — Shift Coverage Management](https://app.notion.com/p/424f4f9ac80e81d4a200c414e9c2526e). Mock fallback may simulate UI flow but does not count as verified solver or transactional behavior.
