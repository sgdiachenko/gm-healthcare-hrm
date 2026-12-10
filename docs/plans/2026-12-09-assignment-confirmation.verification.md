# Verification: Manual confirmation of one assignment (SPEC-05)

Plan: `2026-12-09-assignment-confirmation.md` · Evidence: `2026-12-09-assignment-confirmation.evidence.md` · Round 1 (2026-12-10) · Verifier: `plan-verifier` (no commands run; recorded results are the check evidence)

## Verdict

**Not closed.** No race, replay, audit atomicity or role-denial defect was found against SPEC-05-AC-1 to AC-32. One behaviour gap was found in the code (SPEC-01-AC-110, missing from the plan). Six plan steps do not meet their done condition (S3, S4, S5, S12, S14, S16). Several SPEC-01 and presentation criteria claim more than their tests assert.

Open rows, most important first:

1. SPEC-01-AC-110 `unmet`: a 55P03 or 40P01 logs no locking-defect event. `AssignmentConfirmation.java:25,49,55` logs `locking_defect` only for 23505, 23P01 and 23503; ADR-0002 line 151 requires it for 40P01 and 55P03.
2. SPEC-01-AC-288 `partial`: the zone variation with a 500-minute limit and the `WORKLOAD_LIMIT` 409 was never run; evidence row at line 85 says `met`, line 89 says `not run`.
3. SPEC-01-AC-313 / S5: `deadlock_timeout` is asserted at `@Order(10)`, after the five failing races; the `@BeforeAll` named for it is empty (`ConfirmationConcurrencyTest.java:185-188,413-420`).
4. SPEC-05-AC-29 / S4: logs are checked for a success and two of the 409s only (`ConfirmationTest.java:535-550`).
5. SPEC-01 authorization and concealment variants not asserted: AC-245, AC-246, AC-252, AC-433, AC-250.
6. Manual walkthroughs SPEC-05-AC-69, AC-81, AC-143 owed; SPEC-01-AC-395 to 397 partial (ledger F3).
7. `test:browser-confirm-live`, `test:browser-coverage-live`, `test:browser-live` not rerun on the integrated tree.

## Abbreviations

- CT, CF, CC: `services/core-api/src/test/java/de/gmhealthcare/hrm/scheduling/ConfirmationTest.java`, `ConfirmationFailureTest.java`, `ConfirmationConcurrencyTest.java`
- ARCH: `.../hrm/architecture/ArchitectureTest.java`
- B: `apps/web/scripts/coverage/confirm.mjs` (browser-mock, intercepted; checks #20, #28); M: `coverage/mock.mjs` (#22, #28); L: `coverage/confirm-live.mjs` (#24)
- CS, LS, WS: `apps/web/src/app/features/coverage/confirm/confirm-controller.spec.ts`, `confirm-logic.spec.ts`, `confirm-window.spec.ts`; FS: `.../coverage/ui/feedback.spec.ts`; API: `apps/web/src/app/shared/api/coverage-api.spec.ts`
- Check numbers refer to the evidence file. Core-api: #7, #8, #27 (surefire summaries: 126 tests, 0 failures).

## Approved rows

| ID | Verdict | Mode | Evidence / gap |
| --- | --- | --- | --- |
| FR-005 | met | api-live + browser-live | CT:178-313, 338-355; L:46-82 |
| FR-006 (refresh) | met | api-live + browser-live | CT:217-225; L:61-75 |
| FR-007 (write states) | partial | browser-mock | owed: SPEC-05-AC-69, AC-81, AC-143; SPEC-05-AC-72, AC-78 |
| BR-001 | met | api-live | CT:317-333, 447-450, 568-575; gaps in variants: SPEC-01-AC-252 |
| BR-003 | met | api-live | CT:338-355; CC:422-436 |
| BR-004 | met | api-live | CT:249-313 |
| BR-005 | met | api-live | CT:270-276 |
| BR-006 | met | api-live | CT:278-280; CC:452-457; CF:323-338 |
| BR-007 | met | api-live | CT:282-290; CC:438-450 |
| BR-008 | met | api-live | CT:429-438, 607-621 |
| BR-009 | met | api-live | CC:290-464; CT:359-414 |
| BR-010 | met | api-live | CT:517-531; SPEC-01-AC-288 variation open |
| BR-011 | met | api-live | CT:292-311, 325-330 |
| BR-012 | met | api-live + browser-mock | CT:207-214, 497-513; CF:360-381; B:549-587 |
| AC-011 | met | browser-mock + browser-live | B:186-211; L:46-62 |
| AC-012 | met | api-live + browser-live | CT:178-225; L:61-75 (run predates the F5 and S14 fixes) |
| AC-013 | met | api-live + browser-mock + browser-live | CT:338-355; B:468-545; L:77-80 |
| AC-014 | met | api-live | CC:290-297, 422-429 |
| AC-015 (manual part) | met | api-live | CC:438-457; apply races owed to Timefold |
| AC-016 | met | api-live + browser-mock | CT:359-414; CC:459-464; B:302-310 |
| AC-017 | met | api-live + browser-mock | CF:360-381; B:549-587 |
| AC-018 (write part) | met | api-live | CT:418-451, 588-603, 643-652 |
| AC-020 (write states) | met | browser-mock + unit | B:468-637; CS:114-121 |
| AC-021 | met | api-live | CT:207-214, 497-513; log breadth: SPEC-05-AC-29 |
| AC-022 (write flow) | partial | browser-mock | B:186-195; M:127-135; owed: copy review SPEC-05-AC-69 |
| OPT-AC-* / OPT-FR / OPT-BR | n/a | - | out of plan scope |

## SPEC-05 criteria

### Backend

| ID | Verdict | Mode | Evidence / gap |
| --- | --- | --- | --- |
| SPEC-05-AC-1 | met | api-live | CT:184-197 |
| SPEC-05-AC-2 | met | api-live | CT:199-205 |
| SPEC-05-AC-3 | met | api-live | CT:189-190, 566; captures #8, #27 |
| SPEC-05-AC-4 | met | unit | ARCH:44-50, 141-150 (negative control covers an overlap call only) |
| SPEC-05-AC-5 | met | api-live | CT:249-313 |
| SPEC-05-AC-6 | met | api-live | CT:317-333 |
| SPEC-05-AC-7 | met | api-live | CT:343-347 |
| SPEC-05-AC-8 | met | api-live | CT:350 |
| SPEC-05-AC-9 | met | api-live | CT:351 |
| SPEC-05-AC-10 | met | api-live | CC:266-288, 424; race table |
| SPEC-05-AC-11 | met | api-live | CC:312-356, 438-457 |
| SPEC-05-AC-12 | met | api-live | CC:283-285, 348-353 |
| SPEC-05-AC-13 | met | api-live | CT:366-370, 378-379 |
| SPEC-05-AC-14 | met | api-live | CT:372-380 |
| SPEC-05-AC-15 | met | api-live | CC:378-398, 461 |
| SPEC-05-AC-16 | met | api-live | CT:384-414 |
| SPEC-05-AC-17 | met | api-live | CT:425, 588-603 |
| SPEC-05-AC-18 | met | api-live | CT:426-431 |
| SPEC-05-AC-19 | met | api-live | CT:429-445 |
| SPEC-05-AC-20 | met | api-live | CT:323-332, 447-450 |
| SPEC-05-AC-21 | met | api-live | CT:453-493 |
| SPEC-05-AC-22 | partial | api-live | CT:217-225: the candidates read is checked for `shiftVersion` only, not for the employee shown as assigned; owed: that assertion |
| SPEC-05-AC-23 | met | api-live | CT:517-531 |
| SPEC-05-AC-24 | met | api-live | CT:562-566 |
| SPEC-05-AC-25 | met | api-live | CT:568-575 |
| SPEC-05-AC-26 | met | api-live | CT:576-577 |
| SPEC-05-AC-27 | met | api-live | CT:207-214 |
| SPEC-05-AC-28 | met | api-live | CT:497-513, 379; CF:235-253 |
| SPEC-05-AC-29 | partial | api-live | CT:536-550 covers success, `SHIFT_FULL`, `SHIFT_VERSION_CONFLICT`; CF 503 and 500 tests assert no database message but no name. Owed: log capture for `CANDIDATE_INELIGIBLE`, `ASSIGNMENT_ID_REUSED`, 400, 401, 403, 404, 503, 500 with a marker name |
| SPEC-05-AC-30 | met | api-live | CF:200-231 |
| SPEC-05-AC-31 | met | api-live | CF:235-253 |
| SPEC-05-AC-32 | met | api-live | CF:360-381 |

### Client behaviour (AC-33 to AC-83)

| ID | Verdict | Mode | Evidence / gap |
| --- | --- | --- | --- |
| SPEC-05-AC-33 | met | browser-mock | B:106-112 |
| SPEC-05-AC-34 | met | browser-mock | B:121-133 |
| SPEC-05-AC-35 | met | browser-mock | B:113-117 |
| SPEC-05-AC-36 | met | unit | LS:16-61 |
| SPEC-05-AC-37 | met | browser-mock | B:186-191; CS:54-67 |
| SPEC-05-AC-38 | met | browser-mock | B:197-211 |
| SPEC-05-AC-39 | met | browser-mock | B:213-225 |
| SPEC-05-AC-40 | partial | browser-mock | B:227-231 covers the review state; "a command in flight is not interrupted" has no assertion (code: `confirm-controller.ts:72-75`) |
| SPEC-05-AC-41 | met | unit | CS:78-92 |
| SPEC-05-AC-42 | met | browser-mock | B:306-310 |
| SPEC-05-AC-43 | partial | browser-mock | B:302-336 (sending: close, Escape, scrim, week buttons, Back, beforeunload); WS:135-143. No assertion that "updating" has no navigation block or leave prompt, or that the department selector is disabled |
| SPEC-05-AC-44 | met | unit | CS:94-112; LS:102-113 |
| SPEC-05-AC-45 | met | browser-mock | B:347-357; M:127-132 |
| SPEC-05-AC-46 | n/a | - | retired |
| SPEC-05-AC-47 | met | unit | CS:114-121 |
| SPEC-05-AC-48 | met | browser-mock | B:358-360 |
| SPEC-05-AC-49 | met | unit | CS:312-329 |
| SPEC-05-AC-50 | met | browser-mock | B:468-479 |
| SPEC-05-AC-51 | met | browser-mock | B:481-486 |
| SPEC-05-AC-52 | met | browser-mock | B:505-518 |
| SPEC-05-AC-53 | met | browser-mock | B:489-528 |
| SPEC-05-AC-54 | met | unit | CS:180-200; LS:87-94 |
| SPEC-05-AC-55 | met | unit | CS:147-162 |
| SPEC-05-AC-56 | partial | browser-mock | B:591-637 covers 400, `ACCESS_DENIED`, 404; `ASSIGNMENT_ID_REUSED` and `CSRF_INVALID` with token refresh only at unit (CS:202-225, WS:185-191) |
| SPEC-05-AC-57 | partial | browser-live | L:84-101 covers 401 on the POST; 401 on the reconciliation read only at unit (LS:130) |
| SPEC-05-AC-58 | met | unit | LS:102-125; API:114-129 |
| SPEC-05-AC-59 | met | browser-mock | B:549-558; M:136-145 |
| SPEC-05-AC-60 | met | browser-mock | B:549-558 |
| SPEC-05-AC-61 | met | browser-mock | B:561-566 |
| SPEC-05-AC-62 | met | unit | CS:271-283 |
| SPEC-05-AC-63 | met | unit | CS:246-257; B:569-572 |
| SPEC-05-AC-64 | met | browser-mock | B:573-577 |
| SPEC-05-AC-65 | partial | unit | CS:292-309 (same user, other user). Discard on sign-out has no test (code: `pending-confirmation.ts:25-28`) |
| SPEC-05-AC-66 | met | browser-mock | B:530-535, 566, 580-583, 593, 624, 632 |
| SPEC-05-AC-67 | met | unit | LS:157-167; WS:189 |
| SPEC-05-AC-68 | met | browser-mock | B:192-193; M:133-134 |
| SPEC-05-AC-69 | not verified | manual | owner walkthrough owed |
| SPEC-05-AC-70 | met | contract | #1, #19 |
| SPEC-05-AC-71 | met | browser-live | L:46-82; the run predates the F5 and S14 fixes (see S16) |
| SPEC-05-AC-72 | partial | browser-mock | B:646-655 checks focus and one alert for the failure state; "announce once on entering each state" is not asserted for the other states |
| SPEC-05-AC-73 | met | unit | CS:54-67, 165-178 |
| SPEC-05-AC-74 | met | static | #16, #25; re-grep of `apps/web/src`: no match |
| SPEC-05-AC-75 | met | browser-mock | B:233-245; WS:181-182 |
| SPEC-05-AC-76 | met | browser-mock | B:686-694, 383, 609 |
| SPEC-05-AC-77 | met | browser-mock | B:696-717 |
| SPEC-05-AC-78 | partial | browser-mock | B:744-753 runs axe on nine states at 600, 1024, 1280. Not scanned: unverified, figures-not-updated, shift-gone, updating. Non-text contrast and the obscured-focus rule are not covered by the assertion |
| SPEC-05-AC-79 | met | browser-mock | B:659-684 |
| SPEC-05-AC-80 | met | browser-mock | B:696-717 (zoom emulated) |
| SPEC-05-AC-81 | not verified | manual | screen reader walkthrough owed |
| SPEC-05-AC-82 | met | browser-mock | B:202-204, 475, 565 |
| SPEC-05-AC-83 | met | browser-mock | B:199-210, 319-326 |

### Presentation and later criteria (AC-84 to AC-154)

| ID | Verdict | Mode | Evidence / gap |
| --- | --- | --- | --- |
| SPEC-05-AC-84 | met | browser-mock | B:137-141 |
| SPEC-05-AC-85 | met | browser-mock | B:142-149 |
| SPEC-05-AC-86 | met | browser-mock | B:146-153 |
| SPEC-05-AC-87 | met | browser-mock | B:154-155 |
| SPEC-05-AC-88 | met | browser-mock | B:156-160 |
| SPEC-05-AC-89 | partial | unit | WS:54-63 shows cleared choice and no write; "no announcement" is not asserted |
| SPEC-05-AC-90 | met | browser-mock | B:176-181 |
| SPEC-05-AC-91 | met | browser-mock | B:164-174 |
| SPEC-05-AC-92 | met | browser-mock | B:248-257 |
| SPEC-05-AC-93 | met | browser-mock | B:259-261 |
| SPEC-05-AC-94 | met | browser-mock | B:293-298 |
| SPEC-05-AC-95 | met | browser-mock | B:262-263 |
| SPEC-05-AC-96 | met | browser-mock | B:264-267 |
| SPEC-05-AC-97 | met | browser-mock | B:469, 490, 506, 523, 592, 622, 630 |
| SPEC-05-AC-98 | met | browser-mock | B:268-274 |
| SPEC-05-AC-99 | met | unit | LS:17-30 |
| SPEC-05-AC-100 | met | browser-mock | B:275-286 |
| SPEC-05-AC-101 | met | unit | LS:32-41 |
| SPEC-05-AC-102 | met | unit | LS:48-55 |
| SPEC-05-AC-103 | met | unit | LS:68-75; B:472-474 |
| SPEC-05-AC-104 | met | browser-mock | B:287-290, 321-322 |
| SPEC-05-AC-105 | met | browser-mock | B:240-244 |
| SPEC-05-AC-106 | partial | static | `confirm-copy.ts` holds no "Nothing is saved until you confirm."; no unit assertion that the review window has no other text |
| SPEC-05-AC-107 | met | browser-mock | B:596-600 (error tone) |
| SPEC-05-AC-108 | met | browser-mock | B:595; FS:74-80 |
| SPEC-05-AC-109 | met | browser-mock | B:601, 615-616 |
| SPEC-05-AC-110 | met | browser-mock | B:602 |
| SPEC-05-AC-111 | met | browser-mock | B:468-476 |
| SPEC-05-AC-112 | met | browser-mock | B:482-484 |
| SPEC-05-AC-113 | met | browser-mock | B:489-502 |
| SPEC-05-AC-114 | partial | browser-mock | B:505-517 covers one reason; the "these rules" text for two or more has no test (`confirm-states.ts:77`) |
| SPEC-05-AC-115 | met | browser-mock | B:489-518 |
| SPEC-05-AC-116 | met | browser-mock | B:561-566, 580-586 |
| SPEC-05-AC-117 | met | browser-mock | B:580-586 |
| SPEC-05-AC-118 | partial | browser-mock | B:591-614; the text without a `traceId` has no test (`confirm-states.ts:88`) |
| SPEC-05-AC-119 | met | browser-mock | B:603-611 |
| SPEC-05-AC-120 | met | unit | FS:30-48 |
| SPEC-05-AC-121 | met | unit | FS:50-57 |
| SPEC-05-AC-122 | met | browser-mock | B:621-627 |
| SPEC-05-AC-123 | partial | browser-mock | B:477, 500, 516, 567, 617, 626, 634; panel not asserted for unverified, figures-not-updated, shift-gone |
| SPEC-05-AC-124 | met | browser-mock | B:311-318 |
| SPEC-05-AC-125 | met | browser-mock | B:312, 542, 553-554 |
| SPEC-05-AC-126 | met | unit | FS:84-102; M:140 |
| SPEC-05-AC-127 | met | browser-mock | B:319-323 |
| SPEC-05-AC-128 | met | browser-mock | B:338-343 |
| SPEC-05-AC-129 | met | browser-mock | B:361-365, 404-408, 444-463; #26 |
| SPEC-05-AC-130 | met | browser-mock | B:358, 366-369 |
| SPEC-05-AC-131 | met | unit | LS:25-30; CS:110 |
| SPEC-05-AC-132 | met | unit | FS:117-130 |
| SPEC-05-AC-133 | met | unit | FS:132-147 |
| SPEC-05-AC-134 | met | unit | CS:123-141; FS:149-158 |
| SPEC-05-AC-135 | met | browser-mock | B:379-389, 423-425 |
| SPEC-05-AC-136 | met | browser-mock | B:359, 371-377 |
| SPEC-05-AC-137 | met | unit | CS:313-328 |
| SPEC-05-AC-138 | met | browser-mock | B:696-716 |
| SPEC-05-AC-139 | met | browser-mock | B:696-734 |
| SPEC-05-AC-140 | met | browser-mock | B:736-742 |
| SPEC-05-AC-141 | met | static | #25; re-grep of `confirm/`: no `@media` |
| SPEC-05-AC-142 | partial | unit | LS:169-174 spot-checks four strings; `confirm-copy.ts` matches the spec table on reading (static); owed: full-table unit assertion |
| SPEC-05-AC-143 | not verified | manual | owner side-by-side review owed |
| SPEC-05-AC-144 | met | browser-mock | B:429-463 |
| SPEC-05-AC-145 | met | unit | LS:77-81 |
| SPEC-05-AC-146 | met | browser-mock | B:538-544; CS:194-197 |
| SPEC-05-AC-147 | met | browser-mock | B:530-537 |
| SPEC-05-AC-148 | partial | unit | CS:198-199 (choice cleared); focus return and out-of-date marks not asserted |
| SPEC-05-AC-149 | met | browser-mock | B:379-389, 423-426; FS:160-188 |
| SPEC-05-AC-150 | met | browser-mock | B:410-422 |
| SPEC-05-AC-151 | met | browser-mock | B:639-644; FS:59-65 |
| SPEC-05-AC-152 | met | unit | LS:136-155; CS:94-112 |
| SPEC-05-AC-153 | met | browser-mock | B:629-637 |
| SPEC-05-AC-154 | met | browser-mock | B:520-528 |
| NFR-1 | met | api-live | CC:71-72, 219-261; race table |
| NFR-2 | met | unit | API:114-129; CS:271-283 |
| NFR-3 | met | browser-mock | B:113-117, 188-191, 175-181 |
| NFR-4 | met | api-live | CT:143, 549; CF:190, 383-395 |
| NFR-5 | met | manual | no image in the changed-file list; `docs/design-frames.md` lists the frames |
| NFR-6 | met | unit | FS:47, 95, 129 |
| CC-1 | met | contract | #1; evidence "Contract governance report" |
| CC-2 | met | contract | #1; M:136-145 |

## SPEC-01 criteria listed in the plan

| ID | Verdict | Mode | Evidence / gap |
| --- | --- | --- | --- |
| SPEC-01-AC-20 | met | api-live | CF:323-338 (the AC-376 precondition is absent, see below) |
| SPEC-01-AC-24 | partial | api-live | CT:625-639 asserts `DataIntegrityViolationException`, not SQLSTATE 23514, and no `OPTIMIZATION` row |
| SPEC-01-AC-31 | met | api-live | CT:234 |
| SPEC-01-AC-83 | met | api-live | CT:429-430, 449 |
| SPEC-01-AC-117 | met | api-live | CT:327-330 |
| SPEC-01-AC-118 | partial | api-live | CT:331 asserts no assignment row; audit row and version not asserted for a random or foreign `employeeId` (CF:354-355 covers the 23503 path only) |
| SPEC-01-AC-121, 128, 228 | met | api-live | CT:227-239 |
| SPEC-01-AC-130, 132, 134, 135, 178 | met | api-live | CC:290-464 with failing runs |
| SPEC-01-AC-185 | partial | api-live | CF:370-378: a new session stands for the restart; no process restart |
| SPEC-01-AC-232 | met | static | ARCH:62-68 |
| SPEC-01-AC-245 | partial | api-live | CT:429-432: only an in-scope ID and a malformed body; out-of-scope ID, random UUID, malformed path ID and body equality owed |
| SPEC-01-AC-246 | partial | api-live | CT:618 asserts the rejection; "before issuing any statement" not asserted |
| SPEC-01-AC-252 | partial | api-live | CT:317-333 uses `mara` (ICU only, `Fixtures.java:42`); no caller scoped to both departments (`noah`, line 45, is not used here) |
| SPEC-01-AC-274 | met | api-live | CF:340-356 |
| SPEC-01-AC-286 | met | api-live | CC:468-495 |
| SPEC-01-AC-288 | partial | api-live | CT:517-531 shows elapsed minutes only; limit 500, zone set of AC-482 and `WORKLOAD_LIMIT` not run |
| SPEC-01-AC-313 | partial | api-live | CC:415-420 runs after the failing races; CC:185-188 is empty |
| SPEC-01-AC-317 | met | api-live | CF:244-252 |
| SPEC-01-AC-374 | met | api-live | CC:117, 427-428 |
| SPEC-01-AC-383 | partial | api-live | CF:235-253 (42501); `RAISE_SQLSTATE` 53200 and 57014 not run (CF:64-65 has neither) |
| SPEC-01-AC-388 | partial | api-live | CF:274-319; `EXHAUST_POOL` in manual confirmation not run |
| SPEC-01-AC-389 | met | api-live | CF:286-288, 312-313 |
| SPEC-01-AC-395, 396, 397 | partial | api-live | CF:255-270; ledger F3; `traceId` in the log event not asserted |
| SPEC-01-AC-405 | met | api-live | CT:327 |
| SPEC-01-AC-406, 445 | met | api-live | CT:344, 402 |
| SPEC-01-AC-422 | met | api-live | CT:643-652 |
| SPEC-01-AC-455 | partial | api-live | CF:274-319; the failing runs the criterion requires "recorded first" (outermost-type classifier, logging configuration) are not recorded |
| SPEC-01-AC-506 | met | static | `NoFaultInjectionInMainTest` (surefire: 2 tests) |
| SPEC-01-AC-26, 27, 29, 66, 68, 71, 72, 78, 80, 291 | met | api-live | CT:186-214, 343-354, 366-414, 497-513, 562-573 |
| SPEC-01-AC-67, 183, 184 | met | api-live | CT:398-411, 152 |
| SPEC-01-AC-82 | not verified | api-live | no column assertion found in the files read; relies on the earlier schema slice |
| SPEC-01-AC-133, 136, 179, 192 | met | api-live | CC:283-285, 348-353, 395-397; CT:208-214 |
| SPEC-01-AC-248, 249, 251, 441 | met | api-live | CT:470-483, 327-328 |
| SPEC-01-AC-250 | partial | api-live | CT:329, 574-575; an out-of-scope assignment ID under an in-scope shift is not sent |
| SPEC-01-AC-253 | not verified | api-live | the criterion concerns optimization jobs; SPEC-05-AC-25 and the plan cite it, nothing in this slice can prove it (Timefold) |
| SPEC-01-AC-429, 430 | met | api-live | CT:143; CF:383-395 |
| SPEC-01-AC-433 | partial | api-live | CT:398-410: same actor and `noah`; no manager scoped only to the other department |

## SPEC-01 re-check: manual-path criteria missing from the plan

Requested by the plan's "Not checked" section. None of these IDs is in the plan's in-scope, out-of-scope or owed lists.

| ID | Subject | Verdict | Evidence / owed check |
| --- | --- | --- | --- |
| SPEC-01-AC-110 | locking-defect event on 23P01, 40P01, 55P03 | unmet | 23P01 met (CF:337); `AssignmentConfirmation.java:25,49` sends 55P03 and 40P01 to `failed()` without the event |
| SPEC-01-AC-114 | 40P01 or 55P03 answers 503, nothing persisted | partial | 55P03 CF:200-231; no live 40P01 probe |
| SPEC-01-AC-123 | MANDATORY operation without a transaction raises | not verified | no test for `AuditLog` append or the employee lock |
| SPEC-01-AC-124, 229 | employee lock: unknown ID raises; duplicate ID accepted | not verified | `WorkforceLockService.java` is new; no direct test |
| SPEC-01-AC-125 | one locking statement per employee lock call | met (api-live) | CT:236 |
| SPEC-01-AC-126, 230 | employee lock, opposite input orders, no 40P01 | not verified | no test |
| SPEC-01-AC-231 | batch shift lock, opposite orders | not verified | no test; may be assigned to the apply slice |
| SPEC-01-AC-127, 188, 233 | module boundaries | met (static) | ARCH:52-74, 152-167 |
| SPEC-01-AC-131 | state after the 3-slot race | met (api-live) | CC:283-285 |
| SPEC-01-AC-190 | audit `trace_id` equals the server `traceId` despite a client trace header | not verified | CT:213 checks the format only |
| SPEC-01-AC-234, 235 | post-failure re-read outside the failed transaction | not verified | no `isActualTransactionActive` or statement-order assertion |
| SPEC-01-AC-236 | check order CSRF, authentication, role, syntax, lookup, replay, business | partial | CT:425-432; syntax-before-lookup and lookup-before-replay not asserted |
| SPEC-01-AC-240 | CSRF rejection persists nothing | met (api-live) | CT:426-427, 449-450 |
| SPEC-01-AC-244 | no sensitive data in the log capture of every api-live test | not verified | see SPEC-05-AC-29 |
| SPEC-01-AC-247 | malformed body: equal 400 for in-scope, out-of-scope, random ID | not verified | no test |
| SPEC-01-AC-258 | a missed scoped lookup calls no `*Unscoped` read | not verified | no confirmation-path assertion |
| SPEC-01-AC-376 | 23P01 test first asserts the exclusion constraint exists | not verified | absent in CF:323-338 |
| SPEC-01-AC-378 | no 55P03 in passing races | met (api-live) | CC:254-256 |
| SPEC-01-AC-398 | no exception message in logs | partial | CF:225, 252, 266; not asserted for the temporary-failure set |
| SPEC-01-AC-393, 412 | 503 without `Retry-After`; 500 body members | met (api-live) | CF:219, 247-248 (393 on the 55P03 case) |
| SPEC-01-AC-431 | `traceparent` not echoed, including on a confirmation 500 | not verified | `AuthFlowTest.java:251-263` uses probe endpoints only |
| SPEC-01-AC-436 | no CORS allow headers on the confirmation path preflight | not verified | `AuthFlowTest.java:277-283` covers `auth/login` only |
| SPEC-01-AC-456 | exhausted pool at the confirmation boundary answers 503 | not verified | no `EXHAUST_POOL` run; `DatabaseFailure.java:35` classifies it |
| SPEC-01-AC-458 | 503 body has no other member | partial | not asserted by member list on the confirmation 503 |

## Plan steps

| Step | Verdict | Mode | Evidence / unmet condition |
| --- | --- | --- | --- |
| S1 | met | static | `docs/adr/0011-post-write-cache-update.md` (Proposed), ADR-0008 note, ADR README; owner approval recorded |
| S2 | met | contract | #1, #4, #5, #19; governance report (1.1.1) |
| S3 | unmet | api-live | done-when "planned minutes are zone-independent (AC-288)" not run; concealment variants of AC-245, AC-246, AC-252 partial |
| S4 | unmet | api-live | done-when "captured logs of a success and of each rejection" not met (SPEC-05-AC-29); restart replay substituted (SPEC-01-AC-185) |
| S5 | unmet | api-live | done-when "`deadlock_timeout` below the lock wait is asserted before the first race" not met; races and failing runs themselves are met |
| S6 | met | unit + browser-mock | FS; B:429-463, 591-644; #13, #18 budgets |
| S7 | met | unit | LS; API:114-129 |
| S8 | met | unit + static | CS; #16 (sign-out discard untested, SPEC-05-AC-65) |
| S9 | met | unit + browser-mock | WS:43-78; B:106-182 |
| S10 | partial | unit + browser-mock | "updating has no leave-page prompt" and "command in flight untouched" below 600 px not asserted (SPEC-05-AC-40, AC-43) |
| S11 | partial | unit + browser-mock | "each state renders ... exactly as listed": two copy variants untested (SPEC-05-AC-114, AC-118) |
| S12 | unmet | browser-mock | done-when "axe reports zero violations in each window state" not met (SPEC-05-AC-78); M:136-145 does not compare the resent `assignmentId` (B:569-572 does, for a lost reply) |
| S13 | met | browser-live | #23, #24 |
| S14 | unmet | manual | owner walkthroughs (SPEC-05-AC-69, 81, 143) not recorded; the page-behind differences are accepted by the main session, not by the owner |
| S15 | partial | static | #29; ac-map and docs updated; status of SPEC-05 still "approved" (`specs/2026-12-07-assignment-confirmation.md:3`, `specs/README.md:15`), which is right until verification closes; ac-map owed columns incomplete (below) |
| S16 | unmet | - | in progress: live scripts not rerun, reviews, self-review, hosted CI and PR text not recorded |

## Visual gate (captures against frozen frames)

All 16 pairs were opened. Only three captures (`panel-preview`, `unknown-checking`, `failure-no-access`) show the S14 fixes; the other 13 predate them.

| Row | Frames | Difference | Verdict | Mode / note |
| --- | --- | --- | --- | --- |
| V-1 | all 1280, 1024, 768, 640 | Page behind: "Weekly shift plan" with "Nurse · ICU" instead of "Weekly shift calendar"; fourth tile "Staff above the weekly limit / over 40 h per week" instead of "Above 40 h limit / per Berlin week"; "· Week 49" separator and shifted week controls; full name lists instead of "+25" | partial | manual; SPEC-04 screen, named in `docs/design-frames.md`; owner confirmation owed |
| V-2 | all with the panel | Panel header adds "Intensive Care Unit ·" to the role line, tighter line spacing, tabs and candidate cards about 6 to 10 px higher, smaller tab count badges | partial | manual; same origin as V-1, but the evidence S14 table names only the department text |
| V-3 | 1024, 768, 640 | Summary area behind the drawer differs (inline "Coverage 242 / 245" strip at 1024; day strip and tiles offset at 768 and 640) | partial | manual; not itemized in the S14 table |
| V-4 | `failure-support-ref` | Capture shows the warning triangle; frame shows the circle with "!" | not verified | fixed in code (FS:69-72, `inline-message.ts`); this capture was not retaken. The `failure-no-access` recapture shows the correct icon |
| V-5 | `failure-no-access` | none in the window | met | recapture |
| V-6 | `unknown-checking` | none in the busy layer (2 px between lines) | met | recapture |
| V-7 | `panel-preview` | "If confirmed" block matches (about 2 px lower with the panel bottom) | met | recapture |
| V-8 | the 13 older captures | "If confirmed" heading and "Clear choice" about 8 px higher and 10 px further left than drawn | not verified | explained by the fix in `confirm-preview.ts:31`; confirmed by the three recaptures only |
| V-9 | `sending`, `unknown-checking` | Week buttons are drawn greyed in the build, enabled in the frames | met | required by SPEC-05-AC-43; not named in the S14 table |
| V-10 | `review`, `review-zero-balance`, `1024-review`, `768-review`, `768-conflict-changed`, `conflict-changed`, `conflict-reason`, `unknown-notfound` | Window content, type, copy, actions match; edges within about 1 px | met | manual |
| V-11 | `conflict-ineligible`, `failure-support-ref` | Coverage figures behind the window (243 / 246 against 242 / 245) and reference characters differ | met | illustrative data |
| V-12 | `success` | Notification matches; focus ring on "Candidates" matches | met | manual; the F5 position above the block has no frame |
| V-13 | `640-review-long-names` | Frame draws a scroll bar, the headless capture shows none | met | FD-5 |

## ac-map check

- No row's verdict exceeds its evidence mode. AC-014 and AC-015 rest on api-live races; AC-018 and AC-021 stay `partial`.
- AC-004 to AC-009, AC-011 to AC-014, AC-016, AC-017 are `met` with owed column "—". For AC-012 and AC-013 the browser-live mode comes from a run before the F5 and S14 changes (#28 says so).
- AC-022 owed column does not name the copy review (SPEC-05-AC-69, AC-143), although its required mode includes "review". AC-020 does not name SPEC-05-AC-81.
- AC-021 cites "logs without names", which is only partly proven (SPEC-05-AC-29).
- No ac-map owed column carries the SPEC-01 gaps above (notably AC-110, AC-288, AC-395 to 397 / F3).

## Unplanned changes (outside the plan's owned paths)

| File | Note |
| --- | --- |
| `apps/web/src/app/app.routes.ts`, `app.routes.spec.ts` | route guard; recorded in Deviations W4 |
| `apps/web/src/app/shared/layout/navigation-lock.ts` | new; recorded W4 |
| `apps/web/src/app/shared/api/auth-boundary-interceptor.ts`, `.spec.ts` | 403 on write; recorded W3 |
| `apps/web/src/app/shared/api/read-failure.ts` | recorded W3 |
| `apps/web/src/app/shared/api/coverage-api.spec.ts` | test of an owned file |
| `contracts/fixtures/icu-demo/examples.ts` | not in the owned list; recorded in the evidence Log |
| `README.md` | recorded W5 |
| `docs/product/change-requests.md` | CR-004 addition, CR-005 and CR-006 drafts; no plan step names it and no deviation records it |
| `docs/plans/2026-12-04-shift-coverage-read.evidence.md` | under `docs/**`, no step names it |

## Missing or skipped checks

- `npm --prefix apps/web ci` and `npm --prefix contracts ci` (plan Checks table) have no recorded run.
- `test:browser-confirm-live`, `test:browser-coverage-live`, `test:browser-live` not rerun after the S14 fixes (#28).
- SPEC-01-AC-288 write-path zone run ("owed to S16") is absent from #27 and #28.
- `browser-mock-a11y.mjs` was not extended (recorded W4); the new axe coverage is B:744-753.
- Hosted CI on PR #17 not recorded.
- The live scripts are not in `.github/workflows/foundation.yml` (as the profile states).
- Owed as planned: SPEC-05-AC-69, AC-81, AC-143; SPEC-01-AC-384, 385; ledger F3; reduced motion on a device (optional).

## Discrepancies between the evidence file and the code

1. AC status says `ConfirmationTest` has 18 tests; the file and the surefire summary have 16.
2. SPEC-01-AC-288 appears both as `met` (line 85) and `not run` (line 89).
3. SPEC-05-AC-29 row claims log capture of "the 409s"; two of four are captured.
4. SPEC-01-AC-252, AC-245, AC-246, AC-24, AC-383, AC-388, AC-455, AC-313, AC-185 are listed `met`; the assertions cover less (rows above).
5. The SPEC-05-AC-3 row still says the criterion requires `X-HRM-Data-Source: live`; the criterion was reworded (F1).
6. CT:439-440 comment still says an owner decision on SPEC-05-AC-19 is owed; ledger F2 is closed.
7. SPEC-05-AC-89 and AC-106 have no AC status row.
8. The AC-36 group row still says "not yet reachable in the UI"; SPEC-05-AC-67, 142, 103, 148 remain `partial` from W3 without a later update.
9. The "Skipped or owed" table lists only the W1 compose check; later owed items are not in it.
10. The S14 text implies the 16 captures show the built screen; 13 predate the fixes (V-4, V-8).

## Supplied artifacts not read

- Diff files (`core-main.diff`, `core-test.diff`, `contract.diff`, `web.diff`): not opened; the changed files were read directly where cited, so unchanged-versus-changed lines were not compared.
- Surefire summaries: counts read; they carry no stdout, so the `NFR1 race=` lines and the failing-run counts rest on the evidence file.
- Not read line by line: contract examples, mock and contract tests, `ConfirmationFailureTest` support classes, `AssignmentController` and other persistence classes, several web components, ADR-0011 body. Contract verdicts rest on recorded checks.
- Board sources (`*.dc.html`): not usefully readable (single long lines); frames were compared as images.

---

# Round 2 (2026-12-10)

Scope: only the rows in the evidence section "Verify round 1 (2026-12-10): what changed" (checks #30 to #33). Everything else keeps its round 1 verdict and was not re-checked. No commands were run. The surefire reports agree with the test counts for the confirmation classes (`ConfirmationTest` 16, `ConfirmationFailureTest` 11, `ConfirmationZoneLimitTest` 1, `ConfirmationConcurrencyTest` 13, no failures). Line numbers below refer to the current files. ZL is `ConfirmationZoneLimitTest.java`.

## Round 2 verdict

**Not closed.** The SPEC-01-AC-110 code defect is fixed (`AssignmentConfirmation.java:27,52`), with a recorded failing run before the fix (#30). Of the rows claimed `met`, 23 are confirmed and 5 are `partial`: SPEC-01-AC-24, AC-383, AC-458 and SPEC-05-AC-43, AC-78. The rows claimed `partial` or `not verified` keep those verdicts; one of them, SPEC-01-AC-398, cites an assertion that cannot fail.

Open rows after round 2, within this scope:

1. SPEC-01-AC-24: the `OPTIMIZATION` assertion passes even without the actor requirement.
2. SPEC-01-AC-398: the temporary-failure message assertion searches for a string the fault never throws.
3. SPEC-05-AC-43: no assertion that "updating" has no navigation block.
4. SPEC-05-AC-78: non-text contrast, the obscured-focus rule and six of the nine viewports are not checked.
5. SPEC-01-AC-383, AC-458: body clauses asserted for only part of the cases.
6. Honest partials: SPEC-05-AC-57, AC-142, AC-148; SPEC-01-AC-185, 236, 388, 395 to 397, 455.
7. Not verified (ledger F6, owner decision): SPEC-01-AC-123, 124, 126, 190, 229, 230, 231, 234, 235, 244, 258, 431, 436, 456.

## Rows claimed `met`

| ID | Round 2 verdict | Mode | Assertion, or what is missing |
| --- | --- | --- | --- |
| SPEC-01-AC-110 | met | api-live | CF:195-200 (exactly one event, SQLSTATE and the response's `traceId`) used at CF:237 (55P03) and CF:298 (40P01); #30 failed both before the fix. 23P01: CF:385 asserts the count only; it logs through the same method (`AssignmentConfirmation.java:70-72`) |
| SPEC-01-AC-114 | met | api-live | CF:226-231 (55P03) and CF:294-297 (40P01, raised beneath the pool): 503, no assignment, version unchanged, no audit row |
| SPEC-01-AC-288 | met | api-live | ZL:26-35, 61-74: JVM `America/New_York`, session zone asserted `Asia/Kathmandu`, limit 500, 409 with `WORKLOAD_LIMIT`. Wall-clock arithmetic (480 minutes) or an ignored limit would answer 201 |
| SPEC-01-AC-24 | **partial** | api-live | CT:687-691. The `MANUAL` case is proven. The `OPTIMIZATION` case binds `expected_shift_version` = 1, which the same check constraint forbids for that source (`V001__workforce_access_scheduling.sql:120`), so the 23514 occurs with or without the missing actor. Owed: that case with a null expected version |
| SPEC-01-AC-118 | met | api-live | CT:323-324, 331-334: unknown and foreign employee, no audit row, version 1, no assignment |
| SPEC-01-AC-245 | met | api-live | CT:446-450: equal bodies for in-scope, out-of-scope, random and malformed ID and malformed body (in-scope 403 at CT:440) |
| SPEC-01-AC-246 | met | api-live | CT:664-666: role rejection and an empty statement capture |
| SPEC-01-AC-247 | met | api-live | CT:451-455: equal bodies for the three IDs (the in-scope malformed body is asserted 400 at CT:509) |
| SPEC-01-AC-250 | met | api-live | CT:611-612 (out-of-scope caller), CT:618-625 (foreign assignment ID under an in-scope shift) |
| SPEC-01-AC-252 | met | api-live | CT:327-329 with `noah`, scoped to both departments (`Fixtures.java:45`) |
| SPEC-01-AC-313 | met | api-live | `ConfirmationConcurrencyTest.java:409-415` runs at `@Order(0)`, before the first race at `@Order(1)` |
| SPEC-01-AC-376 | met | api-live | CF:375-377, before the confirmation |
| SPEC-01-AC-383 | **partial** | api-live | CF:306-313 runs 53200 and 57014 (500, `INTERNAL_ERROR`, nothing persisted). "Otherwise equal for every such cause" is not asserted: no body of these two is compared with another or with the 42501 body (CF:256-260). Owed: that comparison without `traceId` |
| SPEC-01-AC-433 | met | api-live | CT:406 (`noah`), CT:413-420 (`lena`, other department only, equal body, nothing persisted) |
| SPEC-01-AC-458 | **partial** | api-live | CF:235-236 asserts the member list for 55P03 only. The 40P01 test (CF:294-298) and the temporary set (CF:322-335) assert none; the contract's `Problem` also permits `reasonCodes` (`contracts/openapi.yaml:1748`), so response conformance (#31) does not cover it. Owed: the member list in those two tests |
| SPEC-05-AC-22 | met | api-live | CT:219-221: version 4 and the employee no longer eligible in the candidates read |
| SPEC-05-AC-29 | met | api-live | CT:569-582: success and eight rejections (four 409, 400, 401, 403, 404), no marker name, no body field, no `detail`. 503 and 500: name absent only (CF:233-234, 264-265, 336). The audit-row clause rests on the schema, which has no name or free-text column (`V002__optimization_audit.sql:123-136`, static) |
| SPEC-05-AC-40 | met | browser-mock | B:231-235 (review closes, no write), B:676-681 (in flight: layer stays) |
| SPEC-05-AC-43 | **partial** | browser-mock | B:684-686 (department disabled), B:687-692 (updating: Escape and outside click ignored, actions disabled, no leave prompt). The check's name says "without a navigation block", but no navigation is attempted while updating; a lock held during "updating" would pass (code is correct: `confirm-controller.ts:233`). Owed: one in-app or Back navigation in that state |
| SPEC-05-AC-56 | met | browser-mock + unit | B:696-706 (`ASSIGNMENT_ID_REUSED`, `CSRF_INVALID`); token refresh at CS:218-226 |
| SPEC-05-AC-72 | met | browser-mock | B:663-674: one alert and focus inside for ten states; B:650-659 (focus to the heading). Focus in "updating" is not asserted |
| SPEC-05-AC-78 | **partial** | browser-mock | B:802-811 now runs axe on the preview, 13 window states and the notification at widths 600, 1024, 1280. Still without an assertion: non-text contrast of 3:1 and the unobscured focus indicator (SC 2.4.11), both named by the criterion; of the SPEC-04 NFR-1 viewports from 600 px up, 640x400, 768x1024, 890x626, 1280x560, 1440x900 and 1920x1080 are not scanned |
| SPEC-05-AC-123 | met | browser-mock | B:663-673: choice and block kept or cleared per state, including unverified, figures-not-updated and shift-gone |
| SPEC-05-AC-65 | met | unit | CS:293-302 (discarded on sign-out, kept on an ended session), CS:304-321 (same and other user) |
| SPEC-05-AC-89 | met | unit | WS:60-66: no announcement, no write |
| SPEC-05-AC-106 | met | unit | LS:179-182: the review view has only title, facts, table and actions; the dropped line is not in the string table |
| SPEC-05-AC-114 | met | browser-mock + unit | LS:184-188: "these rules" and two reasons (plural variant at unit only) |
| SPEC-05-AC-118 | met | browser-mock + unit | LS:190-194: the no-reference text and no trace ID; the constant matches the spec wording (`confirm-copy.ts:56`) |

## Rows claimed `partial` or `not verified`

| ID | Round 2 verdict | Mode | Is the statement honest? |
| --- | --- | --- | --- |
| SPEC-05-AC-148 | partial | unit + browser-mock | Mostly. B:708-713 asserts the cleared choice and that focus is not on the body. The out-of-date marks are not asserted, and neither is the focus target of AC-75 |
| SPEC-05-AC-57 | partial | browser-live + unit | Yes. The unit proof is the classification only (LS:131). #33 records the live run on the current tree |
| SPEC-05-AC-142 | partial | unit | Yes (LS:170-175 are spot checks) |
| SPEC-01-AC-185 | partial | api-live | Yes (CF:418-419) |
| SPEC-01-AC-236 | partial | api-live | Yes |
| SPEC-01-AC-398 | partial | api-live | No for the temporary cases. CF:336 asserts the log does not contain "injected", but the fault's message is "sensitive-marker" (`BeneathPoolFaults.java:75`), so the assertion cannot fail. The 40P01 and 53200/57014 tests assert no message either. Lock (CF:233) and permission (CF:264) are asserted. Owed: assert absence of "sensitive-marker" |
| SPEC-01-AC-388, 455, 395 to 397 | partial | api-live | Yes: no `EXHAUST_POOL` run, AC-455 failing runs not recorded, ledger F3 |
| SPEC-01-AC-123, 124, 126, 190, 229, 230, 231, 234, 235, 244, 258, 431, 436, 456 | not verified | api-live | Yes; 14 IDs, matching ledger F6 |

## Discrepancies between the evidence file and the code (round 2)

1. The row "SPEC-01-AC-24, ... 458" says `met`; AC-24, AC-383 and AC-458 are `partial`.
2. The row "SPEC-05-AC-40, 43, ... 123" says `met`; AC-43 and AC-78 are `partial`. Its note on AC-78 names non-text contrast but not the obscured-focus rule or the unscanned viewports.
3. The SPEC-01-AC-236, 398 row says message absence is asserted for the temporary cases; it is not (CF:336).

## Not re-checked

Plan steps, the visual gate (including the captures retaken under #33), the ac-map and all other round 1 rows are not listed in the evidence section and keep their round 1 text. Steps S10 and S12 rest partly on SPEC-05-AC-43 and AC-78, which are still `partial`.
