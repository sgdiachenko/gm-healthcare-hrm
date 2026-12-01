# 0006. Frontend authentication session ownership

Status: Proposed · Date: 2026-12-01 · Deciders: owner
Requirements: FR-002, FR-007, BR-001, BR-008, AC-001, AC-018, AC-022 · Sources: SPEC-02; API design §§2, 5, 11; ADR-0004

## Context

The Angular foundation had a CSRF bootstrap and generated HttpClient operations but no session UI, protected route or server-state cache. Authentication needs an authoritative session read, explicit CSRF lifecycle and a mock-only simulation. The sign-in design also starts a Material and Tailwind component foundation.

## Decision

- Pin `@tanstack/angular-query` 5.108.4 for server state and `@angular/material`/`@angular/cdk` 22.3.0 for the UI foundation. Use the maintained TanStack package; npm marks `@tanstack/angular-query-experimental` deprecated. Load the Material azure-blue base theme; Material components are deferred until a screen needs them. Sign-in uses semantic native controls bound with Angular 22 Signal Forms.
- The `AuthSession` adapter uses the generated client. TanStack Query owns the server `Session`; a computed signal reads the query result. Signals own only pending, form, error and presentation state. All query data is removed at logout and before a new principal's session read.
- Bootstrap `/auth/csrf` and read `/auth/session` before protected entry. After login 204, clear previous principal data, refresh CSRF and read the session. After logout 204, hide principal data and refresh CSRF. A failed logout hides the principal but retains an unconfirmed state with manual retry.
- Keep route guards as display navigation only. A response interceptor handles `AUTHENTICATION_REQUIRED` on future protected API calls by clearing data and routing to sign-in, while `ACCESS_DENIED` retains the session and displays an access error. The server remains the authorization boundary.
- The generated login call sends a native `URLSearchParams` body. Angular sets its default `Content-Type` to `application/json`, so the adapter explicitly passes `application/x-www-form-urlencoded`. The executable contract and generated code remain unchanged.
- Mock mode starts anonymous on a fresh page, uses the contract example session only after a mock login and labels the simulation. It does not claim cookie or authorization evidence.

## Consequences

The auth adapter is one place to clear principal-scoped cache when later feature queries arrive. Material adds pinned dependencies without adding a component on this screen. The auth query is deliberately refetched on every restoration and after login; a frontend role never grants department access.

## Alternatives considered

- Store session in a standalone signal: duplicates server state and makes principal cache clearing harder.
- Change the generated client or OpenAPI login operation: the contract is correct; the Angular adapter can set the transport header.
- Introduce a JWT or browser storage: conflicts with the current session contract and SPEC-02.

## Verification

`unit`: interceptor 401/403 behavior and form validation. `browser-mock`: sign-in, recoverable errors and disclosure. `browser-live`: CSRF header, form content type, login, session restoration and logout against the synthetic demo API.
