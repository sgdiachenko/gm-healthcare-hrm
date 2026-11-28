# Specs

Technical specifications written by `spec-creator`: Data Model, UI flow and states, contract refinements, NFRs. Business requirements are owned in Notion and arrive as approved snapshots in `docs/product/`; a spec refines them technically and traces every criterion to approved IDs. New or changed business behavior goes to [change requests](../docs/product/change-requests.md), not into a spec.

- File name: `<YYYY-MM-DD>-<slug>.md`; Spec ID `SPEC-NN`; status `draft` → `approved` (owner only) → `implemented`.
- Cross-module and design specs live here; single-module specs go to the module's `specs/` folder once the module exists.
- Criteria use EARS (rules in `.claude/agents/spec-creator.md`) and are numbered `SPEC-NN-AC-n`; UI flows are checked with the [UX design review guide](guides/ux-design-review.md).

| Spec ID | File | Status | Covers |
| --- | --- | --- | --- |
