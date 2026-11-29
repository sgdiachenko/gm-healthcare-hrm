# Verification: Foundation slice 1 — Data Model and foundation ADRs

Plan: `docs/plans/2026-11-28-foundation-data-model.md` · Evidence: `docs/plans/2026-11-28-foundation-data-model.evidence.md` · Verifier: `plan-verifier` · Date: 2026-11-29 · Round: 1

Inputs read: plan, evidence file, brief, `docs/sdd-profile.md`, `docs/product/v0.2/` (business rules, feature specification, product scope rows), `docs/plans/ac-map.md`, `specs/2026-11-28-data-model.md` (SPEC-01), `specs/README.md`, `docs/adr/0001`–`0003`, `docs/adr/README.md`, `docs/architecture/overview.md`, `.claude/skills/ddd-conventions/references/glossary-and-contexts.md`, `.claude/agents/doc-writer.md`, `.claude/skills/spring-boot-best-practices/SKILL.md` (rule 11). No command was run; recorded results in the evidence file are the check evidence.

## Verdict

**partial.** All eight steps produced their artifacts and no AC verdict was inflated (`docs/plans/ac-map.md:7-35` all `not started`). Open rows: S6 (partial), S8 (unmet: two of three required harness checks not recorded), D2 (partial), OD-4 (partial). Every in-scope FR/BR/AC/OPT row is `partial (design only, static)`, which is the ceiling for this slice; their owed `api-live`/`contract`/`unit` checks are named below. Discrepancies X1–X14 need fixes or explicit acceptance before the slice closes.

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
