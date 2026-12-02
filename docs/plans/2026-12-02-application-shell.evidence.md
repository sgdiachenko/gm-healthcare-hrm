# Evidence: Authenticated application shell (UI-SHELL-01)

Date: 2026-12-02 · Plan: `2026-12-02-application-shell.md` · Spec: SPEC-03 · ADR-0007 (accepted) · CR-001 (approved, baseline v0.2.1)

## Environment notes

- Port 4200 belongs to the Docker demo (`web-demo`). Mock and live dev servers were run on 4300 and 4201; scripts were pointed with `HRM_MOCK_URL` and `HRM_LIVE_URL`.
- Playwright 1.65 had no pinned browser installed. A cached headless shell was used through `PLAYWRIGHT_CHROMIUM_EXECUTABLE=~/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell`.
- For `test:browser-live` the demo stack was rebuilt with `docker compose --profile demo up --build -d web-demo` (also recreated `api-demo`; the PostgreSQL volume was not touched, no `down -v`). The API answered `GET /api/v1/auth/csrf` with 204 before the run.

## Checks actually run

| Check | Command | Result | Mode |
| --- | --- | --- | --- |
| Typecheck | `npm --prefix apps/web run typecheck` | passed | static |
| Lint (includes the no-Material rule for `shell/` and `shared/mode/`) | `npm --prefix apps/web run lint` | passed | static |
| Unit | `npm --prefix apps/web test -- --watch=false` | 10 files, 62 tests passed (after review fixes, verifier follow-up tests for AC-18, 26, 27, 28, the sign-out notice and the avatar and icon) | unit |
| Live build | `npm --prefix apps/web run build` | passed; warning: `sign-in.css` 7.06 kB over the 6 kB component-style budget (warning level, not an error) | static |
| Mock build | `npm --prefix apps/web run build:mock` | passed | static |
| Browser mock smoke | `npm --prefix apps/web run test:browser-mock` (mock server on 4300) | passed | browser-mock |
| Browser mock a11y | `npm --prefix apps/web run test:browser-mock-a11y` (mock server on 4300) | passed: 29 axe WCAG 2.2 A/AA scans with zero violations at 1440x900, 1280x800, 1024x768, 1023x768, 890x626, 768x1024 and 390x844 (sign-in and shell landing), focus order, 200% zoom emulated | browser-mock (zoom emulated) |
| Intercepted errors | `npm --prefix apps/web run test:browser-mock-errors` (dev server on 4201) | passed, including uncertain logout route protection and 320 px reflow | browser-mock (intercepted) |
| Browser live | `npm --prefix apps/web run test:browser-live` (rebuilt demo stack on 4200) | passed, including no mode indicator in the Live shell | browser-live |

## AC coverage (SPEC-03)

- unit: AC-1, 2, 4, 11..14, 16..22, 24, 25, 32, 33, 38..41, 43, 44, 47..49 (specs under `shell/`, `shared/mode/`, `features/auth/`, `app.routes.spec.ts`).
- browser-mock (presentation only): AC-5..10, 15 (header fit at 640/390; 200% zoom emulated), 26..31, 34..36, 42, 45, 47, 49 (smoke and a11y scripts).
- browser-live: AC-3, 17, 22, 23, 48 (live script: shell absent after 401, sign-out, unconfirmed sign-out, no mode text).
- Owed: AC-37 manual contrast review of the pill and advisory (recorded after a human visual review). SPEC-03-AC-46 is retired. Baseline AC-020 (query states for directory, calendar, candidates, dashboard) is out of scope for this slice; SPEC-03-AC-20 (header Sign out calls `logout()` once) is covered by `shell.spec.ts`.
- Partial, stated honestly: SPEC-03-AC-3 and AC-22 are covered by `test:browser-live` only for sign-in, CSRF, session restore, logout and route protection and for the absence of mode text; the live script does not assert that the shell is absent after a 401 or that principal queries were cleared (the unit specs and `auth-session.spec.ts` cover the clearing). SPEC-03-AC-4 is proven by the lint rule (static), not by a unit test. SPEC-03-AC-8..10 are CSS-level only and the header-fit sweep measures overflow and overlap, not the 16 px padding or the 14 px gaps. SPEC-03-AC-35 axe scans cover the authenticated landing, not the error and unconfirmed sign-out states.

## Not done

- No commit, push or PR.
- The viewport matrix 1920x1080, 1440x900, 1280x800, 1024x768, 890x626, 768x1024 and 390x844 is covered by the a11y script (1440, 1024, 1023, 768, 390 plus 200% zoom) and the smoke header-fit sweep (1440, 1280, 1024, 890, 768, 640 and 390); the header-fit sweep now also runs at 1920 and the a11y script now scans 1280x800 and 890x626; 1920x1080 is not axe-scanned because the existing sign-in page fails the brand-text pixel check there (see below). No visual screenshot review was done.

## Reviews (2026-12-02)

- architecture-reviewer: no CRITICAL. Fixed: F1 guard now also on `canActivateChild` so every entry to a shell child is guarded (routes spec asserts it); F2 `AuthSession` reads the mode from `API_MODE` instead of `environment` (one source of the build-time mode); F3 stale `.portrait-mode` selector removed from `browser-mock-a11y.mjs`. Left as notes: F4 raw role text on the landing (SPEC-02 string kept), F5 duplicated `signOut()` (identical, both paths covered), F6 focus on every `NavigationEnd` (revisit when query-param routes arrive), F7 `outline: none` on programmatic focus targets `h1` and `main`, F8 `role="status"` on the focusable pill (as SPEC-03-AC-16), F9 explanation sentence stays in the sign-in demo note, F10 sign-in keeps its own non-persisted viewport hint.
- security-reviewer: 0 CRITICAL, 0 WARNING, 5 NOTE. N2 fixed: during a pending sign-out the shell keeps a disabled "Signing out…" button without identity (unit test added). Open for the owner: N3 tooltip wording "Proves no persistence or authorization" can be misread; N1 guard lets `checking` and `error` through (by SPEC-03 design; later children must gate their data on `authenticated` and the server); N4 titles must stay static.
- After the fixes all checks above were re-run: typecheck, lint, 54 unit tests, `build`, `build:mock`, `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors` and `test:browser-live` (demo stack rebuilt) passed. One earlier run of smoke and a11y failed while two dev servers were starting in parallel; the same scripts passed when rerun alone on a ready server (race in the run, not a code change).

## Findings outside this slice

- Sign-in at 1920x1080: `browser-mock-a11y.mjs` reports `.brand-copy h2` worst-case contrast 1.2:1 over its image backdrop (below 3:1) when 1920x1080 is added to the viewport loop. SPEC-02 lists 1920x1080 as a target viewport and AC-34 asks for 4.5:1, so this is an existing sign-in defect that the script had not covered; the brand panel CSS was not changed by this slice. 1920x1080 is therefore left out of the axe loop until it is fixed in a sign-in follow-up.

## Open for the owner

- SPEC-03-AC-36 (Tab order): the spec orders the advisory Dismiss before Sign out, but the advisory is rendered inside `main` after the header, so the real order is skip link, logo, Mock pill, Sign out, then Dismiss. Decide: amend AC-36 to the natural order, or restructure the DOM so the advisory sits before Sign out.
- SPEC-03-AC-19/47 (resolved 2026-12-02, owner): the sign-in page now has one block in the demo note under the form with the pill and the explanation sentence side by side; the top pills were removed and AC-47 was reworded. All checks were re-run on this change: typecheck, lint, 58 unit tests, both builds, `test:browser-mock`, `test:browser-mock-a11y` (29 axe scans), `test:browser-mock-errors`, and `test:browser-live` (demo web rebuilt).
- N3 tooltip wording: resolved by the owner on 2026-12-02; the tooltip and accessible name now read "Does not prove persistence or authorization".
- AC-37 manual contrast review.

## Code-review follow-up (2026-12-02)

- `/code-review` (important): after a failed sign-out the header showed no retry and the only Retry sign-out lived on `/home`. Fixed by the owner's request: the shell now renders the `role="alert"` notice "Could not confirm sign-out" with a "Retry sign-out" button inside `main` on every authenticated route, not while the request is pending (SPEC-03-AC-23 and AC-39/40 reworded); `SessionLanding` no longer renders it or carries its own `signOut()` (also removes the duplicated handler nit). Unit tests added in `shell.spec.ts`; `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors` and `test:browser-live` re-run and passed.
- Claude Design originals updated in "GM HWM — Login v0.6" (Login, Shift Coverage, SPEC-03 pages, canvas notes, two Mock demo-state login frames); not part of the repository diff.

## Owner feedback on PR #10 (2026-12-02)

- Header parity with the Claude Design mockup: the shell now shows a decorative initials avatar before the name and an icon on Sign out (SPEC-03-AC-11 and AC-13 updated; unit tests for the initials and the icon).
- Fonts: `Inter` was named in the stack but no font file shipped, so the system font rendered. Inter is now self-hosted (`apps/web/public/fonts/`, SIL OFL licence beside it, `@font-face` and preload; no npm dependency). `test:browser-mock` asserts that Inter is loaded; the demo nginx serves the file as `font/woff2`.
- Re-run after the change: typecheck, lint, 62 unit tests, `build`, `build:mock`, `test:browser-mock`, `test:browser-mock-a11y` (29 axe scans), `test:browser-mock-errors`, `test:browser-live` (demo web rebuilt); the four PR screenshots were retaken.
