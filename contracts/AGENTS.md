# contracts — AGENTS.md

The HRM API contract: `openapi.yaml` (OpenAPI 3.1, 15 operations under `/api/v1`, `info.version` 1.1.1; 1.0.0 owner-approved 2026-11-30) is the single source for the generated Angular client and zod schemas, the labelled mock and the contract tests ([ADR-0001](../docs/adr/0001-contract-first-delivery.md), [ADR-0004](../docs/adr/0004-contract-toolchain.md)). Consumers: `apps/web/` and `services/core-api/`.

## Stack
- Node `>=24.15.0 <25` (`engines`, `engine-strict`). Exact devDependency pins in `package.json`: `@redocly/cli` 2.84.0, `orval` 8.50.0, `zod` 4.6.7, `msw` 3.0.8, `ajv` 8.20.0, `ajv-formats` 3.0.1, `vitest` 5.1.2, `typescript` 6.0.3, `@angular/core` and `@angular/common` 22.3.0 (client compile check only), `rxjs` 7.8.2, `@types/node` 24.19.4.
- `.npmrc`: `save-exact`, `ignore-scripts`, `engine-strict`; `audit=false` and `fund=false` silence install-time notices only. CI verifies registry signatures with `npm audit signatures`.

## Commands (verified on Node 24.15.0)
- install: `npm --prefix contracts ci` · signatures: `npm --prefix contracts audit signatures`
- everything in order: `npm --prefix contracts run check` (fixtures:check → lint → bundle → generate → typecheck → test)
- generated ICU examples: `npm --prefix contracts run fixtures` (writes `examples/icu/` and `../services/core-api/src/main/resources/db/seed/V005__synthetic_icu_demo_state.sql` from `fixtures/icu-demo/`) · drift check: `npm --prefix contracts run fixtures:check` (also a test in `test/icu-demo.test.ts`)
- lint and examples: `npm --prefix contracts run lint` · bundle: `npm --prefix contracts run bundle` (→ `dist/openapi.json`) · generate: `npm --prefix contracts run generate` (orval reads `dist/openapi.json`, so bundle first; → `generated/client/`, `generated/zod/`) · typecheck: `npm --prefix contracts run typecheck` (strict `tsc`) · test: `npm --prefix contracts test`
- targeted: `npm --prefix contracts test -- <file>` (path relative to `contracts/`), only after `run bundle`; `test/mock.test.ts` also needs `run generate` (it imports the generated zod schemas).
- runtime needed: none (no server, database or browser).

## Map
- `openapi.yaml` — the contract; fixed top-level order info → servers → tags → security → paths → components.
- `redocly.yaml`, `.redocly.lint-ignore.yaml` — lint rules (example rules `error`); three justified ignores (`GET /auth/csrf` has no 4xx; two `Problem` conditional false positives).
- `orval.config.ts` — Angular HttpClient client and zod targets, both from `dist/openapi.json`.
- `mock/config.ts`, `mock/handlers.ts`, `mock/matches.ts` — MSW handlers built from the bundled contract's named examples; `matches.ts` says which example answers which department, week and shift.
- `fixtures/icu-demo/` — the declared synthetic ICU state (`dataset.ts`), the generator's own rules and validator (`rules.ts`), example builder and generator; `examples/icu/` is its committed output, referenced from `openapi.yaml`.
- `test/contract.test.ts` — structural checks; `test/mock.test.ts` — scenario coverage, mock behaviour, Problem conditional (Ajv), zod parse of every body, per-scenario mock conformance (Ajv 2020); `test/support/` — check functions and the expected matrix and enums.
- `generated/`, `dist/`, `node_modules/` — git-ignored output.

## Conventions (non-default only)
- Contract first: change `openapi.yaml` first and classify each change with `api-contract-governance` (class and version step); client, mock and tests follow. — source: ADR-0001 decision 2
- `info.version` is 1.1.2 (1.0.0 owner-approved 2026-11-30; 1.1.0 adds the shift coverage read fields and CR-003 wording; 1.1.1 adds named examples only, for the reads after a confirmation and the 409 follow-ups: editorial, patch step, SPEC-05 plan D7; 1.1.2 states in `ShiftVersion` that one committed assignment raises the version by 1: editorial, patch step); every change takes the governance version step (`test/contract.test.ts` accepts only 1.x). — source: slice 2 plan D4
- Object schemas are closed (`additionalProperties: false`); optional fields are omitted, never `null`. Generated zod objects stay non-strict (extra properties pass). Generated zod enums are closed: adding a value to `ProblemCode`, `ReasonCode`, `FailureCode` or any enum is breaking for this client (coordinated regeneration and a version step). — source: plan D1, D10; ADR-0004 decision 3
- zod enforces no `if/then/else`: the `Problem` coupling (`reasonCodes` only on `CANDIDATE_INELIGIBLE`) is checked by Ajv in `test/mock.test.ts`. Avoid conditionals with `properties` on closed schemas (Redocly fails valid examples, see `INSIGHTS.md`); check such couplings in tests. — source: ADR-0004 decisions 3 and 5
- Every example and seed ID must be a valid RFC 9562 UUID: zod `uuid()` checks version and variant bits, Ajv does not. — source: ADR-0004 decision 3; SPEC-01 Conventions "Fixed UUIDs" (AC-453, AC-454)
- Optional headers per problem code go in the response's `x-hrm-problem-headers` (code → header names; today `Retry-After` for `OPTIMIZATION_CAPACITY_EXHAUSTED` and `Set-Cookie` for `CSRF_INVALID`); the mock sends them, except cookies, which it does not simulate, and the tests check them. — source: F58, ADR-0004 decision 4
- Mock: every response carries `X-HRM-Data-Source: mock`; `createHandlers` throws unless `dataSource` is `'mock'`, and on an unknown operation ID or scenario key. Bodies and headers come only from named contract examples, so every documented response and problem code needs a named example or the coverage tests fail. Scenarios are `<status>:<exampleName>`, a sequence per operation (last entry repeats; one position per request path; call `resetMockSequences()` in `afterEach` when handlers are reused) or `network-error` (lost response). `never-answers` is a scenario whose request stays pending until the client aborts it (CC-2; `network-error` rejects at once). Default status polling: queued → running → completed. Pass `origin` outside Node tests (normalized to its origin). Scenario keys must be unique per status; headers and parameters use `example`, not `examples`. The reads listed in `mock/matches.ts` are matched by department, week and shift; a request without an entry gets a 404 `RESOURCE_NOT_FOUND` marked `X-HRM-Mock-Miss` (mock only), and a configured scenario wins over matching. `exampleSet: 'overLimit'` selects the lowered-limit state. One stateful rule (CC-1, SPEC-05-AC-70): after the mock answers `confirmAssignment` with 200/201, or with 409 `SHIFT_FULL`, `SHIFT_VERSION_CONFLICT` or `CANDIDATE_INELIGIBLE`, the three matched reads of the default set for the ICU week 2026-11-30 and the fixture night shift serve the state that follows (`afterWrite` in `matches.ts`; examples `…AfterConfirmation`, `…ShiftFull`, `…ShiftChanged`, `…CandidateIneligible`); any other answer, a lost or unanswered request and the request body change nothing, and a configured read scenario wins. Call `resetMockState()` between tests and browser scripts (`resetMockSequences()` alone keeps the state). A 200/201 of `confirmAssignment` carries the command's `assignmentId`, `shiftId` and `employeeId` in the example receipt, and `getAssignment` does the same for a command confirmed since the last reset; without that a client must treat the receipt as another command's (SPEC-05-AC-44). Otherwise stateless: path parameters and bodies do not change the answer. The browser build starts it with `setupWorker` (`apps/web/src/mock/`), covered by the browser-mock scripts. — source: AC-022, plan D3, ADR-0004 decision 4, ADR-0008
- Mock evidence is `contract` mode and never proves security, authorization, concurrency, persistence or Timefold behavior; those need `api-live`. — source: [SDD profile](../docs/sdd-profile.md), Evidence modes
- Every structural check runs on the contract (expects no violations) and on a deliberately broken copy (negative control, expects violations); a new check comes with its negative control. — source: plan S8
- Generated output is git-ignored; the web slice decides how `apps/web/` consumes it and whether to commit it. — source: plan D6, ADR-0004

## Do not touch
- `generated/`, `dist/` — rebuilt by `run generate` and `run bundle`; edits are lost.
- `examples/icu/` and the V005 seed file — rebuilt by `run fixtures`; edit `fixtures/icu-demo/` instead. Once V005 has run on a database, a dataset change that alters it needs a new migration (Flyway checksum).
- Approved error codes and identity names (`SHIFT_VERSION_CONFLICT`, `ASSIGNMENT_ID_REUSED`, `PROPOSAL_STALE`, `assignmentId`, `optimizationId`, `expectedShiftVersion`, `expectedProposalVersion`) — ADR-0001 decision 2; SPEC-01 OQ-7 (closed in revision 3.5).
- `.npmrc` `ignore-scripts=true` — the only install scripts (`esbuild`, `fsevents`) are not needed (see `INSIGHTS.md`).

## Read when…
- Changing the contract: `api-contract-governance`; domain names and codes: `ddd-conventions`; security schemes, CSRF, problem bodies: `security`.
- Writing tests or using the mock from Angular tests: `angular-testing`.
- Before changing this module: `INSIGHTS.md` here; record new findings with `/engineering-insights`.
- Technical specs: root `specs/` (SPEC-01 Data Model, response mapping and OQ-7).
