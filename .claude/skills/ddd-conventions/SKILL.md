---
name: ddd-conventions
description: Ubiquitous language, bounded contexts and DDD-lite rules for GM Healthcare HRM, shared by apps/web, services/core-api and contracts/openapi.yaml. Use when naming a domain concept (shift, coverage, staffing gap, eligible employee, confirmation, optimization proposal), deciding which context code belongs to, or deciding whether a scheduling rule deserves a domain function, value object or aggregate. Not for folder placement (use spring-backend-architecture or frontend-architecture).
---

# DDD conventions (HRM)

Terms come from the approved business rules (the business rules file of the approved baseline named in `docs/sdd-profile.md`, Core vocabulary) and API design v0.2. Glossary and context map: `references/glossary-and-contexts.md`. Do not invent product requirements or synonyms.

## Rules

1. **Ubiquitous language.** Use glossary terms in code, OpenAPI schemas, tests, UI strings and docs. A new domain term goes into the glossary in the same change, with its source. No synonyms (for example, "gap" is `staffing gap`, never "hole" or "vacancy").
2. **Bounded contexts** (context map in the reference): Workforce, Scheduling, Optimization, Access, Audit. Scheduling owns assignments and their invariants; Optimization proposes and applies batches only through Scheduling's write rules; Access decides who may act on which department.
3. **Contexts do not share persistence types.** Data crosses a context as IDs or contract types, never as another context's JPA entity.
4. **Hard rules are explicit.** Eligibility, overlap, rest, weekly planned workload, capacity and department scope live in named, framework-free domain functions or classes (no Spring, JPA or HTTP imports), unit-tested, with the rule ID (BR-xxx) in the test name. The same rule implementation serves candidate listing, manual confirmation and optimization apply.
5. **Tactical patterns only for real invariants.** `Shift` with its assignments and version is the aggregate guarding capacity; interval and policy values (`[start, end)`, Berlin week, minimum rest, weekly limit) are value objects. Repository interfaces exist where the persistence boundary needs them, not for symmetry.
6. **Time is explicit.** Instants are UTC `Instant`/`timestamptz`; calendar rules use Europe/Berlin; intervals are half-open. Names say which (`plannedMinutes`, `weekStart`).
7. **Contracts are pinned.** Error codes (`SHIFT_VERSION_CONFLICT`, `ASSIGNMENT_ID_REUSED`, `PROPOSAL_STALE`…) and identities (`assignmentId`, `optimizationId`, `expectedShiftVersion`, `expectedProposalVersion`) keep their approved names.

## Checklist

- Glossary terms used; new terms added with a source.
- Code stays inside its context; no cross-context entity import.
- Each hard rule is a named pure function or value object with a BR-tagged unit test, shared by every write path.
- No aggregate, repository or mapper without a stated invariant.
