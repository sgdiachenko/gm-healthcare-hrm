# Evidence: Authentication and sign-in

Plan: `docs/plans/2026-11-30-authentication-sign-in.md` · Phase: close · Verify round: 2/2 · Review round: 2/3 · Owner approved implementation 2026-12-01.

## Environment

- macOS, Node 24.15.0, Chrome 158.0.8127.88, Angular 22.3.0.
- Live API: existing Spring Boot 4.0.10 JAR (`target/core-api-0.1.0-SNAPSHOT.jar`) in the official `eclipse-temurin:25-jre` container; isolated `postgres-demo` service, `postgres:19.0-alpine3.23`, healthy, Flyway validated four migrations with schema at 004. The production API exposes only auth operations in this slice. No schema or backend code changed.
- Browser mock: MSW worker on port 4200. Controlled error test: live-build Angular on port 4201 with all auth requests intercepted, so it is `browser-mock` evidence. Browser live: same-origin Angular proxy on port 4201 to demo API on port 8080, synthetic users only.

## Checks run

| # | Command / action | Exit | Mode | Result |
| --- | --- | --- | --- | --- |
| 1 | `npm --prefix contracts run check` (sandbox) | 1 | contract | Loopback `listen EPERM`; environmental failure before mock tests. |
| 2 | `npm --prefix contracts run check` (loopback allowed) | 0 | contract | Redocly, bundle, generation, typecheck, 317 tests passed. No contract diff. |
| 3 | `npm --prefix apps/web ci` | 0 | static | Clean install, 451 packages audited, zero reported vulnerabilities. |
| 4 | `npm --prefix apps/web run typecheck` | 0 | static | TypeScript passed. |
| 5 | `npm --prefix apps/web run lint` | 0 | static | Angular ESLint and TypeScript rules passed. |
| 6 | `npm --prefix apps/web run build` | 0 | static | Production Angular build passed. |
| 7 | `npm --prefix apps/web run build:mock` | 0 | static | Labelled mock build passed. |
| 8 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Eight Vitest tests passed: empty/overlong form, pending duplicate and password clearing, 401/403 boundary. |
| 9 | `npm --prefix apps/web run test:browser-mock` | 0 | browser-mock | MSW label, blank/overlong validation, keyboard order, password reveal, Enter, narrow landing/logout, mobile guidance, password clearing, reduced motion. |
| 10 | `npm --prefix apps/web run test:browser-mock-errors` | 0 | browser-mock | Controlled 503 bootstrap/session/login, CSRF retry, keyboard focus, pending duplicate guard/status, unconfirmed logout route and 320 px reflow. |
| 11 | `npm --prefix apps/web run test:browser-live` | 0 | browser-live | Six synthetic identities, generic disabled-user denial, `Content-Type` and XSRF headers, initial CSRF ordering and explicit retry for login/logout, keyboard focus, URL/Web Storage/console credential checks, session restore, abort/retry logout including browser Back, server invalidation. |
| 12 | `git diff --check` | 0 | static | No whitespace errors. |
| 13 | Playwright screenshots at 1920×1080, 1440×900, 1280×800, 1024×768, 890×626, 768×1024, 390×844, 320×700 and 640×450 | 0 | browser-mock + manual | Final images in `docs/plans/assets/auth-login/`; all reported document scroll width equal to viewport width. Visual inspection found and corrected artwork/slogan overlap at 1280×800; inspected final 1440 and 320 images. The 640 px viewport approximates 200% zoom on 1280 px, not a browser zoom audit. |

## Failures resolved and deviations

- Initial live browser login returned 401 for valid `mara`: generated `URLSearchParams` body was sent with Angular's default `Content-Type: application/json`. The adapter now passes `application/x-www-form-urlencoded`; the same live test passes and asserts the header. The generated client and OpenAPI remain unchanged.
- Initial browser mock test expected an overlong value while Angular Signal Forms' `maxLength` directive truncated the input. Removed automatic truncation and retained explicit 100/200-character field errors before the API call. Unit and browser checks now pass.
- A live test originally asserted the `JSESSIONID` cookie disappeared on logout. The contract requires server invalidation, not cookie deletion. The corrected test checks `/auth/session` returns 401 after logout.
- The first mock run after `npm ci` failed under a Vite error overlay while the old dev server watched `node_modules`; restarting the server produced a passing run. Run browser scenarios sequentially while the dev server is stable.
- A subsequent browser run during live rebuild briefly missed the controlled bootstrap fault; a stable rerun passed. The first focus assertion incorrectly assumed a mouse click focuses a button on macOS Chrome. Keyboard Enter now establishes and verifies retained password-field focus in both mock and live runs.
- Local Chrome/Playwright lacks an installed Playwright-managed Chromium executable, so browser checks explicitly used `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`; sandboxed launch aborted, and the same commands passed with local browser permission. A headless `Meta+Equal` probe did not change CSS viewport or scale, so it cannot be cited as an actual 200% zoom audit.
- Contrast calculation found the original input border at 2.1:1 against white. It was darkened to `#7e8d9f` (3.39:1); the build and browser checks passed after the change. This is a measured color-pair check, not a complete WCAG audit.
- `mvn` and a local Java runtime were unavailable in this environment. Live browser evidence used the existing JAR in an official Java 25 JRE container. `mvn verify` was not rerun; backend files were untouched and the prior foundation suite remains recorded in the foundation evidence.
- The owner-approved plan asked for Angular Material theming and TanStack Query. Both are pinned and the Material base theme is loaded; the two-field sign-in uses semantic native controls with Angular Signal Forms. ADR-0006 is Proposed until owner acceptance.

## Technical criterion coverage

The rows below are scoped to SPEC-02. `partial` names a remaining check; it is not a claim that approved v0.2 AC rows are complete.

| SPEC-02 criterion | Verdict | Evidence / owed check |
| --- | --- | --- |
| AC-1–3 | met | #9 mock/live disclosure; #11 username form body. |
| AC-4–9 | met | #8 empty/length, pending and password state; #9 reveal, autocomplete, Enter and validation; #10 pending duplicate/status. |
| AC-10–11 | met | #13 separate layers and A2/C/heart/background visually inspected; source assets in `apps/web/public/`. |
| AC-12 | met | #9 mobile and narrow authenticated landing guidance; #13 portrait/short-height layout. |
| AC-13 | partial | #10/#13 320 px reflow and 640 px proxy; actual 200% browser zoom needs manual verification. |
| AC-14–21 | met | #11 server session before protected entry, identity, 401 redirect, post-login CSRF/session order, logout/CSRF, credential absence from URL/Web Storage/console and route protection. Route guard is display-only; API remains authoritative. |
| AC-22 | partial | Cache clears on login/logout and interceptor 401; switching an authenticated principal without logout is not browser-tested. |
| AC-23 | met | #11 disabled `ida` shows the same generic credential error. |
| AC-24 | partial | #8 tests 401 interceptor policy; future production protected reads need browser-live coverage when those routes exist. |
| AC-25 | met | #8 tests 403 `ACCESS_DENIED` stays distinct from sign-out. |
| AC-26 | met | #11 real API 403 `CSRF_INVALID` on login/logout, token refresh and explicit retry. |
| AC-27 | met | #10 tests 503 on CSRF bootstrap, session read and login, each with explicit retry and no false success; aborted logout covers a network failure (#11). |
| AC-28–31 | met | #11 asserts initial CSRF bootstrap before login POST and XSRF headers; #9/#11 distinguish mock simulation and live API. |
| AC-32 | partial | #9 checks Username→Password→Reveal→Password with Tab/Shift+Tab; full focus-order and visible-focus audit is owed. |
| AC-33 | met | #9 validation and #10/#11 server feedback remain announced and retain keyboard focus on the password field. |
| AC-34 | partial | Sampled text/control pairs calculate at 4.66–15.83:1 for ordinary text and 3.39:1 for the input border; full WCAG 2.2 AA manual audit remains owed. |
| AC-35–37 | met | Decorative `alt=""`, selectable HTML text, reduced-motion check (#9); unit #8 verifies password state clearing on success and destroy. |
| AC-38 | met | #11 aborted live logout hides principal, shows unconfirmed state and retries before claiming server invalidation. |

## Approved AC status

| AC | Verdict | Mode | Owed owner |
| --- | --- | --- | --- |
| AC-001 | partial (signed-in entry only) | browser-live | Permitted department/directory UI and live scope: manual workflow. |
| AC-018 | partial (auth transitions only) | unit + api-live foundation + browser-live | Production scheduling authorization: implementing workflow/Timefold slices. |
| AC-022 | partial (auth/landing disclosure only) | browser-mock + browser-live | Disclosure through remaining workflows: implementing frontend slices. |
| OPT-AC-07 | partial (auth browser integration only) | contract + api-live foundation + browser-live | Eleven remaining operations and complete workflow: implementing slices. |

## Notion and visual provenance

Read the open [Product Design & UX](https://app.notion.com/p/428f4f9ac80e812c9f58fe0913a45bf0) page in the Notion app on 2026-12-01. Its v0.5 section still calls itself “current direction” and its Screen inventory predates the six responsive Login v0.6 artboards and owner-selected A2 primary/C favicon. A page search found no “Brand Kit v0.6” match; the actual asset archive is Brand Kit v0.4, while v0.6 names the updated HTML prototype. SPEC-02 and the approved plan take precedence for this slice. Notion status/evidence synchronization is owed after merge; no Notion edit was made.

## Review ledger

| F# | Source | Severity | Location | Summary | Status |
| --- | --- | --- | --- | --- | --- |
| F1 | architecture | WARNING | `app.routes.ts`, `browser-mock-errors.mjs`, `browser-live-auth.mjs` | Unconfirmed logout lost its recovery route on browser Back. Guard now returns to `/home`; controlled and live Back checks passed. | closed, round 2 |
| F2 | security | SUGGESTION | `browser-live-auth.mjs` | Debug mode logged POST body prefix, potentially including synthetic password. It now logs field names only. | applied |
| GAP-1 | architecture | GAP | SPEC-02-AC-22/24 | Live principal switch and future production protected-read 401/403 are not covered. | owed to future workflow |
| GAP-2 | verifier | GAP | SPEC-02-AC-13/32/34 | Actual 200% zoom, complete keyboard/visible-focus and WCAG contrast audits remain. | open |
| GAP-3 | review | GAP | supplied design files / binary assets | Independent reviewers did not reopen Downloads source, Notion, or visually inspect all screenshots; main session recorded provenance and visual review. | documented |

Independent verification round 2 remains `partial` for SPEC-02-AC-13/22/24/32/34. The plan step S2 is partial; S3 and S4 are unmet under their full done conditions. No verifier round remains under the workflow limit. Domain-transaction lane is n/a because no database, persistence, scheduling or transaction files changed. General correctness review found no CRITICAL/WARNING.

## Local self-review and next action

The diff contains no contract, generated-client, backend, migration, approved v0.2 baseline or secret file edit. CI keeps `contents: read`, SHA-pinned actions, disabled persisted checkout credentials and Node 24. The project skill routing covers frontend, e2e, security, dependencies, CI and docs. The complete web checks and browser scenarios above pass; the contract check passed with loopback permission. The local PR self-review report is at `.claude/pr-self-review/main.md` and is fingerprinted against this working tree. It is a review artifact, not a commit or PR.

The implementation is ready for owner inspection, with SPEC-02-AC-13/22/24/32/34 and the broader approved AC rows explicitly partial. A true browser 200% zoom and full keyboard/contrast audit can be done on the real app; principal switch and protected resource 401/403 await a production protected read. ADR-0006 remains Proposed. Notion Product Design & UX status/evidence reconciliation remains after merge.

## 2026-12-01 copy and README screenshot correction

The owner supplied a sign-in form crop with the exact heading, subtitle, placeholders, button and synthetic-data note. The form now uses that copy and an accessible eye button; the SPEC-02 Live/Mock disclosures remain visible below it. The README image at `docs/assets/sign-in-live.png` was recaptured from the running live demo at 1440×900 and visually inspected.

| Check | Result | Mode |
| --- | --- | --- |
| `npm --prefix apps/web run typecheck` | exit 0 | static |
| `npm --prefix apps/web test -- --watch=false` | exit 0; 8 tests | unit |
| `docker compose --profile demo up --build -d web-demo` | exit 0; live web/API/database started | api-live |
| `HRM_LIVE_URL=http://127.0.0.1:4200 PLAYWRIGHT_CHROMIUM_EXECUTABLE='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm --prefix apps/web run test:browser-live` | exit 0 | browser-live |
| `HRM_MOCK_URL=http://127.0.0.1:4201 PLAYWRIGHT_CHROMIUM_EXECUTABLE='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm --prefix apps/web run test:browser-mock` | exit 0 | browser-mock |
| `git diff --check` | exit 0 | static |

The Angular mock server and the Docker demo stack were stopped after capture. The earlier local PR self-review fingerprint predates this correction and must be refreshed before a PR.

## 2026-12-01 portrait layout correction

Owner comparison against the supplied portrait reference showed that the lower heart, slogan and final caption disappeared on the narrow page, while desktop copyright floated below the form. The portrait layout now keeps those elements below the card at 768 px and narrow widths. At 768 px it also shows the outer A2 header and API mode; the desktop copyright sits at the bottom of the white panel. The portrait mock screenshots in `docs/plans/assets/auth-login/` were refreshed at all nine recorded viewports; the README live screenshot was refreshed at 1440×900.

`npm --prefix apps/web run typecheck`, `docker compose --profile demo up --build -d web-demo`, the live auth browser script and the mock browser script all exited 0 after the main layout change. The mock script now asserts desktop copyright placement and portrait heart/caption visibility at 390 and 768 px. Playwright screenshots of the running mock at 1920×1080, 1440×900, 1280×800, 1024×768, 890×626, 768×1024, 390×844, 320×700 and 640×450 showed no horizontal overflow. A final narrow-landscape CSS correction was verified by recapturing 640×450, 390×844 and 320×700 from the mock server; these documents scroll vertically to 1006, 1069 and 1123 px respectively so the complete form and lower branding remain available.

## 2026-12-01 live image and disclosure follow-up

The owner's live portrait screenshot showed the lower branding at the right edge. Browser measurements of the current mock source showed it centered, but `docker compose --profile demo build web-demo` failed: Angular's component CSS exceeded its 8.00 kB production budget by 209 bytes. The running Docker image was therefore stale. Removing superseded narrow-screen rules made the same production build pass (exit 0), after which the rebuilt live Docker app was inspected in Chrome at 390, 640, 767, 768 and 1440 CSS px. The heart, slogan and final caption center on narrow widths; the 768 px heart-plus-slogan group centers as a unit. No horizontal overflow was observed. The 1440×900 live screenshot in `docs/assets/sign-in-live.png` was recaptured from that build.

The live note beneath the form now contains the synthetic-data sentence and `Live API mode`; its duplicate API/credential explanation was removed. Mock mode retains the explicit simulated-session and non-evidence warning required by SPEC-02-AC-2/30. Browser mock assertions now check centering at 390, 767 and 768 px. Mock screenshots were recaptured at the nine planned widths plus 767×1366. The README harness section now links its instructions, insights, specs, plans/evidence, ADRs and evals.

`npm --prefix apps/web run typecheck`, `npm --prefix apps/web test -- --watch=false` (8/8), `npm --prefix apps/web run test:browser-live`, `npm --prefix apps/web run test:browser-mock`, the production Docker web build and `git diff --check` all exited 0. The earlier PR self-review fingerprint remains stale and must be refreshed before a PR.

The final 768 px portrait pass hides the duplicate `Live API mode` line inside the card because the visible top pill already states `API mode: Live`; the mock warning remains below the form. The rebuilt Docker image was opened in Chrome at 768×1024: the card note contains only the synthetic-data sentence, and the heart-plus-slogan group's bounds are 141–627 px, centered at 384 px in a 768 px viewport. The production build exits 0 with a non-blocking 6 kB component-style warning (7.72 kB total; 8 kB error limit). Mock browser centering and disclosure checks passed after this adjustment.

## 2026-12-01 portrait artboard alignment

The owner supplied the 768×1024 tablet and 390×844 mobile artboards. The portrait A2 lockup and mode pill now sit above the card at both sizes; mobile uses the short `API: Live` label. The form uses floating field labels and the supplied mobile guidance. The lower branding keeps the heart to the left of the slogan, a gold rule above it, the tablet or mobile synthetic-data caption, and a centered final portfolio line. The README harness commands are now the first paragraph of that section. The README desktop and mobile live screenshots and all ten mock viewport captures were refreshed from the running applications.

Chrome live measurements: at 390×844, the card spans x=16–374 and y=74–574; the heart spans x=57–139 and the copy x=153–333, with the final caption at y=792. At 768×1024, the card spans x=114–654 and y=112–561; the heart and copy span x=141–627 together, centered at x=384, and the final caption begins at y=962. At both widths the subtitle ends 26 px above the Username input border. Neither viewport has horizontal overflow. The live screenshots were visually compared with the owner-supplied artboards.

| Check | Result | Mode |
| --- | --- | --- |
| `npm --prefix apps/web run typecheck` | exit 0 | static |
| `npm --prefix apps/web run lint` | exit 0 | static |
| `npm --prefix apps/web test -- --watch=false` | exit 0; 8/8 tests | unit |
| `docker compose --profile demo up --build -d web-demo` | exit 0; production web build succeeded with a non-blocking 7.32 kB / 6 kB component-style warning (8 kB error limit) | api-live |
| `npm --prefix apps/web run test:browser-live` | exit 0 | browser-live |
| `node apps/web/scripts/browser-mock-smoke.mjs` with mock URL and Chrome | exit 0; portrait position and field-gap assertions pass | browser-mock |
| `git diff --check` | exit 0 | static |

The local PR self-review was refreshed after this alignment and the README mobile capture; its gate passed before commit. The previously recorded partial AC coverage remains unchanged.
