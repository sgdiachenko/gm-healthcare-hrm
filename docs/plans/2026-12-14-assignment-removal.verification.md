# Verification: Controlled removal of one assignment (CR-006), round 2 of 2

Plan: `docs/plans/2026-12-14-assignment-removal.md` · Evidence: `docs/plans/2026-12-14-assignment-removal.evidence.md` (checks 1-27) · Baseline: `docs/product/v0.2.4/`.

Method: I ran no commands. Round 2 re-checks only the requested rows (V2 to V7, S9, S12, SPEC-06-AC-131 to 133 visual, round 1 discrepancies); all other rows are carried over from round 1 unchanged. Visual verdicts rest on the regenerated pairs under `scratchpad/parity/pairs/` (frame left, app right) and the four SPEC-05 pairs `confirm-*.png`.

## Verdict

Not closed, but the code-level findings of round 1 are closed. All six stale-capture rows (V2 to V7) now show the drawn state. Open: one plan/spec versus frame conflict (V5/V6 button emphasis, not decided), the 640 x 400 footer not visible in its capture, VoiceOver (manual, not run), AC-028 (owed to Timefold), and S14 reviews.

## Matrix: baseline IDs (changed rows only; the rest as round 1)

| ID | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| FR-008, FR-007 UI part | met (backend and UI states V2 to V7, V9, V10); VoiceOver owed | api-live, browser-mock, browser-live | round 1 rows plus the pairs below |
| AC-023 | met (VoiceOver SPEC-06-AC-100, 116 not run: manual, owed) | api-live, browser-mock | unchanged, visual rows now met |
| AC-028 | partial | static, api-live (version bump) | unchanged: SPEC-06-AC-28, 49, 51, 52, 53 owed to Timefold |
| SPEC-06-AC-131 to 133 | partial | browser-mock, manual | see rows V11 to V14 |

## Matrix: plan steps (changed rows)

| Step | Done condition | Verdict | Evidence |
| --- | --- | --- | --- |
| S3 | V001-V006 unchanged | met | check #25 (`git diff --stat` empty for V001-V006 and seed files); the round 1 gap is closed |
| S9 | Browser-mock scripts, axe at all widths, computed-style checks | partial | `remove.mjs` 41/41 (#27) with axe at the listed widths; `browser-mock-a11y.mjs` still has no removal states (#13, #22) and `remove.mjs` runs on 4201, not `start:mock`: the plan's wording names the a11y script, equivalent coverage sits in `remove.mjs`. Not changed since round 1 |
| S12 | 17 frames plus 5 SPEC-05 frames at 1024, 768, 640; exploratory pass; VoiceOver; ac-map | partial | 17 of 17 removal pairs compared (rows V2 to V10); 4 of 5 SPEC-05 pairs compared (V11 to V14); the fifth (zero balance) is not drawn, covered by unit test (V15). Exploratory pass in evidence Log S12. VoiceOver not run (owed, listed). `ac-map.md` updated. Open: V5/V6 conflict, V13 footer |

## Matrix: visual rows (frame left, app right)

| Row | Pair | Difference | Verdict |
| --- | --- | --- | --- |
| V1 | all | header logo, calendar title, sample data | accepted per `docs/design-frames.md` (unchanged) |
| V2 | `assigned-empty.png` | Frame: "36 free slots" row, "Nobody is assigned yet" centred below. App: "3 free slots" row with "View candidates", "Nobody is assigned yet" centred below. Only data and the success notification differ | met |
| V3 | `already-removed.png` | "Removal not completed" window, info message "David Wagner is no longer assigned to this shift", shift/when/employee table, Close: same as frame; roster behind is updated; only data differs | met |
| V4 | `shift-started.png` | "The shift has started. Nothing was removed." error message, table, Close, chosen card behind with "Clear choice" and "Review removal": same as frame | met |
| V5 | `unknown-notfound.png` | Warning message, table, footer Close and Try again present. Frame draws "Try again" primary (blue); app draws it secondary (outlined), per SPEC-06-AC-148. The extra "Shifts with gaps" row and data differ by rule | not verified: plan <-> baseline conflict (spec text vs frame) |
| V6 | `figures-not-updated.png` | Message copy and footer match. "Try again" primary in frame, secondary in app: same conflict as V5. Support reference "feedbeef" and the "This plan may be out of date" banner behind are allowed by SPEC-06-AC-151 and SPEC-04 and are not judged as defects | not verified: plan <-> baseline conflict (spec text vs frame); the support-reference and banner parts are met |
| V7 | `not-available.png` | "Shift not available" notification and the same text; the list shows no chosen card and no clipped buttons (SPEC-06-AC-157, choice cleared); only data differs | met |
| V8 | `review.png`, `review-select-open.png`, `conflict-changed.png`, `sending.png`, `unknown-checking.png` | unchanged from round 1 | accepted (extra "Shifts with gaps" row by rule) |
| V9 | `success.png` | unchanged | met |
| V10 | `failure-support-ref.png`, `failure-no-access.png`, `panel-open.png`, `panel-focus.png`, `assigned-row.png` | unchanged | met |
| V11 | `confirm-1024-review.png` | Same shell, title, facts table, Before/After table and footer; removal adds the reason field and a disabled "Confirm removal"; window top offset follows content height | met (SPEC-06-AC-131) |
| V12 | `confirm-768-review.png` | Same shell, header, table and footer at 768; reason field added; no sideways overflow visible | met (SPEC-06-AC-131) |
| V13 | `confirm-768-conflict-changed.png` | Message tone, "Updated" badges on the changed rows, Back and primary confirm button match; reason "Unavailable" kept | met (SPEC-06-AC-132) |
| V14 | `confirm-640-review-long-names.png` | Long name wraps in the facts table and in the section heading in both; no sideways scroll. Frame shows the scrolled-to-end body with the pinned footer; the app capture is scrolled to the top and its footer is not visible within the 400 px viewport | not verified for the pinned footer at 640 x 400 (capture does not show it); name wrapping met. Owed: a capture scrolled to the end, or the `remove.mjs` AC-131 assertion cited |
| V15 | zero balance frame | not drawn as a pair | SPEC-06-AC-133 met by unit test (owner decision, evidence Log S14); not a visual verdict |

## Deferred and owed (not a miss)

- CR-007: SPEC-06-AC-14, 15, 16, 61, optional part of 119.
- CR-008 removal from started shifts.
- AC-028 owed checks: SPEC-06-AC-28, 49, 51, 52, 53 (Timefold slice).
- VoiceOver SPEC-06-AC-100, 116: manual, not run.
- AC-104 live run used libfaketime (demo seed has no future week).

## Unplanned changes (files outside the plan's owned paths)

Now listed in the evidence section "Unplanned changes" and matching my round 1 list: `docs/product/change-requests.md`, `specs/README.md` (not covered by any owned path), `confirm-card.ts` and `confirm-window.ts` (SPEC-05 focus ring change), `shift-details.ts`, `coverage-page.css`, `scripts/coverage/support.mjs`. Row closed as discrepancy; the files remain outside the plan's owned paths and need the owner's acceptance at the two-sided check.

## Recorded checks missing or skipped

- Closed: V001-V006 diff (#25).
- `npm --prefix evals run eval:static` (#15) ran before the S14 doc edits: re-run needed after any further change.
- Plan S5 named seven response files, six exist (recorded deviation).
- `test:browser-mock-errors` exit 0, counts not recorded.

## Discrepancies between the evidence file and the code or artifacts (round 1 rows)

1. Empty Assigned tab claim (round 1 item 1): closed, pair `assigned-empty.png` matches the evidence.
2. Schema test counts (item 2): check #26 records `SchemaIntegrationTest` 6 plus `RemovalSchemaTest` 13 = 19 and states that the "26/26" and "13/13" figures came from other selections and were not reconciled. Remains a recorded, unreconciled note, not a failed check; evidence Log S6 line "schema tests 26/26" is still in the file.
3. a11y script scope (item 3): unchanged, see S9.
4. AC status table (item 4): closed, the table now holds the per-AC rows; header still reads "Verify round 0/2".
5. `hrm-s13b` timeout (item 5): unchanged, cause not proven, recorded in #24.
6. Evidence Log S12 states the six frames were compared by eye and the rest by assertions; round 2 supersedes this with 17 of 17 pairs (Log S14 round 1).

## Artifacts I could not read

None. All 21 pair images opened. Not supplied: the zero-balance pair (by decision).

## Open row IDs

V5 and V6 (not verified: plan <-> baseline conflict, spec text vs frame; owner decision, I did not pick a side); V14 (640 x 400 footer not shown in capture); S12 (partial: V5, V6, V14, VoiceOver); S9 (partial: a11y script scope); AC-028 (partial, Timefold); S14 (reviews pending); SPEC-06-AC-100, 116 (manual, owed); CR-007 criteria (deferred); AC-104 (libfaketime condition); discrepancy 2 (schema counts not reconciled, note only).
