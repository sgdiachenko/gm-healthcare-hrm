# Specs

Technical specifications written by `spec-creator`: Data Model, UI flow and states, contract refinements, NFRs. Business requirements are owned in Notion and arrive as approved snapshots in `docs/product/`; a spec refines them technically and traces every criterion to approved IDs. New or changed business behavior goes to [change requests](../docs/product/change-requests.md), not into a spec.

- File name: `<YYYY-MM-DD>-<slug>.md`; Spec ID `SPEC-NN`; status `draft` → `approved` (owner only) → `implemented`.
- Cross-module and design specs live here; single-module specs go to the module's `specs/` folder once the module exists.
- Criteria use EARS (rules in `.claude/agents/spec-creator.md`) and are numbered `SPEC-NN-AC-n`; UI flows are checked with the [UX design review guide](guides/ux-design-review.md).

| Spec ID | File | Status | Covers |
| --- | --- | --- | --- |
| SPEC-01 | [Data Model](2026-11-28-data-model.md) | approved 2026-11-28; revisions 3.2–3.4 approved 2026-11-29; revision 3.5 approved 2026-11-29 (slice 2 gate G2); revision 3.6 (batches A and B) approved 2026-11-29 (slice 2 review round 1); revision 3.7 approved 2026-11-30 (slice 2 review round 2); revision 3.8 approved 2026-11-30 (slice 2 review round 3); revision 3.9 approved 2026-12-04 (CR-002, CR-003, demo seed V005); revision 3.11 approved 2026-12-09 (test bindings instead of the fault-injection seam, AC-506) | BR-001–012, OPT-BR-01/02, OPT-FR-01–03, AC-003, AC-004 (3.9), AC-007, AC-013–019, AC-021, OPT-AC-01/02/03/05/06 |
| SPEC-02 | [Authentication and sign-in UI flow](2026-11-30-authentication-sign-in.md) | approved 2026-11-30; Q3 username revision 2026-12-01; revision R1 approved 2026-12-03; revision R2 approved 2026-12-04; revision R4 (sign-in refusal message) approved 2026-12-10 | FR-002/007, BR-001/008, AC-001/018/022 (partial), OPT-AC-07 (partial) |
| SPEC-03 | [Application shell and navigation](2026-12-02-application-shell.md) | approved 2026-12-02; revision R1 approved 2026-12-03; revision R2 approved 2026-12-04 | FR-007, AC-001/018/022 (shell part) |
| SPEC-04 | [Shift coverage, read side](2026-12-03-shift-coverage-read.md) | approved 2026-12-04 (revision 7); its SPEC-01 dependency (seed growth, CR-003) is SPEC-01 revision 3.9, approved 2026-12-04 | FR-002/003/004/006/007, BR-001–011, AC-001 (selection), AC-002/003 (parts), AC-004–010, AC-018 (reads), AC-019/020/022 (these views), OPT-FR-01 (seed target) |
| SPEC-05 | [Manual confirmation of one assignment (shift coverage, write side)](2026-12-07-assignment-confirmation.md) | approved 2026-12-09 (pass 2 revision 1, presentation: the owner's answers to OQ-10–OQ-22 applied); design revision 2026-12-10 (candidate card, 32 px buttons, notifications) approved 2026-12-10 | FR-005, FR-006 (refresh), FR-007, BR-001/003–012, AC-011–AC-017, AC-018 (write), AC-020 (write states), AC-021, AC-022 (write flow) |
