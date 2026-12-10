# Verification: SPEC-05 design revision of 2026-12-10 and SPEC-02 R4

Plan: `docs/plans/2026-12-10-spec05-design-revision.md` · Evidence: `docs/plans/2026-12-10-spec05-design-revision.evidence.md` · Diff base: db3d322 · Date: 2026-12-10

## Verdict

Not complete. No behavior in scope was found broken. Four criteria are `partial` because a clause has no check (AC-86, AC-144, AC-158, AC-161), step S4 is `unmet`, and AC-143 and the visual rows are `not verified`. No checks were run by the verifier; check numbers refer to the evidence file.

No contract or backend change is in scope, and no in-scope row makes a concurrency, replay, audit, server authorization or Timefold claim, so none needs `api-live`. The plan names no individual FR, BR or OPT row in its Scope, so the matrix has none. No plan to baseline conflict was found for the rows checked.

Paths below are relative to `apps/web/`. `confirm.mjs` is `scripts/coverage/confirm.mjs`; specs without a path are under `src/app/features/coverage/confirm/`.

## Plan steps

| Row | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| S1 shared message and sign-in refusals | met | unit, static, browser-mock | Checks 1-3, 5-7. `src/app/features/auth/sign-in.html:18,24-26`; `src/app/features/auth/sign-in.spec.ts:163-195`; `scripts/browser-mock-errors.mjs:5-27,81,135-143`. A search finds no `ui/icon` or `ui/inline-message` import into coverage. |
| S2 candidate card with animation | met | unit, browser-mock | Checks 9-11. `confirm-window.spec.ts:48-82`; `confirm.mjs:148-360`. Two done-when items are shown differently than worded: "no pinned block" is asserted only in the browser (`confirm.mjs:153`), not in a unit test; "the last card is scrolled into view" is exercised on the seventh card (`confirm.mjs:336`), not the last. |
| S3 button heights and notification position | met | unit, browser-mock | Checks 9, 10, 13. `confirm.mjs:539-547,627-656,949-979`. The last-card check follows the plan's reading of AC-144 (scroll to the end, then focus). The "fails before this step" condition rests on a one-off probe (check 13), not on a run of the committed assertions. |
| S4 closeout | unmet | manual, browser-live, static | Done: live runs (checks 14, 15), `eval:static` (check 16), `AGENTS.md:21,25`, AC-143 listed as owed. Not met: the two sign-in failure boards were not compared; `confirm-1280-review-zero-balance` was not captured (16 of 17 frames); comparison was at 1x only, the done-when says 1x and 2x; the routed reviews (architecture-reviewer, /code-review) have no recorded result (empty review ledger). |

## SPEC-05 criteria

| ID | Verdict | Mode | Evidence / owed check |
| --- | --- | --- | --- |
| AC-33 | met | browser-mock | `confirm.mjs:117-123`; check 10 |
| AC-35 | met | browser-mock | `confirm.mjs:124-128` (moves to the other card, no request) |
| AC-36 | met | unit | `confirm-logic.spec.ts:33-55`; `src/app/features/coverage/confirm/confirm-model.ts` `previewOf`; check 9 |
| AC-37 | met | browser-mock, unit | `confirm.mjs:364-372,678`; `confirm-controller.spec.ts:55-63` |
| AC-73 | met | unit | `confirm-controller.spec.ts:55-68`; card open after a 409: `confirm.mjs:668-669` |
| AC-76 | met | browser-mock | `confirm.mjs:949-979` (32 at 1280 and 600, 40 at 390, Dismiss both), copy button 24 at `:801` |
| AC-78 (regression) | met | browser-mock | `confirm.mjs:1030-1039`, widths 600, 1024, 1280 |
| AC-79 (regression) | met | browser-mock | `confirm.mjs:922-947` |
| AC-82 | met | browser-mock | `confirm.mjs:172,201-204,380-382,667,757-758` |
| AC-84 | met | browser-mock | `confirm.mjs:151-155` |
| AC-85 | met | browser-mock | `confirm.mjs:165-169` |
| AC-86 | partial | browser-mock | `confirm.mjs:156-163` covers indent, gap, copy and styles. Owed: an assertion for "same baseline" and for the value moving 2 px below the label where both do not fit (only CSS at `confirm-card.ts:50`). |
| AC-87 | met | browser-mock | `confirm.mjs:167-176` |
| AC-88 | met | browser-mock | `confirm.mjs:177-181` |
| AC-89 | met | unit | `confirm-window.spec.ts:71-82`; no request also at `confirm.mjs:215-222` |
| AC-90 | met | browser-mock | `confirm.mjs:216-218` |
| AC-91 | met | browser-mock | `confirm.mjs:184-214` |
| AC-96 | met | browser-mock | `confirm.mjs:442-445,967-968` |
| AC-102 | met | unit | `confirm-logic.spec.ts:48-54`; no balance in the card: `confirm-window.spec.ts:52` |
| AC-104 | met | browser-mock | `confirm.mjs:465-468,499-500,957-967` |
| AC-111 | met | browser-mock | `confirm.mjs:660-672` |
| AC-123 | met | browser-mock | `confirm.mjs:863-873` (choice and open card per state) |
| AC-129 | met | browser-mock | `confirm.mjs:539-542,589-591,641-656` |
| AC-130 | met | browser-mock | `confirm.mjs:536-552`; shadow room `:543-547`; `src/app/features/coverage/ui/notification-region.ts:27` |
| AC-135 | met | browser-mock | `confirm.mjs:562-573,606-608,970-977` |
| AC-139 | met | browser-mock | `confirm.mjs:981-1020` |
| AC-142 | met | unit | `confirm-logic.spec.ts:168-173` asserts the revised panel row; `confirm-copy.ts:6-10` matches it |
| AC-143 | not verified | manual | Owner walkthrough owed |
| AC-144 | partial | browser-mock | Scroll room: `confirm.mjs:627-639`, `shift-details.ts` `.body.room` (112 px). The "THEN the page shall scroll it" clause is not exercised: `:632` scrolls to the end before focusing, and `:619` calls `scrollIntoView` itself, so neither check depends on `ui/notification-region.ts:48-57`. Owed: focus a card action that lies entirely under a notification, without a scripted scroll, and assert it ends up not entirely covered. The 112 px is checked with one short notification only (plan reading); two stacked or a taller one is not checked. |
| AC-150 (regression) | met | browser-mock | `confirm.mjs:587-610` |
| AC-152 | met | unit | `confirm-controller.spec.ts:95-142`; `confirm-logic.spec.ts:135-153` |
| AC-155 | met | browser-mock | `confirm.mjs:266-270` |
| AC-156 | met | browser-mock | `confirm.mjs:271-277` |
| AC-157 | met | browser-mock | `confirm.mjs:262-267` |
| AC-158 | partial | browser-mock | Close and open in the first frame: `confirm.mjs:280-286`. Owed: under reduced motion, the AC-161 scroll happens without animation (code path `confirm-card.ts` `expand` calls `reveal()`; no check). |
| AC-159 | met | browser-mock | `confirm.mjs:288-302` (read about 380 ms after the last key) |
| AC-160 | met | browser-mock | `confirm.mjs:304-323`. Disclosed limit: a key pressed before the next rendered frame still meets the previous card (evidence log); the check waits one frame. |
| AC-161 | partial | browser-mock | Whole card visible by the least distance, page not scrolled: `confirm.mjs:326-349`. Owed: "without moving focus" (`:340-342` stores `window.__focus` and never asserts it) and the card higher than the region (top edge shown). |
| AC-162 | met | browser-mock | `confirm.mjs:352-360` ("Clear choice" path; the other triggers share `collapse()`) |
| NFR-7 | met | browser-mock | `confirm-card.ts:7-8`; computed `0.2s` and `0.15s` at `confirm.mjs:267,277` |
| AC-71 (script update) | met | browser-live | `scripts/coverage/confirm-live.mjs:26-31`; check 15 |

## SPEC-02 R4

| ID | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-02-AC-60 | met | browser-mock | `scripts/browser-mock-errors.mjs:5-27` for all four refusals; check 7. "Above the fields" rests on template order (`sign-in.html:24-26` before the fields), not on a browser assertion. |
| SPEC-02-AC-61 | met | browser-mock, unit | `browser-mock-errors.mjs:135`; `sign-in.spec.ts:163-195` |
| SPEC-02-AC-62 | met | unit | `sign-in.spec.ts:195`; after a real Retry also `browser-mock-errors.mjs:140-143` |
| SPEC-02-AC-63 | met | browser-mock | `browser-mock-errors.mjs:81,137-140`. Network error and 500 share the 503 branch (`src/app/shared/api/auth-session.ts:159`) and are not driven separately. |

## Visual rows

No mockup images or running-app screenshots were supplied to the verifier, so nothing was compared. The parity table in the evidence file is the main session's record, not verified here.

| Row | Verdict | Mode | Note |
| --- | --- | --- | --- |
| V1: 17 `confirm-*` frames against the app | not verified | manual | Evidence file reports 16 captured, compared by eye at 1x |
| V2: `Login-1280-wrong-credentials`, `Login-mobile-wrong-credentials` against the app | not verified | manual | Evidence file says not compared with a board image |

## Unplanned changes

- No changed file in the supplied list or diff is outside the plan's owned paths. `contracts/`, `services/`, `shared/api/` and `confirm-controller.ts` do not appear in the diff of `apps/web/src`.
- `src/app/features/coverage/confirm/confirm-window.ts` (focus is not returned to an opener inside `[inert]`) is inside the owned paths but in no step's file list; the evidence log records it. No browser check names this case; the log cites the unit case "shift is full" (`confirm-window.spec.ts:187`).

## Recorded checks missing or skipped

- Every row of the plan's "Checks" table has a recorded result for the waves it names (checks 1-12, 14-16).
- Missing from S4: sign-in board comparison, 2x comparison, zero-balance frame capture, and the routed review results. The evidence "Skipped or owed" table lists only AC-143 and AC-81.
- AC-81 stays owed to the owner (out of scope).

## Discrepancies between the evidence file and the code

- AC-158, AC-161, AC-144 and AC-86 (the last within "AC-84–88") are recorded `met`; the clauses listed above have no assertion.
- The AC-144 row cites check 13 as its failing run, but check 13 as described covers the bottom offset and the shadow room, not focus under a notification.
- The title of the AC-161 check (`confirm.mjs:326`) says "without moving focus"; the body does not assert it.
- The title of the unit test at `confirm-window.spec.ts:48` says "nothing pinned under the list"; the body does not assert it.

## Artifacts not read

- Design frames and app captures (canvas assets; none supplied).
- Check output logs: only the exit codes and notes in the evidence file were available.
