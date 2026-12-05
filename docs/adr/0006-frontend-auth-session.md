# 0006. Frontend authentication session ownership

Status: Proposed · Date: 2026-12-01 · Deciders: owner
Requirements: FR-002, FR-007, BR-001, BR-008, AC-001, AC-018, AC-022 · Sources: SPEC-02; API design §§2, 5, 11; ADR-0004

## Context

The Angular foundation had a CSRF bootstrap and generated HttpClient operations but no session UI, protected route or server-state cache. Authentication needs an authoritative session read, explicit CSRF lifecycle and a mock-only simulation. The sign-in design also starts a Material and Tailwind component foundation.

## Decision

- Pin `@tanstack/angular-query` 5.108.4 for server state and `@angular/material`/`@angular/cdk` 22.3.0 for the UI foundation. Use the maintained TanStack package; npm marks `@tanstack/angular-query-experimental` deprecated. Load the Material azure-blue base theme; Material components are deferred until a screen needs them. Sign-in uses semantic native controls bound with Angular 22 Signal Forms.
- The `AuthSession` adapter uses the generated client. TanStack Query owns the server `Session` in the cache under `authSessionKey`; a computed signal reads the query result. The adapter reads the session through the generated client and writes it with `setQueryData` (the query's `queryFn` is `skipToken`), so every write passes the principal check. Signals own only pending, form, error and presentation state. Every query other than the session is principal-scoped: at logout, on an ended session and before a new principal's session is stored, in-flight fetches are cancelled, those queries are removed and the mutation cache is cleared; the session query is emptied, not removed.
- Bootstrap `/auth/csrf` and read `/auth/session` before protected entry. After login 204, clear previous principal data, refresh CSRF and read the session. After logout 204, hide principal data and refresh CSRF. A failed logout hides the principal but retains an unconfirmed state with manual retry.
- While signed in, re-read `/auth/session` when the tab becomes visible or receives focus, because another tab or browser can end or replace the cookie session. A different `userId`, or the same user with a different role set, resets queries that mounted views observe (they refetch under the new cookie and never show the previous principal's data) and removes the rest before the new session is stored; `AUTHENTICATION_REQUIRED` clears state and routes to sign-in; other failures keep the current view for the next protected request to report. Login, logout, restore and clear start a new auth epoch, and a revalidation result or 401 from an earlier epoch is ignored. Removing the session query would detach the observer that drives the principal signal, so it is emptied instead.
- Keep route guards as display navigation only. A response interceptor handles `AUTHENTICATION_REQUIRED` on future protected API calls by clearing data and routing to sign-in, while `ACCESS_DENIED` retains the session and displays an access error. The server remains the authorization boundary.
- The generated login call sends a native `URLSearchParams` body. Angular sets its default `Content-Type` to `application/json`, so the adapter explicitly passes `application/x-www-form-urlencoded`. The executable contract and generated code remain unchanged.
- Mock mode starts anonymous on a fresh page, uses the contract example session only after a mock login and labels the simulation. It does not claim cookie or authorization evidence.

**Amendment (shift coverage read side, [ADR-0008](0008-shift-coverage-read-side.md)).** The auth epoch is exposed to the response interceptor: a 401 or 403 that answers a request of an earlier epoch is ignored. An anonymous user who asks for an internal route returns to it after sign-in (`shared/api/return-target.ts`, SPEC-02 R1).

## Consequences

The auth adapter is one place to clear principal-scoped cache when later feature queries arrive. Material adds pinned dependencies without adding a component on this screen. The session is re-read by the adapter on every restoration, after login and on tab activation; a frontend role never grants department access. Feature query keys must not reuse `authSessionKey`. Late 401s and 403s from protected requests of an earlier epoch are tagged since the first protected reads (see the amendment).

## Alternatives considered

- Store session in a standalone signal: duplicates server state and makes principal cache clearing harder.
- Change the generated client or OpenAPI login operation: the contract is correct; the Angular adapter can set the transport header.
- Introduce a JWT or browser storage: conflicts with the current session contract and SPEC-02.

## Verification

`unit`: interceptor 401/403 behavior, form validation and session revalidation (different user, same user, ended session, transient failure, late result, tab activation). `browser-mock`: sign-in, recoverable errors and disclosure. `browser-live`: CSRF header, form content type, login, session restoration and logout against the synthetic demo API, plus a cross-tab session switch and session end detected on tab activation.
