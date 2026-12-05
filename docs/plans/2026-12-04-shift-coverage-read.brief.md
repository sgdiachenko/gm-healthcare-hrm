# Brief: Shift coverage, read side (S18)

Branch `feat/shift-coverage` against `main`, PR #14. Single-agent implementation; agents here only verify and review. Read-only: do not run commands.

## Paths

| What | Path |
| --- | --- |
| Plan (scope, decisions, steps, traceability) | `docs/plans/2026-12-04-shift-coverage-read.md` |
| Evidence (checks by number, deviations, ledger) | `docs/plans/2026-12-04-shift-coverage-read.evidence.md` |
| SPEC-04 (about 850 lines) | `specs/2026-12-03-shift-coverage-read.md` |
| SPEC-01 (about 2000 lines; read revision 3.9 and 3.10 sections only) | `specs/2026-11-28-data-model.md`: "Time storage", "Cross-module operations and transaction propagation", "Scoped reads and authorization data", "Seed data", AC-478–AC-505 |
| SPEC-02 R1, R2; SPEC-03 R1–R3 | `specs/2026-11-30-authentication-sign-in.md`, `specs/2026-12-02-application-shell.md` ("Revision" sections) |
| Approved baseline | `docs/product/v0.2.3/`, `docs/product/v0.2.2/`; API design `docs/architecture/api-design-v0.2.md` section 11 first |
| ADRs of the slice | `docs/adr/0008-shift-coverage-read-side.md`, `0009-shell-and-sign-in-revisions.md` (both Proposed) |
| Acceptance map | `docs/plans/ac-map.md` |

## Changed files (read what your lane needs)

- Contract: `contracts/openapi.yaml`, `contracts/fixtures/icu-demo/*.ts`, `contracts/mock/{config,handlers,matches}.ts`, `contracts/test/**`. `contracts/examples/icu/**` is generated: review it through the generator.
- core-api main: `services/core-api/src/main/java/de/gmhealthcare/hrm/{access,scheduling,workforce,shared}/**`, `src/main/resources/application.yaml`, `db/seed/V005__synthetic_icu_demo_state.sql` (generated), `db/seed/V006__synthetic_cardiology_and_next_week.sql` (hand-written).
- core-api tests: `services/core-api/src/test/java/de/gmhealthcare/hrm/{coverage,persistence,scheduling,support,architecture}/**`, `src/test/resources/db/seed-violation-*`.
- Web: `apps/web/src/app/features/coverage/**` (map in `apps/web/AGENTS.md`), `shared/api/{coverage-api,read-failure,auth-session,auth-boundary-interceptor,return-target}.ts`, `shared/{time,layout,config,mode}/**`, `shell/**`, `features/auth/**`, `app.routes.ts`, `styles.css`, `mock/bootstrap.ts`, `environments/**`, `angular.json`, `Dockerfile`.
- Browser scripts and CI: `apps/web/scripts/**`, `.github/workflows/foundation.yml`.
- Docs and harness: the S17 commit `085fe89`.

## Notes for every agent

- Retired SPEC-04 numbers are listed under Scope in the plan; AC-38 and AC-161 are retired too.
- Mockup frames are private canvas assets. No images are supplied; the visual parity record is manual (evidence, "S16" sections), with owner decisions of 2026-12-05.
- Out of scope: assignment writes (SPEC-05), Timefold, FR-001 directory, CR-004.
- Known open note: SPEC-01 "Cross-module operations" says candidate facts join a `READ COMMITTED` GET; plan D4 (approved) runs coverage reads `REPEATABLE READ`.
