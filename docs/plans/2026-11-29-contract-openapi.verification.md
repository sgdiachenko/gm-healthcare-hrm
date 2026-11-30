# Verification: Slice 2 — Contract-first OpenAPI

Plan: `docs/plans/2026-11-29-contract-openapi.md` · Evidence: `docs/plans/2026-11-29-contract-openapi.evidence.md` · Verifier: `plan-verifier` · Round 1 of 2 · 2026-11-29 (Round 2 appended at the end)
Diff basis: working tree on `plan/contract-openapi` over `c74d9d4` (nothing committed). No commands were run by the verifier; check numbers (#n) refer to the evidence file.

**Verdict: partial.** The contract, mock, tests, ADR-0004, SPEC-01 rev 3.5 and the alignment docs meet the plan in `contract`/`static` mode. Steps S4 and S11 are `unmet` because their recorded done condition is missing (fresh-session load check, first CI run). S12 is `unmet`, as expected at this point. S10 is `partial` because no targeted-grep check is recorded. AC-022, OPT-AC-07 and every SPEC-01 criterion with `verify: api-live` stay `partial`; their owed checks are listed below. No row is `not verified` for a plan-to-baseline conflict.

## Evidence ranking used

`contract` (mock), meaning #14–#16 and #19, and `contract (spike)`, meaning #3–#9, establish OpenAPI validity, example validity, client generation and compile, and mock conformance. `static` (#1, #2, #10, #17, #20 and file reads) establishes document shape. None of these modes closes an `api-live` claim (session, CSRF, authorization, concealment, persistence, 500/503 mapping, Timefold).

## Matrix — approved and SPEC-01 rows

| ID | Verdict | Mode | Evidence | Owed / note |
| --- | --- | --- | --- | --- |
| AC-022 (contract part) | partial | contract (mock) | `contracts/mock/handlers.ts:53` sets the label on every scenario; `contracts/mock/handlers.ts:110` refuses a non-mock config; `test/mock.test.ts:43-45` tests the refusal (mode guard); `test/mock.test.ts:54` asserts `x-hrm-data-source: mock` on all 118 scenarios; `checkHeaders` (`test/support/checks.ts:97-109`) requires the header on every response, with a negative control at `test/contract.test.ts:23-27`; header declared optional, `const: mock` at `openapi.yaml:983-989`; #15, #16 | UI disclosure (manual-coverage frontend). Live API never sends `X-HRM-Data-Source` (api-live, slice 3 and per operation). |
| OPT-AC-07 (contract part) | partial | contract (mock) | OpenAPI validates: `run lint`, #15 and #16, with example rules `error` at `contracts/redocly.yaml:4-6`. Client generates and compiles under strict `tsc`: #15, with `contracts/tsconfig.json:7-11`. Generation is byte-identical: #7 (spike). Mock conforms: Ajv 2020 per scenario at `test/mock.test.ts:48-73`, #15 | Live conformance per operation (manual workflow, Timefold, implementing slices). First green `contract` CI run (slice 2, after an authorized push). JUnit/Timefold fixtures, Playwright, measured run (Timefold). |
| SPEC-01-AC-88 | met | contract | `checkOperationSet` (`checks.ts:112-123`) is checked against `OPERATIONS` (`test/support/expected.ts:4-20`). The test allows GET and POST only and exactly 15 operations; its negative control adds a PUT (`contract.test.ts:29-32`). No POST in `openapi.yaml` writes reference data (`:57`, `:135`, `:350`, `:576`, `:846`); #15 | — |
| SPEC-01-AC-211 | met | contract | `checkSchemas` (`checks.ts:148-158`) checks closed objects, no `null` and the forbidden names `fingerprint`, `affectedwindow`, `contextformversion`, `formversion`, `targetshift` and `snapshot`. Negative control at `contract.test.ts:38-42`; #15 | The regex `affectedwindow` does not catch other `*window*` names. No such field exists today (schemas `openapi.yaml:1032-1664` read). |
| SPEC-01-AC-213 | met | contract | `Problem` has no category member (`openapi.yaml:1624-1664`, `additionalProperties: false`). `checkProposalStale` rejects `categor*` (`checks.ts:163-164`), with a negative control at `contract.test.ts:43-47`. Spec note at `specs/2026-11-28-data-model.md:1057` | Branch not taken (owner decision D1). |
| SPEC-01-AC-403 | met | contract | `checkProposalStale` (`checks.ts:161-176`) rejects any UUID other than the request's `optimizationId` and any instant, excluding `traceId` and `instance`. Example at `openapi.yaml:2410-2417`; #15 | The check does not test for department names. The example `detail` has none (`:2415`). |
| SPEC-01-AC-361 | partial | contract (mock) | `CacheControl` is required with a `no-store` pattern (`openapi.yaml:957-963`). `checkHeaders` covers every response, including the pattern self-test at `checks.ts:105-107`. The mock asserts `no-store` at `mock.test.ts:55`; #15 | api-live (slice 3, manual workflow, Timefold). |
| SPEC-01-AC-363 | partial | contract (mock) | No `ETag` or `Last-Modified` declared (grep of `openapi.yaml`: only the description at `:958`). `checkHeaders` covers this with a negative control (`contract.test.ts:26`); `mock.test.ts:56-57` | api-live. |
| SPEC-01-AC-59 / -400 / -401 (contract shape) | partial | contract (mock) | Start 503 lists `OPTIMIZATION_CAPACITY_EXHAUSTED` and `SERVICE_TEMPORARILY_UNAVAILABLE` (`openapi.yaml:685-705`). "Persists no job" at `:582` and `:686`. `RetryAfter` is an integer ≥ 1 with example 10 (`:964-970`) and is referenced only at `:693`. `mock.test.ts:62-63` asserts `Retry-After` iff the capacity code | api-live (Timefold slice). AC-408 has no contract part. |
| SPEC-01-AC-174 / -175 / -404 (contract shape) | partial | contract (mock) | Result 409 `PROPOSAL_NOT_APPLICABLE` (`openapi.yaml:820-841`). "Same before and after retention cleanup" at `:776` | api-live (Timefold). |
| SPEC-01-AC-248 / -249 (contract shape) | partial | contract | All 400 descriptions require the field name and forbid the value (`openapi.yaml:220` and repeats). The seven `ValidationFailed*` examples name the field only (`:2240-2302`). Read by the verifier; no test asserts it | api-live (slice 3, manual workflow, Timefold). |
| SPEC-01-AC-251 / -405 (contract shape) | partial | contract | `confirmAssignment` description: other-department or unknown `employeeId` gets the same 404 (`openapi.yaml:356`). `NotFound` has one static body (`:1717-1732`). `checkProblemResponses` enforces one `detail` per code (`checks.ts:85-89`) | api-live (manual workflow). |
| SPEC-01-AC-267 (contract shape) | partial | contract | Login 401 has one code and one example (`openapi.yaml:83-98`). Description at `:63` | api-live (slice 3). |
| SPEC-01-AC-334 replaced by AC-386 / -387 (contract shape) | partial | contract | Login matrix `401`, `403`, `500`, `503` (`expected.ts:29`, `checkMatrix`). Description: temporary failure → 503, other failures → 500 (`openapi.yaml:63`) | api-live (slice 3). |
| SPEC-01-AC-383–AC-399, -402, -406, -407, -409 (contract shape) | partial | contract | Codes: `ProblemCode` enum (`openapi.yaml:1601-1623`) equals `PROBLEM_CODES` (`expected.ts:45-50`), checked by `checkEnums`. 500 example title `Internal Server Error` (`:2426-2433`, AC-394). `ServiceUnavailable` has no `Retry-After` (`:1749-1764`, AC-393). `ShiftType` enum (`:1141-1146`, AC-402). `ShiftVersion` pattern `^[1-9][0-9]{0,18}$` (`:1147-1150`, AC-406). `ProposalVersion` opaque string with no format (`:1444-1448`, AC-407 and AC-409) | api-live (slice 3, manual workflow, Timefold). AC-391: the closed `Problem` schema still allows `reasonCodes` on a 503. Only the examples check restricts it (`checks.ts:90`), so the schema alone does not encode it. |
| DM-15 (doc) | met | static | `openapi.yaml:356`, `:442` | — |
| DM-19 (doc) | met | static | `openapi.yaml:852` (apply description, next to `PROPOSAL_STALE`) | The 409 response description at `:908` does not repeat it. |
| DM-22 rev 3.5 (doc) | met | static | `specs/2026-11-28-data-model.md:6`, `:1631`. Contract `ServiceUnavailable` at `openapi.yaml:1750`; login at `:63` | — |
| OQ-7 closed | met | static | `specs/2026-11-28-data-model.md:1620-1642`; status line at `:3` | — |

## Matrix — decisions (D1 checked against the tests and the YAML)

| ID | Verdict | Mode | Evidence | Note |
| --- | --- | --- | --- | --- |
| D1 matrix | met | contract | `MATRIX` (`expected.ts:27-43`) equals the plan operation matrix row by row (verifier comparison). The 409 sets are 4, 1, 3 and 5. The start 503 has 2 codes. There is no 403 on GETs. `checkMatrix` (`checks.ts:126-137`) compares every status and code set, with a negative control at `contract.test.ts:33-37`; #15 | — |
| D1 codes / enums | met | contract | `PROBLEM_CODES` has 19 codes, equal to the D1 list. `ENUMS` (`expected.ts:52-61`) covers ShiftType, UserRole, FailureCode, job status, ReasonCode (9), feasibility and terminationReason. `checkEnums` compares the exact order, with a negative control at `contract.test.ts:48-52` | `JobRoleCode` is a pattern string with no enum (`openapi.yaml:1088-1091`), as D1 requires. |
| D1 problem shape | met | contract | `Problem` requires `type` (const `about:blank`), `title`, `status`, `detail`, `code` and `traceId`; `instance` is optional; the schema is closed (`openapi.yaml:1624-1664`). `reasonCodes` has `minItems: 1`. Every error response lists `x-hrm-problem-codes` and uses problem+json only (`checkProblemResponses`) | `reasonCodes` "only on CANDIDATE_INELIGIBLE" is enforced on examples only. See AC-391 above. |
| D1 formats | met | contract | uuid IDs, `date-time` instants and a `date` `weekStart` (`openapi.yaml:990-1031`, schemas). Integer minutes ≥ 0. No `null` (`checkSchemas`) | — |
| D1 headers | met | contract (mock) | Required `Location` with pattern `^/api/v1/` on confirm 200/201 (`openapi.yaml:380-387`, `:402-409`) and start 200/202 (`:606-613`, `:628-635`). None on `ASSIGNMENT_ID_REUSED` (409 at `:441-465` declares no `Location`). `Retry-After` only at `:693`. The mock asserts `Location` on 201/202 and on the replay 200 (`mock.test.ts:59-61`) | `Location` absence on 409 is not asserted by a test. The verifier confirmed it by reading the YAML. |
| D1 security per operation | partial | static | `getCsrfToken` is public `security: []` (`:42`). Login is CSRF only (`:64-66`). Session GETs: `:112-113`, `:166-167` and so on. confirm, start and apply require session + XSRF cookie + header (`:357-360`, `:583-586`, `:853-856`). Schemes at `:940-955` | Logout declares CSRF only (`openapi.yaml:142-144`), but plan line 55 says "mutating ops + logout = session cookie + XSRF cookie + `X-XSRF-TOKEN`". This conflicts within the plan with D1 "logout without session → 204". It is a plan↔contract discrepancy, not a baseline conflict. Route it to `security-reviewer` and the owner. No test covers security requirements. |
| D1 other | met | static | Bare arrays (`:178-181`, `:212-215`, `:265-268`). Candidate ordering at `:304`. Expired result → 409 at `:776` | — |
| D2 pins | met | static | `contracts/package.json:18-31` equals the D2 pins | `@types/node` 24.19.4 is added beyond D2 (#10). Listed under unplanned changes. |
| D3 | met | contract (mock) | See AC-022 | — |
| D4 | met | contract | `openapi.yaml:5` is 0.9.0. Version test at `contract.test.ts:65-67` | The 1.0.0 bump is S12. |
| D5 | met | static | `docs/adr/0004-contract-toolchain.md:40-41` | — |
| D6 | met | static | `contracts/.gitignore:2-3`; `orval.config.ts:9,20` | — |
| D7 | met | static | Top-level order at `openapi.yaml:3-939`. Paths run Access (`:35-158`), Workforce (`:159-242`), Scheduling (`:243-575`), Optimization (`:576-938`) | — |
| D8 | met | static | ADR-0001 status line `:3`; ADR-0002 status line `:3`; ADR-0003 `:26` | ADR-0003 `:4` was also edited (unplanned, logged). |
| D9 | met | static | `.github/workflows/contract.yml:3-34` covers paths, push to main, `contents: read`, Node 24, `@v7` as in harness-static. Harness-static paths at `.github/workflows/harness-static.yml:8` | The CI run is owed (S11). |
| D10 | met | contract | `checkSchemas`. Non-strict zod per #6 (spike) | — |
| D11 | met | static | Evidence log (doc-writer and spec-creator launches; no parallel implementers) | — |

## Matrix — plan steps

| Step | Verdict | Mode | Evidence | Gap |
| --- | --- | --- | --- | --- |
| S0 | met | static | Plan, brief, evidence and reports exist; #1 (branch base `c74d9d4`) | — |
| S1 | met | contract (spike) | #2–#9; G1 GO recorded at evidence line 39 | Spike artifacts are in another session's scratchpad (not read). |
| S2 | met | static | `specs/2026-11-28-data-model.md:3`, `:6`, `:288`, `:705-715`, `:721-736`, `:1057-1059`, `:1620-1654`; G2 logged | `:1660` still says "Struck in revision 3.5 (draft)" although rev 3.5 is approved (`:3`). |
| S3 | met | contract (mock), static | Scaffold files present. `.npmrc` at `contracts/.npmrc:1-3`. Scripts at `package.json:10-17`. #15 and #16 exit 0. The coverage test was shown failing once (#14) | Deviation logged: S3, S6, S7 and S8 were authored in one pass. |
| S4 | unmet | static | `contracts/AGENTS.md`, `contracts/INSIGHTS.md`, root `AGENTS.md:19` and the profile contract rows (`docs/sdd-profile.md:23`, `:39-40`, `:51`) exist. `eval:static` passes (#17, #20) | The fresh-session check that `contracts/AGENTS.md` loads is not recorded (evidence "Skipped or owed"). The `contracts/CLAUDE.md` fallback is also unverified by a recorded check. |
| S5 | met | static | `docs/adr/0004-contract-toolchain.md` (Proposed, pins, D3, D6, D10, Ajv, D5 criterion, alternatives, verification); `docs/adr/README.md:30`; `docs/architecture/overview.md:13` | `0004:82` says `ci` and the targeted run are "not yet a numbered evidence row". They now are #16 and #19. |
| S6 | met | contract (mock) | Field names match API design §3 (`openapi.yaml:1055-1346`). Night-shift candidate with multiple `reasonCodes` (`:1937-1941`). Monday-crossing shift with two `workloadByWeek` entries (`:1977-2019`). 400 examples name only the field (`:2240-2302`) | Example coherence: `OptimizationResultFeasible` proposes employee `a1…05` on shift `5e…01` (`:2148-2150`). `AssignmentReceiptEva` already confirmed that same pair at 09:15 (`:2025-2030`), before job `createdAt` 10:00 (`:2057`). Examples are synthetic, not evidence (API design §7), but the "one synthetic ID set" reads inconsistently. |
| S7 | met | contract (mock) | Matrix per D1 above. DM-15 at `:356` and `:442`. DM-19 at `:852`. Status examples for each state and each `failureCode` (`:2052-2132`). Results FEASIBLE, INFEASIBLE and no-change (`:2133-2227`). Chained `optimizationId`, `proposalVersion` and `assignmentIds` from start to apply (`:2048-2093`, `:2148-2153`, `:2231-2239`) | — |
| S8 | met | contract (mock) | 8 checks, each with a negative control (`contract.test.ts:12-63`). Mock header, `no-store`, no ETag and no Last-Modified per scenario (`mock.test.ts:48-73`); #15 | Not covered by a test: security requirements per operation, `Location` absence on 409, field-name-only 400 `detail`. All were checked here by reading. |
| S9 | met | static | ADR-0001 `:3`, ADR-0002 `:3`, ADR-0003 `:26` | ADR-0001 body `:6` still says `contracts/openapi.yaml` does not exist. This is intentionally left unchanged by D8 (logged). |
| S10 | partial | static | ac-map rows AC-018 (`docs/plans/ac-map.md:24`), AC-022 (`:28`) and OPT-AC-07 (`:35`). Glossary rows at `.claude/skills/ddd-conventions/references/glossary-and-contexts.md:29-30`, `:40`, `:42-44`. Skills at `spring-boot-best-practices/SKILL.md:15-18` and `spring-backend-architecture/SKILL.md:20`, `:34`. #17, #20 | The plan's targeted grep (Checks row "Links and IDs") has no evidence row. The residual `generator` assumption is at `.claude/skills/frontend-architecture/references/placement-matrix.md:7` (`api/generated/api/shifts.service.ts`, a service-class layout). Orval here emits one functions file (`contracts/orval.config.ts:9-12`). Fix it or record it as deferred to the web slice (D6). |
| S11 | unmet | static | The workflow file and paths meet D9. CI invariants `severity.md:28-32` hold: `contents: read`, no secrets, `@v7` majors, Node 24, `.gitignore` | First green GitHub run not recorded (owed after an authorized push). |
| S12 | unmet | — | — | `info.version` 1.0.0, rebase, `/pr-self-review` and re-stamp not done (expected open). |

## Unplanned changes (outside the plan's owned paths or named lines)

All are logged in the evidence file except where noted.
- `.claude/skills/spring-backend-architecture/references/layer-map.md:16`: S10 names only the two `SKILL.md` files (logged under S10).
- `specs/README.md:11`: S2 does not name it (logged under G2).
- `contracts/CLAUDE.md`: S4 made it conditional on a failed load check (logged deviation).
- `docs/adr/0003-async-optimization.md:4`: D8 names `:26` only (logged).
- `docs/architecture/overview.md:3`: S5 names `:13` (logged).
- `@types/node` 24.19.4 in `contracts/package.json:22`: a dependency outside the D2 list (#10, logged).
- Process: S3, S6, S7 and S8 were executed in one pass with a one-off generator script outside the repo (logged).

## Recorded checks missing or skipped

- Links and IDs (targeted grep, Checks table): no evidence row.
- Module instructions load (fresh session, manual): owed (S4).
- CI workflow first run: owed (S11).
- S12 re-run of all checks after the 1.0.0 bump: not yet due.

## Discrepancies: evidence and docs vs code

1. Evidence #15 gives a breakdown of 16 + 2 + 1 + 117. The contract has 118 documented response examples or empty responses, so 118 scenarios, plus the version test: 17 + 3 + 118 = 138. The stated total of 138 matches the code; the "117" and the missing version test in the breakdown do not.
2. Evidence "AC status" (lines 53-54) records AC-022 and OPT-AC-07 as `not verified` / `—`. `docs/plans/ac-map.md:28,35` already records `partial (contract part met)`, `contract (mock)`.
3. `docs/adr/0004-contract-toolchain.md:82`: "`ci` and the targeted run … not yet a numbered evidence row". These are now #16 and #19.
4. `specs/2026-11-28-data-model.md:1660`: "revision 3.5 (draft)" contradicts `:3` (approved).
5. Plan line 55 (logout = session + CSRF) and `openapi.yaml:142-144` (logout = CSRF only): see the D1 security row.
6. Root `AGENTS.md:6` still says "until `contracts/openapi.yaml` exists", but the file now exists.

## Owed checks (carry to ac-map / later slices)

| Row | Owed | Owner |
| --- | --- | --- |
| AC-022 | UI disclosure; live API never sends `X-HRM-Data-Source` | manual-coverage frontend; slice 3 and per operation |
| OPT-AC-07 | Live conformance per operation; first green `contract` CI run; JUnit/Timefold, Playwright, measured run | manual workflow, Timefold, implementing slices; slice 2 after push; Timefold |
| SPEC-01-AC-59, -174, -175, -248, -249, -251, -267, -361, -363, -383–-402, -404–-409 | api-live | slice 3 (login, security layer), manual workflow (writes), Timefold (optimization) |
| S4 | Fresh-session load of `contracts/AGENTS.md` (or the `contracts/CLAUDE.md` fallback) | owner, manual, before PR |
| S10 | Recorded targeted grep (Links and IDs) | slice 2 |
| S11 | First green run of `.github/workflows/contract.yml` | slice 2, after an authorized push |
| S12 | 1.0.0 bump, re-run of checks, rebase, `/pr-self-review` | slice 2 |

## Artifacts not read

- `docs/plans/2026-11-29-contract-openapi.reports.md`: not needed for the verdicts and not read.
- S1 spike folder `spike-ta/` (another session's scratchpad), `contracts/generated/`, `contracts/dist/` and `contracts/package-lock.json`. Evidence #2–#9 and #15–#16 stand in for them.
- No `git diff` was available, because the verifier runs no commands. Line-level scope of edits in ADR-0001/0002/0003, `overview.md` and `AGENTS.md` was checked against current content and the evidence log, not against a diff.

## Round 2 (2026-11-29)

Scope: only the rows the coordinator fixed. These are S10 and round-1 discrepancies 1–4 and 6, plus the S6 example note. New evidence: #21 (`run check` exit 0, 138/138, contract (mock)) and #22 (Links and IDs, exit 0, static). The rows kept open by design are not re-checked: D1 logout security, S4, S11 and S12.

**Verdict round 2: partial.** Every requested fix is in place. One residual example inconsistency remains under S6 (non-blocking; examples are not evidence). The slice stays `partial` only because of the rows kept open by design.

| Row | Round 1 | Round 2 | Mode | Evidence |
| --- | --- | --- | --- | --- |
| S10 | partial | met | static | Evidence #22 records the targeted Links-and-IDs check: 0 broken links, 142 cited IDs, 0 undefined. Its four struck IDs are cited in ADR-0003 only as "replaces the struck AC-…", which is historical. `.claude/skills/frontend-architecture/references/placement-matrix.md:7` now says orval output from `contracts/`, with consumption decided in the web slice (ADR-0004); example `api/generated/hrm-api.ts`. |
| Discrepancy 1 (evidence #15 split) | open | closed | — | `evidence.md:30` now reads 17 in `contract.test.ts` (8 checks with negative controls + version test), 3 in `mock.test.ts` and 118 per-scenario tests. That equals the verifier's count of 138. |
| Discrepancy 2 (evidence AC status) | open | closed | — | `evidence.md:56-57`: AC-022 and OPT-AC-07 are now `partial (contract part met)`, `contract (mock)`, citing #15/#21 and #3–#9/#15/#16/#21. This matches `ac-map.md:28,35`. |
| Discrepancy 3 (ADR-0004 `:82`) | open | closed | — | `docs/adr/0004-contract-toolchain.md:82` now cites #15 (`run check`), #16 (`ci`) and #19 (targeted run). |
| Discrepancy 4 (SPEC-01 `:1660`) | open | closed | — | `specs/2026-11-28-data-model.md:1660` now reads "Struck in revision 3.5: AC-214, 331, 332, 333, 334, 335, 336", without "(draft)". |
| Discrepancy 6 (root `AGENTS.md:6`) | open | closed | — | `AGENTS.md:6` now says `contracts/openapi.yaml` is the executable contract (see `contracts/AGENTS.md`) and uses API design §11 for rationale. |
| S6 example note | met, with note | met, with residual note | contract (mock) | The duplicate pair is gone. `openapi.yaml:2148-2153` proposes `a1…01` (Anna) on night shift `5e…01` and `a1…05` (Eva) on late shift `5e…03`. Eva's night (Mon 22:00 – Tue 06:00 Berlin) and late shift (Wed 14:00–22:00) do not overlap. #21 passes. **Residual:** the chain still assumes the state before Eva's 09:15 confirmation (`:2025-2030`). Shift `5e…01` stands at 2 of 3 in `ShiftsIcuWeek` (`:1838-1839`), so after Eva's confirmation it is full, yet the result adds Anna to it. Eva's `workloadChanges` start at 960 minutes (`:2162-2165`), which leaves out the 480-minute night. Option 1: date the receipt after `generatedAt`. Option 2: describe the manual and optimization examples as independent scenarios. This does not block the slice: API design §7 says examples are not test evidence, and #21 shows the schemas still validate. |

Rows still open after round 2 (unchanged, by design):
- **D1 security per operation (partial).** The logout scheme (`openapi.yaml:142-144`) conflicts with plan line 55. Routed to `security-reviewer` and the owner.
- **S4 (unmet).** The fresh-session load check is not recorded (owner, manual).
- **S11 (unmet).** The first green CI run is owed after an authorized push.
- **S12 (unmet).** The 1.0.0 bump, check re-run, rebase and `/pr-self-review` are still to do.
- **AC-022, OPT-AC-07 and the SPEC-01 criteria marked `verify: api-live` (partial).** Their owed checks are as in the table above, except that the S10 row in that table is now closed by #22.
