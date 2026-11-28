---
name: angular-testing
description: Testing apps/web in GM Healthcare HRM — Vitest unit and component tests with Angular TestBed or Angular Testing Library, TanStack Query test setup, user-centric queries, mock-mode fixtures from the OpenAPI examples, and Playwright browser tests labeled mock or live. Use when writing, reviewing or setting up frontend or browser tests. Angular API details are in angular-developer (references/testing-fundamentals.md).
metadata:
  version: 1.0.0
  adapted-from: dev-digest react-testing-library (query priority, user events, anti-patterns), mapped to Angular
---

# Angular testing (apps/web)

1. **Test behavior through the DOM.** Query by role and accessible name first, then label, then text; `data-testid` only when no accessible query exists. Interact with user-event style helpers, not by calling component methods.
2. **One QueryClient per test** with retries off; seed or mock HTTP at the boundary (generated client or `HttpTestingController`), never internal services.
3. **Cover every server state** for each interaction: loading, empty, error, stale conflict (409 → refetch → new confirmation), unknown outcome (timeout → reconcile, no new ID) — AC-013, AC-017, AC-020.
4. **Frozen intent.** Assert that a background refetch does not change the `expectedShiftVersion` or `assignmentId` held by an open confirmation dialog.
5. **Time.** Use fixed instants around the Berlin DST switch and week boundaries; format assertions in Europe/Berlin.
6. **Fixtures** come from the contract examples (`contracts/openapi.yaml`), so mock and live share shapes; the ICU night-shift example (business rules) is the canonical candidate set.
7. **Playwright.** Each spec states its mode in the file name or tag (`@mock` / `@live`); mock runs never claim persistence, security or concurrency (AC-022). Use role locators and web-first assertions; no fixed sleeps.
8. **Anti-patterns:** snapshot tests of whole pages, testing private signals, `fakeAsync` around real HTTP, asserting on Material internals, `.only`/`.skip` left in.
9. Evidence mode: component tests are `browser-mock`-adjacent `unit` evidence; only `browser-live` proves the end-to-end flow.
