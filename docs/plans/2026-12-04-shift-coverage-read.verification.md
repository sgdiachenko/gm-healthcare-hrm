# Verification: Shift coverage, read side

Plan: `docs/plans/2026-12-04-shift-coverage-read.md` · Evidence: `docs/plans/2026-12-04-shift-coverage-read.evidence.md` · Round 2 of 2 · 2026-12-05
Code state judged: round 1 at `085fe89` (runs #83–#85). Round 2 re-checked only SPEC-04-AC-122, AC-171, NFR-4, SPEC-01-AC-390, SPEC-02-AC-27, AC-40, AC-42, AC-45, SPEC-03-AC-60, AC-69 and S16 on the commit after `085fe89` (runs #86–#91). All other rows keep their round 1 judgement. No command was run by the verifier.

## Verdict

PARTIAL. Round 2 closes SPEC-04-AC-122, AC-171, SPEC-02-AC-27, AC-40, AC-42, AC-45 and SPEC-03-AC-60, AC-69. SPEC-04 NFR-4 and SPEC-01-AC-390 stay partial. S16 stays unmet without owner acceptance; S18 is in progress. No plan-to-baseline conflict was found.

| Open row | Verdict | Owed |
| --- | --- | --- |
| S16 | unmet | owner acceptance of SPEC-04-AC-247, NFR-6, SPEC-03-AC-63, AC-37, including the tiles captured but not viewed |
| S18 | unmet | not re-checked in round 2; in progress (reviews running), self-review, hosted CI for the new commit, ac-map, Notion impact at close |
| SPEC-04-AC-247, NFR-6, SPEC-03-AC-63, SPEC-03-AC-37 | not verified | No mockup or running-app images supplied; no recorded owner acceptance of these four IDs |
| SPEC-04 NFR-4 | partial | browser-mock: operate the department select and the week buttons by keyboard (they are only focused) |
| SPEC-01-AC-390 | partial | api-live: the criterion's temporary-failure test set (connection-acquisition timeout and the listed SQLSTATEs) at its probe points, or an owner or spec decision that representative faults suffice. The POST case owed in round 1 is closed |
| SPEC-04-AC-321 (and the NFR-9 measurement) | partial (non-blocking) | measurement on the compose stack, or owner acceptance of the Testcontainers figure |

## Plan steps

| Step | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| S1 | met | unit | `contracts/test/icu-demo.test.ts:23-121` (96 employees, 10 shifts over 7 days, hard rules and negative controls, availability, Clara, Eva, post-confirmation gaps); checks #1, #84 |
| S2 | met | contract | `contracts/test/contract.test.ts:48-86`, `contracts/test/mock.test.ts:124-171` (miss, over-limit switch), `icu-demo.test.ts:96-121`; `contracts/package.json:16-18`; `contracts/openapi.yaml:5` (1.1.0); checks #4, #19, #84 |
| S3 | met | api-live, static | `SeedSteppingTest.java:48-163`; checks #11, #83 |
| S4 | met | unit, api-live | `EligibilityRulesTest.java:74-218`, `ArchitectureTest.java:20-58`, `SchedulingPolicyStartupTest.java:21-29`, `SeedRulesTest.java:46-88`; check #83 |
| S5 | met | api-live | `CoverageReadTest.java:96-354`; `ReadVolumeTest.java:89-92`; `.github/workflows/foundation.yml:49`; no new file under `db/migration/`; failing run #13; check #83. One covered ID is partial (SPEC-01-AC-390) |
| S6 | met | api-live | `SeedExampleEquivalenceTest.java:39-53`, `PreConfirmationFixtureTest.java:36-39`, `ReadVolumeTest.java:89-110`; check #83 |
| S7 | met | unit | `return-target.spec.ts:14-39`, `auth-boundary-interceptor.spec.ts:36-53`, `shell.spec.ts:219`, `styles.spec.ts:18-36`; no advisory text under `apps/web/src`; failing runs #17; checks #84, #85 |
| S8 | met | unit | `coverage-controller.spec.ts:52-179`, `coverage-api.spec.ts`, `berlin.spec.ts`; checks #84, #87 |
| S9 | met | unit | `coverage-page.spec.ts:24-202`, `view-logic.spec.ts:19-26` (week 53, two years) |
| S10 | met | unit | `grid-nav.spec.ts:10-26`, `view-logic.spec.ts:67-99`, `calendar-panel.spec.ts:15-233`, `presentation-models.spec.ts:75-81` |
| S11 | met | unit | `shift-details.spec.ts:84` (no "overtime"), `:133-217`, `:249`; `calendar-panel.spec.ts:158` (focus) |
| S12 | met | unit | `view-logic.spec.ts:162-178`, `shift-details.spec.ts:304-317`, `team-hours.spec.ts:92-180` |
| S13 | met | unit | `phone-overview.spec.ts:29-30` (no candidates or directory request), `:16-132` |
| S14 | met | browser-mock | `apps/web/scripts/coverage/{acceptance.mjs:994,mock.mjs:118,shell.mjs:105,volume.mjs:130}` fail on a criterion without a named assertion; `foundation.yml:85-99`; check #85. The axe audit excludes `scrollable-region-focusable` for the calendar name list (`acceptance.mjs:909-911`, SPEC-04-AC-175/-366) |
| S15 | met | browser-live, api-live | `coverage/live.mjs:61-189`; checks #58, #85, #91. The V004 to V005 upgrade is shown by `flyway_schema_history` install dates only; the upgrading start was not observed (#58) |
| S16 | unmet | manual | The FD-1–FD-10 application is now recorded with a spec reference or assertion per defect (evidence "S16 frame defects"; sampled references exist, FD-10 at `ui/no-match.ts:8`). The done condition "every difference is closed or accepted by the owner" is not met: the same section says the gate still owes the owner's acceptance of SPEC-04-AC-247, NFR-6, SPEC-03-AC-63 and AC-37, under which the unviewed tiles fall; the section heading still says "partial" |
| S17 | met | static | check #81; `docs/adr/0008-*.md:3`, `0009-*.md:3` Proposed; `0007-*.md:4` status note; ADR-0008 referenced from ADR-0003, 0004, 0006, overview, kickoff and module `AGENTS.md`; `glossary-and-contexts.md:35`; `domain-transaction-reviewer.cases.ts:16`; `ac-map.md:3`; `api-design-v0.2.md:34` |
| S18 | unmet | n/a | Evidence phase line: S18 in progress. Full local reruns exist (#83–#85). No hosted CI result for `085fe89`; review ledger empty; `ac-map.md:8-26` still shows slice ACs as "not started" or "design only" |

## SPEC-04

Browser-mock verdicts rest on the named-assertion gate of the coverage scripts and the passing run #85. The verifier sampled assertion bodies, not all of them.

| IDs | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| AC-1, 2, 19 | met | api-live | `CoverageReadTest.java:97-166` (both roles equal bodies, scope, order) |
| AC-3 | met | api-live | `:217-230` (404 body and header names equal to random UUID, no employee or assignment query) |
| AC-4, 5 | met | api-live | `:243-278` (disabled-user case driven through `listDepartments`; field named, value not echoed) |
| AC-6 | met | api-live | `:321-354` |
| AC-7 | met | api-live | `:105-121`; `validate-responses.mjs:25-26`; check #83 (11 coverage responses) |
| AC-8, 20 | met | api-live | `:281-292`; `CoverageReadService.java:31`, `:53-63` |
| AC-9, 10, 11 | met | api-live | `:149-158` |
| AC-12 | met | api-live | `:295-318`; recorded failing run under `READ COMMITTED` #13 |
| AC-13–16, 18 | met | api-live | `:163-208` |
| AC-17, 298 | met | api-live | `:179`; `LoweredLimitTest.java:39-50` |
| AC-35 | met | api-live | `CoverageReadTest.java:187-194` (preceding-week overlap and rest; the following-neighbour side is unit only, `EligibilityRulesTest.java:151-152`) |
| AC-325, 326 | met | api-live | `CoverageReadTest.java:173-174` |
| AC-21–33 | met | unit | `EligibilityRulesTest.java:74-197`; `ArchitectureTest.java:20-58` |
| AC-34, 118 | met | api-live | `PreConfirmationFixtureTest.java:36-39`; `SeedExampleEquivalenceTest.java:39-53` |
| AC-36, 37 | met | browser-mock | `acceptance.mjs:64`; #85 |
| AC-42, 110, 117, 124, 125, 367 | met | browser-live | `live.mjs:61-189`; #85, #91 |
| AC-368 | met | browser-mock, browser-live | `acceptance.mjs:53`, `coverage-page.spec.ts:111-135`, `live.mjs:79-89` |
| AC-39–41, 43, 48–51, 77, 78, 80, 107, 111, 112, 119–121, 123, 219 | met | unit | `coverage-controller.spec.ts:52-179`, `coverage-api.spec.ts:9-32`, `berlin.spec.ts:13-37`, `auth-boundary-interceptor.spec.ts:36-53` (failing run #17) |
| AC-122 | met | unit | `coverage-controller.spec.ts:94-107`: user changes of shift, week and department; at least three navigations, every one with `replaceUrl`; write path `coverage-controller.ts:199-201`; #87 |
| AC-44–47, 52, 56–58, 102–106, 129–131, 140, 143, 145–152, 154, 224, 226, 229–233, 236, 237, 297, 301, 302, 327, 337–341, 347 | met | unit, browser-mock | `coverage-page.spec.ts:11-202`, `view-logic.spec.ts:19-45`; gate and #85 |
| AC-53–55, 90–93, 128, 155, 156, 158, 160, 162, 163, 165, 168, 173, 175–177, 179, 180, 182–186, 240, 279–290, 292, 293, 304–306, 308, 323, 324, 346, 369 | met | unit, browser-mock | `calendar-panel.spec.ts:15-233`, `view-logic.spec.ts:45-99`, `acceptance.mjs:187-277`; #85. AC-161 retired |
| AC-171 | met | unit | `presentation-models.spec.ts:75-81` (same pair named; differing qualification, differing role and no shifts give none); header binding `calendar-region.ts:43`, `:101`; #87 |
| AC-366 (revision 8; missing from the plan's scope and traceability) | met | unit, browser-mock | `calendar-panel.spec.ts:64-76`, `acceptance.mjs:243-263` |
| AC-63–65, 68–72, 74–76, 79, 86–89, 126, 127, 134, 136, 138, 139, 187–195, 197, 201, 202, 207, 208, 210–213, 221, 238, 239, 241, 248–268, 291, 309, 310, 322, 355–358, 365 | met | unit, browser-mock | `shift-details.spec.ts:29-329`, `view-logic.spec.ts:37-154`, `calendar-panel.spec.ts:116-180`; gate and #85 |
| AC-81–85, 109, 137, 196, 217, 269–278, 307, 328–336, 348–354, 363, 364 | met | unit, browser-mock | `team-hours.spec.ts:41-213`, `view-logic.spec.ts:162-178`, `shift-details.spec.ts:262-317`; gate and #85 |
| AC-95, 97–99, 101, 132, 133, 228, 242–246, 294–296, 300, 303, 342–345, 362 | met | unit, browser-mock | `phone-overview.spec.ts:16-132`, `acceptance.mjs:768`; #85 |
| AC-94, 113, 116, 299, 313, 314, 316, 359–361 | met | browser-mock | `acceptance.mjs:386`, `mock.mjs:35-80`, `volume.mjs:11,104`; #85. "200% zoom" is emulated; German strings are laid over English labels |
| AC-318–320 (non-blocking) | met | browser-mock | evidence timing paragraph (28 ms, 72 ms, 17 ms; first two indicative); `volume.mjs:34-60` |
| AC-311, 312 | met | contract | `contract.test.ts:50,83`; `checks.ts:368-383`; #84 |
| AC-315 | met | api-live | `SeedSteppingTest.java:95-101` |
| AC-317 | met | api-live | `ReadVolumeTest.java:89-92` |
| AC-321 (non-blocking) | partial | api-live | #83: p95 4/9/6/5/15 ms on Testcontainers; the criterion names the compose stack (evidence "Skipped or owed") |
| AC-247 | not verified | manual | no images supplied |
| NFR-1 | met | browser-mock | `acceptance.mjs:904-937`, with the one documented rule exclusion |
| NFR-2, NFR-3 | met | browser-mock | `acceptance.mjs:930-944` (zoom emulated) |
| NFR-4 | partial | browser-mock | `acceptance.mjs:945-1010`, #91. Round 2 adds keyboard activation of a day button (`aria-pressed` asserted) and of a region retry. The department select and the week buttons are still only reached by Tab or focused (`:961-962`, `:75-80`, `:709-712`); no coverage script opens or chooses a department, or activates a week control, by keyboard |
| NFR-5 | met | browser-mock, unit | `acceptance.mjs:983-991`; loading completion through AC-239 (`shift-details.spec.ts:329`) |
| NFR-6 | not verified | manual | no images; automated contrast checks do not replace the human review |
| NFR-7 | met | api-live | `ReadVolumeTest.java:89-92` |
| NFR-8 | met | unit | `coverage-controller.spec.ts:69-80` |
| NFR-9 | met for api-live statement counts and browser timings; compose measurement as AC-321 | api-live, browser-mock | `ReadVolumeTest.java`; evidence timing paragraphs |

## SPEC-01, SPEC-02, SPEC-03

| IDs | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-01-AC-6, 8, 13, 94, 95, 478 | met | unit | `EligibilityRulesTest.java:76-126`, `:201-215` |
| SPEC-01-AC-14, 494 | met | api-live | `SchedulingPolicyStartupTest.java:21-29`; `SeedRulesTest.java:47-60` |
| SPEC-01-AC-92 (replaced by AC-504), AC-504 | met | api-live | `SeedRulesTest.java:46-88` (one named Cardiology exception, injected violation reported) |
| SPEC-01-AC-97, 362 | met | static | `SchedulingPolicyProperties.java:11` is the only `hrm.scheduling` binding; `CacheHeaderSourceTest.java:19-29` |
| SPEC-01-AC-98, 99, 480, 481 | met | api-live | `CoverageReadTest.java:171-174` |
| SPEC-01-AC-208, 248–250, 361, 363 (reads) | met | api-live | `CoverageReadTest.java:107-127`, `:217-292`; write and optimization operations are not built |
| SPEC-01-AC-390 | partial | api-live | #88. Covered: temporary faults before and in the reads and the GET caller snapshot (`CoverageReadTest.java:327-334`), and, new, before and in the caller snapshot of a POST with a valid CSRF token (`:356-372`, 503, five body members). The criterion's test clause names "the temporary-failure test set" (spec: acquisition timeout from `EXHAUST_POOL` and `RAISE_SQLSTATE` with 08000–08P01, 57P01–57P03, 53300) at those points; the tests inject a synthetic 08001 at acquisition and 57P03, 08006 or 57P01 in statements only. No test of the full set was found; classification is at `ProblemWriter.java:77`. Round 1 recorded only the POST case and missed this |
| SPEC-01-AC-393, 395–398 (read points) | met | api-live | `CoverageReadTest.java:335-353`; failing run #12 for AC-398 |
| SPEC-01-AC-447–451, 477, 479, 482 | met | api-live | `CoverageReadTest.java:134-208`; `TimeZoneIndependenceTest.java:58-72` |
| SPEC-01-AC-216, 218, 220, 284, 454, 488, 491–493, 495, 496, 498, 499 | met | api-live | `SeedSteppingTest.java:48-155`; `SchemaIntegrationTest.java:33-82`; demo stack #76, #85 |
| SPEC-01-AC-453, 497 | met | static | `services/core-api/scripts/check-uuids.mjs:30-37`, #83; `SeedSteppingTest.java:158-163`, #11 |
| SPEC-01-AC-489, 490, 500 (replaced in revision 3.10 by AC-501–503, 505; the plan still lists the old IDs) | met as replacements | api-live | AC-501 `SeedSteppingTest.java:102-107`; AC-502 `:110-116` and `V006__synthetic_cardiology_and_next_week.sql:31-51`; AC-503 `:119-127`, `SeedRulesTest.java:64-68`; AC-505 `SeedExampleEquivalenceTest.java:39-53` |
| SPEC-01-AC-452 | met | contract | `contract.test.ts:62`, `checks.ts:315-318`; #84 |
| SPEC-02-AC-24, 43; SPEC-03-AC-3 | met | browser-live | `live.mjs:61-66`, `:145-170`; #91 |
| SPEC-02-AC-27 (added in round 2: defect on `/coverage` found by #89, fixed) | met | browser-mock, browser-live, unit | Fix `coverage-page.ts:33`, `:118`, `:144`: a failed session read shows an error with manual retry. `coverage-page.spec.ts:215-226` (no "Loading departments" or "No department", retry called; failed before the fix, #90); `live.mjs:125-133` (deep link, first session read answered 503 by interception, Retry reaches the live API); CSRF, session and login faults on `/` and `/home` `browser-mock-errors.mjs:47-97`; #91. No browser-mock assertion opens `/coverage` with a failed session read |
| SPEC-02-AC-40 | met | browser-live | login path `live.mjs:61-77`; session retry returning 200 with a retained target `:135-143` (the failing session read is intercepted, the retry is live); `sign-in.ts:51-54`; #91 |
| SPEC-02-AC-42 | met | browser-live | deep link and ended session `live.mjs:61-65`, `:145-157`; failed session read whose retry returns 401 keeps the route `:125-133` (first read intercepted); #89 failing run, #91 |
| SPEC-02-AC-39, 48–50, 52–54 | met | browser-mock | `shell.mjs:28-52,105`; `browser-mock-smoke.mjs:147`; #85 |
| SPEC-02-AC-41, 44, 46, 47, 51 | met | unit | `return-target.spec.ts:14-39`; `return-target-flow.spec.ts:83-101`; `styles.spec.ts:18-36` |
| SPEC-02-AC-45 | met | unit | `return-target-flow.spec.ts:43-49` (parallel 401s), `:58-65` (`AUTHENTICATION_FAILED`), `:67-81` (`CSRF_INVALID`, network, 500, 503); #87 |
| SPEC-03-AC-50–52, 54–58, 61, 62, 64, 65, 67, 68, 71–75 (AC-70 retired, AC-75 replaces it) | met | browser-mock | `mock.mjs:101`, `shell.mjs:28-105`; #85 |
| SPEC-03-AC-53, 59, 66 | met | unit | `shell.spec.ts:69-93`, `:219` (failing run #17); `styles.spec.ts` |
| SPEC-03-AC-60, 69 | met | unit | `shell.spec.ts:74` asserts the identity element's whole accessible name, display name and role; composed at `shell.ts:42`, bound on the group at `shell.html:8`, which stays when `.text` is hidden below the breakpoint (`shell.css:12`); the unit environment does not vary width; #87 |
| SPEC-03-AC-63, 37 | not verified | manual | no images supplied |

## Approved baseline rows (read side)

| ID | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| FR-002 | met | api-live, browser-live | SPEC-04-AC-1, 367; `live.mjs:79-89` |
| FR-003 | met | api-live, browser-live | SPEC-04-AC-9–11, 117 |
| FR-004 | met (candidates; no confirm) | api-live, browser-mock | SPEC-04-AC-13–18, 34, 118 |
| FR-006 | met (reads; refresh after assignment is SPEC-05) | api-live, browser-mock | SPEC-04-AC-16, 17; team hours and summary rows |
| FR-007 | met (read states; conflict states are SPEC-05) | api-live, browser-live | SPEC-04-AC-4, 6, 110; visual review still open |
| BR-001 (read) | met | api-live | `CoverageReadTest.java:134-166`, `:217-253` |
| BR-002 | met | unit | `EligibilityRulesTest.java:76-81` |
| BR-003 (read) | met | api-live | `CoverageReadTest.java:152-157`; capacity rejection at write is SPEC-05 |
| BR-004–BR-007 | met | unit, api-live | SPEC-04-AC-21–35 rows |
| BR-008 (read role behaviour) | met | api-live, unit | `CoverageReadTest.java:109`; `coverage-page.spec.ts:152-163` |
| BR-009 (read consistency) | met | api-live | SPEC-04-AC-8, 12, 20; write revalidation is SPEC-05 |
| BR-010 | met | unit, api-live | `EligibilityRulesTest.java:201-218`; `CoverageReadTest.java:171-174` |
| BR-011 (read) | met | api-live, browser-mock | `CoverageReadTest.java:192-205`; SPEC-04-AC-75, 76 |
| AC-001 (selection part) | met | api-live, browser-live | SPEC-04-AC-1, 367; directory part owed (FR-001) |
| AC-002 | met | api-live, browser-live | `CoverageReadTest.java:152-157`; `live.mjs:70-76` |
| AC-003 | met | unit | `EligibilityRulesTest.java:76-81`; no write path exists in this slice |
| AC-004 (read side) | met; whole row stays partial (confirm flow) | api-live | `PreConfirmationFixtureTest.java:36-39`; `CoverageReadTest.java:163-165` |
| AC-005–AC-009 | met (evaluation); write overlap of AC-007 owed under AC-015 | unit, api-live | SPEC-04-AC-23–35 rows |
| AC-010 | met | browser-mock, api-live | SPEC-04-AC-75, 76; AC-3 concealment |
| AC-018 (reads) | met | api-live | `CoverageReadTest.java:217-253` |
| AC-019 (v0.2.3) | met | unit, api-live | `EligibilityRulesTest.java:201-218`; `CoverageReadTest.java:169-180` |
| AC-020 (calendar, candidates, dashboard) | met; directory owed | unit, browser-mock | `coverage-page.spec.ts:45-95`; SPEC-04 state rows |
| AC-022 (these views) | met | browser-mock, browser-live | `mock.mjs:35-57`; `browser-live-auth.mjs:59-60`; pill contrast review open (SPEC-03-AC-37) |
| OPT-FR-01 (seed target only) | met | api-live | `SeedSteppingTest.java:95-97` |
| CR-002 | met (seed scale); solve time owed to Timefold | api-live | same |
| CR-003 | met | api-live, contract | `CoverageReadTest.java:149-151`, `:169-180`; `openapi.yaml:18,254,550` |

## Visual rows

No mockup images and no running-app screenshots were supplied in either round, so no pair was compared. SPEC-04-AC-247, NFR-6, SPEC-03-AC-63 and SPEC-03-AC-37 are `not verified`. The session-failure state added to `/coverage` in round 2 (SPEC-02-AC-27) was not compared visually either. The manual S16 record and the owner's answers of 2026-12-05 are reported above as recorded, not re-judged.

## Unplanned changes

The verifier could not compute a diff; this list comes from the brief, the evidence and the files read.

- `services/core-api/src/main/resources/db/seed/V006__synthetic_cardiology_and_next_week.sql`: not in any plan step; D9 and S3 plan V005 only. Recorded as an owner addition (SPEC-01 revision 3.10, AC-501–505); it creates new department-weeks and renames six Cardiology employees. `domain-transaction-reviewer` review is still owed (S18).
- `specs/**`: SPEC-01 revision 3.10, SPEC-04 revisions 8–11 and SPEC-03 R3 were edited during implementation, outside the owned paths (W0 only covered pending approval edits); evidence records main-session edits without `spec-creator`. The plan header still names SPEC-04 revision 7 and SPEC-01 revision 3.9.
- UI additions after plan approval: Angular Material select for the department field, single-department text form (AC-367, 368), restyle in S16; the initial bundle warning budget was raised to 590 kB (owner, 2026-12-05).
- Round 2 changed files (tests, `coverage-page.ts`, the two coverage scripts, `support/Api.java`) belong to the web and core-api paths of earlier steps; the `coverage-page.ts` change is a defect fix recorded in #89–#91.

## Recorded checks missing or skipped

- Hosted CI: last recorded fully green run is at `9c97b7e` (#79). At `085fe89` the `web` job was still running when last read (#86). No result is recorded for the round 2 commit.
- Reviews of S18 (`domain-transaction-reviewer`, `architecture-reviewer`, `security-reviewer`, host code review) and `pr-self-review`: running per the round 2 brief, not recorded; review ledger empty.
- Model-backed eval of the edited `domain-transaction-reviewer` case: not run (optional, #81).
- SPEC-04-AC-321 on the compose stack: not run.
- Live browser scripts are local only, not in CI; the new SPEC-02-AC-40 and AC-42 assertions are therefore local evidence (#91).
- Style budget warnings remain: `sign-in.css` and `coverage-page.css` over 6 kB (#84); #91 records no sizes.

## Discrepancies between evidence, plan and code

- The evidence "AC status" table holds three rows; all other per-ID statuses are prose that defers verdicts to this report.
- Evidence #57 names SPEC-04-AC-38, retired since; `live.mjs:79` now names AC-367 and AC-368.
- Evidence W2 text cites SPEC-01-AC-92, 489, 490 and 500, which revision 3.10 replaced (AC-501–505); the plan traceability does too.
- Evidence S16: the earlier-placed part-2 section says every `coverage-*` frame was looked at; the part-1 section below still says the other frames are not compared. Part 2 itself lists tiles captured but not each viewed.
- SPEC-04-AC-321 figures differ between the S6 paragraph (2/7/6/5/10 ms) and #83 (4/9/6/5/15 ms); both are Testcontainers runs.
- Evidence phase line says verify round 1 gaps are "closed except owner items"; SPEC-04 NFR-4 (department and week by keyboard) and SPEC-01-AC-390 (test set) stay partial. The "S14 limits" note still says NFR-4 does not drive day buttons or retry, superseded by #91.
- Technical-spec conflict, not a baseline row: SPEC-01 "Cross-module operations" (`specs/2026-11-28-data-model.md:1549`) still says candidate facts join a `READ COMMITTED` GET; plan D4 and `CoverageReadService.java:31` use `REPEATABLE READ`. The S17 or spec-revision reconciliation noted in the evidence has not happened. No side picked here.

## Not checked

- Bodies of most browser assertions (the named-ID gate and #85, #91 were relied on) and most web component sources.
- Contract generator sources, mock handlers, generated examples; core-api persistence, web and security sources other than `CoverageReadService` and the temporary-failure classification line of `ProblemWriter`.
- Content of ADR-0008, ADR-0009 and the ADR amendments beyond status and references; README and module documents beyond targeted searches.
- SPEC-01-AC-219, 221 and 273 and other unchanged compose criteria (outside the plan traceability).
- All supplied text artifacts were readable. Mockup frames were not supplied.
