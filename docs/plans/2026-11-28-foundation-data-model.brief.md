# Brief: foundation slice 1 — Data Model and foundation ADRs

Slug: `2026-11-28-foundation-data-model` · Type: design · Orchestrator: `/hrm-delivery`

## Goal

Review the conceptual model and persistence boundary, decide tables, keys, constraints, time storage, revisions/fingerprints and lock coverage, and record three ADRs: contract-first delivery, transactional scheduling consistency, async optimization. No SQL migration, no code, no OpenAPI in this slice (OpenAPI is slice 2, scaffold is slice 3).

## Paths every agent needs

- Kickoff (delivery order, read-by-task): `docs/kickoff.md`
- Profile (paths, evidence modes, routing, guardrails): `docs/sdd-profile.md`
- Approved requirements: `docs/product/v0.2/business-rules-v0.2.md`, `docs/product/v0.2/feature-specification-v0.2.md`, `docs/product/v0.2/product-scope-v0.2.md`
- API design (sections 2–5, 10.1–10.6, 11 first): `docs/architecture/api-design-v0.2.md`
- Architecture overview: `docs/architecture/overview.md`
- ADR template and statuses: `docs/adr/README.md`
- Domain language and contexts: `.claude/skills/ddd-conventions/` (SKILL.md, references/glossary-and-contexts.md)
- PostgreSQL rules: `.claude/skills/hrm-postgres/` (SKILL.md, references/table-design.md, references/concurrency-tests.md)
- Plan template: `.claude/skills/hrm-delivery/templates/plan.md`
- Acceptance map: `docs/plans/ac-map.md`
- Change requests (business changes go here, not into specs): `docs/product/change-requests.md`
- Root insights: `INSIGHTS.md`

## Known decision points (from API design section 11 and kickoff)

- Persisted revisions vs canonical fingerprint for the reviewed planning context of an optimization proposal.
- Exclusion constraint on overlapping assignments as an additional guard, or not.
- Time storage: instants vs Berlin calendar dates; how weekly planned workload is queried across week boundaries.
- Which rows the lock protocol covers (shift, employee, job) and whether policy values need a version guard.
- Seed data location and immutability of P0 workforce facts.
- Audit, receipt and replay-identity tables.

## Constraints

Approved IDs and behavior are fixed; a needed business change is a change request. ADRs stay `Proposed` until the owner accepts them. Evidence for this slice is `static` (document review) plus reviewer findings; no runtime claims.
