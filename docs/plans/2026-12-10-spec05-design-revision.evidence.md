# Evidence: SPEC-05 design revision of 2026-12-10 and SPEC-02 R4

Plan: `docs/plans/2026-12-10-spec05-design-revision.md` · Phase: close
Verify round: 2/2 · Review round: 1/3 · Extra instructions: single agent, commit and push per wave (D1)

## Environment

- Claude Code (Sonnet 5.5) · OS: macOS (Darwin 27.2.0)
- Runtimes used: Node 24.15.0; Playwright Chromium headless shell 1234; demo stack `hrm-s05rev` (PostgreSQL 19, ports 4210 and 5443)

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `npm --prefix apps/web run typecheck` | 0 | static | Node 24 | W1 |
| 2 | `npm --prefix apps/web run lint` | 0 | static | Node 24 | W1 |
| 3 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24 | W1: 30 files, 414 tests |
| 4 | `npm --prefix apps/web run build`; `run build:mock` | 0 | static | Node 24 | W1 |
| 5 | `test:browser-mock` (`HRM_MOCK_URL` on 4211) | 0 | browser-mock | Chromium 1234 | W1 |
| 6 | `test:browser-mock-a11y` (same server) | 0 | browser-mock | Chromium 1234 | W1: 57 axe scans, no violation |
| 7 | `test:browser-mock-errors` (dev server on 4201) | 0 | browser-mock | Chromium 1234 | W1: all four refusals, title, text and the AC-60 box values |
| 8 | `typecheck`, `lint`, `build`, `build:mock` | 0 | static | Node 24 | W2. Warnings: initial bundle 594.05 kB over the 590 kB budget (593.46 after W1, 589.07 before this slice: sign-in now loads the shared message at start); the two style budget warnings are older |
| 9 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24 | W2: 30 files, 412 tests |
| 10 | `test:browser-coverage` (dev server on 4201) | 0 | browser-mock | Chromium 1234 | W2: 82/82, 5/5, 7/7, confirm 51/51 |
| 11 | `test:browser-coverage-mock` | 0 | browser-mock | Chromium 1234 | W2: 8/8 |
| 12 | `test:browser-mock`, `-a11y`, `-errors` | 0 | browser-mock | Chromium 1234 | W2 rerun |
| 13 | One-off probe on the W1 tree: notification with a chosen candidate | n/a | browser-mock | Chromium 1234 | Failing run before the fix: bottom gap 218 px (required 24); shadow room 0 px below and left (required 32 and 24) |
| 14 | `test:browser-live` (`HRM_LIVE_URL=http://127.0.0.1:4210`) | 0 | browser-live | demo stack `hrm-s05rev` | S4, commit 6ab1b6b |
| 15 | `test:browser-confirm-live` | 0 | browser-live | same stack, fresh database | S4: 2/2 |
| 16 | `npm --prefix evals run eval:static` | 0 | static | Node 24 | S4: 98 tests |
| 17 | `confirm.mjs` and unit tests with the new checks, before the fixes | 1 | browser-mock, unit | Chromium 1234 | Failing: F1 (4 sign-in tests, `title` attribute on the host); F3 (the last card's action ends at 662 px, two notifications start at 556 px) |
| 18 | `typecheck`, `lint`, unit, `test:browser-coverage`, `-coverage-mock`, `test:browser-mock`, `-a11y`, `-errors` after the fixes | 0 | static, unit, browser-mock | Node 24, Chromium 1234 | 412 unit tests; confirm 53/53 |
| 19 | `typecheck`, `lint`, `build`, `build:mock`, unit, `test:browser-coverage` after the cap on the scroll room | 0 | static, unit, browser-mock | Node 24, Chromium 1234 | 412 unit tests; confirm 53/53; initial bundle 594.06 kB |
| 20 | `test:browser-live`, `test:browser-confirm-live` on the final source | 0 | browser-live | fresh demo stack `hrm-s05rev2` | confirm 2/2 |
| 21 | New checks before the fixes of F4 and F8 | 1 | unit, browser-mock | Node 24, Chromium 1234 | Failing: the card is 6 px high in the first frame after returning to the tab; no warning after closing a window whose shift left the week |
| 22 | `typecheck`, `lint`, unit, `build`, `test:browser-coverage` after the fixes | 0 | static, unit, browser-mock | Node 24, Chromium 1234 | 413 unit tests; confirm 54/54; initial 594.06 kB under the new 600 kB budget |
| 23 | `build:mock`, `test:browser-coverage-mock`, `test:browser-mock`, `-a11y`, `-errors` on commit ab5792b | 0 | static, browser-mock | Chromium 1234 | |
| 24 | `test:browser-live`, `test:browser-confirm-live` on commit ab5792b | 0 | browser-live | fresh demo stack `hrm-s05rev3` | confirm 2/2 |

## Exploratory pass on the live seed (commit ab5792b)

Scripted probes in headless Chromium against the demo stack, results read by the session; no write.

| Probe | Result |
| --- | --- |
| Wrong password | "Sign-in failed" message, password kept, no `title` attribute |
| Fields filled without an input event, then Enter | signed in |
| Open card at 600, 1024, 1280 | no sideways scroll; both actions 32 px high and equal width |
| Eight arrow keys 40 ms apart | one card open, the chosen one, fully in view |
| Tab, Tab, Enter, then Escape | window opens; focus returns to "Review assignment" |
| Four weeks forward and four back, quickly | same week, no open card, no window, no alert |
| "Assigned" and back to "Candidates" | card open at full height after 30 ms |
| Page errors | none |
| A name longer than the column | not run live (the seed has none); covered by check 22 with the long-name data |

App captures (browser-mock, intercepted, at 1× and 2×) beside the frames of `docs/design-frames.md`; compared by eye at 1×.

| Frames | Differences |
| --- | --- |
| `confirm-1280-panel-preview`, `-review`, `-conflict-changed`, `-conflict-reason`, `-conflict-ineligible`, `-unknown-notfound`, `-failure-no-access`, `-shift-not-available`, `confirm-1024-review` | none beyond 1 px of vertical position |
| `confirm-1280-failure-support-ref` | reference value comes from the test data |
| `confirm-1280-sending`, `-unknown-checking` | spinner phase |
| `confirm-1280-success` | focus ring on the "Candidates" tab, required by SPEC-05-AC-136 and not drawn |
| `confirm-768-review`, `confirm-768-conflict-changed` | captured at 768 × 900, the frames are 768 × 1024, so the window stands higher |
| `confirm-640-review-long-names` | the frame shows the window scrolled to the end, the capture its start |
| `confirm-1280-review-zero-balance` | captured on the live seed at 1× and 2×: the department stands as text, because this account has one department; nothing else |
| `Login-1280-wrong-credentials`, `Login-mobile-wrong-credentials` (rendered offline from the board sources) | the message matches (icon, title, text, colours, above the fields); sizes stay those of R2. The mobile board also draws a note "Sign-in works here…" that no spec asks for |
| 2× | panel preview, zero balance and the mobile sign-in seen at 2×: no text wraps that should not |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| SPEC-05-AC-81 | Screen reader pass, now also the card actions' description | owner (`ac-map.md`) |

## AC status

| AC | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-02-AC-60, -61, -63 | met | browser-mock, unit | checks 3, 7; `apps/web/src/app/features/auth/sign-in.spec.ts` "a refused or failed sign-in" |
| SPEC-02-AC-62 | met | unit | check 3, same block; also asserted after "Retry" in check 7 |
| SPEC-05-AC-33, -35, -37, -82, -84–88, -90, -91, -111, -123, -139 | met | browser-mock | check 10, `apps/web/scripts/coverage/confirm.mjs` |
| SPEC-05-AC-36, -89, -102, -142, -152, -73 | met | unit | check 9, `confirm-logic.spec.ts`, `confirm-window.spec.ts`, `confirm-controller.spec.ts` |
| SPEC-05-AC-155–162, NFR-7 | met | browser-mock | check 10, "the card animation" in `confirm.mjs` (see the limit in the log) |
| SPEC-05-AC-76, -96, -104, -129, -130, -135, -150 | met | browser-mock | check 10; check 13 for the failing run |
| SPEC-05-AC-144 | met | browser-mock | checks 17 and 18: focus under a notification, and two tall notifications |
| SPEC-05-AC-86, -158, -161 | met | browser-mock | check 18: baseline and wrap; scroll in the first frame under reduced motion; focus stays, card higher than the list |
| SPEC-05-AC-78, -79 | met | browser-mock | check 10, axe and keyboard flow |
| SPEC-05-AC-71 (script update) | met | browser-live | check 15 |
| SPEC-05-AC-143 | met | manual | owner, 2026-12-10, after looking at the built card ("Шикарно") |

## Log

- 2026-12-10 W1 (S1): `icon.ts` and `inline-message.ts` moved to `apps/web/src/app/shared/ui/`; the four sign-in refusals use `app-inline-message`.
- 2026-12-10 W2 (S2, S3): `confirm-card.ts` replaces `confirm-preview.ts`; the notification floor is deleted; window and "Dismiss" follow 32/40 px; the notification region has room for the shadow (F-A).
- 2026-12-10 W2, outside the plan: `confirm-window.ts` skips an opener inside `[inert]` when giving focus back, because the action of a closing card stays in the DOM for 200 ms (found by `confirm-window.spec.ts`, the "shift is full" case).
- 2026-12-10 Verification round 2: AC-86, -144, -158 and -161 met, F1 and F3 judged sound. S4 stays unmet: its done-when asks for all 17 frames and both sign-in boards at 1× and 2×. The verifier's residual on F3 (uncapped padding) is closed by the 40vh cap (checks 19, 20).
- 2026-12-10 Notion impact: status update after merge. No harness rule restates a changed decision (searched); `ac-map.md` verdicts of baseline ACs are unchanged.
- 2026-12-10 pr-self-review of the whole branch: contract `run check`, core-api `mvn verify` (141 tests) with the five response validations, `check-uuids`, both compose configs, evals typecheck and static: all exit 0. The report is local (`.claude/pr-self-review/`).
- 2026-12-10 Parity completed (zero balance, sign-in boards, 2×) and the exploratory pass run; S4's done-when is met.
- 2026-12-10 Owner's VoiceOver run in Safari found that the review window left VoiceOver on the panel behind it ("empty tab panel"), and that a shift with nobody assigned drew its status at the top of its calendar cell. Both fixed (1ee433c, 7040453) with checks that failed before; the owner confirmed the window with VoiceOver after 1ee433c ("Працює!"). SPEC-05-AC-81: the window opening is confirmed; the card actions' description and the success announcement were not reported.
- 2026-12-10 Owner, VoiceOver: the card actions say the candidate's name. After "Confirm assignment" VoiceOver reads "selected 20" in place of the success message (SPEC-05-AC-81 open). The owner deferred the fix to the next session and asked to merge.
- 2026-12-10 W2, limit: a key pressed before the next rendered frame (under 16 ms after the arrow key) still meets the previous choice's card, because Angular has not rendered yet. The AC-91 and AC-160 checks wait one frame.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | architecture-reviewer | WARNING | `shared/ui/inline-message.ts` | `title="…"` left a browser tooltip on the whole message | fixed; unit test failed before (check 17) | 1 |
| F2 | architecture-reviewer | SUGGESTION | `confirm/confirm-card.ts` | `reveal()` depends on `.entry` and `[role=tabpanel]` of other components | comment added; the AC-161 check covers it | 1 |
| F3 | /code-review | WARNING | `shift-details.ts` | Fixed 112 px of scroll room was too little for two notifications | fixed: the room follows the measured height; browser check failed before (check 17) | 1 |
| F4 | /code-review | SUGGESTION | `confirm/confirm-card.ts` | Returning to the "Candidates" tab replays the opening and scrolls to the chosen card | fixed on the owner's decision: a card that is open from its first render appears as it was (check 21) | 1 |
| F5 | /code-review | SUGGESTION | `auth/sign-in.css` | "Retry" used 13/18, outside the sign-in type scale | fixed: 14/20 | 1 |
| F6 | /code-review | SUGGESTION | `auth/sign-in.ts` | Initial bundle 594 kB, over the 590 kB warning budget | fixed on the owner's decision: budget 600 kB | 1 |
| F7 | /code-review, plan-verifier | SUGGESTION | `scripts/coverage/confirm.mjs` | AC-161 did not assert that focus stays | fixed | 1 |
| F8 | review of f7d8fef, 4b23e40, aa6d49d, b39b18b | WARNING | `coverage-controller.ts` | A shift that left the week behind an open window was never mentioned | fixed: said when the window closes; unit test failed before (check 21) | 2 |
| F9 | same review | SUGGESTION | `auth/sign-in.ts` | The button stays on "Signing in…" if the navigation after sign-in fails | open, later work | 2 |
