# Insights — apps/web

Append-only verified findings. Follow `.claude/skills/engineering-insights/SKILL.md`.

## What Works

## What Doesn't Work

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

## Codebase Patterns

## Tool & Library Notes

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

## Recurring Errors & Fixes

## Session Notes

- 2026-12-01 — Closed SPEC-02-AC-13/22/32/34: axe/focus/zoom browser audit, cross-tab session revalidation, CI typecheck sync fix.

## Open Questions
