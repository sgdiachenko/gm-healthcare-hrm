# Evidence: Slice 2 — Contract-first OpenAPI

Plan: `docs/plans/2026-11-29-contract-openapi.md` · Phase: close
Verify round: 1/2 · Review round: 3/3 · Extra instructions: none

## Environment

- Claude Code: CLI · OS: macOS (Darwin 27.2.0)
- Runtimes used: Node.js v24.15.0, npm 11.15.0

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `git merge-base --is-ancestor origin/main HEAD` | 0 | static | git | branch `plan/contract-openapi` at `c74d9d4` = `origin/main` (PRs #2, #3 merged); no rebase needed at start |
| 2 | S1 spike `npm install --ignore-scripts` (exact T-A pins, scratchpad `spike-ta/`) | 0 | static | Node 24.15.0 | 182 packages, no peer conflict (Angular 22.3.0 + TS 6.0.3); `npm ls --depth=0` exit 0, all pins resolved as declared. Install scripts: only `esbuild` 0.28.2 `postinstall`; not needed (platform binary `@esbuild/darwin-arm64` used) |
| 3 | S1 `REDOCLY_TELEMETRY=off npx redocly lint openapi.yaml` | 0 | contract (spike) | Redocly 2.84.0 | fragment: problem+json + code enum, form login, 201/200 + Location, 202/200 + Location, 204, closed schemas, named examples |
| 4 | S1 negative control: `redocly lint broken.yaml` (bad `reasonCodes` value, `expectedShiftVersion: '03'`) | 1 | contract (spike) | Redocly 2.84.0 | 2 errors from `no-invalid-media-type-examples` — expected failure |
| 5 | S1 negative control: `redocly lint broken-header.yaml` (Retry-After example `zero`) | 0 | contract (spike) | Redocly 2.84.0 | **Finding:** Redocly does not validate header examples → covered by the Ajv test (#9) |
| 6 | S1 `npx orval` (angular + zod; `baseUrl` from spec; zod `version: 4`, `generateEachHttpStatus`, `generateReusableSchemas`) | 0 | contract (spike) | orval 8.50.0 | form login via `URLSearchParams`; `observe: 'response'` overloads expose status and `Location`; paths prefixed `/api/v1`; per-status `Problem` zod; zod objects non-strict (D10 holds); no auth plumbing generated for apiKey schemes |
| 7 | S1 two generation runs, `shasum -a 256` over 15 files, `diff` | 0 | contract (spike) | orval 8.50.0 | byte-identical |
| 8 | S1 `npx tsc -p tsconfig.json` (strict, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `skipLibCheck: false`) | 0 | contract (spike) | TS 6.0.3, @angular/common 22.3.0 | generated client + zod compile |
| 9 | S1 `npx vitest run` (Ajv 2020 + ajv-formats over bundled components; header example; negative controls; MSW `setupServer`) | 0 | contract (spike) | vitest 5.1.2, msw 3.0.8, ajv 8.20.0 | 4/4. First run failed (exit 1, `ECONNREFUSED`): MSW in Node does not match a relative handler path; fixed with `*/api/v1/...` |

| 10 | `npm --prefix contracts install` (exact pins + `@types/node` 24.19.4 pinned; `.npmrc` `ignore-scripts=true`, `save-exact`, `engine-strict`) | 0 | static | Node 24.15.0, npm 11.15.0 | lockfile created; `@types/node` was only transitive (26.x via msw) → pinned to the Node 24 line |
| 11 | `npm --prefix contracts run lint` (first run) | 1 | contract | Redocly 2.84.0 | `operation-4xx-response` on `GET /auth/csrf` (public, no 4xx by design, plan D1 matrix) → one justified entry in `contracts/.redocly.lint-ignore.yaml` |
| 12 | `npm --prefix contracts run typecheck` (first run) | 2 | contract | TS 6.0.3 | `orval.config.ts` pulled orval's own types under `skipLibCheck: false`; `prettier` is not an orval 8 option → configs removed from the typecheck scope, option dropped |
| 13 | `npm --prefix contracts run typecheck` (after adding tests) | 2 | contract | msw 3.0.8 | `onUnhandledRequest` does not exist in MSW 3 (renamed `onUnhandledFrame`); in plain JS the old option is silently ignored, which explains the spike's bypass to the network (#9) |
| 14 | Negative control: `confirmAssignment` 409 `shiftFull` example removed, `npx vitest run` | 1 | contract (mock) | vitest 5.1.2 | 2 failures as expected: problem-response check and "every listed problem code has a scenario" (`confirmAssignment 409 SHIFT_FULL`); file restored (`cmp` equal), 138/138 again |
| 15 | `npm --prefix contracts run check` (lint → bundle → generate → typecheck → test) | 0 | contract (mock) | Node 24.15.0; Redocly 2.84.0; orval 8.50.0; TS 6.0.3; vitest 5.1.2; msw 3.0.8; ajv 8.20.0 | `openapi.yaml` 0.9.0, 15 operations, 2449 lines; lint valid (1 ignored); 138 tests = 17 in `contract.test.ts` (8 structural checks, each with a negative control: AC-88, AC-211, AC-213/AC-403, AC-361/363 contract part, AC-022 header, D1 matrix, D1 enums, examples incl. header examples; plus the version test) + 3 in `mock.test.ts` (2 coverage tests, 1 mode guard) + 118 per-scenario mock conformance tests (count corrected after verifier round 1) |

| 16 | `npm --prefix contracts ci` from the lockfile after deleting `generated/` and `dist/`, then `npm --prefix contracts run check` (CI job steps reproduced locally) | 0 / 0 | contract (mock) | Node 24.15.0 | 182 packages; lint valid; 138/138 |

| 17 | `npm --prefix evals ci` · `npm --prefix evals run typecheck` · `npm --prefix evals run eval:static` (after S4, S5, S9, S10) | 0 · 0 · 0 | static | Node 24.15.0 | 89/89; the module check accepts `contracts/` (AGENTS.md, INSIGHTS.md, root Modules line) |
| 18 | `npx --prefix contracts vitest run test/contract.test.ts` (from repo root) | 0 | contract | vitest 5.1.2 | 17/17, but vitest runs with the repo root as root and skips `contracts/vitest.config.ts` → targeted command changed to `npm --prefix contracts test -- <file>` |
| 19 | `npm --prefix contracts test -- test/contract.test.ts` | 0 | contract | vitest 5.1.2 | `RUN … /contracts`, 17/17; documented in `contracts/AGENTS.md:13`, profile contract row, ADR-0004 |
| 20 | `npm --prefix evals run eval:static` (after `contracts/CLAUDE.md` and doc fixes) | 0 | static | Node 24.15.0 | 89/89 |

| 21 | `npm --prefix contracts run check` after the verifier round 1 fixes (feasible-proposal example no longer re-proposes the confirmed Eva/night pair) | 0 | contract (mock) | Node 24.15.0 | lint valid; 138/138 |
| 22 | Links and IDs (targeted script over the 24 changed `.md` files: relative links resolve; every SPEC-01 ID cited in `contracts/openapi.yaml`, ADR-0003, ADR-0004, ac-map, `contracts/AGENTS.md` and `spring-boot-best-practices` is defined) | 0 | static | python3 | 0 broken links; 142 cited IDs, 0 undefined; 4 struck IDs cited only as "replaces the struck AC-…" in ADR-0003 (historical, slice 1) |

| 23 | `npm --prefix contracts run lint` after the round 1 contract changes (first run) | 1 | contract | Redocly 2.84.0 | 84 errors: Redocly evaluates `additionalProperties: false` + `if/then/else` with `properties` as unevaluated properties (valid under JSON Schema 2020-12) → Candidate conditional dropped (coupling checked by `checkFixture` instead); Problem conditional kept, 2 false-positive warnings in `.redocly.lint-ignore.yaml` |
| 24 | orval input switched to `dist/openapi.json`; SHA-256 over 15 generated files before/after, `diff` | 0 | contract | orval 8.50.0 | byte-identical (F38) |
| 25 | `npm --prefix contracts audit signatures` | 0 | static | npm 11.15.0 | 182 verified registry signatures, 71 verified attestations (F21) |
| 26 | `npm --prefix contracts run check` after review round 1 fixes | 0 | contract (mock) | Node 24.15.0 | `openapi.yaml` 2730 lines; lint valid (3 justified ignores); typecheck 0; 294 tests: 19 structural checks each with a negative control + version test (39), coverage incl. a negative control, mode guard, F1 key guard, mock sequences/network-error/origin/unhandled-route tests, Problem Ajv conditional with negative controls, generated-zod parse of every body (F28) with non-strict/enum/UUID controls, per-scenario mock conformance |
| 27 | Manual: reading `contracts/` files in this session loaded `contracts/CLAUDE.md` → `@AGENTS.md` (system reminder with both files) | — | manual | Claude Code CLI | S4 load check: the `contracts/CLAUDE.md` fallback works; nested `AGENTS.md` alone was not tested |

| 28 | `npm --prefix contracts test` after the round 2 check changes (first run) | 1 | contract | vitest 5.1.2 | 1 expected failure: fixture minutes changed with the full ICU week (dom N1); after updating `FIXTURE`, the broadened object detection (CR2-3) flagged `Problem/if` → `if/then/else/not` subschemas excluded as constraints, not shapes |
| 29 | `npm --prefix contracts run check` after review round 2 fixes | 0 | contract (mock) | Node 24.15.0 | lint valid (3 justified ignores); typecheck 0; 307 tests: 25 structural checks each with a negative control + version test, loopback-backed unhandled-request and origin tests (F23), per-path sequences and `resetMockSequences`, zod parse of every body, per-scenario conformance |

| 30 | `npm --prefix contracts run check` after review round 3 fixes; `npm --prefix evals run eval:static` | 0 · 0 | contract (mock) · static | Node 24.15.0 | contract 2877 lines, lint valid (3 justified ignores), typecheck 0, 317 tests (30 structural checks each with a negative control incl. the version check, AC-477 holder rule, origin guard); eval:static 89/89 |

| 31 | `npm --prefix contracts run check` after the 1.0.0 bump; `npm --prefix evals run eval:static` | 0 · 0 | contract (mock) · static | Node 24.15.0 | 317 tests; version check now accepts only 1.x; 89/89 |

**G1 verdict (2026-11-29): GO for T-A** — all 12 must-items pass (see #2–#9). Findings carried into `contracts/INSIGHTS.md` (S4): Redocly ignores header examples; orval needs `baseUrl.getBaseUrlFromSpecification` and the three zod overrides; MSW Node handlers need a host wildcard; `esbuild` postinstall can stay disabled.

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| First GitHub run of `.github/workflows/contract.yml` | needs an authorized push | slice 2, after push |
| Client-supplied UUIDs (`assignmentId`, `optimizationId`, path IDs) not pinned to RFC 9562: server rejection (400) or zod `guid()` — owner decision 2026-11-29 to defer | spec-creator batch B finding | slice 3 |
| `FAIL_COMMIT` option that also fails the following `rollback()` (so the probe reproduces a failed rollback hiding 08006) | owner decision 2026-11-30 | slice 3 |
| Live conformance of all 15 operations; live API never sends `X-HRM-Data-Source` | no `services/core-api` yet | slice 3 / manual workflow / Timefold slice |

## AC status

| AC | Verdict (met / partial / unmet / not verified) | Mode | Evidence (`path:line`, test, check #) |
| --- | --- | --- | --- |
| AC-022 (contract part) | partial (contract part met) | contract (mock) | #15, #21; `contracts/mock/config.ts`, `contracts/test/mock.test.ts` (label header, mode guard); UI disclosure owed |
| OPT-AC-07 (contract part) | partial (contract part met) | contract (mock) | #3–#9 (spike), #15, #16, #21; live conformance, CI run, JUnit/Timefold, Playwright, measured run owed |

## Log

- 2026-11-29 Phase 0: `brainstorm` (toolchain options; one resume after an API spend limit). Owner decisions: OQ-7 names (CANDIDATE_INELIGIBLE, 404 for unknown employee, no PROPOSAL_STALE category, expired result → 409 PROPOSAL_NOT_APPLICABLE, shiftType EARLY/LATE/NIGHT); toolchain T-A; mock header label; version 0.9.0 → 1.0.0 after review; Spring side deferred.
- 2026-11-29 Phase 1: `implementation-planner`. Owner answers: Q1 login non-temporary DB failure → static 500; single-agent; Amended-by notes on accepted ADRs; CI contract job now; 57P03 in the temporary set. Plan approved (owner, ExitPlanMode).
- 2026-11-29 S0: plan, brief, evidence and reports saved. S2 (`spec-creator`, SPEC-01 rev 3.5) launched alongside S1.
- 2026-11-29 S2 done: SPEC-01 rev 3.5 (AC-383–AC-407 new; AC-214, AC-331–AC-336 struck; new OQ-12). S1 done: G1 GO for T-A.
- 2026-11-29 Gate G2 (owner): rev 3.5 approved with all additions; OQ-12 closed with recommendations (a: whole-second budget enforced at startup, b: exact string equality). Main session added AC-408 and AC-409, marked the revision approved (`specs/2026-11-28-data-model.md:3,6`, `specs/README.md:11`) and replaced remaining OQ-12 pointers. Plan S8/scope updated: AC-214 → AC-403.
- 2026-11-29 S3, S6, S7, S8 done in one pass (deviation: the plan staged them; the contract was authored complete from plan D1 with a one-off generator script outside the repo, then checked as a whole). `contracts/openapi.yaml` is the source of truth from here on. Mock = thin MSW handlers derived from the bundled contract's named examples (`contracts/mock/`); scenarios selectable per operation; config refuses any `dataSource` other than `mock`.
- 2026-11-29 S11: `.github/workflows/contract.yml` (pull_request on `contracts/**` and the workflow file, push to main; `permissions: contents: read`; `actions/checkout@v7`, `actions/setup-node@v7` as in harness-static; Node 24; `REDOCLY_TELEMETRY=off`; `npm ci` → lint → bundle → generate → typecheck → test); `contracts/**` added to harness-static paths. Local reproduction: check #16.
- 2026-11-29 S10 (main session part): `spring-boot-best-practices/SKILL.md` items 1–4, `spring-backend-architecture/SKILL.md` (layer diagram, rule 4) and its `references/layer-map.md` no longer assume generated interfaces (deferred to slice 3, ADR-0004) and cite the decided codes; glossary rows Job role, User role, Failure code, Mock mode updated, Shift type and Problem code added; ac-map rows AC-018, AC-022, OPT-AC-07 updated.
- 2026-11-29 S4, S5, S9 done by `doc-writer` (report in `.reports.md`). Main-session follow-ups: targeted command fixed (#18, #19); stale lines fixed in `docs/architecture/overview.md:3`, `docs/sdd-profile.md` Stack versions intro, `docs/adr/0003-async-optimization.md:4`; `contracts/CLAUDE.md` fallback added (deviation: the plan made it conditional on a failed load check). Not edited by rule: bodies of Accepted ADR-0001 (`:6`, `:16`, `:28`, `:64`) and ADR-0002 (`:89–95`, `:151`, `:201`) still describe the pre-rev-3.5 state; their status lines carry the Amended-by notes (plan D8). Historical retro rows left unchanged.
- 2026-11-29 Phase 3 checks complete (#15–#20). Phase 4: `plan-verifier` round 1.
- 2026-11-29 Verify round 1 (`plan-verifier`, `.verification.md`): partial. Fixed in the main session: S10 grep row (#22) and `frontend-architecture/references/placement-matrix.md:7` (orval single file); evidence test split and AC status table; `docs/adr/0004-contract-toolchain.md:82`; `specs/2026-11-28-data-model.md:1660` "(draft)"; root `AGENTS.md:6` (the contract now exists); feasible-proposal example (#21). Open and routed: logout security (plan text says session + CSRF; contract declares CSRF only, consistent with D1 "logout without session → 204") → security-reviewer, then owner; S4 fresh-session check → owner (manual); S11 CI run and S12 → after review and authorization.
- 2026-11-29 Review round 1 triage (owner): fix all 17 WARNINGs; fix all list orders (displayName/name by Unicode code points, then ID by unsigned bytes; workload by employeeId); unknown JSON request members → 400 `VALIDATION_FAILED`; apply all SUGGESTIONs except F37 and F42 (web slice). Contract, mock, tests and CI fixed in the main session (#23–#26); contract examples regenerated from the approved BR fixture (Anna confirmed; Ben no ICU; David overlap; Eva rest; Felix 40-hour limit; Özlem added to make name order differ from ID order). SPEC-01 rev 3.6 batch A launched (`spec-creator`; interrupted once by an API spend limit and resumed). Plan Security line corrected (F13).
- 2026-11-29 SPEC-01 rev 3.6 batch A (AC-410–AC-446; struck AC-238, 241, 266, 269, 391, 394, 403, 407) and batch B (AC-447–AC-467, DM-27, OQ-13; struck AC-164, 399) written by `spec-creator` (draft). Main session retargeted contract, tests, plan and ADR-0003 to the replacement IDs; contract regenerated; `npm --prefix contracts run check` exit 0, 294 tests. `doc-writer` round 1 doc fixes done (ADR-0004, `contracts/AGENTS.md`, `contracts/INSIGHTS.md`); main session fixed the profile contract row and the mock comment.
- 2026-11-29 Owner: SPEC-01 rev 3.6 (batches A and B) approved; OQ-13 closed (AC-395 exception stays a note; AC-415 timing gap accepted residual); DM-27 list orders = technical contract decision, no change request; client-supplied UUID pinning deferred to slice 3. Main session marked the spec (`specs/2026-11-28-data-model.md:3,6`, OQ-13, DM-27) and `specs/README.md:11`. Review round 2 launched: each reviewer gets only its own F# and the fix files.
- 2026-11-30 Review round 2: /code-review (8), architecture (4 SUGGESTION), security (1 WARNING + SUGGESTIONs), domain (2 WARNING + SUGGESTIONs); ledger F59–F79. Owner: fix all incl. suggestions except F66 (action SHA pins, separate decision). Main session fixed contract, mock, tests, AGENTS.md (#28, #29: 307 tests). SPEC-01 rev 3.7 (`spec-creator`: AC-468–AC-476, AC-434 struck, OQ-14) approved by the owner 2026-11-30 with OQ-14 as an accepted residual; `FAIL_COMMIT` rollback option owed to slice 3. Review round 3 (final) launched for F59–F79.
- 2026-11-30 Review round 3 (final): architecture clean (N5 editorial fixed); security clean; domain R1 WARNING + R2; /code-review 10 nits. Owner: fix in the main session without a fourth round. SPEC-01 rev 3.8 (AC-477, OQ-14 text) written by the main session and approved by the owner; contract, mock and tests fixed (#30). Security doc nits fixed (`contracts/openapi.yaml:9`, SPEC-01 DM-10/17/22 status cells, `contracts/AGENTS.md` header rule). Review loop closed: no open CRITICAL or WARNING; F66 (action SHA pins) open as a separate owner decision.
- 2026-11-30 Phase 6: harness grep for changed decisions (OQ-7, struck IDs, generator, `instance`) — `spring-boot-best-practices` item 3 aligned (no `instance`, server-generated `traceId`); ac-map AC-018 updated for rev 3.5–3.8; plan status updated. `/pr-self-review`: verdict approve, 0 CRITICAL, 0 WARNING, 3 SUGGESTION (action SHA pins F66; 1.0.0 pending owner; verbatim links in `.reports.md`); checks contract ci/signatures/check, evals ci/typecheck/eval:static, docs links and IDs — all exit 0; `gate.sh check` PASS. Notion impact: status update after merge (API design §11 gate 3, contract version once approved).
- 2026-11-30 Owner approved the reviewed contract: `info.version` 1.0.0 (`contracts/openapi.yaml:5`, plan D4); `contracts/AGENTS.md` and the version check updated (#31). Harness cost changes in the same tree, to be committed separately (owner): six agents opus → sonnet, `/hrm-delivery` rules (review rounds only for CRITICAL/WARNING; anchors instead of whole documents), root `INSIGHTS.md` cost entry. Owner authorized two commits; push and PR need a separate authorization.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | fixed (SPEC-01 rev 3.6 approved / doc-writer) | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | /code-review | important | `contracts/mock/handlers.ts:115` | Unknown operationId key in `scenarios` silently ignored → default success served | fixed (main session, #26) | 1 |
| F2 | /code-review | nit | `contracts/mock/handlers.ts:75` | Non-numeric response keys (`default`, `4XX`) crash mock/checks; no check forbids them | fixed (main session, #26) | 1 |
| F3 | /code-review | nit | `contracts/test/support/checks.ts:151` | `checkSchemas` walks only components.schemas; inline path schemas escape closed/no-null/AC-211 | fixed (main session, #26) | 1 |
| F4 | /code-review | nit | `contracts/test/support/checks.ts:167` | `checkProposalStale` scans only components.examples, not inline examples | fixed (main session, #26) | 1 |
| F5 | /code-review | nit | `contracts/package.json:18` | No test parses scenario bodies with generated zod (dup of F28) | fixed (main session, #26) | 1 |
| F6 | /code-review | nit | `.github/workflows/contract.yml:8` | push trigger has no paths filter; required-check deadlock risk | fixed (main session, #26) | 1 |
| F7 | /code-review | nit | `contracts/mock/handlers.ts:120` | `*` host wildcard also applies in the browser worker | fixed (main session, #26) | 1 |
| F8 | /code-review | nit | `contracts/test/support/checks.ts:46` | `checkExamples` crashes when examples have no schema | fixed (main session, #26) | 1 |
| F9 | security | WARNING | `contracts/openapi.yaml:1649-1651` | `instance` free uri-reference, excluded from concealment/AC-403 scans → possible cross-scope URI leak | fixed (main session, #26) | 1 |
| F10 | security | WARNING | `contracts/openapi.yaml:1625-1664` | `Problem` allows `reasonCodes` on any code and does not require it on CANDIDATE_INELIGIBLE | fixed (main session, #26) | 1 |
| F11 | security | WARNING | `specs/2026-11-28-data-model.md:733 vs :1118` | Encoder/mapping exception at login → 500 vs 401 for unknown user: username oracle (AC-395 vs AC-265) | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F12 | security | WARNING | `specs/2026-11-28-data-model.md (no criterion)` | No criteria for session-ID rotation at login and invalidation at logout | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F13 | security | SUGGESTION | `docs/plans/2026-11-29-contract-openapi.md:55; openapi.yaml:142-159` | Plan Security line wrong for logout (contract right); logout 204 lacks optional Set-Cookie | fixed (main session, #26) | 1 |
| F14 | security | SUGGESTION | `openapi.yaml:36-159; SPEC-01 AC-269/270` | /auth/csrf, login, logout must never answer 401 (permitAll) — SPEC check order | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F15 | security | SUGGESTION | `openapi.yaml:1654-1657` | `traceId` pattern admits client-chosen values; pin server-generated 32-hex | fixed (main session, #26) | 1 |
| F16 | security | SUGGESTION | `openapi.yaml:443,669` | ID-reused 409 reveals 'ID taken' across scopes — record accepted residual | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F17 | security | SUGGESTION | `openapi.yaml:1667-1733` | State 401/403/404 send no Set-Cookie/WWW-Authenticate; test shared-$ref use | fixed (main session, #26) | 1 |
| F18 | security | SUGGESTION | `openapi.yaml:972-977` | SetCookieCsrf description lacks Secure on HTTPS | fixed (main session, #26) | 1 |
| F19 | security | SUGGESTION | `SPEC-01 (no CORS criterion)` | No assertion that the API answers no CORS preflight | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F20 | security | SUGGESTION | `openapi.yaml:1041-1049` | Login form outside LoginForm (NUL, length) → 401 before lookup | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F21 | security | SUGGESTION | `.github/workflows/contract.yml:23; contracts/.npmrc:5` | checkout persist-credentials; npm audit signatures | fixed (main session, #26) | 1 |
| F22 | security | SUGGESTION | `evidence.md:16` | fsevents also has an install script (inert under ignore-scripts) | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F23 | security | SUGGESTION | `contracts/test/mock.test.ts:15` | Confirm onUnhandledFrame and add a negative test for unhandled routes | fixed (main session, #26) | 1 |
| F24 | security | SUGGESTION | `openapi.yaml:1700` | Forbidden: ACCESS_DENIED checked before request validation (AC-245) | fixed (main session, #26) | 1 |
| F25 | architecture | WARNING | `openapi.yaml:1569-1581,1397` | Array orders of changes/remainingGaps/workloadChanges/assignmentIds (AC-187, DM-11) not documented | fixed (main session, #26) | 1 |
| F26 | architecture | WARNING | `openapi.yaml:166,198,250,305,530` | List orders: no comparator; orders beyond candidates not approved; workload order unverifiable; examples cannot detect ID sort | fixed (main session, #26) | 1 |
| F27 | architecture | WARNING | `openapi.yaml:1314,1396,1431,1587` | Runtime instants wrongly described minute-aligned (dup domain F46) | fixed (main session, #26) | 1 |
| F28 | architecture | WARNING | `contracts/test/mock.test.ts; ADR-0004:59` | No zod parse of examples; zod uuid stricter than Ajv; seed UUID rule unpinned | fixed (main session, #26) | 1 |
| F29 | architecture | WARNING | `generated zod enums; ADR-0004:35` | Closed zod enums make enum additions breaking for this client; ADR claims otherwise | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F30 | architecture | WARNING | `openapi.yaml request schemas; SPEC-01:1330` | Unknown request members: 400 or ignore undecided | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F31 | architecture | WARNING | `contracts/mock/handlers.ts:93-122; ADR-0004:36,74` | Mock stateless: polling default never terminal, no sequences/network-error; ADR Prism comparison wrong | fixed (main session, #26) | 1 |
| F32 | architecture | WARNING | `contracts/mock/handlers.ts:2-3,108; ADR-0004:26` | Browser setupWorker path claimed but unverified (.ts imports, git-ignored dist JSON) | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F33 | architecture | WARNING | `ADR-0004:40` | Deferred Spring criterion 'compiles' too weak | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F34 | architecture | SUGGESTION | `openapi.yaml:660-661` | Start 400 example says query parameter weekStart; it is a body field | fixed (main session, #26) | 1 |
| F35 | architecture | SUGGESTION | `openapi.yaml:1445-1449,1148-1151` | proposalVersion length bounds vs SPEC 'any non-UUID → 409'; AC-406/407 notes | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F36 | architecture | SUGGESTION | `contracts/test/support/checks.ts:150; mock.test.ts` | More checks: inline schemas, window names, 400 detail rule, no Location on 4xx, coverage negative controls | fixed (main session, #26) | 1 |
| F37 | architecture | SUGGESTION | `orval.config.ts` | Generate typed problem-codes map from x-hrm-problem-codes | deferred to web slice (owner, round 1) | 1 |
| F38 | architecture | SUGGESTION | `orval.config.ts:7,19` | orval should read dist/openapi.json (one parser) | fixed (main session, #26) | 1 |
| F39 | architecture | SUGGESTION | `openapi.yaml:1978-2020,1251` | Abbreviated candidates example; eligible↔reasonCodes prose only; maxItems 2 unbacked | fixed (main session, #26) | 1 |
| F40 | architecture | SUGGESTION | `contracts/.npmrc:4-5` | audit=false/fund=false undocumented | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F41 | architecture | SUGGESTION | `openapi.yaml:381-636` | Location header wording wrong on 202; use one component | fixed (main session, #26) | 1 |
| F42 | architecture | SUGGESTION | `openapi.yaml:305` | Full-shift display rule (staffingGap with version == shiftVersion) | deferred to web slice (owner, round 1) | 1 |
| F43 | domain | WARNING | `openapi.yaml:1876-1977,2021-2048` | ICU night candidates contradict the approved BR fixture (Ben/David/Eva/Felix); Eva confirm + optimization timeline breaks BR-003 | fixed (main session, #26) | 1 |
| F44 | domain | WARNING | `openapi.yaml:2140-2214 vs 1830-1875` | Result coverage 21/18 vs ShiftsIcuWeek 9/6 | fixed (main session, #26) | 1 |
| F45 | domain | WARNING | `openapi.yaml:2172-2228` | INFEASIBLE example with no changes and hard −1 is impossible; soft scores run backwards | fixed (main session, #26) | 1 |
| F46 | domain | WARNING | `openapi.yaml:1314,1396,1431,1587` | Same as F27 (examples violate own description) | fixed (main session, #26) | 1 |
| F47 | domain | WARNING | `specs/2026-11-28-data-model.md:591,605,721-736,562` | 503/500 classification by exception type wrong on default stack; framework loggers break AC-397/398 | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F48 | domain | WARNING | `specs/2026-11-28-data-model.md:1691,1695` | AC-408, AC-409 missing from Traceability | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F49 | domain | SUGGESTION | `openapi.yaml:2105-2113` | QUEUE_TIMEOUT example 60 s impossible with 120 s timeout | fixed (main session, #26) | 1 |
| F50 | domain | SUGGESTION | `specs/2026-11-28-data-model.md:587,591` | DM-18/DM-22 status still 'pending G2' | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F51 | domain | SUGGESTION | `specs AC-406/407/409` | Replay-path cases for oversize version and non-UUID/upper-case proposal version | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F52 | domain | SUGGESTION | `specs AC-391` | Closed-body rule should cover every 503 | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F53 | domain | SUGGESTION | `specs DM-22` | 57P02 not in the temporary set (owner) | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F54 | domain | SUGGESTION | `specs permit item 3; openapi.yaml:687` | Commit-unknown start: re-read and submit, or document | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F55 | domain | SUGGESTION | `openapi.yaml:777,853,583,687,909` | Text: result of applied proposal readable; cite AC-289/290; capacity retry guidance; per-code apply meanings | fixed (main session, #26) | 1 |
| F56 | domain | SUGGESTION | `openapi.yaml:1853,2016` | Shift version 4 with 2 assignments; David minutes; no DST example | fixed (main session, #26) | 1 |
| F57 | domain | SUGGESTION | `specs AC-399, AC-164` | Executor wording vs AC-357 | fixed (SPEC-01 rev 3.6 approved / doc-writer) | 1 |
| F58 | domain | SUGGESTION | `openapi.yaml:687-694; handlers.ts:58` | Retry-After-per-code rule only in prose; mock hard-codes it | fixed (main session, #26) | 1 |

### Review coverage (round 1)

| Reviewer | `contracts/openapi.yaml` ranges read in full | Assigned |
| --- | --- | --- |
| security-reviewer | 1–160, 352–471, 578–707, 935–994, 1034–1056, 1600–2451 | 1–34, 941–990, 1666–1765 |
| architecture-reviewer | 1–1816 (examples 1830–2310 sampled) | 35–939, 991–1665 |
| domain-transaction-reviewer | 351–470, 577–939, 1600–2450 | 1766–2450 |

Union of full reads: 1–2451 — no unread range of the contract. Every assigned range was read by its owner. GAPs reported by reviewers (outside the contract): apps/web and services/core-api do not exist; browser worker path untested; library behaviour behind F47 unverified (api-live, slice 3); parts of SPEC-01 outside each reviewer's focus.
| F59 | /code-review r2 | important | `contracts/mock/handlers.ts:143` | Sequence counter shared across paths and survives resetHandlers | fixed (#29: per-path positions, `resetMockSequences`) | 2 |
| F60 | /code-review r2 | important | `contracts/test/support/checks.ts:263` | Shared-component check accepted any $ref | fixed (#29: status → component map, negative control) | 2 |
| F61 | /code-review r2 | important | `contracts/test/support/checks.ts:153` | Object schemas without `type` escaped closed/AC-211 checks | fixed (#29) | 2 |
| F62 | /code-review r2 | nit | `contracts/mock/handlers.ts:96` | Duplicate scenario keys | fixed (#29: throws) | 2 |
| F63 | /code-review r2 | nit | `contracts/mock/handlers.ts:142` | `origin` with path or trailing slash | fixed (#29: normalized) | 2 |
| F64 | /code-review r2 | nit | `contracts/test/support/checks.ts:53` | Plural `examples` on headers/parameters unchecked | fixed (#29: forbidden, negative control) | 2 |
| F65 | /code-review r2 | nit | `contracts/test/support/checks.ts:131` | Matrix skipped missing entries | fixed (#29) | 2 |
| F66 | /code-review r2 | nit | `.github/workflows/contract.yml:26` | Actions pinned to major tags, not SHAs | open — owner decision 2026-11-30: not in this round; `severity.md:30` allows major tags; harness-static the same; separate decision | 2 |
| F67 | architecture r2 N1 | SUGGESTION | `docs/adr/0004-contract-toolchain.md:39,130`; `contracts/AGENTS.md:29` | UUID rule reported as pending | fixed (main session) | 2 |
| F68 | architecture r2 N2 | SUGGESTION | `contracts/openapi.yaml` GET 400s | Body wording on GETs | fixed (#29) | 2 |
| F69 | architecture r2 N3 | SUGGESTION | `contracts/mock/handlers.ts` | Sequence state (= F59) | fixed (#29) | 2 |
| F70 | architecture r2 N4 | SUGGESTION | `contracts/test/support/checks.ts:299` | List-order check hard-coded | fixed (#29: all 200 examples of the five list operations) | 2 |
| F71 | security r2 N1 | WARNING | SPEC-01 AC-434; `contracts/openapi.yaml` CsrfRejected/Forbidden | CSRF 403 may set XSRF-TOKEN cookie | fixed (#29 contract; SPEC-01 rev 3.7 AC-468–AC-470 approved) | 2 |
| F72 | security r2 | SUGGESTION | `contracts/openapi.yaml` login | Contract text for AC-415/AC-438/AC-442; login 204 cookies | fixed (#29) | 2 |
| F73 | security r2 | SUGGESTION | `contracts/test/mock.test.ts:88` | F23/F7 tests could pass without MSW | fixed (#29: loopback server) | 2 |
| F74 | security r2 | SUGGESTION | `contracts/test/support/checks.ts:171` | Leftover `instance` strip | fixed (#29) | 2 |
| F75 | domain r2 N1 | WARNING | `contracts/openapi.yaml` ShiftsIcuWeek/WorkloadIcuWeek | Shift list cannot carry the workload minutes | fixed (#29: full ICU week, Greta added as second confirmed staff, minutes check with negative control) | 2 |
| F76 | domain r2 N2 | SUGGESTION | `contracts/openapi.yaml` Infeasible/NoChange | Alternative results contradict the shared state | fixed (#29: own states in summaries; baseline check only for Feasible) | 2 |
| F77 | domain r2 N3 | WARNING | SPEC-01 lifecycle item 3, AC-459–AC-465 | Failed commit with non-temporary exception leaks the permit | fixed (SPEC-01 rev 3.7 AC-471–AC-476 approved) | 2 |
| F78 | domain r2 N4 | SUGGESTION | SPEC-01 :789, :1772 | OQ-13 text still open | fixed (SPEC-01 rev 3.7 approved) | 2 |
| F79 | domain r2 | SUGGESTION | `contracts/openapi.yaml` CandidatesDstNight | DST should decide one eligibility | fixed (#29: Greta at 1920 fails only because the night lasts 9 h) | 2 |
| F80 | domain r3 R1 | WARNING | `contracts/openapi.yaml` candidates; SPEC-01 | Projection double-counted the target shift for staff already holding it | fixed (owner: main session, no 4th round): SPEC-01 rev 3.8 AC-477; contract description and examples; `checkFixture` holder rule with negative control (#30) | 3 |
| F81 | domain r3 R2 | SUGGESTION | SPEC-01 OQ-14 | Closed OQ-14 still said a criterion waits for the owner | fixed (rev 3.8) | 3 |
| F82 | /code-review r3 | nit | `contracts/mock/handlers.ts:146` | Origin without scheme matched nothing | fixed (#30: throws; test) | 3 |
| F83 | /code-review r3 | nit | `contracts/mock/handlers.ts:48` | Sequence state kept every handler set alive | fixed (#30: WeakRef registry; no test — garbage collection is not deterministic) | 3 |
| F84 | /code-review r3 | nit | `contracts/mock/handlers.ts:102` | Example without inline value served an empty JSON body | fixed (#30: throws at setup; no test — needs a broken bundle in the module scope; covered by `checkExamples`) | 3 |
| F85 | /code-review r3 | nit | `contracts/test/support/checks.ts:214` | null via `const`/`enum` not rejected in both checks | fixed (#30; negative control) | 3 |
| F86 | /code-review r3 | nit | `contracts/test/support/checks.ts:264` | Location not required on POST replay 200s | fixed (#30; negative control) | 3 |
| F87 | /code-review r3 | nit | `contracts/test/support/checks.ts:59` | Path-item and inline parameter examples unchecked | fixed (#30; negative control) | 3 |
| F88 | /code-review r3 | nit | `contracts/test/support/checks.ts:319` | `startsAt` compared as strings | fixed (#30: `Date.parse`) | 3 |
| F89 | /code-review r3 | nit | `contracts/test/mock.test.ts:161` | Optional-header assertion hard-coded | fixed (#30: from `x-hrm-problem-headers`, cookies excluded; AGENTS.md corrected) | 3 |
| F90 | /code-review r3 | nit | `contracts/test/contract.test.ts:78` | Version check had no negative control | fixed (#30) | 3 |
| F91 | /code-review r3 | nit | `contracts/test/support/checks.ts:338` | Weak 'no employees' guard | fixed (#30: non-empty and unique names) | 3 |
| F92 | architecture r3 N5 | SUGGESTION | `docs/adr/0004-contract-toolchain.md:41,45` | ADR decision 4 behind the mock code | fixed (main session) | 3 |
