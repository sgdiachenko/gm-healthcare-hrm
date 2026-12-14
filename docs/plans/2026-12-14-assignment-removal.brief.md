# CR-006 assignment removal — Claude Code intake brief

Status: approved business baseline; technical spec, design, plan and implementation pending. Run `/hrm-delivery assignment-removal` from this repository. The owner prefers the feature work and Claude Design mockups in Claude Code.

## Approved inputs

- [Product baseline v0.2.4](../product/v0.2.4/README.md): FR-008, BR-013, AC-023–029; retain the other approved IDs.
- [CR-006](../product/change-requests.md), approved in Notion on 2026-12-14. CR-004 headcount editing is separate.
- [API design v0.2](../architecture/api-design-v0.2.md), especially section 11; [OpenAPI](../../contracts/openapi.yaml) is the executable contract.
- [AC map](ac-map.md), with AC-023–029 presently not started; [SDD profile](../sdd-profile.md) defines evidence modes and review routing.
- Existing [SPEC-01](../../specs/2026-11-28-data-model.md), [SPEC-04](../../specs/2026-12-03-shift-coverage-read.md) and [SPEC-05](../../specs/2026-12-07-assignment-confirmation.md) describe the current data model, Assigned tab and review window. Accepted ADR-0002 defines the lock order and replay model.

## Three Amigos and design sequence

1. Product owner, developer and QA review AC-023–029 together. Record unresolved behavior as decisions in CR-006 or the technical spec; do not change approved rows silently. QA names positive, negative, concurrency and lost-response checks with evidence modes.
2. Write one CR-006 technical spec in two UI passes per `/hrm-delivery`: behavior and states first, then Claude Design mockups for the Assigned-row action and removal review, then measurable design criteria. The owner approves the whole spec after the design is frozen.
3. Plan the contract, forward Flyway migration/ADR, server transaction and live tests, Angular UI and browser checks in small owned steps. Do not edit applied migrations. The existing immutable assignment and audit constraints must be reconciled with active-only uniqueness and overlap after removal.
4. Implement, run live PostgreSQL and browser evidence, then independent plan verification and domain, architecture and security reviews. Update `ac-map.md` with each AC verdict and actual evidence.

## Trace and migration gate

The HWM Confluence pages are staged copies. Cutover and source-of-truth change have not happened. Before CR-006 can be called synchronized or closed, each of AC-023–029 needs a checked link chain: Notion CR-006 decision → approved v0.2.4 row → technical spec → Claude Design frame → OpenAPI operation/example where applicable → code/test evidence → QA verdict in the AC map. Mark an absent link or an unrun live check explicitly. AC-028 may remain partial until Timefold exists; name that owed check rather than claiming it passed.

The broader Confluence migration and cutover require their separate decisions and reconciliation. They do not turn the staged pages into authority merely because a feature links to them.
