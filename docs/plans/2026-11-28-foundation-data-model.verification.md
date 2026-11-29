# Verification: Foundation slice 1 — Data Model and foundation ADRs

Plan: `docs/plans/2026-11-28-foundation-data-model.md` · Evidence: `docs/plans/2026-11-28-foundation-data-model.evidence.md` · Verifier: `plan-verifier` · Date: 2026-11-29 · Rounds: 1, 2 (round 2 re-checks only the rows listed in "Round 2"; it supersedes round 1 for those rows)

Inputs read: plan, evidence file, brief, `docs/sdd-profile.md`, `docs/product/v0.2/` (business rules, feature specification, product scope rows), `docs/plans/ac-map.md`, `specs/2026-11-28-data-model.md` (SPEC-01), `specs/README.md`, `docs/adr/0001`–`0003`, `docs/adr/README.md`, `docs/architecture/overview.md`, `.claude/skills/ddd-conventions/references/glossary-and-contexts.md`, `.claude/agents/doc-writer.md`, `.claude/skills/spring-boot-best-practices/SKILL.md` (rule 11). No command was run; recorded results in the evidence file are the check evidence.

## Verdict

**partial.** All eight steps produced their artifacts and no AC verdict was inflated (`docs/plans/ac-map.md:7-35` all `not started`). Open rows: S6 (partial), S8 (unmet: two of three required harness checks not recorded), D2 (partial), OD-4 (partial). Every in-scope FR/BR/AC/OPT row is `partial (design only, static)`, which is the ceiling for this slice; their owed `api-live`/`contract`/`unit` checks are named below. Discrepancies X1–X14 need fixes or explicit acceptance before the slice closes.

Round 2 verdict: see "Round 2" at the end (overall still **partial**).

## Plan steps

| Step | Verdict | Mode | Evidence | Notes |
| --- | --- | --- | --- | --- |
| S1 Guard options | met | static | evidence `:55-63` | O0–O3 recorded with false-409 (O1), phantom rule and cost notes, recommendation O3 (medium confidence), owner choice O3 2026-11-28. Raw `brainstorm` output not persisted (see "Artifacts not read"). |
| S2 Exclusion constraint options | met | static | evidence `:65-75` | O0–O3, recommendation O1 (~65%), owner choice O1; verified vs unverified PostgreSQL facts separated (`:73`). |
| S3 SPEC-01 | met | static | SPEC-01 `:3` (approved), `:74`/`:78` (diagram label), `:240-373` (tables, PK/UNIQUE/FK/CHECK, `shift.version` `:283`), `:424-431` (D5), `:433-457` (S1), `:459-463` (S2), `:465-477` (item 7), `:406-422` (item 11), `:487-508` (item 14, OD-3), `:305-321` (D3, hashes, D7), `:510-525` (PG 18), `:1118-1134` (lock matrix incl. cleanup `:1132`, restart `:1131`), `:1343-1372` (OQ for items 4, 5, 10, 15), `:1374-1411` (traceability) | Every S3-covered ID is in the traceability table and exists in v0.2 (business rules `:32-43`, `:94-95`; feature spec `:35-53`, `:97-102`). All six brief decision points (brief `:26-31`) resolved. No `contracts/**`, no `*.sql`, no `services/**` outside the pre-existing eval fixtures under `.claude/skills/spring-backend-architecture/evals/fixtures/`. Evidence-side gaps: X1–X5, C5, C10. |
| S4 ADR-0001 | met | static | ADR-0001 `:3` (Proposed), `:8/:18/:47/:56/:60` (template sections), `:20-23` (single source, three consumers, labelled mock), `:26` (generator/validator open for slice 2), `:58` (code-first alternative) | Claims are cited; one citation is now stale (X9). |
| S5 ADR-0002 | met | static | ADR-0002 `:3` (Proposed), `:20-22` (READ COMMITTED), `:24-48` (D4, matrix ref, re-read), `:50-59` (joint revalidation), `:61-67` (unique keys), `:69-79` (S2, `btree_gist` `:77`), `:81-87` (replay before stale), `:89-95` (atomic insert+version+audit+receipt), `:101-111` (S1), `:146-147` (SERIALIZABLE, version-only), `:159-167` (AC-014–017, AC-021, OPT-AC-05/06 owed `api-live` with owner slices) | Initial values accepted by the owner (evidence `:46`); status correctly stays Proposed. Header cites SPEC-01 revision 3.1 (X8). |
| S6 ADR-0003 | partial | static | ADR-0003 `:3` (Proposed), `:19-33` (permit bound, 503), `:55-95` (lifecycle), `:97-105` (REPEATABLE READ snapshot), `:107-112` (solve outside transactions), `:114-119` (immutable proposal), `:121-125` (apply via Scheduling/ADR-0002), `:127-134` (polling, budget, retention, expiry, cleanup locks job row `:133`), `:6` (no measured duration) | Lifecycle is incomplete against SPEC-01 revision 3.2: the state diagram `:59-70` and the status-writer rules `:74-81` omit the execution-timeout writer transition (SPEC-01 `:391`, `:1130`); the OPT-AC-02 owed row `:164` omits SPEC-01-AC-297/298; no interval value is proposed for the execution-timeout writer (only the queue-timeout writer interval `:93`). See X6, X7. |
| S7 Documentation alignment | met | static | `docs/adr/README.md:25-29` (index, links, Proposed); overview `:13`, `:19`, `:20` link ADR-0001–0003 (Proposed); overview `:3` "Nothing here is implemented" | Only remaining `pending ADR` matches: the status legend at overview `:3` (no row uses it) and ADR-0001 `:13` (X9). The plan's grep check was not recorded (C6). |
| S8 Harness alignment | unmet | static | glossary `:14` (`reasonCodes[]`), `:21` (`AssignmentCommand`), `:29-41` (SPEC-01 terms with sources), `:44-55` (context map); `.claude/agents/doc-writer.md:25` (Data Model → `specs/`) | Content done. Done-when requires three exit-0 checks; only `eval:static` is recorded (evidence `:41`, log only). `npm --prefix evals ci` and `npm --prefix evals run typecheck` have no recorded result (C2, C3). Glossary context map lists Audit as an Optimization dependency (X10). |

## Decisions

| ID | Verdict | Mode | Evidence | Notes |
| --- | --- | --- | --- | --- |
| D1 | met | static | SPEC-01 `:1-3`; `specs/README.md:11` | Index row status cell is stale (X8). |
| D2 | partial | static | evidence `:31`, `:42`, `:44` | Writers ran one at a time, but ADR-0001 and ADR-0003 were written in `doc-writer` worktrees and integrated (evidence `:42`, `:44`); D2 states no worktree merges are needed and the profile ("Working in parallel") reserves worktree writers for after the foundation. `.gitignore` change followed from it (U1). |
| D3 | met | static | SPEC-01 `:313`, `:319`; glossary `:30`; product scope `:20-21` | Consistent with BR-008. |
| D4 | met | static | SPEC-01 `:1122-1123`, `:1136`; ADR-0002 `:26-34` | |
| D5 | met | static | SPEC-01 `:424-431`; DM-1 `:531` | SPEC-01 adds a second stored Monday label (`proposal_workload_change.week_start`, `:363`, `:427`), accepted by the owner as DM-1; plan D5 text ("the only stored Berlin date is the job `week_start`") was not amended (X11). |
| D6 | met | static | SPEC-01 `:303`, `:345-346`, DM-2 `:532` | |
| D7 | met | static | SPEC-01 `:319`, DM-4 `:534`, lock matrix `:1134` | |
| D8 | met | static | ADR-0001 `:26`; SPEC-01 `:553` | Module-enforcement ADR remains owed in slice 3. |
| ADR tasks | met | static | ADR-0001/0002/0003 `:3` all Proposed; `btree_gist` in ADR-0002 `:77` | |
| OD-1 | met | static | SPEC-01 `:287`, DM-8 `:538`, OQ-2 `:1346`; ADR-0002 `:59` | |
| OD-2 | met | static | SPEC-01 `:283`, DM-14 `:544`, `:1127`; ADR-0002 `:46` | |
| OD-3 | met | static | SPEC-01 `:487-508`, DM-9 `:539`, OQ-6 `:1350` | |
| OD-4 | partial | static | evidence `:36`, `:38`; SPEC-01 revision notes `:10-12` | Application of suggestions 1–27 and round-2 1–29 is asserted in the log, but the ledger rows still read "fixing" (evidence `:107`, `:124`), and round-2 open items (architecture S23, domain F20 "partly", evidence `:37`) have no recorded closure (X12). Individual suggestions were not re-checked here. |

## In-scope requirement rows

All rows: verdict `partial (design only)`, mode `static`. `docs/plans/ac-map.md` stays `not started` for every row (`:9`, `:13`, `:19-25`, `:27-28`, `:29-31`, `:33-35`), which is correct; the plan's owed-check table (plan `:146-157`) is not yet reflected in the ac-map "Owed check" column (X13).

| ID | Verdict | Mode | Design evidence | Owed check (owner slice) |
| --- | --- | --- | --- | --- |
| BR-001 | partial | static | SPEC-01 `:1380`, `:287`, `:1065-1101` | api-live security (manual workflow). Traceability range includes struck AC-239 (X3). |
| BR-002 | partial | static | SPEC-01 `:1381`, `:277`, `:282` | unit + api-live (slice 3 / manual workflow) |
| BR-003 | partial | static | SPEC-01 `:1382`, `:296`, `:299` | api-live concurrent (manual workflow) |
| BR-004 | partial | static | SPEC-01 `:1383`, `:268` | unit + api-live |
| BR-005 | partial | static | SPEC-01 `:1384`, `:261` | unit + api-live |
| BR-006 | partial | static | SPEC-01 `:1385`, `:297`, `:459-463`; ADR-0002 `:69-79` | api-live incl. real 23P01 (slice 3 / manual workflow) |
| BR-007 | partial | static | SPEC-01 `:1386`, `:303` | unit + api-live |
| BR-008 | partial | static | SPEC-01 `:1387`, `:291-299`, `:319` | api-live |
| BR-009 | partial | static | SPEC-01 `:1388`, `:1118-1138`; ADR-0002 `:24-95` | api-live concurrent (manual workflow, Timefold slice) |
| BR-010 | partial | static | SPEC-01 `:1389`, `:424-431` | unit + api-live DST/week boundary |
| BR-011 | partial | static | SPEC-01 `:1390`, `:266`, `:463` | api-live |
| BR-012 | partial | static | SPEC-01 `:1391`, `:406-422`; ADR-0002 `:89-95` | api-live audit atomicity |
| OPT-BR-01 | partial | static | SPEC-01 `:1392`, `:394-396` | unit + api-live (Timefold slice) |
| OPT-BR-02 | partial | static | SPEC-01 `:1393`, `:433-457` | api-live (Timefold slice) |
| OPT-FR-01 | partial | static | SPEC-01 `:1394`, `:379-392`; ADR-0003 `:19-53`, `:97-105` | api-live (Timefold slice) |
| OPT-FR-02 | partial | static | SPEC-01 `:1395`; ADR-0003 `:114-119` | unit + api-live Timefold |
| OPT-FR-03 | partial | static | SPEC-01 `:1396`; ADR-0003 `:121-125` | unit + api-live |
| AC-003 | partial | static | SPEC-01 `:1397` (SPEC-01-AC-3–6), `:277`, `:282` | unit + api-live (slice 3 / manual workflow) |
| AC-007 | partial | static | SPEC-01 `:1398` (AC-18, AC-19), `:297` | api-live |
| AC-013 | partial | static | SPEC-01 `:1399` | api-live (manual workflow) |
| AC-014 | partial | static | SPEC-01 `:1400`; ADR-0002 `:161` | api-live concurrent (manual workflow) |
| AC-015 | partial | static | SPEC-01 `:1401`; ADR-0002 `:162`, `:138` | api-live concurrent, failing run with constraint dropped (manual workflow) |
| AC-016 | partial | static | SPEC-01 `:1402`, `:465-477`; ADR-0002 `:163` | api-live replay (manual workflow) |
| AC-017 | partial | static | SPEC-01 `:1403`; ADR-0002 `:164` | api-live (manual workflow) |
| AC-018 | partial | static | SPEC-01 `:1404`, `:1076-1101` | api-live security (manual workflow). Range includes struck AC-239 (X3). |
| AC-019 | partial | static | SPEC-01 `:1405`, `:428-430` | unit + api-live (manual workflow) |
| AC-021 | partial | static | SPEC-01 `:1406`; ADR-0002 `:165` | api-live audit (manual workflow) |
| AC-022 | partial | static | ADR-0001 `:23`, `:71` | contract (slice 2); UI/review part "not yet assigned" (ADR-0001 `:71`) |
| OPT-AC-01 | partial | static | SPEC-01 `:1407`; ADR-0003 `:163` | api-live (Timefold slice) |
| OPT-AC-02 | partial | static | SPEC-01 `:1408`; ADR-0003 `:164` | api-live (Timefold slice). Happy path cites struck AC-222 (X2); ADR-0003 owed row omits AC-297/298 (X7). |
| OPT-AC-03 | partial | static | SPEC-01 `:1409`; ADR-0003 `:165` | unit + Timefold fixtures + api-live (Timefold slice) |
| OPT-AC-05 | partial | static | SPEC-01 `:1410`; ADR-0002 `:166`; ADR-0003 `:166` | api-live concurrent (Timefold slice) |
| OPT-AC-06 | partial | static | SPEC-01 `:1411`; ADR-0002 `:167`; ADR-0003 `:167` | api-live concurrent (Timefold slice) |
| OPT-AC-07 | partial | static | ADR-0001 `:15`, `:70` | contract (slice 2); JUnit/Timefold, Playwright and measured solve run "not yet assigned" (ADR-0001 `:70`), while plan `:157` assigns only slice 2 |

No plan ↔ baseline conflict found: D3 matches product scope `:20-21` and BR-008; OD-1 aligns SPEC-01 with BR-001 `:32` (OQ-2 `:1346`); the S1 guard matches the OPT-BR-02 note (business rules `:97`).

## Discrepancies

| # | Where | Finding |
| --- | --- | --- |
| X1 | SPEC-01 `:408`, `:535`, `:431`, `:485` | Body text still says "pending open question OQ-4", "DM-5 … (pending OQ-4)" and "Minute alignment … is open (OQ-5)", while OQ-4 and OQ-5 are closed (`:1348-1349`). Evidence `:43` says closed OQ bodies were cleaned. |
| X2 | SPEC-01 `:1408` | OPT-AC-02 happy path names SPEC-01-AC-222, struck at `:772` (replaced by AC-294). |
| X3 | SPEC-01 `:1380`, `:1404`, `:1251` | Ranges "AC-236–AC-241" (BR-001) and "AC-236–AC-239" (AC-018) and the response-mapping row cite SPEC-01-AC-239, struck at `:888`; traceability `:1376` says struck criteria are omitted, and its struck lists omit AC-222 and AC-239 (struck in revision 3.1). |
| X4 | SPEC-01 `:391-392` | Lifecycle list has two items numbered 6; revision note `:6` and ADR-0003 refer to "lifecycle item 6", which is ambiguous. |
| X5 | SPEC-01 `:663-668` | SPEC-01-AC-293 and AC-297/298 (job-lifecycle criteria) sit under "Coverage, version and manual write", not "Job lifecycle" (`:750`); traceability is unaffected. |
| X6 | ADR-0003 `:59-70`, `:74-81` | State diagram and writer rules omit "RUNNING → FAILED: execution-timeout writer (EXECUTION_TIMEOUT)" (SPEC-01 `:1130`); only the prose at `:95` and `:144` mentions it. No interval value proposed for this scheduled writer. |
| X7 | ADR-0003 `:164` | OPT-AC-02 owed checks omit SPEC-01-AC-297 and AC-298 (SPEC-01 `:667-668`, `:1408`). |
| X8 | ADR-0002 `:4`, ADR-0003 `:4`, `specs/README.md:11` | Cite SPEC-01 "revision 3.1"; SPEC-01 `:3` is revision 3.2. |
| X9 | ADR-0001 `:13` | States the overview lists the contract approach as "pending ADR (contract-first)"; overview `:13` now links ADR-0001 (Proposed). |
| X10 | glossary `:50` | Optimization context map row lists Audit as a dependency; SPEC-01 `:1052`, `:1302` and ADR-0002 `:93` make Scheduling the only `audit.api` caller. |
| X11 | plan `:18` vs SPEC-01 `:427`, DM-1 `:531` | Plan D5 still states one stored Berlin date; the accepted DM-1 refinement is not reflected in the plan. |
| X12 | evidence `:83-107`, `:124`, `:37` | Round-1 ledger statuses remain "fixing"/"decided; fixing"; round-2 S1–S29 remain "fixing (rev 3)"; closure of architecture S23 and domain F20 is not recorded; first "Review ledger" table `:48-51` is empty. R3-1–R3-3 were fixed by the main session with no reviewer re-check (evidence `:39`, `:130-132`). |
| X13 | `docs/plans/ac-map.md:9-35` | "Owed check / owner" column is "—" for every in-scope row; plan `:146-157` and the profile ("Evidence modes") expect owed checks named there. |
| X14 | evidence `:3`, `:9` | Header phase "implement (S8 glossary, then W3 ADRs)" is stale (S4–S7 done, evidence `:42-46`); "Runtimes used: none yet" although `npm` eval runs are logged. |

## Recorded checks missing or skipped

| # | Check | Status |
| --- | --- | --- |
| C1 | "Checks run" table (evidence `:13-14`) | Empty; all results are only in log prose. |
| C2 | `npm --prefix evals ci` (plan S8, Checks `:131`) | No recorded result. |
| C3 | `npm --prefix evals run typecheck` (plan S8) | No recorded result. |
| C4 | `npm --prefix evals run eval:static` | Exit 0 (88/88) in log `:41-46`; no table row, no mode column. |
| C5 | S3 ID grep and absence of `services/core-api/**`, `contracts/openapi.yaml` | Not recorded. (This verification confirmed absence by file search; not a substitute for the recorded check.) |
| C6 | S7 grep for `pending ADR`; link resolution | Claimed in log `:42-45`, no command or output recorded. |
| C7 | "Skipped or owed" table (evidence `:16-19`) | Empty; plan `:132-134` lists contract, database and build checks as not run in this slice — they should appear as skipped with owner slice. |
| C8 | "AC status" table (evidence `:21-24`) | Empty; this report supplies the matrix. |
| C9 | W4 gate: reviews after S7 and `/pr-self-review` (plan `:122`) | Not recorded yet. |
| C10 | Reviewer re-check of R3-1–R3-3 fixes and revision 3.2 (AC-297, AC-298) | No reviewer pass recorded; review rounds exhausted (evidence `:39`). |

## Unplanned changes (outside owned paths, plan `:44-51`)

| # | File | Source |
| --- | --- | --- |
| U1 | `.gitignore` (`.claude/worktrees/`) | caller file list; evidence `:42` |
| U2 | `INSIGHTS.md` (root) | caller file list; evidence `:42` |
| U3 | `.claude/skills/hrm-postgres/SKILL.md` | evidence `:36`, `:37`; SPEC-01 `:1308` |
| U4 | `.claude/skills/spring-boot-best-practices/SKILL.md` (rule 11, `:37`) | evidence `:44` |
| U5 | `.claude/skills/spring-backend-architecture/references/layer-map.md` | evidence `:39` (not confirmed against the diff; see below) |
| U6 | `docs/plans/2026-11-28-foundation-data-model.brief.md`, `.review-round1.md`, `.review-round2.md` | not in owned paths (only `.md`, `.evidence.md`, `.verification.md`, `ac-map.md`) |

## Artifacts not read

- `git diff main...plan/foundation-data-model`: not run (no commands); file list taken from the caller, so U3–U5 rest on the evidence log and the caller's "skills" entry.
- `docs/plans/2026-11-28-foundation-data-model.review-round1.md` and `.review-round2.md`: present, not read; OD-4 application per suggestion not checked.
- Raw `brainstorm` outputs (S1, S2) and the reviewer reports of rounds 1–3: not persisted as files.

## Round 2

Date: 2026-11-29 · Verify round 2/2 · Scope: the rows round 1 left open (S6, S8, D2, OD-4, X1–X14), the AC-022 owed-check owner, and the X3/X8 citations in BR-001, AC-018 and D1. All other round-1 rows stand unchanged; their `path:line` citations refer to SPEC-01 revision 3.2 and the pre-W4 ADRs (for example, SPEC-01 traceability is now at `:1470-1509`, not `:1374-1411`).

Inputs read in this round: plan, evidence file (checks 1–9, "W4", "Resume log (2026-11-29, second session)"), `docs/plans/2026-11-28-foundation-data-model.review-w4.md`, `docs/plans/2026-11-28-foundation-data-model.review-round2.md` (suggestion list only), SPEC-01 (revision 3.3, targeted sections), `specs/README.md`, ADR-0001, ADR-0002 (header and grant rows), ADR-0003, `docs/plans/ac-map.md`, glossary. No command was run; the diff was not run, so changed files are those named by the caller.

### Overall verdict (round 2)

**partial.** S6, S8 and D2 are now `met`; X1–X4, X6–X11, X13 and X14 are resolved. Still open: OD-4 (partial), X5 (open, not fixed and not accepted), X12 (partial), and the new items X15–X18. C9 (`/pr-self-review`) and C10 (no reviewer pass over revision 3.3 and the W4 ADR edits) remain owed. The in-scope FR/BR/AC/OPT rows stay `partial (design only, static)`, the ceiling for this slice; `docs/plans/ac-map.md:9-35` shows no inflated verdict.

### Re-verified plan steps and decisions

| Row | Round 1 | Round 2 verdict | Mode | Evidence | Notes |
| --- | --- | --- | --- | --- | --- |
| S6 ADR-0003 | partial | met | static | ADR-0003 `:3` (Proposed); state diagram `:64-76` with "RUNNING → FAILED: execution-timeout writer (EXECUTION_TIMEOUT)" `:72`; writer rules `:80-90`, execution-timeout writer `:87`; timeouts table `:94-102`, writer interval 30 s (OD-7) `:102`; double enforcement `:104`; OPT-AC-02 owed row `:193` lists SPEC-01-AC-298, AC-303, AC-305–AC-307 (AC-306 replaces struck AC-297, `:87`; SPEC-01 `:698`); hung-worker consequence (OD-6) `:169`; no measured duration `:6`, `:37`, `:171` | X6 and X7 resolved. Values are marked "accepted by the owner as initial values" (`:27`, `:94`, `:147`), consistent with the owner acceptance in evidence `:67`. Cited SPEC-01 items 4–8 now exist once each (SPEC-01 `:393-399`). Agent note (evidence `:178`): section 9 bean placement `:150-159` has no SPEC-01 criterion beyond OD-8; startup ordering criterion owed when OQ-11 (SPEC-01 `:1466`) closes. |
| S8 Harness alignment | unmet | met | static | evidence checks 1 (`npm --prefix evals ci`, exit 0) `:15`, 2 (`npm --prefix evals run typecheck`, exit 0) `:16`, 3 and 9 (`eval:static`, exit 0, 88/88) `:17`, `:23`; glossary `:50` | All three done-when commands recorded with exit codes, mode and runtime (C2, C3, C4 resolved). X10 resolved. |
| D2 | partial | met | static | evidence `:160` (deviation recorded: ADR-0001 and ADR-0003 written in `doc-writer` worktrees, integrated by copy, writers never concurrent); evidence `:176`, `:178` (W4 ADR edits: one `doc-writer`, worktree, copied back after `git status` check); plan risk 5 `:170` | D2's operative rule (writers one at a time) held. The plan text D2 `:15` ("no worktree merges are needed") is not amended and no owner acknowledgment of the deviation is recorded; the deviation is documented, not hidden. |
| OD-4 | partial | partial | static | evidence `:161` (S23 and F20 recorded closed in round 3), `:134` (round-1 suggestions 1–27 → AC-154–AC-221), `:59` (round-2 suggestions 1–29 applied in revision 3); spot check of round-2 suggestions 9 (`NoOpPasswordEncoder` SPEC-01 `:316`, `:980`), 13 (`127.0.0.1` `:526`, `:1007`), 17 (composite UK comment `:189`), 25 (`ZoneId.systemDefault()`/`SHOW TimeZone` `:599`): all applied | Closure of S23 and F20 is now recorded, but only as a log sentence; no reviewer report confirms it (round 3 was a delta on W1–W5, evidence `:60`). Ledger rows still read "fixing" (evidence `:104-128`) and "OD-4 apply; fixing (rev 3)" (`:145`); no per-suggestion closure exists for round-2 S1–S29. Owed: update ledger statuses with the per-suggestion location, or record owner acceptance of the sample. |

### Re-verified discrepancies

| # | Round 2 status | Evidence |
| --- | --- | --- |
| X1 | resolved | SPEC-01 `:427` "OQ-4 closed 2026-11-28, O1"; `:450` "OQ-5 closed 2026-11-28"; DM-5 `:557` "OQ-4 closed, O1". Remaining `OQ-5` at `:27` is a pointer in the coverage table, not an "open" claim. |
| X2 | resolved | SPEC-01 `:1504` OPT-AC-02 happy path "AC-56, AC-294". |
| X3 | resolved | SPEC-01 `:1476` (BR-001: "AC-236–AC-238, AC-240, AC-241, …, AC-292"), `:1500` (AC-018: "AC-236–AC-238, AC-241, …, AC-292"), response mapping `:1342` cites AC-292/AC-240; struck list `:1472` includes "revision 3.1: AC-222, 239" and "revision 3.3: AC-111, 262, 297". AC-239 appears only as its struck line `:945`. The BR-001 and AC-018 round-1 rows' "(X3)" notes are cleared. |
| X4 | resolved | SPEC-01 lifecycle list numbered 1–8 once each (`:385-399`). The revision-3.2 note `:8` keeps the historical "lifecycle item 6". |
| X5 | open | SPEC-01-AC-293 `:694` and AC-298 `:699` still sit under "Coverage, version and manual write" `:686`, not "Job lifecycle" `:781`. Not in the W4 fix list and not accepted; traceability `:1503-1504` is unaffected. Needs a move or explicit acceptance. |
| X6 | resolved | ADR-0003 `:72`, `:87`, `:102` (see S6). |
| X7 | resolved | ADR-0003 `:193`. |
| X8 | resolved | ADR-0002 `:4` and ADR-0003 `:4` "approved revision 3.1; revision 3.3 changes approved 2026-11-29", matching SPEC-01 `:3`; `specs/README.md:11` "revision 3.3"; ADR-0001 `:4` "revision 3.3". The D1 round-1 note "(X8)" is cleared. Residual date wording: see X18. |
| X9 | resolved | ADR-0001 `:13` now says the overview "links this ADR as Proposed". |
| X10 | resolved | glossary `:50` "audit rows for apply are written by Scheduling"; Audit no longer listed as an Optimization dependency, consistent with glossary `:49`, `:52`. |
| X11 | resolved | plan `:18` "Refined by SPEC-01 DM-1 (owner-accepted): proposal workload changes also store a Berlin Monday label `week_start`." |
| X12 | partial | Resolved part: S23/F20 closure recorded (evidence `:161`); "Checks run", "Skipped or owed" tables populated (`:13-23`, `:30-35`). Open part: ledger statuses unchanged (`:104-128`, `:145`); first "Review ledger" table `:71-72` still empty; R3-1–R3-3 (`:151-153`) still have no reviewer re-check (C10). |
| X13 | resolved | `docs/plans/ac-map.md:9-35` owed check and owner named for every in-scope row. |
| X14 | resolved | evidence `:3` "Phase: review (W4 fixes, in progress)"; `:9` "Node.js 24.15.0 for `evals/` checks only". |

AC-022 owed-check owner: assigned. ADR-0001 `:73` (contract part, slice 2) and `:74` (UI mode disclosure, `M UI / review`, "manual-coverage frontend slice"); ac-map `:28` "UI disclosure / manual workflow frontend". OPT-AC-07 is likewise assigned (ADR-0001 `:70-72`, OD-10 evidence `:177`; ac-map `:35`). The AC-022 and OPT-AC-07 rows stay `partial (design only)`; the "not yet assigned" note in round 1 is cleared. The plan's own owed table still disagrees (X15).

### New discrepancies (round 2)

| # | Where | Finding |
| --- | --- | --- |
| X15 | plan `:151`, `:157` vs ac-map `:21`, `:28`, `:35` and ADR-0001 `:70-74` | Plan "Owed checks" assigns OPT-AC-07 and AC-022 only to slice 2 (contract) and AC-015 only to the manual workflow; ac-map and ADR-0001 add the UI-disclosure owner (frontend slice), the OPT-AC-07 JUnit/Playwright/measured run (Timefold slice, OD-10) and the AC-015 manual-vs-apply races (Timefold slice). The plan table is stale. |
| X16 | plan `:3` | Header "Phase: W3 (SPEC-01 approved)" is stale; evidence `:3` and `:159-179` place the slice in W4 review. |
| X17 | evidence `:25-26`, `:37-38`, `:44-45`, `:71-72` | Empty template tables remain next to the populated ones ("Checks run", "Skipped or owed"), and the "AC status" and first "Review ledger" tables are empty. `:42` delegates AC status to ac-map and this report, which is acceptable; the duplicates are not. |
| X18 | SPEC-01 `:3`, `specs/README.md:11` vs evidence `:159`, `:175-177` | SPEC-01 `:3` claims "revision 3.2 and 3.3 changes approved 2026-11-29", but the evidence log records owner decisions OD-5–OD-10 and the W4 fix list, not an explicit owner approval of the revision 3.3 text (items 4–12 of the fix list add DM-20–DM-22, AC-299–AC-326 and OQ-11). `specs/README.md:11` dates the approval "2026-11-28 (revision 3.3)", while revision 3.3 is dated 2026-11-29 (`:3`, `:6`). |

### New unplanned changes (round 2)

| # | File | Source |
| --- | --- | --- |
| U7 | `docs/plans/2026-11-28-foundation-data-model.review-w4.md` | Fix list cited by evidence `:159` and ADR-0002/0003 `:4`; same category as U6 (not in plan owned paths `:44-51`). |

No other file in the caller's changed-file list lies outside the owned paths. SPEC-01, `specs/README.md`, ADR-0001–0003, `ac-map.md`, glossary, plan and evidence are all owned (plan `:46-50`).

### Recorded checks (round 2)

| # | Check | Status |
| --- | --- | --- |
| C1–C4 | Checks table, `evals ci`, `typecheck`, `eval:static` | Resolved: evidence checks 1–3, 9 (`:15-17`, `:23`). |
| C5 | S3 absence of code, DDL, Flyway, OpenAPI | Resolved: evidence check 4 `:18`. |
| C6 | S7 `pending ADR` grep and link resolution | Resolved: evidence checks 5, 6 `:19-20`; after W4, check 8 `:22`. |
| C7 | Skipped or owed table | Resolved: evidence `:30-35`. |
| C8 | AC status table | Accepted by delegation (evidence `:42`); table body empty (X17). |
| C9 | `/pr-self-review` (plan `:122`) | Still not recorded; evidence `:171` lists it as the next step. |
| C10 | Reviewer pass over R3-1–R3-3, SPEC-01 revision 3.3 (AC-299–AC-326, DM-20–DM-22) and the W4 ADR edits | Not recorded. The W4 reviews covered the ADRs against revision 3.2 (review-w4 `:3`); the fixes themselves were checked only by main-session greps (checks 7, 8). Review rounds are exhausted (evidence `:4`); owner acceptance of the unreviewed fixes is owed. |

### Owed checks (round 2)

- OD-4 / X12: ledger statuses updated per suggestion (or owner acceptance of the 4/29 sample in this report); first empty ledger table removed or filled.
- X5: move SPEC-01-AC-293 and AC-298 to "Job lifecycle", or record acceptance.
- X15, X16: plan "Owed checks" table and header phase aligned with ac-map, ADR-0001 and the W4 phase.
- X17: duplicate empty evidence tables removed.
- X18: explicit owner approval of SPEC-01 revision 3.3 recorded in the evidence log; `specs/README.md:11` date aligned.
- C9: `/pr-self-review` result recorded.
- C10: owner acceptance of the unreviewed revision 3.3 and W4 ADR fixes (no review round left), or an extra review round authorized by the owner.
- Runtime evidence for every in-scope row remains owed as in `docs/plans/ac-map.md:9-35` (api-live for concurrency, replay, audit atomicity, authorization and Timefold claims; contract for AC-022 and OPT-AC-07).

### Artifacts not read (round 2)

- `git diff a57bd27 -- …` and commit a57bd27: not run (no commands); the changed-file list comes from the caller.
- ADR-0002 body after the W4 edits: only the header `:4`, `:14-15` and grant rows `:122-132`, `:160-162` were read; its Verification section (owed authorization rows S6, D5 races) was not re-checked in this round, because ADR-0002 was not an open row.
- `docs/plans/2026-11-28-foundation-data-model.review-round1.md`: not read; round-1 suggestions rest on the mapping at evidence `:134`.
