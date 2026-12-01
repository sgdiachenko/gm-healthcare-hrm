# Plan: Authentication and sign-in

Slug: `2026-11-30-authentication-sign-in` · Type: code · Status: implemented; independent verification partial with named owed checks, review complete (owner approved implementation 2026-12-01)
Baseline: `docs/product/v0.2/` · Technical refinement: `specs/2026-11-30-authentication-sign-in.md` (owner approved 2026-11-30) · API design: §§2, 5, 11 · Contract: `contracts/openapi.yaml` access operations

## Scope

- In scope: username sign-in using the current contract and demo identities, session restoration, logout, protected route entry, frontend 401/403 handling, CSRF lifecycle, responsive login visuals, mock/live disclosure. Supports FR-002/007, BR-001/008, AC-018 (frontend authentication portion), AC-022 (sign-in disclosure portion), OPT-AC-07 (auth browser integration portion). AC-001 gains only the signed-in entry precondition; permitted departments and directory remain for the manual workflow.
- Out of scope: department/directory/calendar and assignment routes, server authorization redesign, Shift Coverage Management, Timefold, Copilot, employee mobile, new auth contract operations. These AC rows keep their existing owners in `ac-map.md`.

## Existing state and decisions

- Workflow correction: `$hrm-delivery` Phase 0 requires a refining technical spec before plan approval. SPEC-02 was completed and its decisions approved by the owner; this reconciled plan is the remaining approval gate before implementation.

- `main` is clean and contains merge `747406c` (PR #7). `docs/kickoff.md` still says PR #7 is pending and needs a narrow status correction in this slice.
- Live API already implements `GET /auth/csrf`, form-urlencoded `POST /auth/login`, `GET /auth/session`, and `POST /auth/logout`; Spring/PostgreSQL tests cover session rotation/invalidation, CSRF, credential concealment and Problem responses. The owner chose the existing username credential path on 2026-12-01; no backend authentication behavior or contract version change is planned.
- Angular 22 shell currently calls only `getCsrfToken`; routes are empty. The generated client and zod parse helper, same-origin XSRF configuration, Tailwind and labelled MSW worker already exist. Angular Material, TanStack Query, lint/typecheck scripts and an auth UI do not yet exist.
- The running isolated demo PostgreSQL database contains six synthetic users (read-only SELECT, 2026-11-30): `mara`/`sara` STAFFING_MANAGER in ICU, `lena` STAFFING_MANAGER in CARD, `noah` STAFFING_MANAGER in ICU and CARD, `timo` DEPARTMENT_MANAGER in ICU, and disabled `ida` in ICU. The running normal PostgreSQL database contains zero users. Use the `demo` API profile for live sign-in tests; these role/scope fixtures also support later production-operation tests. Current production routes expose auth only, so scope/write comparisons remain limited to the existing test-only probe until those operations are delivered.
- D1: Session identity comes only from `GET /auth/session`; no credential or session token in browser storage. A protected minimal session landing page gives sign-in a real destination until the manual workflow adds routes. Guards are UX only; live authorization stays on the server.
- D2: Call CSRF bootstrap before login, refresh after successful login and logout, and send the `X-XSRF-TOKEN` header on same-origin POSTs. On `CSRF_INVALID`, refresh the cookie and present a retry action; never silently resubmit credentials or logout. On 401 from a protected read, clear principal-scoped client state and navigate to sign-in. Treat 403 `ACCESS_DENIED` separately from `CSRF_INVALID` and keep the protected page from exposing forbidden data.
- D3: In mock mode use existing contract example responses and an explicitly labelled frontend-only session simulation where the stateless MSW mock cannot reproduce cookies. Its tests prove UI flow only. Validate the same generated API path against live Spring; no mock security claim.
- D4: The owner-supplied, updated Login v0.6 HTML is the latest layout and logo reference; Brand Kit v0.4 supplies the transparent heart and navy background; both supersede Figma v0.3 artwork. The Figma login frame `4:262` was visually inspected in Chrome: 1440×900, a 520 px navy brand panel (`#172D45`) on the left, white authentication panel on the right, a compact emblem/wordmark, mechanical heart, “Better planning. Better care.”, centered form, and demo disclosure. The updated local HTML was also visually inspected in Chrome across its desktop, landscape, portrait, mobile, short-height and brand boards. Use the v0.6 A2 Connected Life logo on the sign-in page and its C Engineering & Life favicon, with the independent Brand Kit background SVG and transparent WebP heart; remove the Figma heart's dark rectangular backing. Keep background, heart, typography and form as separate DOM/CSS layers. The v0.6 artboards already use the owner-selected **Username** label in place of Figma’s **Work email**. Use text input semantics with `autocomplete="username"`; retain the current `username` API parameter, backend lookup and demo seed. Notion design proposals do not override approved v0.2 behavior. Use the supplied favicon; retain source PNG with design assets if needed. The attached `DESIGN-BRIEF.md` requests broader Shift Coverage prototyping, which is outside this user-approved slice.
- D5: Follow `frontend-architecture`: TanStack Query owns the server session read, while signals hold form and presentation state. Pin compatible Angular Material and TanStack Query versions after a compatibility check. Record the dependency and data-flow decision in an ADR if the existing ADRs do not already cover it. Do not introduce a separate auth architecture.

## Owned paths

- `apps/web/src/app/features/auth/**` — sign-in UI, form state and auth interactions.
- `apps/web/src/app/shared/api/**`, `app.routes.ts`, `app.config.ts`, `app.ts`, `app.html`, `styles.css` — generated-client adapter, session/CSRF boundary, guards, error policy, shell and semantic tokens.
- `apps/web/public/brand/**`, `apps/web/public/favicon.svg`, `apps/web/src/index.html` — curated v0.4 heart/background and v0.6 A2/C SVG marks; do not import the bundled prototype runtime.
- `apps/web/package*.json`, `apps/web/angular.json`, `apps/web/scripts/**`, `.github/workflows/foundation.yml` — pinned dependencies, checks and browser scenarios.
- `docs/plans/2026-11-30-authentication-sign-in.*`, `docs/plans/assets/auth-login/**`, `docs/plans/ac-map.md`, `docs/kickoff.md`, `docs/sdd-profile.md`, applicable ADR — plan, visual evidence and command/status updates.
- `apps/web/AGENTS.md`, `apps/web/INSIGHTS.md` — module command guidance and verified auth transport lesson.
- `contracts/mock/**` only if existing scenario selection cannot support deterministic auth UI tests; preserve response shapes and mock labels. The OpenAPI contract, generated client schema, backend authentication behavior and demo seed are read-only dependencies for this slice.

## Steps

### S1 — Design and dependency seam
- skills: `frontend-architecture`, `angular-developer`, `security`, `engineering-insights`.
- done when: auth state ownership, generated-client calls, form strategy (Angular 22 signal forms unless an existing app constraint favors reactive forms), Material theme, semantic tokens and pinned package versions are documented; no duplicate client or auth state. If a new dependency or state-flow approach is needed, draft an ADR for owner acceptance.
- evidence: `static` — dependency/ADR review, clean install and compilation.

### S2 — Auth lifecycle and routes
- skills: `frontend-architecture`, `angular-developer`, `security`.
- done when: boot restores the session from `GET /auth/session`; login uses the existing `username` form value, form-urlencoded generated client and CSRF; confirmed logout invalidates and clears user-scoped state; an unconfirmed logout hides principal data immediately and presents a retry without asserting server invalidation; guarded landing and sign-in redirects work on direct navigation and reload; 401, 403 and network/5xx states have distinct recoverable UI. Passwords leave component state after success/logout and never enter URLs/storage/logs.
- evidence: `unit` + `browser-mock` + `browser-live` — focused Vitest, Playwright and live auth flow.

### S3 — Brand sign-in and accessibility
- skills: `angular-developer`, `angular-testing`.
- done when: form validation, password reveal, autofill, Enter/Tab/Shift+Tab, busy/error announcement, focus return, visible mock disclosure and reduced-motion behavior work. 1440×900 is the primary layout; screenshots also cover 1920×1080, 1280×800 and 1024×768. Additional comparisons cover 768×1024 portrait, 390×844 mobile and 890×626 short-height v0.6 boards. At narrow mobile widths, show dismissible guidance above the sign-in card; at tablet portrait and short heights, prioritize the unblocked form and show limited-viewport guidance on the protected landing. Check usable controls at 1023/768/390/320 width and 200% browser zoom. Artwork is decorative (`alt=""`); labels and messages remain HTML.
- evidence: `browser-mock` + `manual` — Playwright interactions, accessibility checks and real-app screenshots followed by a separate Visual Review.

### S4 — Verification and review
- skills: `angular-testing`, `security`, `pr-self-review` before a PR.
- done when: all touched-module checks run with recorded mode/exit code, auth API tested live, required screenshots inspected in a separate Visual Review, plan verifier and required independent reviewers report, and `ac-map.md` names partial coverage and owed manual-workflow checks.
- evidence: `contract` + `unit` + `api-live` + `browser-mock` + `browser-live` + `manual` as applicable; mock claims stay labelled.

## Acceptance checks for this slice

| Behavior | Expected result | Verification |
| --- | --- | --- |
| Blank/invalid form, pending request | No submit for empty or overlong username; one pending submit; clear inline errors and announced status | Vitest DOM + Playwright mock |
| Correct/incorrect credentials | Success enters protected landing; credential failure shows one generic error without username disclosure | Playwright mock and live |
| Synthetic identities | `mara`, `sara`, `lena` and `noah` usernames restore a STAFFING_MANAGER identity; `timo` username restores a DEPARTMENT_MANAGER identity; disabled `ida` username fails sign-in without disclosing the reason. Department scope is checked through the existing API-live test-only probe because `/auth/session` does not return departments. | Playwright live against demo profile; existing API-live scope probe for role/scope denials |
| Restore/expire session | Reload restores identity; missing/expired session returns to sign-in and clears principal state | Vitest guard + Playwright live |
| Logout and CSRF rotation | POST uses CSRF; confirmed logout invalidates the old session; failed logout hides principal data and shows an unconfirmed state with retry; next login can bootstrap a fresh token | Playwright live + existing API-live tests |
| 401/403/network/5xx | 401 reauthenticates; `ACCESS_DENIED` does not masquerade as sign-out; `CSRF_INVALID` refreshes then asks for retry; transient faults allow retry without false success | Vitest HTTP boundary + Playwright scenarios |
| Accessibility and layout | Keyboard, autofill, focus, status/error semantics, contrast/reflow, no artwork-dependent text; four required screenshots and narrow fallback | Playwright + automated axe-equivalent if available without unnecessary dependency, manual audit + Visual Review |
| Mock/live honesty | Persistent mode label; mock sign-in visibly demo-only; no security/persistence claim from MSW | Playwright mock, live response check |

## Checks

| Check | Module | Command / planned command | Mode |
| --- | --- | --- | --- |
| Contract regeneration and conformance | contracts | `npm --prefix contracts run check` | `contract` |
| Angular build, mock build, Vitest | web | `npm --prefix apps/web run build`; `run build:mock`; `test -- --watch=false` | `static` + `unit` |
| Existing mock browser smoke plus auth scenarios | e2e | `npm --prefix apps/web run test:browser-mock` with `start:mock` | `browser-mock` |
| Live server auth and browser flow | core-api/e2e | Run existing core-api auth suite if needed for the live environment; add a reproducible Playwright live command after confirming same-origin dev serving/proxy | `api-live` + `browser-live` |
| Lint and typecheck | web | Add explicit `lint`/`typecheck` scripts and pin/configure only tools needed; update `docs/sdd-profile.md` and CI with verified commands | `static` |
| Responsive and visual | web | Playwright screenshots at four target sizes; separate real-app Visual Review after implementation | `browser-mock`/`browser-live` + `manual` |

## Review routing

| Role | Applies | Focus |
| --- | --- | --- |
| `plan-verifier` | yes, after checks | AC/mode traceability, owed checks |
| `architecture-reviewer` | yes | Angular state, generated client, route and dependency boundaries |
| `security-reviewer` | yes | session/CSRF/401/403, credential handling, browser storage and scope |
| independent host code review | yes | correctness on complete slice diff |
| `domain-transaction-reviewer` | no | No database, transaction or scheduling change in this slice |

## Owed checks

| AC | Missing mode / behavior | Owner slice | Reason |
| --- | --- | --- | --- |
| AC-001 | permitted department/directory UI and live scope | manual workflow | Auth alone cannot satisfy the row |
| AC-018 | authorization of future production reads/writes | implementing workflow/Timefold slices | This slice proves auth transitions and frontend reaction only |
| AC-022 | disclosure throughout coverage/optimization workflow | implementing workflow/Timefold slices | This slice covers sign-in and session landing |
| OPT-AC-07 | remaining operations and complete workflow | implementing slices | Four auth operations already live; login UI extends browser evidence |

## Risks and open questions

- The contract mock is stateless and does not simulate cookies; mock restoration must be described as UI simulation, and live browser tests must establish the real session path.
- The current Angular dev setup has no confirmed same-origin proxy for live API. S2/S4 must validate deployment or configure a dev proxy without changing API security policy.
- `docs/kickoff.md` and `docs/sdd-profile.md` lag the merged foundation and missing UI dependencies/checks; correct them as commands become real.
- Figma node `4:262` and the updated local Login v0.6 HTML were visually inspected in Chrome. The HTML bundles six fixed-size sign-in boards (1920×1080, 1280×800, 1024×768, 768×1024, 390×844, 890×626) plus a brand-mark board; source inspection also established state variants and assets. The 768 px portrait design has no sign-in orientation hint, while the 390 px mobile design has a dismissible one; reconcile the below-1024 product guidance by placing the tablet/short-height message on the protected landing. There is no v0.6 artboard for the primary 1440×900 size or narrow 320 px/200% zoom. Implement responsive CSS from these references and inspect screenshots from the real application before claiming visual acceptance.
- The Figma **Work email** label differs from the owner-selected **Username** label. Verify the real UI uses the owner decision and that no email-only validation or demo migration enters this slice. Any further product behavior conflict returns to the owner before scope expands.

## Documentation and Notion impact

- Update the plan, evidence, `ac-map.md`, kickoff/profile and any required ADR. After merge, a Notion status/evidence update may link the reviewed implementation; record the owner-selected username label and unchanged contract.
