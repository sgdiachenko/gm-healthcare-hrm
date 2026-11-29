# Specs

Technical specifications written by `spec-creator`: Data Model, UI flow and states, contract refinements, NFRs. Business requirements are owned in Notion and arrive as approved snapshots in `docs/product/`; a spec refines them technically and traces every criterion to approved IDs. New or changed business behavior goes to [change requests](../docs/product/change-requests.md), not into a spec.

- File name: `<YYYY-MM-DD>-<slug>.md`; Spec ID `SPEC-NN`; status `draft` → `approved` (owner only) → `implemented`.
- Cross-module and design specs live here; single-module specs go to the module's `specs/` folder once the module exists.
- Criteria use EARS (rules in `.claude/agents/spec-creator.md`) and are numbered `SPEC-NN-AC-n`; UI flows are checked with the [UX design review guide](guides/ux-design-review.md).

| Spec ID | File | Status | Covers |
| --- | --- | --- | --- |
| SPEC-01 | [Data Model](2026-11-28-data-model.md) | approved 2026-11-28; revision 3.3 approved 2026-11-29 | BR-001–012, OPT-BR-01/02, OPT-FR-01–03, AC-003, AC-007, AC-013–019, AC-021, OPT-AC-01/02/03/05/06 |
