# Evidence: Manual confirmation of one assignment (SPEC-05)

Plan: `docs/plans/2026-12-09-assignment-confirmation.md` · Phase: implement (W1 done)
Verify round: 0/2 · Review round: 0/3 · Extra instructions: `--from implement`

## Environment

- Claude Code (Sonnet 5.5) · macOS (Darwin 27.2.0)
- Runtimes used in W1: Node 24.15.0 (contracts), Angular dev toolchain of `apps/web` (build only); no JDK, PostgreSQL or browser yet.

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `npm --prefix contracts run check` (fixtures:check → lint → bundle → generate → typecheck → test) | 0 | contract | Node 24.15.0 | 3 test files, 411 tests. Before the change: 400 of 401 passed after adding examples, the failing one was the count of candidate examples (7 → 11), fixed in `test/icu-demo.test.ts`. 2 earlier typecheck errors (`ScenarioKey` lacked `never-answers`) fixed |
| 2 | `npm --prefix contracts audit signatures` | 0 | static | Node 24.15.0 | |
| 3 | `node scripts/check-uuids.mjs` (in `services/core-api/`) | 0 | static | Node 24.15.0 | 1687 UUID literals, negative control passed |
| 4 | `npm --prefix apps/web run build` | 0 | static | Node 24.15.0 | one warning, pre-existing: `sign-in.css` over budget by 918 bytes |
| 5 | `npm --prefix apps/web run build:mock` | 0 | static | Node 24.15.0 | |
| 6 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24.15.0 | 26 files, 291 tests (stateless-mock assumptions of older tests hold) |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| `docker compose config --quiet` | no compose file change in W1 | n/a |
| `npm --prefix evals ...` | runs in S15 (harness docs sweep) | this slice, S15 |

## AC status

| AC | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-05-AC-45, AC-65, AC-152 (decision record) | met | static | `docs/adr/0011-post-write-cache-update.md` (Proposed), ADR-0008 note, `docs/adr/README.md` |
| SPEC-05-AC-70 | met | contract | check #1: named examples for every `confirmAssignment` and `getAssignment` response already existed (matrix in `test/support/expected.ts`, coverage tests); new: `test/mock.test.ts` "CC-1" (stateful rule, 3 follow-ups, no-decision cases, reset, negative control) and "CC-2" |
| SPEC-01 revision 3.11 (D12) | met (owner approved the texts 2026-12-09) | static | `specs/2026-11-28-data-model.md` header, "Fault-injection by test binding", NFR-4, AC-109 struck, AC-506; ADR-0002 section 12 |

## Contract governance report (S2)

| Operation / area | Change | Class | Consumer impact |
| --- | --- | --- | --- |
| `GET /departments/{departmentId}/shifts` 200 | 3 named examples (`icuWeekShiftFull`, `icuWeekShiftChanged`, `icuWeekCandidateIneligible`) | editorial | none; generated client unchanged except version comment |
| `GET /departments/{departmentId}/workload` 200 | 3 named examples, same names | editorial | none |
| `GET /shifts/{shiftId}/candidates` 200 | 4 named examples (`icuNightAfterConfirmation`, `icuNightShiftFull`, `icuNightShiftChanged`, `icuNightCandidateIneligible`) | editorial | none |
| `confirmAssignment`, `getAssignment` | none: all documented responses and codes already have named examples | none | none |
| mock | write-outcome state, `resetMockState()`, `never-answers` | internal (mock only) | `apps/web/src/mock` and browser scripts must call the reset between runs (S12) |

`info.version` 1.1.0 → 1.1.1 (patch, editorial examples; no schema, path, status or code change). Verdict: step matches. Examples are synthetic and carry no other-department data.

## Log

- 2026-12-09 W1 start: S1 drafts, owner approved ADR-0002 section 12 and SPEC-01 revision 3.11 in chat.
- 2026-12-09 S2: examples generated from `fixtures/icu-demo/examples.ts` (`followUpShifts`); in the candidate-ineligible state the Monday early shift (full 28/28) gets required headcount 29 so the generated state keeps every hard rule on that shift; the night shift is unchanged (version 3, Anna REST_VIOLATION). In the shift-changed state the night shift requires 4 (version 4, 2/4).
- 2026-12-09 Plan reference updated: SPEC-01-AC-109 is struck and replaced by AC-506 (revision 3.11); S3 greps for AC-506.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
