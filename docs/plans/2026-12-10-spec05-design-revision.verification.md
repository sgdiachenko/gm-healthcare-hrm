# Verification: SPEC-05 design revision of 2026-12-10 and SPEC-02 R4

Plan: `docs/plans/2026-12-10-spec05-design-revision.md` · Evidence: `docs/plans/2026-12-10-spec05-design-revision.evidence.md` · Diff base: db3d322 · Date: 2026-12-10 · Round 2 (fix commit cbebe9e)

Round 2 re-checked only SPEC-05-AC-86, -144, -158, -161, step S4 and the fixes for review findings F1 and F3. All other rows are as of round 1.

## Verdict

Not complete. AC-86, AC-144, AC-158 and AC-161 are now `met`. Step S4 stays `unmet` because part of its parity comparison is not done, only recorded as owed. AC-143 and the visual rows are `not verified`. The F1 and F3 fixes are sound. No checks were run by the verifier; check numbers refer to the evidence file.

No contract or backend change is in scope, and no in-scope row makes a concurrency, replay, audit, server authorization or Timefold claim, so none needs `api-live`. The plan names no individual FR, BR or OPT row in its Scope, so the matrix has none. No plan to baseline conflict was found for the rows checked.

Paths below are relative to `apps/web/`. `confirm.mjs` is `scripts/coverage/confirm.mjs`; specs without a path are under `src/app/features/coverage/confirm/`. Line numbers of `confirm.mjs` in rows not re-checked in round 2 are those of round 1 and have since shifted.

## Plan steps

| Row | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| S1 shared message and sign-in refusals | met | unit, static, browser-mock | Checks 1-3, 5-7. `src/app/features/auth/sign-in.html:18,24-26`; `src/app/features/auth/sign-in.spec.ts:163-195`; `scripts/browser-mock-errors.mjs:5-27,81,135-143`. A search finds no `ui/icon` or `ui/inline-message` import into coverage. |
| S2 candidate card with animation | met | unit, browser-mock | Checks 9-11. `confirm-window.spec.ts:48-82`; `confirm.mjs:148-360`. Two done-when items are shown differently than worded: "no pinned block" is asserted only in the browser, not in a unit test; "the last card is scrolled into view" is exercised on the seventh card, not the last. |
| S3 button heights and notification position | met | unit, browser-mock | Checks 9, 10, 13. The "fails before this step" condition rests on a one-off probe (check 13), not on a run of the committed assertions. |
| S4 closeout | unmet | manual, browser-live, static | Now met: review results are recorded (evidence review ledger F1-F7; `docs/plans/2026-12-10-spec05-design-revision.reports.md`), with F1 and F3 fixed and the open F4 and F6 rated SUGGESTION, so no open blocker. Live runs (checks 14, 15), `eval:static` (check 16) and AC-143 listed as owed stand. Still not met: the done-when requires the side-by-side of all 17 frames and the two sign-in boards at 1x and 2x. `confirm-1280-review-zero-balance`, both sign-in boards and the 2x comparison are listed as owed (evidence "Skipped or owed"). The done-when allows "listed as owed" only for the AC-143 walkthrough. To close: do the comparison, or have the owner amend the done-when. |

## SPEC-05 criteria

| ID | Verdict | Mode | Evidence / owed check |
| --- | --- | --- | --- |
| AC-33 | met | browser-mock | `confirm.mjs:117-123`; check 10 |
| AC-35 | met | browser-mock | `confirm.mjs:124-128` (moves to the other card, no request) |
| AC-36 | met | unit | `confirm-logic.spec.ts:33-55`; `confirm-model.ts` `previewOf`; check 9 |
| AC-37 | met | browser-mock, unit | `confirm.mjs:364-372,678`; `confirm-controller.spec.ts:55-63` |
| AC-73 | met | unit | `confirm-controller.spec.ts:55-68`; card open after a 409: `confirm.mjs:668-669` |
| AC-76 | met | browser-mock | `confirm.mjs:949-979` (32 at 1280 and 600, 40 at 390, Dismiss both), copy button 24 at `:801` |
| AC-78 (regression) | met | browser-mock | `confirm.mjs:1030-1039`, widths 600, 1024, 1280 |
| AC-79 (regression) | met | browser-mock | `confirm.mjs:922-947` |
| AC-82 | met | browser-mock | `confirm.mjs:172,201-204,380-382,667,757-758` |
| AC-84 | met | browser-mock | `confirm.mjs:151-155` |
| AC-85 | met | browser-mock | `confirm.mjs:165-169` |
| AC-86 | met | browser-mock | `confirm.mjs:156-163`; baseline alignment `:177`; forced narrow line puts the value 2 px below the label at the same left edge `:178-181`; check 18 |
| AC-87 | met | browser-mock | `confirm.mjs:167-176` |
| AC-88 | met | browser-mock | `confirm.mjs:183-187` |
| AC-89 | met | unit | `confirm-window.spec.ts:71-82`; no request also in the browser check of AC-90 and AC-91 |
| AC-90 | met | browser-mock | `confirm.mjs:216-218` |
| AC-91 | met | browser-mock | `confirm.mjs:184-214` |
| AC-96 | met | browser-mock | `confirm.mjs:442-445,967-968` |
| AC-102 | met | unit | `confirm-logic.spec.ts:48-54`; no balance in the card: `confirm-window.spec.ts:52` |
| AC-104 | met | browser-mock | `confirm.mjs:465-468,499-500,957-967` |
| AC-111 | met | browser-mock | `confirm.mjs:660-672` |
| AC-123 | met | browser-mock | `confirm.mjs:863-873` (choice and open card per state) |
| AC-129 | met | browser-mock | `confirm.mjs:539-542,589-591,641-656` |
| AC-130 | met | browser-mock | `confirm.mjs:536-552`; shadow room `:543-547`; `src/app/features/coverage/ui/notification-region.ts:30` |
| AC-135 | met | browser-mock | `confirm.mjs:562-573,606-608,970-977` |
| AC-139 | met | browser-mock | `confirm.mjs:981-1020` |
| AC-142 | met | unit | `confirm-logic.spec.ts:168-173` asserts the revised panel row; `confirm-copy.ts:6-10` matches it |
| AC-143 | not verified | manual | Owner walkthrough owed |
| AC-144 | met | browser-mock | `confirm.mjs:669-684`: an action set up under a notification is focused with `preventScroll`, so only `ui/notification-region.ts:51-61` can move it, and it ends up clear. `:686-702`: with two tall notifications the last card's action scrolls above both (failed before the fix, check 17: 662 px against 556 px). `:648-660` for one notification. Check 18. |
| AC-150 (regression) | met | browser-mock | `confirm.mjs:587-610` |
| AC-152 | met | unit | `confirm-controller.spec.ts:95-142`; `confirm-logic.spec.ts:135-153` |
| AC-155 | met | browser-mock | `confirm.mjs:266-270` |
| AC-156 | met | browser-mock | `confirm.mjs:271-277` |
| AC-157 | met | browser-mock | `confirm.mjs:262-267` |
| AC-158 | met | browser-mock | Close and open in the first frame `confirm.mjs:288-291`; a card opening below the edge is scrolled into view in the first frame `:292-300`; check 18 |
| AC-159 | met | browser-mock | `confirm.mjs:288-302` (read about 380 ms after the last key) |
| AC-160 | met | browser-mock | `confirm.mjs:304-323`. Disclosed limit: a key pressed before the next rendered frame still meets the previous card (evidence log); the check waits one frame. |
| AC-161 | met | browser-mock | Whole card by the least distance, page not scrolled `confirm.mjs:361-364`; focus stays `:365`; a card higher than the list shows its top `:366-370`; check 18 |
| AC-162 | met | browser-mock | `confirm.mjs:373-379` onward ("Clear choice" path; the other triggers share `collapse()`) |
| NFR-7 | met | browser-mock | `confirm-card.ts:7-8`; computed `0.2s` and `0.15s` at `confirm.mjs:267,283` |
| AC-71 (script update) | met | browser-live | `scripts/coverage/confirm-live.mjs:26-31`; check 15 |

## SPEC-02 R4

| ID | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-02-AC-60 | met | browser-mock | `scripts/browser-mock-errors.mjs:5-27` for all four refusals; check 7. "Above the fields" rests on template order (`sign-in.html:24-26` before the fields), not on a browser assertion. |
| SPEC-02-AC-61 | met | browser-mock, unit | `browser-mock-errors.mjs:135`; `sign-in.spec.ts:163-195` |
| SPEC-02-AC-62 | met | unit | `sign-in.spec.ts:195`; after a real Retry also `browser-mock-errors.mjs:140-143` |
| SPEC-02-AC-63 | met | browser-mock | `browser-mock-errors.mjs:81,137-140`. Network error and 500 share the 503 branch (`src/app/shared/api/auth-session.ts:159`) and are not driven separately. |

## Review fixes F1 and F3

- F1, `src/app/shared/ui/inline-message.ts`: sound. The host binding `[attr.title]: null` removes the static attribute a caller leaves on the host, while the `title` input still receives the value; the property-bound caller (`confirm-window.ts:40`) is unaffected. `sign-in.spec.ts` asserts the attribute is absent for all four refusals and failed before (check 17).
- F3, `ui/notification-region.ts:62-70` and `shift-details.ts` `room`: sound for the finding. The measured value is the distance from the top of the highest notification to the viewport bottom, the list gets that plus 16 px, it follows size changes of the region through `ResizeObserver`, and it returns to 0 when the region empties or is destroyed. The browser check failed before and passes after (checks 17, 18). jsdom has no `ResizeObserver`, so only the browser check covers it.
- F3 residual, inferred from CSS and not observed or tested: the padding is not capped. When many notifications fill the region to its maximum height, the padding approaches the viewport height; a box cannot be smaller than its padding, so `.body` could grow past the panel. Capping the padding, or checking a full region on a short viewport, would settle it. It does not change the AC-144 verdict.

## Visual rows

No mockup images or running-app screenshots were supplied to the verifier, so nothing was compared. The parity table in the evidence file is the main session's record, not verified here.

| Row | Verdict | Mode | Note |
| --- | --- | --- | --- |
| V1: 17 `confirm-*` frames against the app | not verified | manual | Evidence file reports 16 captured, compared by eye at 1x |
| V2: `Login-1280-wrong-credentials`, `Login-mobile-wrong-credentials` against the app | not verified | manual | Evidence file says not compared with a board image |

## Unplanned changes

- No changed file in the supplied lists or diffs is outside the plan's owned paths. `contracts/`, `services/`, `shared/api/` and `confirm-controller.ts` do not appear in either source diff.
- `confirm-window.ts` (focus is not returned to an opener inside `[inert]`) is inside the owned paths but in no step's file list; the evidence log records it. No browser check names this case; the log cites the unit case "shift is full" (`confirm-window.spec.ts:187`).

## Recorded checks missing or skipped

- Run 18 does not list `build` or `build:mock`, which the plan's "Checks" table names for the code waves; they are not recorded after commit cbebe9e.
- The live runs (checks 14, 15) were made at commit 6ab1b6b and are not recorded again after the source changes of cbebe9e.
- Parity: zero-balance frame, both sign-in boards and the 2x comparison are owed (see S4).
- AC-81 stays owed to the owner (out of scope).

## Discrepancies between the evidence file and the code

- The AC-144 row cites "checks 17 and 18" for focus under a notification and for two tall notifications; check 17 records a failing run only for the two-notification case (and F1). The focus behavior predates the fix, so no failing run is expected for it.
- The title of the unit test at `confirm-window.spec.ts:48` says "nothing pinned under the list"; the body does not assert it.

## Artifacts not read

- Design frames and app captures (canvas assets; none supplied).
- Check output logs: only the exit codes and notes in the evidence file were available.
