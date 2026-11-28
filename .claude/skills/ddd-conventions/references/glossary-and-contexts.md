# Glossary and context map

Source of terms: `docs/product/v0.2/business-rules-v0.2.md` (Core vocabulary, rule register, policy values), `docs/product/v0.2/product-scope-v0.2.md` (OPT-FR), `docs/architecture/api-design-v0.2.md` (sections 3, 4, 10, 11). Add a term only with its source.

## Glossary

| Term | Code / contract name | Meaning | Source |
| --- | --- | --- | --- |
| Shift | `Shift` | Scheduled interval in a department with one required role, one qualification and a headcount | Core vocabulary, BR-002 |
| Required headcount | `requiredHeadcount` | Number of eligible staff the shift needs | Core vocabulary |
| Coverage | `coverage`, `assignedSlots` | Count of distinct active confirmed assignments for the shift | Core vocabulary, BR-003 |
| Staffing gap | `staffingGap`, `missingHeadcount` | `max(0, required − coverage)` | Core vocabulary, BR-003 |
| Eligible employee | `eligible` candidate | Active employee meeting all hard rules at evaluation time | Core vocabulary, BR-004–007 |
| Exclusion reason | `exclusionReasons[]` | Stable, authorized reason a candidate is not eligible (qualification, availability, absence, overlap, rest, workload) | BR-011 |
| Availability | `Availability` | Explicit interval(s) an employee can work; must cover the whole shift | BR-005 |
| Absence | `Absence` | Interval that overrides availability | BR-005 |
| Planned workload | `plannedMinutes` | Scheduled elapsed time of confirmed assignments in a reporting period; not actual hours worked | Core vocabulary, BR-010 |
| Berlin week | `weekStart` | Monday 00:00 to next Monday 00:00, Europe/Berlin | BR-010 |
| Minimum rest | policy `minimumRestHours` (demo 11) | Elapsed time required between neighboring assignments | Policy values |
| Weekly planned limit | policy `weeklyPlannedHoursLimit` (demo 40) | Max planned hours per Berlin week, all affected weeks checked | Policy values |
| Confirmation | `ConfirmAssignmentCommand` | Intentional manager approval of one assignment; never automatic | Core vocabulary, BR-008 |
| Assignment | `Assignment`, `assignmentId` | Confirmed link of one employee to one shift; client-generated identity | BR-008, API §4 |
| Shift version | `shiftVersion`, `expectedShiftVersion` | Revision frozen at confirmation and checked in the write transaction | API §4 |
| Receipt | `AssignmentReceipt`, `ApplyReceipt` | Stored result returned on exact replay | API §4, §10.3 |
| Unknown outcome | UI state | Lost response; not proof of failure until reconciled | BR-012, AC-017 |
| Optimization job | `optimizationId` | Bounded asynchronous solve for one department and Berlin week | OPT-FR-01 |
| Proposal | `OptimizationResult`, `proposalVersion` | Immutable reviewed set of additions with coverage and workload deltas | OPT-FR-02 |
| Apply | `ApplyOptimizationCommand` | Explicit, atomic commit of the exact reviewed proposal | OPT-FR-03 |
| Mock mode | UI disclosure | Contract-compatible mock; never claims persistence, security or concurrency | AC-022 |

## Context map

| Context | Owns | Depends on |
| --- | --- | --- |
| Workforce | Employees, roles, qualifications, availability, absences (P0 seed facts, immutable) | — |
| Scheduling | Shifts, assignments, coverage, eligibility evaluation, manual confirmation, policy values | Workforce (IDs and read models), Access, Audit |
| Optimization | Jobs, snapshots, proposals, apply receipts (Timefold inside) | Scheduling write rules for apply; Workforce read snapshot |
| Access | Users, sessions, roles, department scope | — |
| Audit | Append-only records of successful writes | — (written inside the owning transaction) |
