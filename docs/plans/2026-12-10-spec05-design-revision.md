# Plan: SPEC-05 design revision of 2026-12-10 and SPEC-02 R4

Slug: `2026-12-10-spec05-design-revision` · Type: code · Status: approved 2026-12-10 by the owner
Baseline: `docs/product/v0.2.3/`, `docs/product/v0.2.2/` · API design sections: §11, §4
Specs: SPEC-05 design revision 2026-12-10, SPEC-02 R4 (commit db3d322) · Branch `spec/assignment-confirmation`, draft PR #17
Brief: [2026-12-10-spec05-design-revision.brief.md](2026-12-10-spec05-design-revision.brief.md)

## Scope

- In scope: SPEC-05-AC-33, -35–37, -73, -76, -82, -84–91, -96, -102, -104, -111, -123, -129, -130, -135, -139, -142, -144, -152, -155–162, NFR-7; AC-143 (manual); regression of AC-78, -79, -150; SPEC-02-AC-60–63.
- Out of scope (stays in `docs/plans/ac-map.md`): contract and backend; moving 13/18 and 18/26 to the type scale (CR-006 work); SPEC-05-AC-81 screen reader pass; the owed notes in SPEC-04.

## Decisions

- D1 Single agent in the main session, commit and push per wave (owner). Two code waves, then closeout.
- D2 `inline-message.ts` and `icon.ts` move to `apps/web/src/app/shared/ui/`. The message imports the icon, and `shared/**` may not import a feature (`frontend-architecture`). No re-export shims.
- D3 `confirm/confirm-preview.ts` is replaced by `confirm/confirm-card.ts` (the opened part: line and two actions). `ui/candidate-list.ts` stays presentational and receives it from `shift-details.ts` as a template, so `ui/` does not import `confirm/`. The part sits inside `.entry` but outside the radio's `<label>` (AC-91).
- D4 Animation is CSS only (height through `grid-template-rows`, opening delayed by the collapse time when another card is closing), with `CARD_COLLAPSE_MS` and `CARD_EXPAND_MS` as TS constants bound to CSS variables (NFR-7). No `@angular/animations`, no new dependency. A closing part keeps its last content and is `inert` (AC-160, -162), also when the shift becomes full and the radios disappear.
- D5 The notification `floor` is deleted (service, region, preview measurement), not left at 0.
- ADR tasks: none (no dependency, state, data-flow, caching or transaction change).

How two criteria are read (requirements unchanged):

- AC-144 "enough scroll room" is tested as: with one notification shown, the last card's actions can be scrolled so that neither is entirely covered.
- AC-130 and AC-150: the F-A fix needs padding inside the region, so both limits are measured on the notifications' border boxes.

## Owned paths

- `apps/web/src/app/shared/ui/` (new): shared icon and inline message
- `apps/web/src/app/features/auth/`: SPEC-02 R4
- `apps/web/src/app/features/coverage/`: card, notifications, sizes, import updates
- `apps/web/scripts/`: stale checks and texts
- `apps/web/AGENTS.md`, `apps/web/INSIGHTS.md`, `docs/plans/2026-12-10-spec05-design-revision*.md`, `docs/design-frames.md`
- Not touched: `contracts/`, `services/`, `shared/api/`, `confirm/confirm-controller.ts` (if either of the last two has to change, revisit the security lane)

## Steps

### S1 — Shared message and sign-in refusals (wave W1)

- files: move `features/coverage/ui/{inline-message,icon}.ts` to `shared/ui/`; update their importers under `features/coverage/` (including `ui/feedback.spec.ts:5`); `features/auth/{sign-in.ts,sign-in.html,sign-in.css,sign-in.spec.ts}`; `scripts/browser-mock-errors.mjs:55,68,103`; `scripts/browser-live-auth.mjs:33,52`
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`
- insights: `apps/web/INSIGHTS.md:183` (run `test:browser-mock-a11y` after a sign-in layout change), `:127` (ports, Playwright browser)
- covers: SPEC-02-AC-60–63
- notes: titles and texts verbatim from the R4 table. "Retry" is projected into the message. Keep the `@for (refusal of [refusals()])` re-render (`sign-in.html:23`) so a repeated failure is announced again; `sign-in.spec.ts:140` selects `.feedback.error` and must follow. Keep `.feedback` for "Checking session…". Sign-in keeps the R2 control sizes.
- done-when: all four refusals render `app-inline-message` with `role=alert`; a unit test shows username and password kept after a refusal and after "Retry" (AC-62); `browser-mock-errors.mjs` asserts title, text and the tone box values of AC-60 for the cases it drives; no `ui/icon` or `ui/inline-message` import points into coverage.
- evidence: unit (web tests); static (typecheck, lint); browser-mock (`test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors`)

Commit and push W1.

### S2 — Candidate card replaces the pinned block, with animation (wave W2)

- files: new `confirm/confirm-card.ts`; delete `confirm/confirm-preview.ts`; `confirm/{confirm-model.ts (previewOf),confirm-copy.ts (panel),confirm-logic.spec.ts,confirm-window.spec.ts}`; `ui/candidate-list.ts`; `shift-details.ts`; `shift-details.spec.ts` if affected; `scripts/coverage/confirm.mjs`, `mock.mjs`, `confirm-live.mjs`
- skills: `angular-developer`, `frontend-architecture`, `angular-testing`
- insights: `apps/web/INSIGHTS.md:37`, `:45` (match from board sources; style assertions are not enough), `:159` (jsdom accepts focus and layout a browser refuses), `:189` (render boards offline)
- covers: SPEC-05-AC-33, -35–37, -73, -82, -84–91, -102, -111, -123, -139, -142, -152, -155–162, NFR-7
- notes:
  - The preview becomes one figure (assigned / required before → after); the window table is unchanged.
  - Both actions get the candidate's name as `aria-describedby` (AC-91). `confirm-live.mjs` reads the chosen name from the button label today, so it must take it from the chosen radio or the description.
  - The "Review assignment" element must survive a refetch of the same candidate, because the window returns focus to its opener (`confirm-window.ts`).
  - AC-161: scroll the panel's `.body` at the end of the opening, not the page; reduced motion fires no `transitionend`, so that path scrolls directly.
  - `confirm.mjs`: rewrite the checks of the pinned block and the `reviewAction` locator.
- done-when:
  - Unit: one figure and the new copy; "Clear choice" clears without a request; no pinned block in the DOM.
  - Real browser (`confirm.mjs`): card geometry and styles (AC-84–88); Tab order radio → Clear choice → Review assignment → next control, and Shift+Tab back; sampled during a switch, never two parts with height above 0 and the border moves in the first frame (AC-155, -156); open without delay when none is open (AC-157); reduced motion final in the first frame (AC-158); fast arrows, A→B→A included, leave exactly the last card at full height after 350 ms (AC-159); the leaving card's actions cannot be focused or clicked (AC-160); the last card is scrolled into view (AC-161); closing alone takes 150 ms and focus does not wait (AC-162); durations read from computed style (NFR-7).
- evidence: unit (web tests); browser-mock (`test:browser-coverage` on 4201, `test:browser-coverage-mock`)

### S3 — Button heights and notification position (wave W2)

- files: `confirm/confirm-window.css`; `ui/{notification-region.ts,notification-card.ts,notifications.ts (floor),feedback.spec.ts}`; `confirm/confirm-window.spec.ts` (floor test); `shift-details.ts` (scroll room below the list); `scripts/coverage/confirm.mjs`
- skills: `angular-developer`, `angular-testing`
- insights: `apps/web/INSIGHTS.md:177` (`--ctl` must be set above the drawer), `:159`, `:5`
- covers: SPEC-05-AC-76, -96, -104, -129, -130, -135, -144; regression AC-150
- notes: window actions and close X use `var(--ctl)` (close radius 6, footer padding 0 12; recheck the `h2` top padding against the frame). "Dismiss" is 32 from 600 and 40 below; the copy button stays 24. For F-A, give the scrolling region padding that holds the shadow (16 top, 24 sides, 32 bottom) and offset it so the notification border box stays 24 px from the edges. `confirm.mjs`: replace the "above the block" check with "24 px with and without a choice"; measure the notification box, not the region; update the 44 px assertions.
- done-when: `confirm.mjs` asserts 32 px at 1280 and 40 below 600 (through the AC-40 path), 24 px offsets with a chosen candidate, padding that covers the shadow extents, and the last card's actions not entirely covered when focused under a notification. The offset and shadow assertions fail on the code before this step.
- evidence: unit (web tests); browser-mock (`test:browser-coverage`)

Commit and push W2 (S2 and S3 together, after all checks of the "Checks" table except the live ones pass).

### S4 — Closeout: parity, live run, reviews, records

- files: `docs/plans/2026-12-10-spec05-design-revision.evidence.md`, `apps/web/AGENTS.md` (map: `confirm-card.ts`, `shared/ui/`), `apps/web/INSIGHTS.md` (verified findings only), `docs/design-frames.md` (drop the F5 difference note if still there)
- skills: `angular-testing`, `engineering-insights`, `pr-self-review`
- insights: `apps/web/INSIGHTS.md:37`, `:45`, `:189`
- covers: SPEC-05-AC-143; AC-78, -79
- done-when: side-by-side of the 17 frames and the two sign-in failure boards at 1x and 2x, differences listed by frame and place (expected: Mock pill; sign-in R2 sizes where the boards draw 48 and 44); `test:browser-confirm-live` and `test:browser-live` run on a fresh demo stack of its own; plan-verifier and the routed reviews have no open blocker; the owner's AC-143 walkthrough is recorded or listed as owed.
- evidence: manual (walkthrough naming browser, viewport, build); browser-live (the two scripts)

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| typecheck | web | `npm --prefix apps/web run typecheck` | static | W1, W2 |
| lint | web | `npm --prefix apps/web run lint` | static | W1, W2 |
| unit | web | `npm --prefix apps/web test -- --watch=false` | unit | W1, W2 |
| builds | web | `npm --prefix apps/web run build`; `run build:mock` | static | W1, W2 |
| mock smoke, a11y | e2e | `test:browser-mock`, `test:browser-mock-a11y` | browser-mock | W1, W2 |
| coverage on mock | e2e | `test:browser-coverage-mock` | browser-mock | W2 |
| intercepted errors | e2e | `test:browser-mock-errors` | browser-mock | W1, W2 |
| intercepted coverage and confirm | e2e | `test:browser-coverage` | browser-mock | W2 |
| live confirm | e2e | `HRM_WEB_PORT=4210 HRM_DEMO_PG_PORT=5443 docker compose -p <new name> --profile demo up --build -d web-demo`, then `test:browser-confirm-live` | browser-live | S4 |
| live auth | e2e | `test:browser-live` (`HRM_LIVE_URL` pointing at that stack) | browser-live | S4, before the confirm run if it shares the stack |
| module doc | harness | `npm --prefix evals run eval:static` | static | S4 |

Environment: port 4200 is taken, so run `start:mock` on another port (not 4210 while the live stack uses it) with `HRM_MOCK_URL`; set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`; start the two dev servers one after the other. Never `down -v`.

## Review routing

Run once, after W2, on the diff from db3d322.

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| plan-verifier | yes | Required after every slice. |
| domain-transaction-reviewer | n/a | No scheduling rule, backend, SQL, migration or PostgreSQL test. |
| architecture-reviewer | yes, narrow | Module boundary: new `shared/ui/`, and the card passed into `candidate-list` without a `ui/` to `confirm/` import. Pass only those files. |
| security-reviewer | n/a | No change to session, CSRF, authorization, scope, data exposure or the write; SPEC-02 R4 is presentation and the confirm controller and `shared/api` are untouched. Becomes required if they change. |
| /code-review | yes | Card state during animation (inert, focus, interrupted switches), notification focus handling, sign-in re-announcement. |

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| SPEC-05-AC-143 | manual | this slice, owner | Visual judgment; owed until the owner's walkthrough. |
| SPEC-05-AC-81 | manual | owner (already in `ac-map.md`) | Screen reader pass; include the card actions' description. |

## Documentation and Notion impact

- Updated in this slice: `apps/web/AGENTS.md`, evidence file, insights; contract and ADR N/A (no change).
- Notion impact: status update after merge.

## Risks and open questions

- Animation is the main risk: jsdom proves none of AC-155–162. Build the browser checks with S2, not after it. Sample with the animation API or per-frame reads, not fixed sleeps.
- With a native radio group, buttons between the radios must leave Tab order as AC-91 says; verify in Chromium early in S2.
- `offer` can be briefly undefined while a refetch is out of step; the card would then collapse and reopen. Check this in the conflict-changed state (AC-111 requires the card open).
- `acceptance.mjs`, `shell.mjs` and `volume.mjs` showed no stale selector in a search, but the panel's scroll height changes; only the run will tell.
- The extra region padding may affect the stacked-notification check in `confirm.mjs`.
- Open questions: none.

## Traceability

All IDs are SPEC-05 unless marked.

| ID | Step | Check | Evidence mode |
| --- | --- | --- | --- |
| SPEC-02-AC-60, -61, -63 | S1 | `browser-mock-errors.mjs`, `sign-in.spec.ts`, `browser-live-auth.mjs` | browser-mock (also unit, browser-live) |
| SPEC-02-AC-62 | S1 | `sign-in.spec.ts` | unit |
| AC-33, -35, -37 | S2 | `confirm.mjs`, `confirm-window.spec.ts` | browser-mock, unit |
| AC-36, -89, -102, -142, -152 | S2 | `confirm-logic.spec.ts`, controller and window specs | unit |
| AC-73 | S2 | `confirm-controller.spec.ts` (regression) | unit |
| AC-82, -84–88, -90, -91 | S2 | `confirm.mjs` | browser-mock |
| AC-111, -123, -139 | S2 | `confirm.mjs` | browser-mock |
| AC-155–162, NFR-7 | S2 | new checks in `confirm.mjs` | browser-mock |
| AC-76, -96, -104 | S3 | `confirm.mjs` sizes | browser-mock |
| AC-129, -130, -135, -144, -150 | S3 | `confirm.mjs` notifications | browser-mock |
| AC-78, -79 | S2, S4 | `confirm.mjs` axe and keyboard flow | browser-mock |
| AC-71 (script update only) | S4 | `test:browser-confirm-live` | browser-live |
| AC-143 | S4 | owner walkthrough | manual |
