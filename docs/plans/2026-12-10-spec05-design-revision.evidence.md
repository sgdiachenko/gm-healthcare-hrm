# Evidence: SPEC-05 design revision of 2026-12-10 and SPEC-02 R4

Plan: `docs/plans/2026-12-10-spec05-design-revision.md` · Phase: implement (W1, W2 done; S4 next)
Verify round: 0/2 · Review round: 0/3 · Extra instructions: single agent, commit and push per wave (D1)

## Environment

- Claude Code (Sonnet 5.5) · OS: macOS (Darwin 27.2.0)
- Runtimes used: Node 24.15.0; Playwright Chromium headless shell 1234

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

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| `test:browser-live` (updated sign-in texts) | Planned for S4 on a fresh demo stack | this slice, S4 |

## AC status

| AC | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-02-AC-60, -61, -63 | met | browser-mock, unit | checks 3, 7; `apps/web/src/app/features/auth/sign-in.spec.ts` "a refused or failed sign-in" |
| SPEC-02-AC-62 | met | unit | check 3, same block; also asserted after "Retry" in check 7 |
| SPEC-05-AC-33, -35, -37, -82, -84–88, -90, -91, -111, -123, -139 | met | browser-mock | check 10, `apps/web/scripts/coverage/confirm.mjs` |
| SPEC-05-AC-36, -89, -102, -142, -152, -73 | met | unit | check 9, `confirm-logic.spec.ts`, `confirm-window.spec.ts`, `confirm-controller.spec.ts` |
| SPEC-05-AC-155–162, NFR-7 | met | browser-mock | check 10, "the card animation" in `confirm.mjs` (see the limit in the log) |
| SPEC-05-AC-76, -96, -104, -129, -130, -135, -144, -150 | met | browser-mock | check 10; check 13 for the failing run |
| SPEC-05-AC-78, -79 | met | browser-mock | check 10, axe and keyboard flow |

## Log

- 2026-12-10 W1 (S1): `icon.ts` and `inline-message.ts` moved to `apps/web/src/app/shared/ui/`; the four sign-in refusals use `app-inline-message`.
- 2026-12-10 W2 (S2, S3): `confirm-card.ts` replaces `confirm-preview.ts`; the notification floor is deleted; window and "Dismiss" follow 32/40 px; the notification region has room for the shadow (F-A).
- 2026-12-10 W2, outside the plan: `confirm-window.ts` skips an opener inside `[inert]` when giving focus back, because the action of a closing card stays in the DOM for 200 ms (found by `confirm-window.spec.ts`, the "shift is full" case).
- 2026-12-10 W2, limit: a key pressed before the next rendered frame (under 16 ms after the arrow key) still meets the previous choice's card, because Angular has not rendered yet. The AC-91 and AC-160 checks wait one frame.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
