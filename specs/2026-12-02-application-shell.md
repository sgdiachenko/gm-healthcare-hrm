# Spec: Application shell and navigation (UI-SHELL-01)

Spec ID: SPEC-03 · Status: approved (2026-12-02, by the product owner); revision R1 approved 2026-12-03 by the owner; revision R2 approved 2026-12-04 by the owner; revision R3 on the owner's instruction of 2026-12-05 (AC-70 replaced by AC-75: the icon-only Sign out applies below 1024 CSS px, wherever AC-13 and AC-70 say 600); revision R4 on the owner's instruction of 2026-12-06 (the session landing is removed: AC-38 and AC-39 retired, AC-76 added) · Supersedes: none (the revisions of SPEC-02-AC-1 and SPEC-02-AC-31 are approved with CR-001, 2026-12-02, and are applied by this spec; see Open questions OQ-1)

> Revision R1 (approved 2026-12-03 by the owner): removes the narrow-viewport advisory entirely, on every route, because shift coverage works fully from 600 CSS px and has a read-only overview below it (SPEC-04). It also limits the heading focus move (AC-26) to changes of path (AC-53), because shift coverage keeps its selection in query parameters. It goes with SPEC-02 revision R1 (retirement of SPEC-02-AC-12). Struck-through text is retired by R1; everything marked "R1" is part of the approved revision. The code removal belongs to the shift coverage slice.

> Revision R2 (approved 2026-12-04 by the owner): new header sizes and typography, and app-wide breakpoints, control heights and type scale for authenticated routes, with the phone header (AC-68–74). Text marked "R2" is part of the approved revision; struck-through text marked "R2" is retired by it. The code change belongs to the shift coverage slice.

Covers approved IDs: FR-007; AC-001 (signed-in entry only), AC-018 (frontend response to authorization only), AC-022 (mock labelling; live shows no mode label; baseline wording is v0.2.1); SPEC-02-AC-1 and -31 (revision approved with CR-001, applied here), SPEC-02-AC-12, -15, -16, -18, -19, -21, -22, -24, -25, -30, -38 (refined, not reworded). The feature-specification rows are in `docs/product/v0.2.1/` (only AC-022 changed, CR-001); the other approved documents remain in `docs/product/v0.2/` with their original wording and IDs.

## Context and covered requirements

SPEC-02 delivered sign-in and a temporary protected landing (`features/auth/session-landing`) that renders its own header, mode label and viewport guidance. Future screens (coverage board, directory) need one shared frame. This spec refines the authenticated area of `apps/web` into a shell: a layout route whose `ShellComponent` parents every authenticated route, with `/sign-in` outside it.

- Independence: SPEC-03 has no dependency on the shift coverage feature. The shell needs only the existing `AuthSession` and the `/home` route, so it can ship before coverage; the coverage slice will mount under the shell layout route.
- FR-007 / AC-001: signed-in entry shows the authenticated principal (display name, role) and a way to sign out; the shell does not infer departments from the role (the session carries none, ADR-0006).
- AC-018: shell navigation and visibility are display only; the server stays the authorization boundary (ADR-0006).
- ~~The 1024 px workspace minimum and non-blocking advisory have no approved FR/BR/AC row of their own. They refine FR-007 and SPEC-02-AC-12 only.~~ (R1: retired; there is no workspace minimum or advisory.) AC-020 (query loading/error/empty states for directory, calendar, candidates, dashboard) is not covered: the shell's session checking/error states are not those views.
- AC-022 / FR-007 (baseline v0.2.1, `docs/product/v0.2.1/feature-specification-v0.2.1.md`): mock is always disclosed; the shell shows the short "Mock data" pill in mock builds, and sign-in keeps the pill and its explanation sentence. Live shows no mode label anywhere (CR-001 approved, see OQ-1).
- Sign-in frame: the sign-in layout is unchanged by this slice except its mode text (SPEC-03-AC-19, -42). The navigation prototype now includes sign-in frames for 1440, 1280, 1024, 890x626, 768x1024 and 390x844; they are design input for the mode-text change only.

The existing guard (`initialize()` then redirect anonymous to `/sign-in`) lets `checking`, `error` and `signout-unconfirmed` states reach `/home`; the shell must render those states without exposing principal data.

## Goals / Non-goals

**Goals:** one layout route with a sticky header, a main region, an empty sidebar region, route-aware page title, mock indicator, identity and direct sign-out, ~~a dismissible narrow-viewport advisory,~~ (R1: retired) shell-level accessibility, and relocation of the session landing content under the shell.

**Non-goals (this slice):**
- Any navigation item, placeholder page, nav toggle or business feature.
- **Phase 2 navigation (designed, not implemented now):** when a second real destination ships, the sidebar becomes a labelled `nav`: expanded with labels by default at >= 1280 px, icon-only with tooltips (hover and focus) and accessible names below 1280 px; a labelled toggle at the top ("Collapse navigation" / "Expand navigation", `aria-expanded`); the preference is one boolean in `localStorage` under one global key; navigation is never fully hidden at supported widths (>= 1024 px); role-based item visibility is display only (ADR-0006). Only once navigation exists, the header left zone becomes a fixed-width zone equal to the navigation column (60 px rail with the logo centered in the icon column, 204 px expanded with wordmark), and the title starts at the content edge. Reference: prototype artifact `https://claude.ai/artifact/F7m3QgnBPAQPWN9BrZuJKw`. Phase 2 requires its own approved criteria before implementation. Owner decision: Employees (FR-001 directory) is a separate later slice, out of scope here; Phase 2 navigation appears with the second real destination.
- A mode switch (mock/live is a build-time choice), user menu, department display, Angular Material in the shell, new dependencies, a 320 px reflow of the shell, server-side changes, contract changes.

## Technical acceptance criteria (EARS)

### Structure and routing

- SPEC-03-AC-1 [ubiquitous, must, verify: unit; refines FR-007, AC-001] The application shall define one layout route whose component is `ShellComponent` and whose children are all authenticated routes; `/sign-in` shall remain outside it.
- SPEC-03-AC-2 [ubiquitous, must, verify: unit; refines FR-007, SPEC-02-AC-21] The shell route shall own the session guard; no child route shall repeat it, and the guard shall remain display navigation only.
- SPEC-03-AC-3 [unwanted behavior, must, verify: browser-live; refines FR-007, SPEC-02-AC-16] IF `/auth/session` returns 401 `AUTHENTICATION_REQUIRED` for an authenticated route, THEN the app shall show `/sign-in` and shall not render the shell header, identity or content.
- SPEC-03-AC-4 [ubiquitous, must, verify: unit; refines FR-007] The shell shall build with the existing dependencies only, with custom Tailwind classes and native elements, and shall not import `@angular/material`.
- SPEC-03-AC-5 [ubiquitous, must, verify: browser-mock; refines FR-007] The shell shall contain one `header` (banner) landmark, one `main` landmark and a sidebar region; the sidebar region shall be present in the DOM, empty, and shall occupy 0 px width.
- SPEC-03-AC-6 [ubiquitous, must, verify: browser-mock; refines FR-007] The sidebar region shall expose no `nav` landmark, toggle or item while no navigation destination exists.

### Header

- SPEC-03-AC-7 [ubiquitous, must, verify: browser-mock; refines FR-007] ~~The header shall be sticky at the top, full width and 52 px high at every supported viewport.~~ R2: retired (2026-12-04), replaced by AC-54. Number kept, not reused.
- SPEC-03-AC-8 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the sidebar is empty or absent, the header shall place the logo link at the left with 16 px padding and no fixed-width left zone, and the link shall have the accessible name "GM HWM, home" and target the default destination. (R2: the 16 px padding applies from 600 CSS px; below, AC-63 governs.)
- SPEC-03-AC-9 [ubiquitous, must, verify: browser-mock; refines FR-007] ~~The header shall show the logo mark with the wordmark at 480 CSS px and wider, and the mark alone below 480 CSS px, keeping the accessible name unchanged.~~ R2: retired (2026-12-04), replaced by AC-56. Number kept, not reused.
- SPEC-03-AC-10 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the sidebar is empty or absent and the route has a title, the header shall show a 1 px separator and then the page title as the page's single `h1`, with a gap of 14 px (tolerance 2 px) between the logo link and the separator, and between the separator and the title. (R2: separator and 14 px gaps apply from 600 CSS px; below, see AC-71.)
- SPEC-03-AC-11 [state-driven, must, verify: unit; refines FR-007, AC-001, SPEC-02-AC-15] ~~WHILE the session status is `authenticated` and a principal exists, the header shall show the principal's display name and role, a decorative initials avatar (first letters of the first and last name, `aria-hidden`) before the name, and no department.~~ R2: retired (2026-12-04), replaced by AC-57–AC-60 (below 600 CSS px also AC-68, -69). Number kept, not reused.
- SPEC-03-AC-12 [state-driven, must, verify: unit; refines FR-007, SPEC-02-AC-38] WHILE the session status is `checking`, `error` or `signout-unconfirmed`, the header shall show no identity and no Sign out button.
- SPEC-03-AC-13 [state-driven, must, verify: unit; refines FR-007, SPEC-02-AC-15] WHILE the session status is `authenticated`, the header shall show one Sign out button as a direct control, with a decorative icon (`aria-hidden`) before its text and no user menu. (R2: the visible text applies from 600 CSS px; below, see AC-70.)
- SPEC-03-AC-14 [ubiquitous, must, verify: unit; refines FR-007, BR-001] The header shall render the display name and role as text, never as HTML.
- SPEC-03-AC-15 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the viewport is 1280 px wide at 200% zoom (640 CSS px), the header shall not cause horizontal scrolling of the document, and long display names shall truncate with the full name in the element's accessible name.

### Mode indicator

- SPEC-03-AC-16 [state-driven, must, verify: unit; refines FR-007, AC-022, SPEC-02-AC-30] WHILE the build is mock (`environment.mock`), the header shall show a pill whose visible label is exactly "Mock data" on a single line (`white-space: nowrap`; it never wraps or overflows), focusable (`tabindex="0"`) with `role="status"` and accessible name (`aria-label`) "Mock data. Simulated: does not prove persistence or authorization.", and the same full disclosure "Simulated data. Does not prove persistence or authorization." as a tooltip shown on hover and on keyboard focus.
- SPEC-03-AC-46 [state-driven, must, verify: unit; refines FR-007, AC-022] Retired (2026-12-02): the pill label is identical at every width, so there is no separate shortening below 480 CSS px; AC-16 covers all widths. Number kept, not reused.
- SPEC-03-AC-47 [state-driven, must, verify: browser-mock; refines FR-007, AC-022] WHILE the build is mock, the sign-in view shall show the same pill (same label "Mock data", same accessible name and tooltip, identical at every width) in one block with the SPEC-02-AC-2 explanation sentence as visible text beside it, in the demo note under the form on two-column and stacked layouts at every width, where the demo-environment sentence and the explanation sentence form one paragraph; the sign-in view shall show no second pill.
- SPEC-03-AC-49 [unwanted behavior, must, verify: browser-mock; refines FR-007, AC-022] IF the mock pill tooltip is shown, THEN pressing Escape shall dismiss it without moving focus, and the full disclosure shall remain available through the accessible name (the tooltip is not the only carrier).
- SPEC-03-AC-48 [state-driven, must, verify: browser-live; refines FR-007, AC-022] WHILE the build is live, no page (sign-in or shell) shall contain the pill or the text "Mock" as a mode label.
- SPEC-03-AC-17 [state-driven, must, verify: browser-live; refines FR-007, AC-022 (v0.2.1), SPEC-02-AC-31 (revision approved with CR-001)] WHILE the build is live, the shell and the sign-in view shall show no mode indicator and no mock-only text.
- SPEC-03-AC-18 [ubiquitous, must, verify: unit; refines FR-007, AC-022] The app shall offer no control that changes the API mode at runtime.
- SPEC-03-AC-19 [state-driven, must, verify: browser-mock; refines FR-007, AC-022 (v0.2.1), SPEC-02-AC-1, -2] WHILE the build is mock, the sign-in view shall show the sentence "Session and responses are simulated. This demo does not prove persistence or authorization." as visible text beside the pill (AC-47) and shall not show the label "Mock demo mode" (revision of SPEC-02 text approved with CR-001, see OQ-1); WHILE the build is live, the sign-in view shall not show "Live API mode" (revision of SPEC-02-AC-1, approved with CR-001, see OQ-1).

### Sign out

- SPEC-03-AC-20 [event-driven, must, verify: unit; refines FR-007, SPEC-02-AC-18] WHEN the user activates the header Sign out button, the shell shall call `AuthSession.logout()` once.
- SPEC-03-AC-21 [state-driven, must, verify: unit; refines FR-007, SPEC-02-AC-8] WHILE logout is pending, the Sign out button shall be disabled and show "Signing out…".
- SPEC-03-AC-22 [event-driven, must, verify: browser-live; refines FR-007, SPEC-02-AC-18, -19, -22] WHEN logout returns 204, the app shall show `/sign-in` with principal-scoped queries cleared.
- SPEC-03-AC-23 [unwanted behavior, must, verify: browser-live; refines FR-007, SPEC-02-AC-38] IF logout has no confirmed 204, THEN the shell shall hide the identity and Sign out button and, on every authenticated route, show in the content region (rendered by the shell, not by a page) a `role="alert"` notice "Could not confirm sign-out" with a "Retry sign-out" button that calls `AuthSession.logout()` once; the notice is not shown while the request is pending.

### Title and focus

- SPEC-03-AC-24 [ubiquitous, must, verify: unit; refines FR-007] A custom `TitleStrategy` shall set `document.title` to `{title} - GM HWM` for a route with a title, and to `GM HWM` otherwise.
- SPEC-03-AC-25 [ubiquitous, must, verify: unit; refines FR-007] The title strategy shall expose the current route title as a signal that the header `h1` renders; WHEN the route has no title, the signal shall be empty and the header shall render no `h1`, separator or fallback text.
- SPEC-03-AC-26 [event-driven, must, verify: browser-mock; refines FR-007] WHEN a route change completes, the shell shall move focus to the `h1` (programmatic focus, not in the Tab order), or to the first heading in `main` when the route has no title. (R1: text unchanged; a "route change" is a change of path, see AC-53.)
- SPEC-03-AC-53 [event-driven, must, verify: unit; refines FR-007] (R1) WHEN a navigation changes only the query parameters of the current path, the shell shall leave focus where it is.
- SPEC-03-AC-27 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the initial authenticated route renders, the shell shall not steal focus from an element the user already focused.
- SPEC-03-AC-28 [ubiquitous, must, verify: browser-mock; refines FR-007] The skip link "Skip to main content" shall be the first focusable element in the shell, and activating it shall move focus to `main`.
- SPEC-03-AC-29 [ubiquitous, must, verify: browser-mock; refines FR-007] ~~The shell shall set `scroll-padding-top` equal to the 52 px header height so that a focused element is not hidden under the sticky header (WCAG 2.4.11).~~ R2: retired (2026-12-04), replaced by AC-55. Number kept, not reused.

### Viewport advisory (FR-007, SPEC-02-AC-12)

R1: this section's advisory criteria are retired; AC-34 stays.

- SPEC-03-AC-30 [state-driven, must, verify: browser-mock; refines FR-007, SPEC-02-AC-12] ~~WHILE the viewport is narrower than 1024 CSS px and the advisory is not dismissed, the shell shall show a `role="region"` advisory with an accessible label stating that the workspace needs at least 1024 px; it shall not use `role="alert"`.~~ R1: retired (2026-12-03), see AC-51. Number kept, not reused.
- SPEC-03-AC-31 [state-driven, must, verify: browser-mock; refines FR-007, SPEC-02-AC-12] ~~WHILE the advisory is shown, the content, header and Sign out shall remain usable and the advisory shall not trap focus.~~ R1: retired (2026-12-03). Number kept, not reused.
- SPEC-03-AC-32 [event-driven, must, verify: unit; refines FR-007, SPEC-02-AC-12] ~~WHEN the user dismisses the advisory, the shell shall hide it and store one boolean in `localStorage` under one global key, with no personal data, so that dismissal survives reload; a different browser profile shall show the advisory again.~~ R1: retired (2026-12-03). Number kept, not reused.
- SPEC-03-AC-43 [unwanted behavior, must, verify: unit; refines FR-007, SPEC-02-AC-12] ~~IF `localStorage` read or write throws, THEN the shell shall treat the advisory as not dismissed on read, hide it for the current page on dismissal, and raise no error.~~ R1: retired (2026-12-03). Number kept, not reused.
- SPEC-03-AC-33 [state-driven, must, verify: unit; refines FR-007, SPEC-02-AC-12] ~~WHILE the viewport is 1024 CSS px or wider, the shell shall not show the advisory.~~ R1: retired (2026-12-03). Number kept, not reused.
- SPEC-03-AC-34 [ubiquitous, must, verify: browser-mock; refines FR-007, SPEC-02-AC-12] The shell shall render without clipped header controls at 1920x1080, 1440x900, 1280x800, 1024x768, 890x626, 768x1024 and 390x844. (R1: text unchanged; the trace to the retired SPEC-02-AC-12 is dropped, leaving FR-007.)
- SPEC-03-AC-51 [ubiquitous, must, verify: browser-mock; refines FR-007] (R1) The shell shall show no viewport-width advisory on any authenticated route at any viewport width.

### Accessibility

- SPEC-03-AC-35 [ubiquitous, must, verify: browser-mock; refines FR-007] The shell and its three authenticated states (authenticated, error, unconfirmed sign-out) shall produce zero axe violations at WCAG 2.2 AA tags at each target viewport.
- SPEC-03-AC-36 [ubiquitous, must, verify: browser-mock; refines FR-007] ~~Every shell control shall be reachable and operable by keyboard in the order of the page from top to bottom: skip link, logo link, Mock pill (mock only), Sign out, then the advisory dismiss (when shown), with a visible focus indicator.~~ R1: retired (2026-12-03), replaced by AC-50. Number kept, not reused.
- SPEC-03-AC-50 [ubiquitous, must, verify: browser-mock; refines FR-007] (R1) Every shell control shall be reachable and operable by keyboard in the order of the page from top to bottom (skip link, logo link, Mock pill in mock only, Sign out) with a visible focus indicator.
- SPEC-03-AC-37 [ubiquitous, must, verify: manual; refines FR-007] Shell text shall meet 4.5:1 contrast and shell non-text indicators 3:1 (WCAG 2.2 AA). Reason: rendered contrast of the mock pill and advisory needs a human visual review alongside axe. (R1: criterion unchanged; the reason then names the mock pill only.)

### Session landing migration

- SPEC-03-AC-38 [ubiquitous, must, verify: browser-mock; refines FR-007, AC-001] The session landing shall render inside the shell's `main` with its own `header`, `main` landmark, mode label, brand lockup and inline viewport guidance removed.
- SPEC-03-AC-39 [ubiquitous, must, verify: browser-mock; refines FR-007] The landing shall contain no `h1`; its headings ("Welcome, {displayName}", "Connection unavailable") shall be `h2` and keep their text; the "Could not confirm sign-out" notice is rendered by the shell (SPEC-03-AC-23) as an `h2` inside the notice.
- SPEC-03-AC-40 [ubiquitous, must, verify: browser-mock; refines FR-007, AC-001] The landing shall retain "Role: {roles}" and the access-denied `role="alert"` (SPEC-02-AC-25), and shall not duplicate the "Sign out" button.
- SPEC-03-AC-41 [unwanted behavior, must, verify: unit; refines AC-018, SPEC-02-AC-25] IF an API operation returns 403 `ACCESS_DENIED`, THEN the shell shall keep header and identity and shall not sign the user out.
- SPEC-03-AC-42 [ubiquitous, must, verify: browser-mock; refines FR-007, AC-022, SPEC-02-AC-10] ~~The sign-in layout shall remain unchanged except its mode text and the mock pill, and shall render without clipped content at 1440x900, 1280x800, 1024x768, 890x626, 768x1024 and 390x844.~~ R1: retired (2026-12-03) because removing the sign-in screen-size recommendation (SPEC-02-AC-39) changes the layout; replaced by AC-52. Number kept, not reused.
- SPEC-03-AC-52 [ubiquitous, must, verify: browser-mock; refines FR-007, SPEC-02-AC-10] (R1) The sign-in view shall render without clipped content at 1440x900, 1280x800, 1024x768, 890x626, 768x1024 and 390x844.
- SPEC-03-AC-44 [ubiquitous, must, verify: browser-mock; refines FR-007] WHEN a route has no title, the page shall still expose at least one heading inside `main` (a11y consequence of AC-25: the header carries no `h1` then).
- SPEC-03-AC-45 [state-driven, must, verify: browser-mock; refines FR-007, AC-022] ~~WHILE the build is mock and the viewport is 640 CSS px wide, the mock pill ("Mock data", one line) shall fit inside the 52 px header without overlapping the identity or the Sign out button and without header overflow; the same shall hold at 390x844.~~ R2: retired (2026-12-04), replaced by AC-67. Number kept, not reused.

### Revision R2: header, breakpoints, controls and type (approved 2026-12-04)

"Authenticated routes" are the children of the shell layout route. "Controls" are buttons, selects, single-line inputs and tabs; the logo link, skip link, mock pill and content-sized rows, cards or day buttons are not controls here. Frames are private canvas assets listed in `docs/design-frames.md`.

- SPEC-03-AC-54 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) The header shall be sticky at the top, full width, 56 CSS px high below 600 CSS px and 48 from 600.
- SPEC-03-AC-55 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) The shell shall set `scroll-padding-top` equal to the current header height so that a focused element is not hidden under the sticky header (WCAG 2.4.11).
- SPEC-03-AC-56 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) The header shall show the logo mark with the wordmark from 600 CSS px and the mark alone below, keeping the accessible name unchanged.
- SPEC-03-AC-57 [state-driven, must, verify: browser-mock; refines FR-007, AC-001] (R2) WHILE the session status is `authenticated` and the viewport is 600 CSS px or wider, the header shall show the principal's display name.
- SPEC-03-AC-58 [state-driven, must, verify: browser-mock; refines FR-007, AC-001] (R2) WHILE the session status is `authenticated` and the viewport is 1024 CSS px or wider, the header shall show the principal's role.
- SPEC-03-AC-59 [state-driven, must, verify: unit; refines FR-007, AC-001, SPEC-02-AC-15] (R2) WHILE the session status is `authenticated`, a principal exists and the viewport is 600 CSS px or wider, the header shall show a decorative initials avatar (first letters of the first and last name, `aria-hidden`) before the name, and no department (below 600: AC-68, -69).
- SPEC-03-AC-60 [state-driven, must, verify: unit; refines FR-007, AC-001] (R2) WHILE the session status is `authenticated`, the identity element's accessible name shall contain the display name and role at every width.
- SPEC-03-AC-61 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) The header page title shall be 16/24 CSS px (size/line height) semibold.
- SPEC-03-AC-62 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) The header identity text shall be 12/16 CSS px, the display name semibold and the role regular.
- SPEC-03-AC-63 [state-driven, must, verify: manual (likeness to a frame needs human judgement); refines FR-007] (R2) WHILE the viewport is below 600 CSS px, the header arrangement shall match that of frame `coverage-phone.png`.
- SPEC-03-AC-64 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) Controls in the header and on authenticated routes shall be 40 CSS px high below 600 CSS px and 32 from 600 (sign-in keeps its own sizes, SPEC-02-AC-53).
- SPEC-03-AC-65 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) Text in the header and on authenticated routes shall use only these size/line-height pairs in CSS px: 12/16, 14/20, 16/24 and 20/28.
- SPEC-03-AC-66 [ubiquitous, must, verify: unit; refines FR-007] (R2) The styles of the shell and authenticated routes shall key layout rules to no viewport width other than 600, 1024 or 1280 CSS px and no viewport height other than 700 CSS px (the 560 CSS px of SPEC-04-AC-173 is a verification bound, not a breakpoint).
- SPEC-03-AC-67 [state-driven, must, verify: browser-mock; refines FR-007, AC-022] (R2) WHILE the build is mock, the mock pill ("Mock data", one line) shall fit inside the header at 640 CSS px wide and at 390x844 without overlapping other header content and without header overflow.
- SPEC-03-AC-68 [state-driven, must, verify: browser-mock; refines FR-007, AC-001] (R2) WHILE the session status is `authenticated` and the viewport is below 600 CSS px, the header shall show from left to right the logo mark link, the page title and, at the right, an initials avatar (letters as in AC-59) next to the Sign out button, with no department.
- SPEC-03-AC-69 [state-driven, must, verify: unit; refines FR-007, AC-001] (R2) WHILE the session status is `authenticated` and the viewport is below 600 CSS px, the initials avatar shall be exposed to assistive technology with an accessible name containing the display name and role (the identity element of AC-60).
- SPEC-03-AC-70 Retired (R3): replaced by AC-75.
- SPEC-03-AC-75 [state-driven, must, verify: browser-mock; refines FR-007] (R3) WHILE the viewport is below 1024 CSS px and no logout is pending, the Sign out button shall show its icon without visible text, with the accessible name "Sign out" (pending: AC-21 unchanged).
- SPEC-03-AC-71 [state-driven, must, verify: browser-mock; refines FR-007] (R2) WHILE the viewport is below 600 CSS px, the header shall show no separator between the logo link and the page title.
- SPEC-03-AC-72 [unwanted behavior, must, verify: browser-mock; refines FR-007] (R2) IF the page title does not fit on one line in the header below 600 CSS px, THEN the header shall show it on one line truncated with an ellipsis.
- SPEC-03-AC-73 [state-driven, must, verify: browser-mock; refines FR-007] (R2) WHILE the page title is truncated (AC-72), the accessible name of the `h1` shall be the full title.
- SPEC-03-AC-74 [event-driven, must, verify: browser-mock; refines FR-007] (R2) WHEN the viewport changes, as on device rotation, so that the title fits on one line in the header, the header shall show the full title.

R2 replaces the 480 px boundary (wordmark and name) by 600 and the 768 px boundary of the current code (`shell.css`, role) by 1024. The pointer-target minimum of 24x24 CSS px (WCAG 2.2 SC 2.5.8, SPEC-04 NFR-3) is unchanged. The code change belongs to the shift coverage slice.

## Edge cases

| Case | Expected |
| --- | --- |
| Session `checking` | Shell frame and `role="status"` "Checking session…" in main; no identity |
| Session read network/500/503 | Shell frame, error content with Retry; no identity, no Sign out |
| Unconfirmed sign-out | Identity hidden; retry in content; title keeps route title |
| Role change mid-session (SPEC-02-AC-22) | Header shows the new principal only after the session store updates |
| Very long display name | Truncated with accessible full name; no header overflow |
| Route without a title | `document.title` = `GM HWM`; header shows no title, separator or `h1`; `main` must still expose a heading (AC-44) |
| Mock pill at any width (640 CSS px, 390x844) | Label "Mock data" stays on one line, never wraps; no overlap with identity or Sign out (AC-16; R2: AC-67) |
| R2: phone header title longer than its free width (for example a German title at 360 CSS px in a mock build) | One line with an ellipsis, full title in the accessible name; shown in full once it fits, as after rotation (AC-72–74) |
| R2: 599, 600, 1023 and 1024 CSS px wide | 599: header 56, mark only, named avatar, icon-only Sign out, no separator; 600: 48 with wordmark and name; 1023: no role; 1024: role shown (AC-54, -56–58, -68–71) |
| Mock pill tooltip | Shown on hover and keyboard focus, dismissible with Escape; full disclosure also in the accessible name (AC-49) |
| ~~Resize across 1024 px~~ | ~~Advisory appears/disappears; a stored dismissal keeps it hidden~~ (R1: retired) |
| ~~`localStorage` unavailable~~ | ~~Advisory shown when narrow; dismissal lasts the page only (AC-43)~~ (R1: retired) |
| Previously stored advisory dismissal (R1) | Has no effect; no clean-up is required |
| Reduced motion | Shell adds no animation |

## Non-functional requirements

- Verify at 1920x1080, 1440x900, 1280x800, 1024x768, 890x626 (unfolded dual-screen), 768x1024 and 390x844, plus 1280 wide at 200% zoom. The shell need not meet 320 px reflow. (R2: add 599x900, 600x960 and 1023x768.)
- Shell strings are English; semantic tokens come from the existing Brand Kit tokens.
- No new dependency (SPEC-03-AC-4). Title ~~and advisory add~~ (R1: "adds") no HTTP request.
- Evidence labelled: browser-mock proves presentation only; sign-out and session behaviour need browser-live.

## Module interactions and contracts

No contract or backend change. `AuthSession` (ADR-0006) stays the owner of session state; the shell reads `status()`, `principal()`, `busy()`, `error()` and calls `logout()`. `environment.mock` selects the indicator at build time.

```mermaid
sequenceDiagram
  participant R as Router
  participant G as Shell guard
  participant A as AuthSession
  participant S as ShellComponent
  R->>G: navigate to authenticated route
  G->>A: initialize()
  A-->>G: status
  G-->>R: anonymous -> /sign-in, else allow
  R->>S: render shell + child
  S->>A: read status/principal
```

**Existing browser scripts.** The following keep working if strings are preserved: heading "Welcome, {name}", "Role: {role}", button "Sign out" (now in the header, single), heading "Could not confirm sign-out", button "Retry sign-out", "Connection unavailable"/"Retry". They continue to match because headings keep role `heading` at level 2. Review these scripts for assumptions that change: `browser-live-auth.mjs`, `browser-mock-a11y.mjs`, `browser-mock-errors.mjs`, `browser-mock-smoke.mjs`: any check of exactly one `main`/`h1`, any `getByText` of the display name (it now appears in the header and the landing heading, so a non-exact `getByText(name)` in `count() === 0` assertions still holds only because the identity is hidden in the unconfirmed state, SPEC-03-AC-12), and any assertion of landing mode text or viewport guidance (none found by grep at drafting time; the implementer re-greps). The label "Mock demo mode" is dropped on sign-in, so these assertions must change (grep at drafting time): `apps/web/scripts/browser-mock-a11y.mjs:159` and `apps/web/scripts/browser-mock-smoke.mjs:21` (assert the pill and the explanation sentence instead) and `browser-mock-smoke.mjs:107` (its not-visible check on the label then passes trivially; replace it with a pill-visibility check). Also update the label mention in `apps/web/README.md:3`; `session-landing.html:2` and `sign-in.html:34` carry the label in source (the landing one is removed by AC-38). `browser-live-auth.mjs` line 29 asserts `getByText('Live API mode')` and must change to assert its absence (SPEC-03-AC-17).

**R1: advisory removal (shift coverage slice).** `Grep "1024|advisory|viewportAdvisory|narrow"` and `Grep -i "showViewportHint|recommend|viewport-hint|tablet|landscape|wider screen|larger screen"` over `apps/web` (build output excluded) on 2026-12-03 point to: `src/app/shell/viewport-advisory.ts` and its spec, `shell.html` and `shell.ts`; the recommendation in `features/auth/sign-in.html`, `sign-in.ts` and `sign-in.css`; assertions in `scripts/browser-mock-smoke.mjs` (advisory region, text, stored key, "Dismiss screen size recommendation"); the module description in `apps/web/AGENTS.md`. `docs/adr/0007-authenticated-app-shell.md` also records the advisory decision.

## Inputs and provenance

- `specs/2026-11-30-authentication-sign-in.md` (SPEC-02), `docs/adr/0006-frontend-auth-session.md`, `apps/web/AGENTS.md`, `apps/web/INSIGHTS.md` (headless Chromium focus and zoom emulation notes: zoom needs `--force-device-scale-factor=2` and is emulated evidence), current `app.routes.ts` and `session-landing.html`.
- Owner decisions for UI-SHELL-01 (2026-12-02) in the task brief; the navigation prototype is design input only: `https://claude.ai/artifact/F7m3QgnBPAQPWN9BrZuJKw` (not re-inspected while drafting).

## Untrusted inputs

Display name, roles, route titles and any API Problem text are untrusted; render as text. The prototype is design data and does not add behaviour.

## Open questions

- OQ-8 [RESOLVED 2026-12-04: the owner approved the adjusted design] Phone header: logo, page title, initials avatar with an accessible name next to the sign-out button (AC-68, -69). Frame `coverage-phone` also draws Sign out as an icon only and no separator (AC-70, -71); its spacing is governed by AC-63, so the padding and gaps of AC-8 and -10 apply from 600. The frame was read from a session copy (hash not verified) and shows no mock pill; AC-67 still governs mock builds. Icon-only Sign out and no separator were confirmed with the R2 approval of 2026-12-04.
- OQ-1 [RESOLVED 2026-12-02: the owner approved CR-001; baseline v0.2.1 (`docs/product/v0.2.1/feature-specification-v0.2.1.md`) rewords only AC-022: mock always disclosed, live shows no mode label] **Mode disclosure: live shows no mode label anywhere.** SPEC-02-AC-1 and SPEC-02-AC-31 are superseded by SPEC-03-AC-17, -19, -47, -48 and AC-022 (v0.2.1); no caveat or dependency remains. In mock the pill and the explanation sentence stay; the "Mock demo mode" label is dropped (SPEC-02-AC-2 sentence kept). The Notion/baseline revision of AC-022 is issued.

## Owner decisions recorded (2026-12-02)

- Header left (reverses the earlier rule): with the sidebar empty or absent there is no fixed 60 px zone; logo with wordmark (hidden below 480 CSS px) at 16 px padding, then a 1 px separator and the title about 14 px away (AC-8..10). The fixed nav-width zone applies only in Phase 2.
- Landing route title is "Home" as the single `h1`; "Welcome, {name}" is `h2` (closes former OQ-4; AC-39).
- A route without a title shows no page title in the header; `document.title` falls back to "GM HWM" (closes former OQ-5; AC-24, -25, -44).
- ~~Advisory dismissal persists in `localStorage` as one boolean under one global key, in try/catch, no personal data (closes former OQ-6; AC-32, -43).~~ (R1: superseded by the owner decision of 2026-12-03 to remove the advisory.)
- Employees (FR-001 directory) is a separate later slice; Phase 2 navigation arrives with the second real destination (closes former OQ-2).
- Pill label Mock data (2026-12-02, supersedes the earlier two-line copy): visible label exactly "Mock data", single line, identical at every width; full disclosure "Simulated data. Does not prove persistence or authorization." as tooltip (hover and keyboard focus, dismissible) and as accessible name "Mock data. Simulated: does not prove persistence or authorization."; in the shell header and on sign-in, mock only (AC-16, -47, -49; AC-46 retired).
- Sign-in in mock: drop the "Mock demo mode" label; keep the explanation sentence (SPEC-02-AC-2) as visible text beside the pill (AC-19, -42, -47). Revision of SPEC-02 text approved with CR-001 (2026-12-02).
- OQ-2, OQ-3, OQ-4, OQ-5, OQ-6, OQ-7 numbers are retired and not reused. No open questions remained at R1: OQ-1 was resolved by CR-001 (approved 2026-12-02). OQ-8, added by R2, was resolved on 2026-12-04; no question is open.
- R2 (approved 2026-12-04, with the final design): header 48 from 600 and 56 below; title 16/24 semibold; name 12/16 semibold with role 12/16; name from 600, role from 1024; app-wide breakpoints, control heights and type scale (AC-54–67); phone header with icon-only Sign out and no separator (AC-68–71); phone title on one line, truncated with an ellipsis, full title in the accessible name (AC-72–74). Supersedes the 480 px boundary of the first bullet. Owner approval, verbatim: "згоден, затверджую SPEC-04, SPEC-02 R2, SPEC-03 R2".

## Traceability

| Criteria | Approved ID | Evidence mode |
| --- | --- | --- |
| AC-1, 2, 4, 18, 24, 25, 32, 33, 41, 43, 45 | FR-007, AC-018, AC-022 (AC-32/33/43: FR-007, SPEC-02-AC-12) | unit |
| AC-3, 17, 22, 23, 48 | FR-007, AC-022 v0.2.1 (SPEC-02-AC-16, -18, -31, -38); AC-17, 48 per CR-001 (approved) | browser-live |
| AC-46 | retired (no separate width rule) | none |
| AC-47, 49 | FR-007, AC-022 | browser-mock |
| AC-5-10, 15, 19, 26-31, 34-36, 38-40, 42, 44 | FR-007, AC-001, AC-022 (AC-30, 31, 34: FR-007, SPEC-02-AC-12) | browser-mock (presentation only) |
| AC-11-14, 16, 20, 21 | FR-007, AC-001, AC-022 | unit |
| AC-37 | FR-007 | manual (human contrast review) |
| R1: AC-30–33, 36, 42, 43 retired (their mentions in the rows above lapse) | - | none |
| R1: AC-50, 51, 52; AC-34 | FR-007 (AC-52 also SPEC-02-AC-10) | browser-mock (presentation only) |
| R1: AC-53 | FR-007 | unit |
| R2: AC-54–58, 61, 62, 64, 65, 67 | FR-007 (AC-57, 58 also AC-001; AC-67 also AC-022) | browser-mock (presentation only) |
| R2: AC-59, 60, 66 | FR-007 (AC-59, 60 also AC-001) | unit |
| R2: AC-63 | FR-007 | manual (frame likeness) |
| R2: AC-68, 70–74 | FR-007 (AC-68 also AC-001) | browser-mock (presentation only) |
| R2: AC-69 | FR-007, AC-001 | unit |
| R2: AC-7, 9, 11, 29, 45 retired (their mentions in the rows above lapse) | - | none |
| Phase 2 navigation | FR-007 (display only), AC-018 | none now; non-goal |

**Self-check:** criteria are testable with an evidence mode and approved trace; no new business behaviour, no approved row altered; the SPEC-02-AC-1 and -31 revisions are approved together with CR-001 (2026-12-02) and are applied by this spec's implementation, not by editing SPEC-02; status approved 2026-12-02 by the owner. AC-001, AC-018, AC-020 and AC-022 were re-read verbatim from `feature-specification-v0.2.md`; AC-020 is not covered. Not checked: the prototype contents, current component code beyond the landing and routes.

## Revision R4 (owner instruction, 2026-12-06)

- ~~SPEC-03-AC-38~~ and ~~SPEC-03-AC-39~~ are retired (R4): there is no session landing, so no `Home` route title and no "Welcome" heading remain.
- SPEC-03-AC-76 [ubiquitous, must, verify: unit; refines FR-007, AC-001] (R4) The shell shall have shift coverage as its only destination: the logo link ("GM HWM, home") shall point to `/coverage`, and the empty path and unknown paths shall redirect to it.
