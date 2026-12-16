# apps/web — AGENTS.md

Angular standalone SPA for GM Healthcare HRM. It consumes the generated client in `contracts/` and serves a visibly labelled mock build for frontend development.

## Stack
- Angular 22.3.0, TypeScript 6.0.3, Node 24, Tailwind 4.1.12, TanStack Angular Query 5.108.4, Angular Material/CDK 22.3.0, MSW 3.0.8, Playwright 1.65.1; exact pins in `package.json`.

## Commands
- Install: `npm --prefix apps/web ci` after `npm --prefix contracts ci`.
- Live build: `npm --prefix contracts run bundle && npm --prefix contracts run generate && npm --prefix apps/web run build`.
- Mock build: same contract preparation, then `npm --prefix apps/web run build:mock`.
- Static: `npm --prefix apps/web run typecheck`; `npm --prefix apps/web run lint`.
- Tests: `npm --prefix apps/web test -- --watch=false`; with `start:mock` running, `npm --prefix apps/web run test:browser-mock`; with `start` on port 4201 running, `npm --prefix apps/web run test:browser-mock-errors` and `test:browser-coverage` (both intercept requests) or `test:browser-live` (demo API required); with `start:mock`, also `test:browser-coverage-mock`. With the Docker demo: `test:browser-coverage-live`. `test:browser-confirm-live` writes, so it needs a demo stack of its own with a fresh database (see the header of `scripts/coverage/confirm-live.mjs`). The demo image builds with `build:demo` (demo week). Start the two dev servers one after the other: both sync the generated client. `HRM_ONLY=<regex>` runs matching assertions of `scripts/coverage/acceptance.mjs`.

## Map
- `src/app/` — app shell; `shared/api/` adapts the generated client.
- `src/mock/` — browser MSW startup, only in the mock build.
- `src/environments/` — build-selected mock/live mode.
- `public/mockServiceWorker.js` — MSW 3.0.8 browser worker.
- `public/fonts/` — self-hosted Inter (variable woff2, SIL OFL licence beside it); loaded by the `@font-face` in `src/styles.css`.
- `src/app/shared/ui/` — components that more than one feature uses: the icon and the inline message (coverage and sign-in). — SPEC-02 R4
- `src/app/shell/` — layout route component for every authenticated route: skip link, sticky header, empty sidebar region and route title strategy; the guard lives on the parent route. — ADR-0007, ADR-0009, SPEC-03
- `src/app/shared/mode/` — build-time API mode token and the shared Mock pill (Live renders nothing; no runtime switch). — ADR-0007, CR-001
- `src/app/features/auth/` — sign-in (the submit button is disabled until the form is valid; there is no landing page, `/` and `/home` lead to `/coverage`); `shared/api/auth-session.ts` owns the session query, CSRF, the auth epoch and principal cache clearing; `shared/api/return-target.ts` keeps the route to reopen after sign-in. — ADR-0006, SPEC-02 R1
- `src/app/features/coverage/` — `/coverage` (lazy): `coverage-controller.ts` (URL selection, principal-scoped queries, and the frame that keeps the last read week on screen while the next loads: views read `shown*`, ADR-0010), `coverage-page` (context row, panel or drawer, phone switch), `calendar-region` with `week-grid`, `day-view`, `shift-element`, `week-summary`, `shift-details`, `team-hours`, `phone-overview`; pure view logic in `format.ts`, `shift-view.ts`, `workload-view.ts`, `search.ts`, `reason-copy.ts`, `grid-nav.ts` and the view models `region-view.ts`, `calendar-model.ts`, `summary-model.ts`, `shift-details-model.ts`, `team-hours-model.ts`, `phone-model.ts`; `shift-details-controller.ts` and `team-hours-controller.ts` hold the state of those views; `panel-state.ts` holds the query, tab and team hours groups; the department field is an Angular Material select styled in `coverage-page.css` (panel class `cv-dept-panel`); `ui/` has the data region (every loading, failure, stale and retry state), name search, person entry, candidate list, drawer and the feedback components (busy layer, spinner, support reference, notification region); `confirm/` holds the confirmation of one assignment: `confirm-controller.ts` (state machine, frozen intent, reconciliation), `confirm-queries.ts`, `confirm-card.ts` (what opens in the chosen candidate's card, passed into the candidate list as a template so that `ui/` does not import `confirm/`), `confirm-window.ts` and its pure model and copy. `remove/` holds the removal of one assignment: `remove-controller.ts` (choice, window state machine, frozen command, reconciliation), `remove-queries.ts`, `assigned-list.ts` (radio group of the Assigned tab), `remove-window.ts` and `reason-select.ts` (select-only combobox) with their pure model, states and copy; the card under the chosen entry is the `ConfirmCard` with removal copy. `shared/api/coverage-api.ts` validates every read and maps failures; `shared/time/berlin.ts` holds Berlin week and duration display; `shared/layout/viewport.ts` is the only source of width and height switches; `shared/layout/navigation-lock.ts` blocks navigation while a write is in flight. Tests use `page-harness.testing.ts`. — ADR-0008, ADR-0011, SPEC-04, SPEC-05, SPEC-06

## Conventions
- Generated code comes from `contracts/openapi.yaml`; never edit `contracts/generated/` or the ignored `src/app/shared/api/generated/` copy. Builds/tests run `scripts/sync-contract.mjs` so the client uses the web app's Angular runtime. — ADR-0001/0004
- Server data belongs in feature TanStack Query files; signals hold UI state. — `frontend-architecture`
- Every query except `authSessionKey` is principal-scoped and is cleared on sign-out or a user switch; feature keys must not reuse that key. — ADR-0006
- No assignment state is shown before the server verified it; after a verified 200/201 the shift and the employee's hours are written to the cache at once and refetched (SPEC-05-AC-152, ADR-0011). Never retry silently with a new identity. — API design §4/11
- Layout rules key only to widths 600, 1024, 1280 and height 700 (`shared/styles.spec.ts`); authenticated routes use the 12/16, 14/20, 16/24, 20/28 type scale and 40 px controls below 600, 32 px from 600. — SPEC-03 R2
- A coverage query never retries on its own; keys start with the user ID. — SPEC-04 NFR-8, AC-112
- The client never derives eligibility, limits or rest: it shows `eligible`, `reasonCodes`, hours, limits and minimum rest as received; over-limit comes only from the week's workload entries. — SPEC-04-AC-68, AC-69, AC-284
- Coverage controls take their height from `--ctl` (40 px below 600, 32 px from 600), set on `app-coverage-page` so the drawer, which renders outside the page frame, inherits it. — SPEC-04-AC-197
- Claim a form, keyboard or autofill behaviour as working only after a run in a real browser; a claim from reading the code is written as "not run" (Enter with autofilled sign-in values passed review and failed in use). — retro 2026-12-06
- Mock responses and UI state are labelled; mock evidence cannot prove authorization or persistence; live shows no mode label (v0.2.1). — AC-022

## Do not touch
- `contracts/generated/` and `contracts/dist/` — build outputs; regenerate through contract scripts.

## Read when…
- Structure or data flow: `frontend-architecture`; Angular implementation: `angular-developer`; tests: `angular-testing`; contract changes: `api-contract-governance`.
- Before changes: `INSIGHTS.md` here.
