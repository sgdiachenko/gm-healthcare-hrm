# Evidence: Shift coverage, read side

Plan: `docs/plans/2026-12-04-shift-coverage-read.md` · Phase: implement (W1 done: S1, S2; next: wave W2, steps S3–S8, in a new session)
Verify round: 0/2 · Review round: 0/3 · Extra instructions: single-agent, one wave per fresh session; commit and push each wave to PR #14 (owner, 2026-12-04)

## Environment

- Runtimes used: Node 24.15.0, npm (macOS, Darwin 27.2.0)

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `npm --prefix contracts test -- test/icu-demo.test.ts` | 0 | unit | Node 24.15.0 | S1: 18 tests, including negative controls for rest, limit, overfill and drift |
| 2 | `npm --prefix contracts ci` | 0 | static | Node 24.15.0 | |
| 3 | `npm --prefix contracts audit signatures` | 0 | static | Node 24.15.0 | no dependency change |
| 4 | `npm --prefix contracts run check` | 0 | contract (mock) | Node 24.15.0 | fixtures:check (15 files), lint, bundle, generate, typecheck, 380 tests |
| 5 | `npm --prefix apps/web run typecheck`, `run lint`, `run build`, `run build:mock` | 0 | static | Node 24.15.0 | `build` warns that `sign-in.css` is 1 kB over its 6 kB budget; no web source changed |
| 6 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24.15.0 | 62 tests |
| 7 | `npm --prefix evals run eval:static` | 0 | static | Node 24.15.0 | 98 tests |
| 8 | Hosted CI on PR #14 at `174c96c`: `contract`, `foundation`, `harness-static` | success | as each job | GitHub Actions | |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| V005 SQL emission from the generator (D2) | moved from S2 to S3: writing V005 now would break core-api's demo version count before the stepping test exists | S3 |
| core-api `verify`, database and browser checks | no backend, database or web source changed in W1 | S3–S6, S14, S15 |

## AC status

| AC | Verdict (met / partial / unmet / not verified) | Mode | Evidence (`path:line`, test, check #) |
| --- | --- | --- | --- |
| SPEC-04-AC-311 | met | contract | `contracts/test/icu-demo.test.ts` fixture and dataset tests; `checkFixture`; check 4 |
| SPEC-04-AC-312 | met | contract | `checkFixture` (96 employees, 24–36 places) and its negative control; check 4 |
| SPEC-01-AC-452 | met | contract | `checkExampleOrders`, assigned-employee order included; check 4 |

CC-1–CC-7 are in the contract (check 4). SPEC-01-AC-92 and the other seed criteria stay open until the Java rules and PostgreSQL prove them (S3, S4, S6); the generator's rules are not evidence for them.

## Contract version step

`info.version` 1.0.0 → **1.1.0**, class compatible (`api-contract-governance`): new required response members `ShiftSummary.assignedEmployees`, `WeeklyWorkload.weeklyPlannedLimitMinutes`, `EmployeeWorkload.weeklyPlannedLimitMinutes`, `CandidateResponse.minimumRestMinutes`; `Candidate.workloadByWeek` gains `maxItems: 1`; examples regenerated. CC-5 and CC-7 change the described behaviour of three reads to start-week membership and attribution (CR-003, owner-approved); no served implementation or web view relied on the old wording. Contract frozen after W1.

## Demo state decided in S1

96 ICU employees; 10 shifts, 245 places; pre-confirmation gaps of 1 on `…001`, `…005`, `…007` (243 after Anna on `…001`). `…002` replaces the examples-only `…009` on Tuesday (D3), so V005 deletes no V004 shift. Optimization examples keep Clara → `…005` and David → `…007`. Over-limit state: limit 2100; `…003` has one over-limit assigned employee, `…005` more than three. Seed versions: `…001` stays 3, the other week shifts show 2.

- 2026-12-04 SPEC-01 revision 3.9 approved by the owner.
- 2026-12-04 Plan approved by the owner (single-agent). A script check found all 318 in-force SPEC-04 criteria assigned in the plan's traceability table. No code written.
- 2026-12-04 W1 implemented (single-agent). Deviations: V005 emission moved to S3 (see Skipped or owed); `contracts/AGENTS.md` and `INSIGHTS.md` updated now instead of S17 because the next wave reads them; `.github/workflows/contract.yml` unchanged, as `npm test` includes the drift check.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
