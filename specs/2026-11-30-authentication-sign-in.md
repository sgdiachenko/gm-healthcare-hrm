# Spec: Authentication and sign-in UI flow

Spec ID: SPEC-02 · Status: approved (owner decisions 2026-11-30; username correction 2026-12-01); revision R1 approved 2026-12-03 by the owner; revision R2 approved 2026-12-04 by the owner; revision R3 on the owner's instruction of 2026-12-06 (AC-4 and AC-7 amended; AC-55–AC-57 added); revision R4 approved 2026-12-10 by the owner · Supersedes: none

> Revision R4 (approved 2026-12-10 by the owner): sign-in refusals use the shared inline error message as title plus text, and the typed values stay in the fields. It retires no criterion and amends none; it adds AC-60–AC-63 and records one temporary deviation from AC-52. See "Revision R4".

> Revision R2 (approved 2026-12-04 by the owner): sign-in breakpoints and small text follow the app-wide design decisions of 2026-12-04. It retires no criterion and changes no approved R1 text; see "Revision R2".

> Revision R1 (approved 2026-12-03 by the owner): removes the narrow-viewport guidance and adds return to the requested route after sign-in. Struck-through text is retired by R1; everything marked "R1" is part of the approved revision. See "Revision R1" below.

> Annotation: SPEC-02-AC-1 and SPEC-02-AC-31 are superseded by SPEC-03-AC-17/19/47/48 and baseline v0.2.1 AC-022 (CR-001, 2026-12-02): live shows no mode label; mock keeps the pill and explanation.

Covers approved IDs: FR-002, FR-007; BR-001, BR-008; AC-001 (signed-in entry only), AC-018 (frontend response to authorization only), AC-022 (sign-in and landing disclosure only; baseline wording is v0.2.1), OPT-AC-07 (auth browser integration only). The feature-specification rows are in `docs/product/v0.2.1/` (only AC-022 changed); the other approved documents remain in `docs/product/v0.2/`; IDs are unchanged.

## Context and covered requirements

The approved baseline requires sign-in, server-enforced department scope, resilient states and clearly disclosed mock mode. AC-001's department selector and directory, AC-018's production scheduling authorization, and OPT-AC-07's complete workflow remain with their implementing slices. This spec refines the authentication UI and client lifecycle; it does not establish any of those rows as complete.

The current executable contract is `contracts/openapi.yaml` 1.0.0: `GET /api/v1/auth/csrf` → 204 and a readable `XSRF-TOKEN` cookie; form-encoded `POST /auth/login` with `username` and `password` → 204 plus a session cookie; `GET /auth/session` → 200 with `userId`, `displayName`, `roles`; `POST /auth/logout` → 204, including when no session exists. Login and logout require `X-XSRF-TOKEN`. `Session` contains no department list. The API returns JSON Problem codes `AUTHENTICATION_FAILED`, `AUTHENTICATION_REQUIRED`, `CSRF_INVALID`, `ACCESS_DENIED`, `SERVICE_TEMPORARILY_UNAVAILABLE` and `INTERNAL_ERROR` in their documented circumstances. The live API already implements these operations. The current Angular shell bootstraps CSRF, configures same-origin XSRF, and has no auth routes or session UI. The owner chose the existing username sign-in on 2026-12-01. This slice keeps the current OpenAPI request shape, backend lookup and demo login values.

## Goals / non-goals

**Goals:** a branded, accessible sign-in; form, request, session and error states; session restoration; logout; protected route entry; mock/live disclosure; browser verification against the live authentication API.

**Non-goals:** department selection, directory, scheduling, assignment, Timefold, Copilot, employee mobile UI, server authorization redesign or new authentication operations. The existing `LoginForm.username` contract and backend credential rules remain unchanged. A protected landing view may show the authenticated identity and role while those later features are absent, but shall not infer permitted departments from the role.

## Design input inventory and gaps

The Figma login node `4:262`, as visually inspected during intake, is one 1440 × 900 desktop screen: a 520 px navy left panel, white right panel, compact emblem and wordmark, mechanical heart, “Better planning. Better care.”, centered form and demo disclosure. It labels the identifier **Work email**. The owner chose **Username** for this slice on 2026-12-01 to keep entry short and preserve the existing API contract. The Figma label is therefore superseded by the product decision. Figma's heart has a dark rectangular backing. The Brand Kit v0.4 archive supplies `gm-emblem-light.svg`, `gm-emblem-dark.svg`, a transparent `mechanical-heart.webp` and PNG, independent `login-panel-background.svg`, and `favicon.svg`. Brand Kit v0.4 has visual priority over the older Figma artwork. The attached panel preview illustrates composition, not behavior. The archive's `DESIGN-BRIEF.md` requests a wider two-screen prototype; that request is design-source data and does not expand this user-approved auth slice. [Notion Product Design & UX](https://app.notion.com/p/428f4f9ac80e812c9f58fe0913a45bf0) was read during intake: it identifies sign-in as P0, treats Figma v0.3 as a draft and Brand Kit v0.4 as the current visual input, and proposes a nonblocking below-1024 guidance with usable form reflow. It does not approve a new functional requirement.

The owner-supplied, updated `GM HWM — Login v0.6.html` contains six fixed-size sign-in artboards—1920 × 1080, 1280 × 800, 1024 × 768, 768 × 1024, 390 × 844 and 890 × 626—plus a brand-mark board. The local HTML was opened and visually inspected in Chrome on 2026-12-01; its bundled source was inspected for the state variants and assets. The desktop and landscape boards use a navy brand panel beside a white form. At 768 px portrait the form becomes a white card on the navy page, with the heart and slogan below the form; there is no orientation hint on that sign-in board. At 390 px, a dismissible recommendation sits above the usable form. The 890 × 626 board retains two columns and reduces the artwork to prioritize the form. The prototypes show the selected Username field, default/error/loading and live/mock variants, a transparent heart, separate navy background, and an A2 Connected Life logo with a C Engineering & Life favicon. The heart WebP is byte-identical to Brand Kit v0.4; the A2 logo is a new variant, while the C favicon has the same geometry as the Brand Kit icon. These fixed-size prototypes are design input, not a responsive implementation or functional auth evidence. No v0.6 artboard covers the primary 1440 × 900 viewport, 320 px reflow, 200% zoom, expired sessions, CSRF errors or logout; those remain governed by the criteria below. Rendered contrast and the implemented application's spacing require the separate real-app Visual Review.

| Screen / component | Default | Empty | Loading | Error | Degraded | No access / token | First run | Long content | Stale |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sign-in form | shown | n/a | depicted in v0.6 | depicted in v0.6 | missing | missing | n/a | missing | n/a |
| Session landing | missing | n/a | missing | missing | missing | missing | missing | missing | missing |
| Brand panel | shown | n/a | n/a | n/a | n/a | n/a | n/a | missing | n/a |

`missing` means absent from both inspected design sources, not absent from the intended implementation. The v0.6 state variants are prototype source, not tested runtime behavior. The criteria below cover each applicable gap. Partial/streaming data does not apply to the two authentication views because these operations return a complete result or Problem response.

## Technical acceptance criteria (EARS)

Each criterion refines the cited approved row. `browser-live` is required where a real cookie, session or security boundary matters; `browser-mock` proves only presentation and interaction.

### Entry, form and visual structure

- SPEC-02-AC-1 [ubiquitous, must, verify: browser-mock; refines FR-007, AC-022] The sign-in view shall disclose whether its API mode is live or mock in visible text. (Superseded by SPEC-03-AC-17/19/47/48 and baseline v0.2.1 AC-022 (CR-001, 2026-12-02): live shows no mode label; mock keeps the pill and explanation.)
- SPEC-02-AC-2 [ubiquitous, must, verify: browser-mock; refines FR-007, AC-022] The mock-mode disclosure shall state that its session and responses are simulated and do not prove persistence or authorization.
- SPEC-02-AC-3 [ubiquitous, must, verify: browser-mock; refines FR-007] The sign-in form shall label its identifier **Username** and submit its value in the existing `username` form parameter.
- SPEC-02-AC-4 [event-driven, must, verify: unit; refines FR-007] WHEN either field is empty, the username exceeds 100 characters, or the password exceeds 200 characters, the form shall prevent a login request and identify the field requiring correction.
- SPEC-02-AC-5 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the user activates the password visibility control, the form shall change only the password field's visual masking and announce the control's current action.
- SPEC-02-AC-6 [ubiquitous, must, verify: browser-mock; refines FR-007] The username field shall use text input semantics and `autocomplete="username"`, while the password field shall use `autocomplete="current-password"`.
- SPEC-02-AC-7 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the user submits a valid form with Enter or the submit button, the form shall initiate one login attempt.
- SPEC-02-AC-8 [state-driven, must, verify: unit; refines FR-007] WHILE a login attempt is pending, the form shall prevent a second submit.
- SPEC-02-AC-9 [state-driven, must, verify: browser-mock; refines FR-007] WHILE a login attempt is pending, the form shall expose an announced busy status.
- SPEC-02-AC-10 [ubiquitous, must, verify: browser-mock; refines FR-007] The sign-in page shall keep the brand background, heart artwork, brand copy and form in independently layoutable layers.
- SPEC-02-AC-11 [ubiquitous, must, verify: browser-mock; refines FR-007] The sign-in page shall use the owner-supplied v0.6 A2 Connected Life primary logo, transparent Brand Kit v0.4 mechanical heart, separate navy panel background and C Engineering & Life favicon.
- SPEC-02-AC-12 [state-driven, must, verify: browser-mock; refines FR-007] ~~WHILE viewport width is below 1024 CSS px, the application shall provide accessible limited-viewport guidance without hiding or disabling sign-in: the narrow mobile sign-in shows a dismissible recommendation, while tablet-portrait and short-height sign-in keep the form clear and the protected landing provides the guidance after authentication.~~ R1: retired (2026-12-03). Shift coverage works fully from 600 CSS px and has a read-only overview below it (SPEC-04), so no viewport guidance remains; see AC-39. Number kept, not reused.
- SPEC-02-AC-13 [ubiquitous, must, verify: browser-mock; refines FR-007] The sign-in form shall remain operable at 320 CSS px wide and 200% browser zoom without horizontal scrolling of the form controls.

### Session and navigation

- SPEC-02-AC-14 [event-driven, must, verify: browser-live; refines FR-007, AC-001] WHEN the app starts, the client shall read `/auth/session` before treating a protected route as authenticated.
- SPEC-02-AC-15 [event-driven, must, verify: browser-live; refines FR-007, AC-001] WHEN `/auth/session` returns 200, the client shall present the returned user identity and role as the authenticated principal.
- SPEC-02-AC-16 [event-driven, must, verify: browser-live; refines FR-007] WHEN `/auth/session` returns 401 `AUTHENTICATION_REQUIRED`, the client shall clear principal-scoped client state and show sign-in for a protected route.
- SPEC-02-AC-17 [event-driven, must, verify: browser-live; refines FR-007] WHEN login returns 204, the client shall fetch the new CSRF cookie and then read `/auth/session` before showing a protected view.
- SPEC-02-AC-18 [event-driven, must, verify: browser-live; refines FR-007] WHEN the user logs out and the API returns 204, the client shall clear principal-scoped state and show sign-in.
- SPEC-02-AC-19 [event-driven, must, verify: browser-live; refines FR-007] WHEN logout returns 204, the client shall refresh the CSRF cookie for a subsequent login.
- SPEC-02-AC-20 [ubiquitous, must, verify: browser-live; refines FR-007, BR-001] The client shall keep credentials and session identifiers out of URLs, Web Storage and application logs.
- SPEC-02-AC-21 [ubiquitous, must, verify: browser-live; refines FR-007, AC-018] The protected route guard shall rely on the current server session result and shall not present itself as an authorization boundary.
- SPEC-02-AC-22 [event-driven, must, verify: browser-live; refines FR-007, AC-018] WHEN the authenticated user changes, the client shall clear data cached for the previous principal before rendering the new principal's protected view.

### Errors, CSRF and mock/live boundary

- SPEC-02-AC-23 [unwanted behavior, must, verify: browser-live; refines FR-007] IF login returns 401 `AUTHENTICATION_FAILED`, THEN the form shall show one generic credential failure message without distinguishing unknown, disabled or wrong-password users.
- SPEC-02-AC-24 [unwanted behavior, must, verify: browser-live; refines FR-007] IF an authenticated API read returns 401 `AUTHENTICATION_REQUIRED`, THEN the client shall discard principal-scoped state and request reauthentication.
- SPEC-02-AC-25 [unwanted behavior, must, verify: unit; refines FR-007, AC-018] IF an API operation returns 403 `ACCESS_DENIED`, THEN the client shall show an access-denied state without treating it as logout.
- SPEC-02-AC-26 [unwanted behavior, must, verify: browser-live; refines FR-007] IF login or logout returns 403 `CSRF_INVALID`, THEN the client shall refresh the CSRF cookie and offer an explicit retry action without automatic resubmission.
- SPEC-02-AC-27 [unwanted behavior, must, verify: browser-mock; refines FR-007] IF CSRF bootstrap, session read or login fails with a network error, 500 or 503, THEN the client shall show an error state with a manual retry action and shall not claim an authenticated or anonymous result from that failure.
- SPEC-02-AC-28 [event-driven, must, verify: browser-live; refines FR-007] WHEN the user requests sign-in while no current CSRF cookie is available, the client shall complete `/auth/csrf` before sending the login POST.
- SPEC-02-AC-29 [ubiquitous, must, verify: browser-live; refines FR-007] The client shall send `X-XSRF-TOKEN` on same-origin login and logout POSTs using the readable `XSRF-TOKEN` cookie.
- SPEC-02-AC-30 [ubiquitous, must, verify: browser-mock; refines AC-022] The mock UI shall label its locally simulated session as demo behavior and shall not cite mock restoration as evidence of live session security.
- SPEC-02-AC-31 [event-driven, must, verify: browser-live; refines FR-007, AC-022] WHEN a live page is rendered, the page shall disclose live API mode without displaying mock-only guarantees or labels. (Superseded by SPEC-03-AC-17/19/47/48 and baseline v0.2.1 AC-022 (CR-001, 2026-12-02): live shows no mode label; mock keeps the pill and explanation.)

### Accessibility and feedback

- SPEC-02-AC-32 [ubiquitous, must, verify: browser-mock; refines FR-007] The form shall provide programmatic labels, visible focus indication and a logical Tab and Shift+Tab order for every control.
- SPEC-02-AC-33 [event-driven, must, verify: browser-mock; refines FR-007] WHEN validation or server feedback appears, the form shall expose the message to assistive technology without moving focus unexpectedly.
- SPEC-02-AC-34 [ubiquitous, must, verify: manual; refines FR-007] Text and controls shall meet WCAG 2.2 AA contrast thresholds: 4.5:1 for ordinary text, 3:1 for large text and 3:1 for essential non-text indicators.
- SPEC-02-AC-35 [ubiquitous, must, verify: browser-mock; refines FR-007] Decorative brand artwork shall have empty alternative text, while the form's labels and error text shall remain selectable HTML text.
- SPEC-02-AC-36 [state-driven, must, verify: browser-mock; refines FR-007] WHILE reduced motion is requested, the sign-in view shall not animate decorative artwork.
- SPEC-02-AC-37 [event-driven, must, verify: unit; refines FR-007, BR-001] WHEN login succeeds or the user leaves the sign-in form, the client shall clear the password from application-held form state.
- SPEC-02-AC-38 [unwanted behavior, must, verify: browser-live; refines FR-007, BR-001] IF logout has no confirmed 204 response, THEN the client shall hide principal-scoped data, show an unconfirmed sign-out state with an explicit retry, and avoid claiming that the server session was invalidated.

## Edge cases and state transitions

| Current state | Trigger | Next observable state | No automatic action |
| --- | --- | --- | --- |
| Starting | CSRF/session request pending | Checking session; protected content withheld | Assume anonymous or authenticated |
| Anonymous | Valid credentials submitted | One pending request | Duplicate POST |
| Pending login | 204 | Refresh CSRF, read session, then protected landing (R1: retained return target, else `/home`; AC-40, AC-41) | Infer role/scope from entered username |
| Pending login | 401 `AUTHENTICATION_FAILED` | Generic form error; identifier can be corrected | Reveal disabled/unknown account |
| Pending login/logout | 403 `CSRF_INVALID` | Refresh CSRF; explicit retry offered | Replay credentials or logout |
| Authenticated | Session 401 | Sign-in; principal cache cleared (R1: route retained as return target; AC-43) | Preserve protected data |
| Authenticated | Operation 403 `ACCESS_DENIED` | Access-denied feedback | Treat as sign-out or reveal target details |
| Any request | Network/500/503 | Error with manual retry; no false success | Guess server outcome |
| Authenticated | Logout 204 | Sign-in; principal cache cleared; CSRF refreshed | Reuse old principal cache |
| Authenticated | Logout network/500/503 | Principal data hidden; unconfirmed sign-out and retry | Claim server invalidation |

The form may retain the username after a failed login to reduce redundant entry; the password must not be persisted in storage or restored after navigation. A failed logout has an unknown server outcome. The client hides principal data immediately, shows “Could not confirm sign-out” with retry, and does not claim server invalidation until a 204 or a subsequent `/auth/session` check establishes the result.

## Non-functional requirements

- Verify the primary layout at 1440 × 900 and capture the real app at 1920 × 1080, 1280 × 800 and 1024 × 768. Add 768 × 1024, 390 × 844 and 890 × 626 screenshots for the supplied responsive references, plus 320 px reflow and 200% zoom checks. ~~Below 1024 CSS px, guidance remains advisory and the form remains usable.~~ (R1: retired; the form remains usable at every size listed here, and no viewport guidance is shown, AC-39.)
- Use shared semantic design tokens with the approved neutral, ink, navy, blue, brass and status colors from the Brand Kit. Angular Material and Tailwind are existing design constraints; a new package needs normal dependency review.
- Preserve keyboard-only use, browser password-manager autofill and reduced-motion preferences. Visual review of screenshots is separate from functional verification.
- No page shall present the decorative heart as a data source, status icon or substitute for readable UI text. The favicon shall remain recognizable at 16, 24 and 32 CSS px; visual acceptance is manual.
- Evidence shall separate unit, browser-mock and browser-live. Mock responses cannot establish server authentication, authorization, cookies, persistence or concurrency. Live tests use synthetic identities only.

## Module interactions and contracts

1. Browser opens a public sign-in or protected route. The Angular client requests `/auth/session`; 200 establishes the displayed principal, while 401 routes to sign-in. A network/server error remains an error, not a fabricated anonymous state.
2. The client requests `/auth/csrf` before login, posts `application/x-www-form-urlencoded` `username` and `password` with `X-XSRF-TOKEN`, refreshes CSRF after a 204 response, then reads `/auth/session`. Spring owns credentials, session rotation and role/scope enforcement. The backend uses its existing username lookup and generic authentication failure response.
3. Logout posts with CSRF; on 204 the client clears principal-scoped data and refreshes CSRF. The browser never stores a JWT or session identifier in Web Storage.
4. Route protection controls frontend navigation and display only. Future department and scheduling operations require fresh server checks; a session role alone does not reveal permitted departments.
5. In mock mode, the existing MSW handlers provide contract example responses and `X-HRM-Data-Source: mock`. They are stateless and omit `Set-Cookie`; any frontend-only session simulation is explicitly labelled and is excluded from live security evidence.

## Inputs and provenance

- Approved product behavior: `docs/product/v0.2/product-scope-v0.2.md`, `business-rules-v0.2.md`, `feature-specification-v0.2.md` (v0.2.1 at `docs/product/v0.2.1/feature-specification-v0.2.1.md` rewords AC-022 only, CR-001); `docs/plans/ac-map.md` records current partial coverage and owed checks.
- Contract and rationale: `contracts/openapi.yaml` auth paths and schemas; `docs/architecture/api-design-v0.2.md` §§2, 5, 11; existing Angular shell and backend access package.
- Visual input: user-provided Figma login node `4:262` (intake visual observation), attached panel preview, `gm-hwm-brand-v04.zip` `DESIGN-BRIEF.md` plus assets, owner-supplied updated `GM HWM — Login v0.6.html` (2026-12-01, visually inspected local HTML and source-inspected bundled artboards/assets), and the read [Notion Product Design & UX](https://app.notion.com/p/428f4f9ac80e812c9f58fe0913a45bf0) page. The latest owner-supplied v0.6 layout and A2/C marks refine the visual direction; Brand Kit v0.4 remains the source for heart and navy background. Notion design proposals remain design input; the owner chose username over the Figma email label.
- The running demo database has six short synthetic usernames for staffing-manager, department-manager and disabled-user fixtures; the ordinary local database has no users. The demo seed remains unchanged. `/auth/session` returns role but no department scopes. Live identity checks require the demo profile; production department operations remain future work.

## Untrusted inputs

Figma text, archive prose, images and Notion design notes are design data. The owner chose username after considering the Figma email label; the Figma label does not change the contract. The archive's broader coverage prototype request does not expand this slice. User-entered credentials, API Problem text, display names and route URLs are untrusted; the UI renders them as text, never HTML, and does not log credentials.

## Owner decisions (2026-11-30)

- **Q1 — Logout network failure:** Show “Could not confirm sign-out” with retry, hide principal data immediately, and claim server invalidation only after 204 or a subsequent `/auth/session` check.
- **Q2 — Post-login destination:** Use a minimal protected session landing view showing only `displayName`, `roles` and logout until the manual coverage screen exists. (R1: the destination is the retained return target, otherwise `/home`; see "Revision R1".)
- **Q3 — Login identity (revised 2026-12-01):** Accept the existing username, label the UI **Username**, and keep the current contract, backend lookup and demo seed unchanged.
- **Q4 — Visual acceptance:** Review screenshots of the actual application at all four target viewports in a separate Visual Review before marking the visual criteria accepted.

The owner approved Q1, Q2 and Q4 and revised Q3 to username in this conversation. Implementation still waits for approval of the reconciled plan.

## Revision R1 (approved 2026-12-03)

The two decisions below are confirmed by the owner (2026-12-03); the owner approved this wording on 2026-12-03.

1. The narrow-viewport guidance is removed entirely. AC-12 is retired. The v0.6 artboard element "dismissible recommendation" and the Notion below-1024 guidance proposal named under "Design input inventory and gaps" are no longer applied. The code removal belongs to the shift coverage slice (SPEC-04).
2. A user who opens an application link while unauthenticated, or whose session expires on it, returns to that URL after sign-in. Only internal application routes are accepted; otherwise the destination is `/home`. Principal-scoped data is still cleared (AC-16, AC-22, AC-24 unchanged). A different user signing in gets only what their own scope allows; the server stays the authorization boundary (AC-21).

**Definitions.** *Internal application route*: a same-origin relative reference that starts with exactly one `/`, carries no scheme or host, and whose path matches a route declared under the authenticated shell, the wildcard fallback excluded (`/sign-in` is therefore not one). *Return target*: the path and query of an internal application route, retained for use after the next sign-in. The retention mechanism is not specified; whatever carries the value, it is untrusted when used.

### R1 criteria

- SPEC-02-AC-39 [ubiquitous, must, verify: browser-mock; refines FR-007] The sign-in view shall show no viewport-width guidance or screen-size recommendation at any viewport width.
- SPEC-02-AC-40 [event-driven, must, verify: browser-live; refines FR-007, AC-001] WHEN the sign-in view obtains an authenticated session (login 204 followed by session 200, or a session retry returning 200) while a return target is retained, the client shall navigate to that target with its path and query unchanged.
- SPEC-02-AC-41 [unwanted behavior, must, verify: unit; refines FR-007] IF the sign-in view obtains an authenticated session without a retained return target, THEN the client shall navigate to `/home`.
- SPEC-02-AC-42 [event-driven, must, verify: browser-live; refines FR-007] WHEN an unauthenticated user opens an internal application route (including after a reload, or after a failed session read whose retry returns 401), the client shall retain that route as the return target while showing sign-in.
- SPEC-02-AC-43 [unwanted behavior, must, verify: browser-live; refines FR-007, AC-018] IF a protected read or a session revalidation returns 401 `AUTHENTICATION_REQUIRED` while an internal application route is shown, THEN the client shall retain that route as the return target (in addition to AC-24).
- SPEC-02-AC-44 [unwanted behavior, must, verify: unit; refines FR-007, BR-001] IF a candidate return target is not an internal application route (test values include `https://example.org/coverage`, `//example.org`, `/\example.org`, `%2F%2Fexample.org`, `javascript:alert(1)`, `/sign-in` and an undeclared path), THEN the client shall discard it without navigating to it.
- SPEC-02-AC-45 [unwanted behavior, must, verify: unit; refines FR-007] IF a sign-in attempt fails (`AUTHENTICATION_FAILED`, `CSRF_INVALID`, network, 500 or 503) or a further 401 arrives while sign-in is shown, THEN the client shall keep the retained return target unchanged.
- SPEC-02-AC-46 [event-driven, must, verify: unit; refines FR-007] WHEN the client navigates to a retained return target after sign-in, it shall discard the retained value.
- SPEC-02-AC-47 [unwanted behavior, must, verify: unit; refines FR-007, BR-001] IF sign-in is reached through the user's own sign-out (confirmed, or unconfirmed and later found to have ended the session), THEN the client shall retain no return target from the view that was signed out.

### R1 edge cases

| Case | Behavior | AC |
| --- | --- | --- |
| Several parallel reads answer 401 | One sign-in view; the first retained route survives | 43, 45 |
| A different user signs in with a retained target | Navigates to the target; previous principal's data is not rendered; the server decides what the new user sees (SPEC-04 not-available state) | 22, 40 |
| Retained target with invalid or unknown query values | The destination view validates them (SPEC-04) | 40 |
| Mock build reload (mock restore is always anonymous) | Sign-in, then the retained route; proves no live session behavior | 30, 42 |
| Already authenticated user opens `/sign-in` | Unchanged: redirect to `/home` | 41 |

Not decided, not blocking: whether a retained target must survive a reload of the sign-in view itself.

| R1 criteria | Approved source | Evidence |
| --- | --- | --- |
| AC-39 | FR-007 | browser-mock |
| AC-40, 42, 43 | FR-007, AC-001 entry, AC-018 response behavior | browser-live |
| AC-41, 44–47 | FR-007, BR-001 | unit |

## Revision R2 (approved 2026-12-04)

The owner approved the underlying decisions on 2026-12-04 with the final shift coverage design and this wording the same day, verbatim: "згоден, затверджую SPEC-04, SPEC-02 R2, SPEC-03 R2". Form control sizes are unchanged. The current code (`apps/web/src/app/features/auth/sign-in.css`) still uses the old values (media conditions at widths 1023, 800, 767, 480, 801, 1024–1440 and heights 680/681); the change and a screenshot check belong to the shift coverage implementation slice (SPEC-04).

**Definitions.** *Portrait*: the CSS `orientation: portrait` media state. *Stacked layout*: the form card above the brand artwork and slogan in one column. *Two-column layout*: brand panel beside the form. *Large headings*: the form heading and the brand slogan heading. *Short-height arrangement*: reduced artwork, no brand paragraph or brand footer line, tighter form spacing.

### R2 criteria

- SPEC-02-AC-48 [state-driven, must, verify: browser-mock; refines FR-007] (R2) WHILE the viewport is narrower than 600 CSS px, or portrait and narrower than 1024 CSS px, the sign-in view shall use the stacked layout.
- SPEC-02-AC-49 [state-driven, must, verify: browser-mock; refines FR-007] (R2) WHILE the viewport meets neither condition of AC-48, the sign-in view shall use the two-column layout.
- SPEC-02-AC-50 [state-driven, must, verify: browser-mock; refines FR-007] (R2) WHILE the two-column layout is shown and the viewport is under 700 CSS px high, the sign-in view shall use the short-height arrangement.
- SPEC-02-AC-51 [ubiquitous, must, verify: unit; refines FR-007] (R2) The sign-in styles shall key layout rules to no viewport width other than 600, 1024 or 1280 CSS px and no viewport height other than 700 CSS px, the artwork-only adjustments at 801 and 1440 px being removed.
- SPEC-02-AC-52 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) Sign-in text other than the large headings and the brand lockup (wordmark and tagline) shall use only these size/line-height pairs in CSS px: 12/16, 14/20, 16/24 and 20/28 (lockup: AC-54).
- SPEC-02-AC-53 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) The sign-in form controls shall keep their own sizes (inputs 54 CSS px high, submit button 50, password reveal 38x38), outside the app-wide control heights of SPEC-03-AC-64.
- SPEC-02-AC-54 [ubiquitous, must, verify: browser-mock; refines FR-007] (R2) The brand lockup shall keep its sizes, exempt from the scale of AC-52: wordmark and tagline 19 and 11 CSS px in the two-column layout, 19 and 12 in the stacked layout from 600 CSS px, and a 16 px wordmark without tagline below 600.

### R2 edge cases and evidence

| Case | Behavior | AC |
| --- | --- | --- |
| 599 and 600 CSS px wide, landscape | Stacked; two columns | 48, 49 |
| 1023 and 1024 CSS px wide, portrait | Stacked; two columns | 48, 49 |
| Two columns at heights 699 and 700 | Short-height arrangement; regular | 50 |
| 640x450 and 600–767 landscape (stacked before R2) | Two columns; the form stays operable without horizontal scroll | 13, 49, 50 |
| 800–1023 portrait (two columns before R2) | Stacked | 48 |
| Compact stacked adjustments formerly at 480 | Governed by the 600 boundary | 48, 51 |

Screenshot check (implementation slice): the sizes of the non-functional requirements plus 599x500, 600x500, 1023x1366, 1024x1366, 1280x699 and 1280x700; AC-13 and SPEC-03-AC-52 are re-run.

OQ-R2-1 (resolved 2026-12-04 by the owner): the brand lockup keeps its size and is exempt from the type scale (AC-52, -54). No R2 question is open.

| R2 criteria | Approved source | Evidence |
| --- | --- | --- |
| AC-48–50, 52–54 | FR-007 | browser-mock (presentation only) |
| AC-51 | FR-007 | unit |

## Traceability and evidence limits

| R1 SPEC-02 criteria | Approved source | Required evidence and limit |
| --- | --- | --- |
| AC-1–13 (R1: AC-12 retired), AC-30, AC-32–37 | FR-007, BR-001, AC-022 | Unit, browser-mock, manual visual/a11y; mock does not prove real auth |
| AC-14–22, AC-28–29, AC-31 | FR-007, AC-001 entry, BR-001, AC-022 | Browser-live; AC-001 department selector/directory remains owed |
| AC-23–27 | FR-007, AC-018 response behavior | Unit plus browser-live where specified; AC-018 production authorization remains owed |
| AC-38 | FR-007, BR-001 | Browser-live failed-logout evidence; server session outcome remains unknown until checked |
| Live auth integration as a whole | OPT-AC-07 partial | Contract and browser-live for four auth operations only; complete optimization evidence remains owed |

**Spec self-check:** criteria identify observable behavior, an evidence mode and approved-source trace. The approved product rows keep their IDs and wording. The username decision preserves the current API contract and demo login values. Owner decisions are approved, while implementation evidence remains pending.

## Revision R3 (owner instruction, 2026-12-06)

The owner asked that the sign-in button stay disabled, and look disabled, while the form cannot be submitted, that Enter submit a valid form, and that the temporary `/home` landing go because shift coverage is the first screen.

- SPEC-02-AC-55 [state-driven, must, verify: unit; refines FR-007] (R3, amends AC-4) WHILE the username is empty or blank, the password is empty, the username exceeds 100 characters or the password exceeds 200 characters, the submit button shall be disabled, and no login request shall be sent by the button or by Enter. An empty field gets no message; a field over its limit shows its message (AC-4).
- SPEC-02-AC-56 [state-driven, must, verify: browser-mock; refines FR-007] (R3) WHILE the submit button is disabled for AC-55 or while a login attempt is pending, it shall look disabled (a grey fill with muted text, a not-allowed pointer), distinguishable from the enabled button.
- SPEC-02-AC-57 [event-driven, must, verify: browser-mock; refines FR-007] (R3, amends AC-7) WHEN both fields are valid, Enter in either field and the button shall each start exactly one login attempt.
- SPEC-02-AC-59 [event-driven, must, verify: browser-mock; refines FR-007] (R3, amends AC-55 and AC-57) WHEN the username or password was filled by the browser or a password manager without an input event, the form shall use those values: the submit button shall be enabled within 0.5 s, and Enter in a field shall sign in at once.
- SPEC-02-AC-58 [ubiquitous, must, verify: unit; refines FR-007] (R3) Wherever AC-40–AC-47 and the state table name `/home` as the default destination, the destination is `/coverage`. The paths `/`, `/home` and any unknown path shall lead to `/coverage` (for an anonymous user, through sign-in with the return target of AC-42).

## Revision R4 (approved 2026-12-10)

Owner design decisions of 2026-12-10 (D7, D8 and D10 of `docs/plans/2026-12-10-spec05-design-revision.brief.md`; boards `Login-1280-wrong-credentials` and `Login-mobile-wrong-credentials`). The R2 control sizes stay (AC-53), although those boards still draw 48 and 44 px. No change of behavior toward the API.

- SPEC-02-AC-60 [ubiquitous, must, verify: browser-mock; refines FR-007] (R4) Every sign-in refusal of the table below shall be shown above the fields by the same inline message component as the inner pages use for errors (SPEC-05-AC-107, -108): `role=alert`, an 18 px icon, a title at 14/20 #172334 and a text at 13/18 #334256, a 1 px border #F5C2BD, background #FEF3F2 and radius 8 px.
- SPEC-02-AC-61 [unwanted behavior, must, verify: browser-mock; refines FR-007] (R4, refines AC-23) IF login returns 401 `AUTHENTICATION_FAILED`, THEN the message shall have the title "Sign-in failed" and the text "Check your username and password, then try again.".
- SPEC-02-AC-62 [unwanted behavior, must, verify: unit; refines FR-007] (R4) IF a login attempt is refused or fails, THEN the username and the password fields shall hold the typed values when the form is shown (AC-37 still clears the password after success and on leaving sign-in; neither value is written to storage or a URL, AC-20).
- SPEC-02-AC-63 [unwanted behavior, must, verify: browser-mock; refines FR-007] (R4; OQ-R4-1) IF a sign-in attempt ends in `CSRF_INVALID`, `ACCESS_DENIED`, or a network error, 500 or 503, THEN the message shall carry the title and text of that row of the table, with the "Retry" action of AC-27 inside the message in the service-unavailable case.

| Refusal | Title | Text | Today's copy in `sign-in.html` |
| --- | --- | --- | --- |
| Wrong username or password (decided, D10) | "Sign-in failed" | "Check your username and password, then try again." | "Sign-in failed. Check your username and password, then try again." |
| Expired security token | "Your security token expired" | "It has been refreshed. Select Sign in to retry." | "Your security token expired. It has been refreshed. Select Sign in to retry." |
| Access denied | "Access denied" | "Sign-in is not allowed. Contact your administrator if you need access." | "Access denied." |
| Service unavailable | "The service is unavailable" | "Your sign-in status could not be confirmed." and "Retry" | "The service is unavailable. Your sign-in status could not be confirmed." and "Retry" |

Temporary deviation from AC-52 (owner, 2026-12-10): the type scale agreed on 2026-12-04 (12/16, 14/20, 16/24, 20/28) is unchanged and 13/18 is not added to it. The 13/18 text of the shared message (AC-60) departs from it until SPEC-05 moves to the scale, which is done during the work on removing staff (CR-006); the message on sign-in is fixed in the same change.

Field validation messages (AC-4, -55) and the unconfirmed sign-out state (AC-38) are not sign-in refusals and do not change. In the service-unavailable state the fields stay hidden as today, because the session is not known (AC-27); AC-62 applies when the form returns after "Retry".

Open questions (none open):

- OQ-R4-1 (resolved by the owner 2026-12-10): the three titles and texts of the table are accepted.

| R4 criteria | Approved source | Evidence |
| --- | --- | --- |
| AC-60, 61, 63 | FR-007 | browser-mock (presentation only) |
| AC-62 | FR-007 | unit |
