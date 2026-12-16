# Glossary and context map

Source of terms: the business rules (Core vocabulary, rule register, policy values) and the product scope (OPT-FR) of the approved baseline named in `docs/sdd-profile.md`, `docs/architecture/api-design-v0.2.md` (sections 3, 4, 10, 11). Add a term only with its source.

## Glossary

| Term | Code / contract name | Meaning | Source |
| --- | --- | --- | --- |
| Shift | `Shift` | Scheduled interval in a department with one required role, one qualification and a headcount | Core vocabulary, BR-002 |
| Required headcount | `requiredHeadcount` | Number of eligible staff the shift needs | Core vocabulary |
| Coverage | `coverage`, `assignedHeadcount` (ShiftSummary), `assignedSlots` (optimization coverage) | Count of confirmed assignments for the shift; in P0 the assignment row count (no assignment status) | Core vocabulary, BR-003, API design 3, SPEC-01 |
| Staffing gap | `staffingGap`, `missingHeadcount` | `max(0, required − coverage)` | Core vocabulary, BR-003 |
| Eligible employee | `eligible` candidate | Active employee meeting all hard rules at evaluation time | Core vocabulary, BR-004–007 |
| Exclusion reason | `reasonCodes[]` | Stable, authorized reason a candidate is not eligible (qualification, availability, absence, overlap, rest, workload) | BR-011 |
| Availability | `Availability` | Explicit interval(s) an employee can work; must cover the whole shift | BR-005 |
| Absence | `Absence` | Interval that overrides availability | BR-005 |
| Planned workload | `plannedMinutes` | Scheduled elapsed time of confirmed assignments in a reporting period; not actual hours worked | Core vocabulary, BR-010 |
| Berlin week | `weekStart`, value object `BerlinWeek` (`shared`) | Monday 00:00 to next Monday 00:00, Europe/Berlin | BR-010 |
| Week of a shift | — | The Berlin week in which the shift starts; all its elapsed minutes count there, also after the week end. Rest and overlap read across the boundary | CR-003, BR-010, SPEC-01 |
| Minimum rest | policy `minimumRestMinutes` (demo 660), column `minimum_rest_minutes` | Elapsed time required between neighboring assignments | Policy values |
| Weekly planned limit | policy `weeklyPlannedLimitMinutes` (demo 2400), column `weekly_planned_limit_minutes` | Max planned hours per Berlin week, all affected weeks checked | Policy values |
| Confirmation | `AssignmentCommand` | Intentional manager approval of one assignment; never automatic | Core vocabulary, BR-008 |
| Assignment | `Assignment`, `assignmentId` | Confirmed link of one employee to one shift; client-generated identity | BR-008, API §4 |
| Shift version | `shiftVersion`, `expectedShiftVersion` | Revision frozen at confirmation and checked in the write transaction | API §4 |
| Removed assignment | `removedAt`, `AssignmentRemovalReceipt`, view `active_assignment` | An assignment ended by a manager's confirmed removal (BR-013); kept for audit, never counted, shown or evaluated as active | BR-013, SPEC-06, ADR-0012 |
| Receipt | `AssignmentReceipt`, `ApplyReceipt` | Stored result returned on exact replay | API §4, §10.3 |
| Unknown outcome | UI state | Lost response; not proof of failure until reconciled | BR-012, AC-017 |
| Optimization job | `optimizationId` | Bounded asynchronous solve for one department and Berlin week | OPT-FR-01 |
| Proposal | `OptimizationResult`, `proposalVersion` | Immutable reviewed set of additions with coverage and workload deltas | OPT-FR-02 |
| Apply | `ApplyOptimizationCommand` | Explicit, atomic commit of the exact reviewed proposal | OPT-FR-03 |
| Job role | `job_role_code`, contract `JobRoleCode` (EmployeeSummary `role`, shift `requiredRole`) | The employee's profession required by a shift (Workforce); not a user role | API design 3, SPEC-01 |
| User role | `app_user.role`, contract `UserRole` (Session `roles`): `STAFFING_MANAGER`, `DEPARTMENT_MANAGER` | What a signed-in user may do; staffing manager reads and writes, department manager reads only, both within permitted departments | D3, product scope v0.2, SPEC-01 |
| Department scope | `PermittedDepartments` (`shared`) | The caller's permitted departments; constructed only by Access and taken by every scoped read | BR-001, SPEC-01 |
| Caller snapshot | — | User ID, role, `enabled` and `PermittedDepartments`, read from Access once per request | SPEC-01 DM-4 |
| Reviewed planning context | — | Target shift versions, policy values and selected employees' fingerprints, captured at snapshot time | OPT-BR-02, API design 11, SPEC-01 |
| Target shift | — | Every shift of the job's department that starts in the job week, as the snapshot holds it | SPEC-01 |
| Selected employee | — | An employee in a proposal's `changes[]` | SPEC-01 |
| Affected window | — | Per selected employee: from the start of the earliest week in which a proposed shift starts to the later of the latest such week end and the latest proposed shift end, widened by the recorded minimum rest; half-open UTC instants | SPEC-01 |
| Context fingerprint | `context_fingerprint` | SHA-256 over the canonical form of an employee's facts in the affected window; server-side only | SPEC-01 |
| Canonical form version | `context_form_version` | Version of the canonical form; an unsupported value makes apply stale | SPEC-01 |
| Apply receipt assignment | `assignmentIds[]`, `apply_receipt_assignment` | One assignment ID listed by an apply receipt | API design 10.3, SPEC-01 |
| Failure code | `failure_code`, contract `FailureCode` (`failureCode`) | Why a job FAILED: `SERVICE_RESTARTED`, `QUEUE_TIMEOUT`, `EXECUTION_TIMEOUT`, `SOLVER_ERROR`; contract names equal the stored values | API design 10.5, 11, SPEC-01 |
| Assignment source | `source`: `MANUAL`, `OPTIMIZATION`, `SEED` | How an assignment was created; `SEED` rows have no actor and no audit row | SPEC-01 |
| Shift type | `shift_type`, contract `ShiftType` (`shiftType`): `EARLY`, `LATE`, `NIGHT` | Display category of a shift; no rule depends on it | SPEC-01 rev 3.5, plan D1 |
| Problem code | contract `ProblemCode` (`code` of an RFC 9457 problem) | Stable machine-readable error code; the client never parses `detail`. Ineligible candidate: `CANDIDATE_INELIGIBLE` with `reasonCodes[]` | API design 5, 10.5; SPEC-01 rev 3.5 (OQ-7 closed) |
| Mock mode | UI disclosure; contract mock header `X-HRM-Data-Source: mock` | Contract-compatible mock; never claims persistence, security or concurrency | AC-022, ADR-0004 |

## Context map

| Context | Owns | Depends on |
| --- | --- | --- |
| Workforce | Departments, employees, job roles, qualifications, availability, absences (P0 seed facts, no runtime writer); the employee lock operation, exposed to Scheduling only (MANDATORY, deduplicated IDs, one statement ordered by `id`, fails on a missing ID) | — |
| Scheduling | Shifts, assignments, coverage, eligibility, manual confirmation, policy values; canonical form, fingerprint, affected window and joint revalidation as pure functions in `scheduling.api` over Scheduling-owned input types | Workforce (`workforce.api`), Access (caller snapshot), Audit (`audit.api` append) |
| Optimization | Jobs, proposals and their child rows, apply receipts; Timefold inside | `scheduling.api` (write rules, revalidation, fingerprint, policy), `workforce.api` (snapshot values mapped into Scheduling input types), Access; audit rows for apply are written by Scheduling |
| Access | Users, roles, department scope; in-memory sessions (no table); builds the caller snapshot once per request and is the only constructor of `PermittedDepartments` | — |
| Audit | Append-only records of successful writes, written only through `audit.api` append (MANDATORY) inside the owning transaction | — |
| shared | `BerlinWeek`, half-open interval, `PermittedDepartments` | — |

Each write operation has a non-transactional application boundary in its owning module; `web` only maps outcomes to responses (SPEC-01 DM-16). Data model: `specs/2026-11-28-data-model.md`.
