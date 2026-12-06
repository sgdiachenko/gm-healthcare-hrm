# 0007. Authenticated application shell

Status: Accepted · Date: 2026-12-02 · Deciders: owner
Later change: the advisory bullet and the header bullet are superseded by [ADR-0009](0009-shell-and-sign-in-revisions.md) (Accepted).
Requirements: FR-007, AC-001, AC-018, AC-022 (narrowed by CR-001) · Sources: SPEC-03 (UI-SHELL-01); CR-001; ADR-0006

## Context

SPEC-02 delivered sign-in and a temporary protected landing (`features/auth/session-landing`). That landing renders its own header, brand lockup, mode label and viewport guidance (`session-landing.html:2,12`). Routes are flat: `sign-in` and `home` each carry their own guard (`app.routes.ts:8-20`). Future screens (shift coverage, directory) need one shared frame, one guard and one place for the page title, identity and sign-out. The current guard lets the `checking`, `error` and `signout-unconfirmed` states reach `/home`, so the frame must render them without exposing principal data (SPEC-03).

Only one real destination exists now. A navigation menu would have one item or placeholders.

## Decision

- **Layout route.** All authenticated routes become children of one layout route whose component is a custom `ShellComponent`; `/sign-in` stays outside it. The session guard moves to this parent and children do not repeat it. It remains display navigation only; the server is the authorization boundary (ADR-0006, AC-018). (SPEC-03-AC-1, -2)
- **Header-only shell now.** A sticky, full-width, 52 px header holds: a logo link (accessible name "GM HWM, home"); a route-aware page title rendered as the page's single `h1`; the Mock pill in Mock builds only; the principal's display name and role; and a direct Sign out button (no user menu). A skip link comes first, focus moves to the `h1` after navigation, and `scroll-padding-top` equals the header height (WCAG 2.2 2.4.11). (SPEC-03-AC-7..13, -26, -28, -29)
- **Title strategy.** A custom `TitleStrategy` sets `document.title` to `{title} - GM HWM` (or `GM HWM` without a title) and exposes the title as a signal that the header renders. (SPEC-03-AC-24, -25)
- **Empty sidebar region.** The sidebar region exists in the DOM, is empty, takes 0 px width and exposes no `nav` landmark or toggle until a destination exists. (SPEC-03-AC-5, -6)
- **Navigation deferred (designed, not built).** When a second real destination ships, the sidebar becomes a labelled `nav`: expanded at 1280 px and wider, icon-only with tooltips below that, a labelled toggle at the top, one boolean in `localStorage`, never fully hidden at supported widths. It is designed in the prototype and needs its own approved criteria first. Employees (FR-001 directory) is a later slice. (SPEC-03 Non-goals)
- **No new dependencies; no Angular Material in the shell.** Use custom Tailwind classes and native elements. ADR-0006 already defers Material components, and its azure-blue base theme clashes with the brand. (SPEC-03-AC-4)
- **Mode disclosure (CR-001, approved 2026-12-02).** Mock shows a short single-line pill reading "Mock data" (focusable; tooltip on hover and focus "Simulated data. Does not prove persistence or authorization.", the same text as its accessible name), in the shell header and on sign-in. Live shows no mode indicator on any page. Mode stays a build-time choice (`environment.mock`) with no runtime switch. (SPEC-03-AC-16..19, -46..48)
- **Narrow-viewport advisory.** Below 1024 CSS px the shell shows a non-blocking `role="region"` advisory (not `role="alert"`). Dismissal is one boolean in `localStorage` under one global key, with no personal data; storage failures are tolerated. (SPEC-03-AC-30..33, -43)
- The session landing moves into the shell's `main`, loses its own header, mode label and guidance, and uses `h2` headings; the route title "Home" is the `h1`. (SPEC-03-AC-38, -39)

## Consequences

- One guard, one frame and one title mechanism for every later screen. The coverage slice mounts under the shell layout route.
- The Shift Coverage mock needs a delta: logo in the header, toggle at the top of the navigation, no bottom collapse button.
- Browser scripts that assert "Mock demo mode" or "Live API mode" must change: `browser-live-auth.mjs:29` (assert absence), `browser-mock-a11y.mjs:159`, `browser-mock-smoke.mjs:21,107`; `apps/web/README.md:3` also carries the label.
- The AC-022 reading ("live or mock mode ... clearly disclosed") is narrowed by CR-001. The baseline revision v0.2.1 was issued 2026-12-02 ([feature specification v0.2.1](../product/v0.2.1/feature-specification-v0.2.1.md)); the live no-indicator behavior is verified only after implementation (CR-001 stays Approved until then).
- AC-022 as quoted in accepted [ADR-0001](0001-contract-first-delivery.md) (line 14) is superseded by v0.2.1; ADR-0001 itself is not edited.
- With one destination there is no navigation, so the header is the only chrome; reviewers should not expect a menu. Phase 2 (navigation rail) is triggered by the second real destination and then changes the header left zone to the navigation column width.
- `ACCESS_DENIED` keeps the shell and identity and does not sign out (SPEC-03-AC-41).

## Alternatives considered

- **Do nothing (keep the landing's own header).** Each future screen would repeat the frame, guard and title logic.
- **A. Hamburger-toggled sidebar below a full-width header.** Hidden desktop navigation was used in 27% of cases versus 48% for visible navigation, with 39% more task time ([NN/g, hamburger menus](https://www.nngroup.com/articles/hamburger-menus/), verified). A menu with one item is also a poor trade.
- **B. Persistent sidebar like the draft mock.** It needs placeholder items today. At 1024 px, a 188 px expanded sidebar plus a 370 px panel leaves 466 px for the calendar.
- **C. Header-only now (chosen), then D. header plus icon rail later.** Nothing is hidden because there is nothing to navigate; the rail arrives with real destinations. Icon-only items rely on tooltips and accessible names ([NN/g, icon usability](https://www.nngroup.com/articles/icon-usability/), verified from search summary only), so the rail needs labels or tooltips on hover and focus.

Further references for the deferred navigation: the W3C APG disclosure navigation pattern (verified); WCAG 2.2 2.4.11 Focus Not Obscured (verified); the Material 3 expanded navigation rail (unverified, search summaries only; design input, not relied on).

## Verification

`unit`: layout route and guard placement, no Material import, title strategy, identity and Sign out states, mock-only pill, advisory dismissal with `localStorage` failures. `browser-mock`: landmarks, 52 px sticky header, focus management, skip link, axe at WCAG 2.2 AA across the target viewports (presentation only). `browser-live`: 401 on an authenticated route shows `/sign-in`, sign-out 204 and unconfirmed sign-out, and no mode indicator in Live. `manual`: contrast review of the pill and advisory. Mock evidence is labelled mock.
