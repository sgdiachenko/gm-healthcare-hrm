# Insights — apps/web

Append-only verified findings. Follow `.claude/skills/engineering-insights/SKILL.md`.

### 2026-12-10 — A press on a modal's scrim moves focus to the body
- **Context:** the confirmation window must keep focus inside while it sends (SPEC-05-AC-43).
- **Finding:** `mousedown` on a non-focusable scrim blurs the focused element, even when the click itself is ignored; `preventDefault` on that `mousedown` keeps it. The jsdom specs passed without it.
- **Evidence:** `confirm.mjs` "while sending the window and the selection are locked" failed, then passed with `pressed()` in `confirm-window.ts`.
- **Action:** a modal that is not dismissible needs the `mousedown` guard and a browser assertion on `document.activeElement`.

### 2026-12-06 — Placeholder data shows a cached week at once and mixes weeks unless the views read one frame
- **Context:** the owner asked that the calendar stay on screen while the week or department changes.
- **Finding:** `placeholderData` per query lets shifts of the new week meet the workload of the old one, and a week already in the cache answers at once, so the "kept" week can be the cached one, not the last one clicked. In the mock build the development server's `/@ng/` component requests also reach MSW and fail the suite unless passed through.
- **Evidence:** `review-fixes.spec.ts` (refreshing tests); `acceptance.mjs` AC-300 phone case; `src/mock/bootstrap.ts`.
- **Action:** read the frame (`shown*`) in views, fresh data in selection logic; start the mock and the live dev server one after the other.

### 2026-12-05 — Two effects that refetch the same query start two requests
- **Context:** the AC-85 and AC-293 checks both refetch workload when one assigned person is missing.
- **Finding:** `refetch()` cancels an in-flight fetch by default, and effects that fire at different times each start their own; also an effect that reads `shift()?.id` reruns for every new shift object, not only for a new ID.
- **Evidence:** `review-fixes.spec.ts` (3 calls instead of 2 before the shared `refetchWorkloadOnce`; tab reset on a version bump).
- **Action:** keep one owner for an automatic refetch; make effects depend on a `computed` ID.

### 2026-12-05 — Every authenticated route must render the failed session read itself
- **Context:** a live assertion for SPEC-02-AC-42 on a `/coverage` deep link found no Retry button.
- **Finding:** the guard lets `status() === 'error'` reach any shell route, and the shell shows no notice for it; only `/home` did. `/coverage` kept "Loading departments" because its queries are skipped without a principal.
- **Evidence:** `coverage-page.spec.ts` "unconfirmed session" test; `scripts/coverage/live.mjs` SPEC-02-AC-42 check.
- **Action:** a new authenticated route needs the error state with `retryRestore()` and a test for it, or move the notice into the shell when a third route arrives.

## What Works

### 2026-12-09 — A client write into the cache must tell the version-mismatch reconciler to expect it
- **Context:** SPEC-05-AC-152 writes the committed shift (version + 1) into the cache while the candidate response still carries the old version.
- **Finding:** `CoverageController` treats that difference as a data change: it refetches (cancelling the post-write refetch) and, if the mismatch stays, replaces the candidates with "Shift candidates changed" instead of marking them out of date.
- **Evidence:** `expectNewVersion` and `awaitingCandidates` in `coverage-controller.ts`; `confirm-controller.spec.ts` "after 201 closes" asserts `versionState()` stays `ok` while the refetch hangs.
- **Action:** any new write into coverage data states which mismatch it expects, and keeps selection from the older response disabled.

### 2026-12-05 — Match frames from the board sources, not from the captures
- **Context:** a first restyle judged from PNG frames still had wrong weights, shades and panel layout, and the owner saw it.
- **Finding:** the canvas keeps every frame as `project/<name>.dc.html` with inline styles; opened with `file://` in Playwright it yields exact computed sizes, weights and colours, and a side-by-side picture with the app (logo blobs need a local substitute).
- **Evidence:** second S16 pass in `docs/plans/2026-12-04-shift-coverage-read.evidence.md`.
- **Action:** for a parity gate read the board source of each frame first and compare computed styles; captures alone are not enough.

## What Doesn't Work

### 2026-12-10 — Per-element style assertions passed while three places differed from the frames
- **Context:** the S14 visual parity gate of SPEC-05, after 82 browser-mock criteria had passed.
- **Finding:** the computed-style checks read each element's own values, so they missed what the board sources express through structure: the error tone has its own icon (circle with "!", not the warning triangle); the busy layer's two lines are one group with a 2 px gap inside the 10 px column; the "If confirmed" header and figures are one 8 px group, and the header pulls `margin: -6px -10px -6px 0` so its 32 px button adds no height.
- **Evidence:** boards `project/confirm-1280-{failure-no-access,unknown-checking,panel-preview}.dc.html` on the canvas against live-build captures on 2026-12-10.
- **Action:** when building from a frame, copy the board's wrappers and margins, not only the leaf styles, and compare captures side by side before calling the look done.

### 2026-12-05 — The CDK live announcer keeps principal data after sign-out
- **Context:** first live coverage run: after a session ended, the next user's page still held the last announcement.
- **Finding:** `LiveAnnouncer` writes into a root-level element that no view destroys, and `clear()` does not cancel a pending announcement; `announce('')` does both.
- **Evidence:** `test:browser-coverage-live` AC-110 and AC-125 failed on the body text; two tests in `auth-session.spec.ts` fail without `clearPrincipal` announcing ''.
- **Action:** clear every root-level sink (live region, overlay) where principal-scoped state is dropped.

### 2026-12-01 — Generated form body needs an explicit media type in Angular
- **Context:** SPEC-02 live sign-in returned `AUTHENTICATION_FAILED` for valid synthetic `mara`, while a direct form-encoded API probe succeeded.
- **Finding:** Orval's generated Angular call passes a native `URLSearchParams` body, but Angular HttpClient sent it with `Content-Type: application/json`; Spring rejected the otherwise correct form body.
- **Evidence:** initial `test:browser-live` returned 401 for both disabled and valid users; Playwright request inspection showed the wrong content type; `apps/web/src/app/shared/api/auth-session.ts` now sets `application/x-www-form-urlencoded`, and the same live test passes with a header assertion.
- **Action:** Keep the explicit header in the adapter and assert the wire content type in live browser tests when regenerating the client. Do not hand-edit generated code.

### 2026-12-01 — Removing the TanStack query an `injectQuery` observer reads leaves its signal stale
- **Context:** SPEC-02-AC-22 session revalidation read `/auth/session` directly and wrote it with `setQueryData` after `queryClient.removeQueries()`.
- **Finding:** `removeQueries()` also removed the `['auth','session']` query that `AuthSession.sessionQuery` observes; the later `setQueryData` built a new query the observer never saw, so `principal()` stayed empty. It had only worked before because the observer's own `refetch()` repopulated its result.
- **Evidence:** `auth-session.spec.ts` failed 4/7 with `principal()` undefined; keeping the session query (set to `null`) and removing only other queries made 15/15 pass.
- **Action:** To clear principal-scoped data, remove queries by predicate and empty, not remove, any query that a long-lived service observer reads.

### 2026-12-02 — Sign-in fails the brand-text pixel contrast check at 1920x1080
- **Context:** Adding 1920x1080 to the viewport loop of `browser-mock-a11y.mjs` while verifying UI-SHELL-01.
- **Finding:** `.brand-copy h2` has a worst-case contrast of 1.2:1 over its image backdrop on the existing sign-in layout, below the 3:1 large-text threshold; the layouts the script covered before (1440, 1024, 768, 390) pass.
- **Evidence:** `test:browser-mock-a11y` asserted "1920x1080 sign-in: .brand-copy h2 worst-case contrast 1.2:1 over its image backdrop is below 3:1"; the brand panel CSS was not changed by the shell slice.
- **Action:** Fix the sign-in brand panel at wide viewports in a follow-up, then add 1920x1080 back to the a11y viewport list.

## Codebase Patterns

### 2026-12-05 — A coverage data region is `app-data-region` plus a pure view model
- **Context:** calendar, summary, shift details, team hours and the phone overview each repeated loading, failure, stale and retry-focus markup.
- **Finding:** `region-view.ts` maps a query to `RegionView`; `ui/data-region.ts` renders the states, runs `(retry)` and moves focus to `[focusTo]`. Content goes in `ng-template[appRegionContent]`, because projected content is created even while hidden. What a region shows is built in pure `*-model.ts` files; the stateful ones sit in component-level controllers.
- **Evidence:** `presentation-models.spec.ts` and the unchanged W3 specs pass.
- **Action:** add a region this way; do not call `app-region-state` or `keepFocusAfter` from a feature view.

### 2026-12-05 — Coverage views switch on one `Viewport` service, and tests set its size
- **Context:** SPEC-04 changes layout at 600, 1024 and 1280 px and at 700 px height, and jsdom has no `matchMedia`.
- **Finding:** `shared/layout/viewport.ts` holds `width` and `height` signals from `window.innerWidth` and `resize`; its computed `layout`, `phone`, `drawer`, `dayViewOffered` and `short` are the only switches. A test calls `TestBed.inject(Viewport).set(w, h)` before mounting. CSS keeps the same four breakpoints, which `styles.spec.ts` enforces.
- **Evidence:** `calendar-panel.spec.ts` resizes 1280 → 1100 → 1400 with a selected shift; the drawer opens and closes and the URL keeps the shift.
- **Action:** Do not add `matchMedia` or a second breakpoint list in a component.

### 2026-12-05 — The initial bundle warning is 560 kB
- **Context:** shift coverage W3 raised the initial bundle from 496.74 kB to 527.08 kB, above the 500 kB warning, while every coverage module stayed in the lazy chunk.
- **Finding:** the growth is the shared Angular framework chunk, which grows with the APIs the lazy route uses; the 1 MB error budget is unchanged.
- **Evidence:** stash builds before and after W3; `ng build` after the W4 refactor reports 526.16 kB initial and a 112.80 kB coverage chunk.
- **Action:** the owner raised `maximumWarning` to 560 kB (2026-12-05). If the warning returns, find what grew before raising it again.

## Tool & Library Notes

### 2026-12-16 — The reconciliation read proves that an assignment was removed, not who removed it
- **Context:** code review of CR-006 (`remove-outcome.ts` `reconciliationOutcome`).
- **Finding:** after a lost answer the client reads `getAssignment`; `removedAt` present with the same IDs is taken as "this command committed". If another manager removed the same person in the meantime (another reason), the user sees a success although the audit row names the other manager. The server's replay path decides by actor and category and answers 404 for a stranger, but the plain read does not name the actor.
- **Evidence:** `remove-outcome.ts`; `AssignmentRemovalTransaction.replayOrNotFound`; evidence ledger F18 of `docs/plans/2026-12-14-assignment-removal.evidence.md`.
- **Action:** accepted: the user needs to know the person is no longer assigned. If the removal must be attributed, add the actor to the read (contract change).

### 2026-12-15 — The removal controller copies the confirmation's state machine; these differences are intended
- **Context:** architecture review F5 of CR-006: `remove/remove-controller.ts` repeats the send, check and ticket logic of `confirm/confirm-controller.ts`; only `RECONCILE_DELAYS_MS` and the window shell (`ui/modal-focus.ts`) are shared.
- **Finding:** the differences are on purpose. After a 409 whose refetch no longer shows the shift, the removal treats it as 404 (the confirmation says the shift is gone); a 403 Close also refetches the departments (the removal's roles and scope can change, SPEC-06-AC-123); a 400 that names `reasonCategory` refetches the departments (R3); `CSRF_INVALID` refreshes the token and then shows the no-access state; the removal never keeps a choice across a committed write and never writes optimistically before a 2xx. Each window reports its open and busy state under its own name (`CoverageController.windowOpen`, `NavigationLock.hold`), so one controller going idle never clears the other's flag (review F7).
- **Evidence:** `remove-controller.spec.ts` ("the shared window flags"), `navigation-lock.spec.ts`, `confirm-controller.spec.ts`.
- **Action:** a third write flow should extract the common state machine first; do not copy a third time.

### 2026-12-15 — A list inside a scrolling modal body needs `position: fixed`; a radiogroup `ul` fails axe; `getByRole('dialog')` also matches the drawer
- **Context:** CR-006 removal window (reason selector, radio list of the Assigned tab, browser scripts).
- **Finding:** (1) the reason listbox, absolutely placed inside the window's `overflow-y: auto` body, was cut off on small heights; it is now `position: fixed` from the field's rectangle (below, or above where there is no room) and follows scroll and resize. (2) `ul[role=radiogroup]` with `li` children fails axe `listitem` (the role replaces the list); use `div`s. (3) A Playwright `getByRole('dialog')` also finds the drawer from 600 to 1279 px; use `app-remove-window [role=dialog]`. (4) The global `:focus-visible` is 3 px `#167ac2`; the SPEC-06 ring (2 px `#175bb8`, offset 2) must be set on the element. (5) A key pressed in a script is read before Angular renders it: wait one frame before asserting `aria-expanded` or a disabled button.
- **Evidence:** `remove/reason-select.ts`, `remove/assigned-list.ts`, `scripts/coverage/remove.mjs` (AC-158 at 640x400 and 1280x560, AC-96 axe).
- **Action:** put overlays of a scrolling modal on `position: fixed`; check popups in the browser at the smallest height.

### 2026-12-15 — Live browser runs of a time-guarded write need the server clock, not only the page clock
- **Context:** S11 of CR-006: removal is refused for a started shift (BR-013) and the demo seed holds only 30 Nov and 7 Dec 2026.
- **Finding:** `page.clock.setFixedTime` moves only the browser; the API answered 409 `SHIFT_STARTED` for every seeded shift. The API image run under libfaketime (`FAKETIME="@2026-11-29 09:00:00"`, `FAKETIME_DONT_FAKE_MONOTONIC=1`) in a throwaway compose override outside the repository made the shifts future. The mock build has the same limit: the client clock must be before the shift for the choice list to appear.
- **Evidence:** `scripts/coverage/remove-live.mjs` header; `docs/sdd-profile.md` e2e row; `docker logs` of the API showed 2026-11-29.
- **Action:** a future-week demo seed is the lasting fix (separate slice); until then use the override.

### 2026-12-05 — A Material select in the lazy route grows the initial bundle
- **Context:** S16 replaced the native department select with `mat-select`, without a form field.
- **Finding:** the initial bundle grew from 541.92 to 574.23 kB (`@angular/forms` +20 kB, CDK +7 kB, rxjs and core +5 kB move into the shared chunk), over the 560 kB warning; the coverage chunk went from 114 to 274 kB. The overlay aligns to `.mat-mdc-select-trigger`, so field padding belongs on the trigger or the panel is offset and narrower.
- **Evidence:** `ng build --stats-json` before and after (`dist/web/browser-stats.json`); `coverage-page.css`.
- **Action:** measure the initial bundle when adding a Material control; in browser tests open `.cv-dept mat-select` and click a `.cv-dept-panel mat-option`.

### 2026-12-05 — Contract versions are strings in intercepted browser fixtures
- **Context:** a generated 200-employee dataset in `scripts/coverage/support.mjs` rendered "did not load".
- **Finding:** `version` and `shiftVersion` are strings; a numeric value fails the zod parse and looks like a failed read.
- **Evidence:** `ListDepartmentShifts200Response.safeParse` reported `expected string, received number` at `version`.
- **Action:** parse a hand-built fixture with the generated zod schema before debugging the UI.

### 2026-12-01 — Headless Chromium fires no tab focus or visibility events
- **Context:** Live browser test for re-reading the session on tab activation.
- **Finding:** In headless Chromium every page reports `visibilityState: 'visible'` and `document.hasFocus()`; `page.bringToFront()` fires neither `focus` nor `visibilitychange`. `--window-size` is in DIPs, so 200% zoom emulation needs `--force-device-scale-factor=2` with a 640×400 window for a 1280×800 device-pixel screen.
- **Evidence:** probe recorded `events: []` after switching pages; zoom probe reported `innerWidth` 1280 with a 1280 window and 640 with a 640 window at DPR 2.
- **Action:** Dispatch `focus`/`visibilitychange` in browser tests and label it; label zoom evidence as emulated.

### 2026-12-01 — `cancelQueries` reverts mounted views to the previous data
- **Context:** Clearing principal-scoped queries on a user switch (ADR-0006, review F6).
- **Finding:** `queryClient.cancelQueries()` reverts a query with an in-flight fetch to its state before that fetch and notifies observers, so a mounted view briefly receives the previous principal's data again. `resetQueries({ type: 'active' })` alone replaces the state and refetches without that emission.
- **Evidence:** the mounted-`QueryObserver` test in `auth-session.spec.ts` recorded `['Mara coverage']` after the switch with cancel-then-reset and passed with reset-first.
- **Action:** On a principal switch, reset active queries first; cancel and remove only inactive ones.

### 2026-12-02 — After a route change Chromium keeps the sequential focus start at the focused heading
- **Context:** SPEC-03 moves focus to the page `h1` after navigation; `browser-mock-a11y.mjs` `focusAudit` then pressed Tab from `body` and expected the skip link first.
- **Finding:** `blur()` and `body.focus()` on a non-focusable body do not reset the starting point, so Tab continued after the heading and skipped the skip link and logo. Giving `body` a temporary `tabindex="-1"`, focusing it and removing the attribute restarts navigation at the document start with real Tab keystrokes (focus-visible stays true; programmatic focus of the first control did not match `:focus-visible`).
- **Evidence:** `test:browser-mock-a11y` failed with the two missing stops, then passed 21 axe scans after the body reset.
- **Action:** Restart sequential navigation that way in focus audits on pages that move focus programmatically.

### 2026-12-02 — Local browser tests: port 4200 may belong to the Docker demo and Playwright may lack its browser
- **Context:** Running `test:browser-mock` for UI-SHELL-01 on a machine with the Docker demo stack up.
- **Finding:** `web-demo` publishes 127.0.0.1:4200, so `start:mock` fails with "Port 4200 is already in use" and the script silently drove the old live build. `playwright` 1.65 also lacked its pinned browser, but an older cached headless shell worked through `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.
- **Evidence:** `lsof -iTCP:4200` showed the Docker proxy; the failing smoke run printed the old "Live API mode" text; running `start:mock` on 4300 with `HRM_MOCK_URL=http://127.0.0.1:4300/` passed. `docker compose --profile demo up --build -d web-demo` rebuilt the demo on 4200 for `test:browser-live` (it also recreated `api-demo`; volumes untouched).
- **Action:** Use another port plus `HRM_MOCK_URL` for mock runs while the demo stack is up, and rebuild `web-demo` before `test:browser-live` so it tests the current code.

### 2026-12-05 — In the mock dev server `page.goto('/coverage')` is intercepted and answered 500
- **Context:** a Playwright probe opened `/coverage?department=…` directly on `start:mock`.
- **Finding:** MSW intercepts the navigation request (`GET /coverage?…`) and reports "no matching request handler" with a 500, because the page URL is not an API path; reaching the route by clicking the link on `/home` works. The `/@ng/component` lines in the console are `ng serve` hot-reload requests, not app errors.
- **Evidence:** probe console output; client-side navigation produced the full coverage screen with zero real errors.
- **Action:** in mock browser scripts sign in and navigate in the app; ignore `/@ng/component` MSW noise.

### 2026-12-02 — Inter was declared in CSS but no font file was ever shipped
- **Context:** The owner compared the shell header with the Claude Design mockups and saw different type.
- **Finding:** `styles.css` listed `Inter` first in the stack, but there was no `@font-face` or font link and Inter was not installed on the development machine, so the system font rendered (the mockups load Inter from Google Fonts).
- **Evidence:** `grep` found no `@font-face` or fonts link in `src/`; after self-hosting `public/fonts/inter-latin-wght-normal.woff2` with an `@font-face`, `document.fonts.check('400 16px Inter')` is true and the smoke script asserts it; the demo nginx serves it as `font/woff2`.
- **Action:** Keep Inter self-hosted (SIL OFL, licence beside the file, Latin subset incl. German umlauts, no npm dependency); do not rely on a locally installed font.

## Recurring Errors & Fixes

### 2026-12-09 — The auth boundary took every 403 as a session problem, writes included
- **Context:** first write besides login and logout; a 403 `CSRF_INVALID` on it must show in the confirmation window.
- **Finding:** `authBoundaryInterceptor` passed every 403 to `handleProtectedError`, which for any code other than `ACCESS_DENIED` sets the session status to `error` and takes the page down.
- **Evidence:** `auth-session.ts` `handleProtectedError`; `auth-boundary-interceptor.spec.ts` "leaves a write refused with %s".
- **Action:** only a refused GET reaches the session on 403; the code that sends a write handles its 403 (and calls `refreshCsrf()` on `CSRF_INVALID`). 401 stays global.

### 2026-12-05 — A scroll list inside a button needs absolute positioning and a keyboard path
- **Context:** SPEC-04-AC-366, every assigned name inside a calendar shift element.
- **Finding:** the list must not size the grid row: a relative wrapper with an absolutely positioned scroller does that. axe `scrollable-region-focusable` flags it because the button, not the list, is focusable; the wheel scrolls it in Chromium, Firefox and WebKit.
- **Evidence:** `shift-element.ts`; the AC-366 assertion and the narrow axe exclusion in `scripts/coverage/acceptance.mjs`.
- **Action:** keep one Tab stop and scroll from the focused element with Page Up/Down; do not widen the axe exclusion.

### 2026-12-05 — jsdom accepted focus and layout that a browser refuses
- **Context:** first browser run of the coverage views after 247 green unit tests.
- **Finding:** (1) `focus()` in a microtask right after closing the drawer failed, because `.cv-main` stayed `inert` until the next render; use `afterNextRender`. (2) A `display: grid` wrapper without `grid-template-columns: minmax(0, 1fr)` grew to the Week grid's min-content width and widened the page at 600–1023. (3) A parent rule `app-name-search { padding: 0 16px }` overrode the child's `:host` vertical padding. (4) Fixed `grid-template-rows` counted an optional child, so the `1fr` row stayed empty.
- **Evidence:** `test:browser-coverage` first run; each fix has a named assertion in `scripts/coverage/acceptance.mjs`.
- **Action:** run `test:browser-coverage` after any coverage layout or focus change.

### 2026-12-05 — A test that reads today's date passed in CI on Friday and failed on Saturday
- **Context:** the drawer close test of `calendar-panel.spec.ts` on the demo week 2026-11-30.
- **Finding:** the Day view reset to "today" when the selection was cleared, so the closed Friday shift was gone and focus had no target (a real AC-127 defect). It only showed when today was another day of that week.
- **Evidence:** 246/247 on unchanged `21ea9b0` on 2026-12-05; the test now pins the date with `vi.useFakeTimers({ toFake: ['Date'] })` and fails without the `day-view.ts` fix.
- **Action:** pin the date in any test or browser script whose view depends on today.

### 2026-12-05 — A template reference variable hides the component member of the same name
- **Context:** `#search` on `<app-name-search>` next to a `search()` `viewChild` signal in the same template.
- **Finding:** the template variable wins, so `search()?.clear()` failed with TS2349 ("NameSearch has no call signatures"); the same applies to `#title` and a `title` member.
- **Evidence:** `ng build` error at `team-hours.ts`; a `clearSearch()` method and no reference variable fixed it.
- **Action:** name `viewChild` signals and template references differently, or skip the reference when the query is by type.

### 2026-12-05 — Custom properties for control height must be set above the drawer
- **Context:** the drawer is rendered after the `.cv` page frame, not inside it, and `.cv-btn` used `height: var(--ctl)`.
- **Finding:** with `--ctl` defined on `.cv`, drawer buttons got no height (`var()` without a fallback is invalid at computed time), so tabs and the close button rendered at content height.
- **Evidence:** a screenshot at 800x900 showed small tabs; defining `--ctl` on `app-coverage-page` fixed it.
- **Action:** define shared custom properties on the page host element, not on an inner wrapper.

### 2026-12-04 — Sign-in brand panel contrast depends on the artwork inset
- **Context:** removing the artwork-only media rules (SPEC-02-AC-51) and moving to the 12/16 type scale.
- **Finding:** without the old 1024–1440 inset the heart sits under `.brand-copy h2` (1.4:1 at 1440), and a 12 px, widely tracked `.brand-tag` overflows the 400 px panel at 1024. One inset (`14% 0 32%`) for the two-column layout and a narrower tag pass every viewport, 1920x1080 included, so the failure of 2026-12-02 no longer applies.
- **Evidence:** `test:browser-mock-a11y` with 1920x1080 and the R2 viewports: 57 axe scans, 67 pixel checks, minimum 5.6:1.
- **Action:** run `test:browser-mock-a11y` after any sign-in layout or type change; it scrolls brand text into view before clipping.

### 2026-12-05 — The design boards render offline and can be compared mechanically
- **Context:** S16 parity of the coverage views.
- **Finding:** each `coverage-*.dc.html` board is static markup with inline styles: with scripts removed, JavaScript off, network blocked and the app's Inter injected it renders in Playwright at its `data-props` preview size, and a differing place can be read from the element's `style`. State boards showed gaps that earlier PNG-by-eye passes had missed.
- **Evidence:** 40 boards rendered beside app captures; `docs/plans/2026-12-04-shift-coverage-read.evidence.md`, S16 second part.
- **Action:** compare state boards (`coverage-state-*`) in the same pass as the ready views.

### 2026-12-10 — Playwright scrolls a list to reach a button that is still opening
- **Context:** the animated candidate card of SPEC-05 (`confirm/confirm-card.ts`).
- **Finding:** clicking a button whose card is still growing from zero height makes Playwright retry with other scroll alignments, so screenshots show a scrolled panel that no user sees. A key pressed less than one frame after an arrow key also meets the previous render, because Angular has not applied the choice yet.
- **Evidence:** probe: `scrollTop` stayed 0 once the cards had settled; without a frame between ArrowUp and Tab focus went into the previous card. `scripts/coverage/confirm.mjs`, `choose` and `frame`.
- **Action:** in browser checks wait for the card to finish opening before clicking in it, and one frame between a choice and the next key.

### 2026-12-10 — Content that animates out is still there for focus code
- **Context:** the window gives focus back to the control that opened it.
- **Finding:** a closing card keeps its buttons in the DOM, inert, until the animation ends, so `opener.isConnected` is true while `focus()` does nothing in a browser (jsdom focuses it anyway).
- **Evidence:** `confirm-window.spec.ts`, the "shift is full" case; fix in `confirm-window.ts`, `giveFocusBack`.
- **Action:** when giving focus back, also reject a target inside `[inert]`.

### 2026-12-10 — Safari does not focus a clicked button, and VoiceOver can be left behind an opening dialog
- **Context:** the owner's VoiceOver pass over the review window (SPEC-05-AC-81).
- **Finding:** in WebKit a click on a button leaves focus on the nearest focusable ancestor (here the tab panel, `tabindex=0`), so a dialog that remembers `document.activeElement` returns focus there. VoiceOver stayed on that panel and called it empty once the background turned inert in the same task as the focus move. Chromium checks showed neither.
- **Evidence:** WebKit focus trace; `confirm-card.ts` `review()`, `confirm-window.ts` `BLOCK_BACKGROUND_DELAY_MS`; unit test "a browser that does not focus a clicked button". The VoiceOver behaviour itself is confirmed only by the owner's run.
- **Action:** a button that opens a dialog focuses itself on click; trace focus in Playwright WebKit for dialog changes.

## Session Notes

- 2026-12-10 — SPEC-05 design revision and SPEC-02 R4: candidate card with animation, 32 px buttons, shared inline message in `shared/ui/`; unit 412, confirm script 51/51. Initial bundle 594.05 kB, over the 590 kB warning since the sign-in page loads the shared message.

- 2026-12-10 — SPEC-05 W4 (S9–S13): panel block, window, all states, browser-mock and live runs. Initial bundle 589.07 kB, under 1 kB below the 590 kB warning. `ng serve` listens on `localhost` only; pass `HRM_LIVE_URL=http://localhost:4201/`.

- 2026-12-09 — SPEC-05 W3 (S6–S8): feedback components, confirmation logic and controller; unit 372, intercepted coverage scripts pass. Initial bundle 587.77 kB against the 590 kB warning (584.83 before), so S9–S11 have about 2 kB of room.

- 2026-12-05 — Shift coverage W3 (S9–S13): regions, panel and drawer, team hours, phone overview; unit 247. The initial bundle grew from 496.74 kB to 527.08 kB while every coverage module stays in the lazy chunk (a stash build before and after confirmed it): the shared framework chunk grows with the Angular APIs the lazy route uses.

- 2026-12-04 — Shift coverage W2 lane B: shell and sign-in R2, return target, auth epoch (closes sign-in F11), coverage data layer; unit 130, browser-mock and intercepted scripts pass.

- 2026-12-01 — Closed SPEC-02-AC-13/22/32/34: axe/focus/zoom browser audit, cross-tab session revalidation, CI typecheck sync fix.
- 2026-12-02 — UI-SHELL-01 (SPEC-03): shell implemented and checked (unit, lint, builds, browser-mock, browser-live); architecture and security reviews done, plan-verifier verdict PARTIAL; owed AC-37 manual contrast review and the owner decisions in the evidence file (AC-36 order, AC-19/47 sentence placement, tooltip wording).

## Open Questions
