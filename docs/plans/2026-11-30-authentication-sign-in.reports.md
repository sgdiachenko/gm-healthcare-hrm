# Authentication and sign-in reviewer handbacks

## Plan verifier · round 1 · 2026-12-01

**Verdict: partial.** Verification report: [2026-11-30-authentication-sign-in.verification.md](/Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/docs/plans/2026-11-30-authentication-sign-in.verification.md).

Open SPEC-02 rows: AC-8, 12, 13, 20, 22, 24, 27, 28, 32, 33, 34, 37. Plan steps S3 and S4 have unmet done conditions. Approved AC-001, AC-018, AC-022 and OPT-AC-07 remain partial as planned.

## Architecture reviewer · round 1 · 2026-12-01

F1 · WARNING · `apps/web/src/app/app.routes.ts:8`, `apps/web/src/app/features/auth/sign-in.html:22` · SPEC-02-AC-38 · After an unconfirmed logout, direct navigation to `/sign-in` displays the login form and hides the required “Could not confirm sign-out” state and retry action. Keep that state visible across route changes or route back to its recovery view. Verify by aborting logout in a browser-live test, navigating to `/sign-in`, and asserting that the retry action remains available.

GAP · SPEC-02-AC-22 · Principal switching without logout is not covered by the browser test; the evidence records this as partial. A live switch test should verify old principal cache removal before the new protected view renders.

GAP · SPEC-02-AC-24/25 · The interceptor has unit coverage, but no production protected resource exists yet for browser-live 401/403 verification.

Contract verdict: no OpenAPI change; version remains `1.0.0`. Generated form body plus the explicit form content type matches the contract. The mock discloses simulated behavior.

Unread scope: backend implementation, database behavior, visual styling and accessibility audit. No files changed.

## Security reviewer · round 1 · 2026-12-01

Security review round 1: no blocking finding in the scoped authentication, CSRF, cache clearing, route, or CI changes.

- `F1` · `SUGGESTION` · `apps/web/scripts/browser-live-auth.mjs:22` · credential logging · With `HRM_DEBUG_AUTH` enabled, the first 60 bytes of a login body can include the synthetic password in test output. Log field names and header presence only; verify debug output contains no credential value.
- `GAP` · Production department reads and writes were outside this slice. Their authorization and disclosure behavior remains `pending (api-live)` in later slices.
- `GAP` · I reviewed the changed CI workflow and scoped frontend authentication files; I did not audit unchanged backend security configuration or dependencies transitively.

## General correctness reviewer · round 1 · 2026-12-01

**General correctness review, round 1:** No concrete CRITICAL or WARNING findings.

Reviewed the authentication implementation, browser tests, CI changes, configuration, ADR, and evidence. Unread scope: the generated dependency lockfile in detail, binary assets and screenshots, and external design sources. The plan verifier separately identified evidence claims that need tightening.

## Architecture reviewer · round 2 · 2026-12-01

F1 · closed · `apps/web/src/app/app.routes.ts:12` redirects an unconfirmed sign-out from `/sign-in` to `/home`, where the retry state remains visible. `browser-mock-errors.mjs:68–71` covers browser Back and the retry action; the parent reports the test passed.

GAP · A live browser regression for this specific navigation was not rerun in this round. Unread scope: all files outside these fix paths. No files changed.

The main session subsequently added and passed the live Back regression in `browser-live-auth.mjs`.

## Plan verifier · round 2 · 2026-12-01

**Verification round 2: partial.** Updated [verification report](/Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/docs/plans/2026-11-30-authentication-sign-in.verification.md).

Remaining SPEC-02 gaps: AC-13, AC-22, AC-24, AC-32 and AC-34. S2 is partial; S3 and S4 retain unmet done conditions.

## Security reviewer · round 3 · 2026-12-01

_Findings tables and F-items are verbatim; the no-finding and GAP lists are condensed by the main session._

## Security review: "Authentication and sign-in", session revalidation round (SPEC-02-AC-22)

I found no CRITICAL findings. There are 2 WARNING findings, both client-side display or cache issues. The server stays the authorization boundary in both: protected requests run under whatever cookie session the server holds, so neither finding grants access. Both can show the wrong principal, or data from the previous principal, which AC-22 is meant to prevent.

| ID | Severity | Location | Boundary | Failure scenario | Fix and assertion |
|---|---|---|---|---|---|
| F1 | WARNING (MEDIUM confidence; the path is traced but needs a slow response) | `apps/web/src/app/shared/api/auth-session.ts:90-94` (also `:97`) | Client principal display, AC-22 | `stillCurrent()` only checks `status === 'authenticated' && !busy`. That cannot catch a full logout-then-login cycle (ABA). Example: Mara is signed in, a focus event starts `revalidate()`, and request R carries Mara's cookie. R is slow. In the same tab Mara signs out and Timo signs in, so `busy` returns to false and `status` returns to `authenticated`. R then resolves with Mara's `Session`, `stillCurrent()` is true, and `applySession(mara)` runs. Timo's caches are cleared and "Welcome, Mara Klein" is shown while the cookie session is Timo's. Every later protected call runs as Timo under a Mara label. The same gap applies to a late 401 at `:97`: it clears a valid new session and routes to sign-in. That fails closed but is wrong. A focus or visibilitychange during login/logout returns the old in-flight promise at `:88`, so it does not help. The late-result unit test (`auth-session.spec.ts:74-82`) only sets `status` to `anonymous` and never covers the ABA case. | Add an `authEpoch` counter. Increment it in `login()`, `logout()`, `clear()` and `restore()`. `revalidate()` captures it at start and applies a result or 401 only if it is unchanged (and status/busy still allow it). A cheaper alternative is to capture `principal()?.userId` at start and require it unchanged before applying. Add a unit test: start `revalidate()`, run logout 204 then login 204 as Timo with session=timo, then flush the pending R with mara. Expect the principal to stay Timo, status `authenticated`, and no navigation. |
| F2 | WARNING (latent; MEDIUM confidence; no principal-scoped query exists yet) | `apps/web/src/app/shared/api/auth-session.ts:78,159-162` | Discarding principal-scoped data, AC-22 and AC-24 | `removeQueries` deletes queries from the cache but does not reset or notify observers that are still mounted. It also does not cancel in-flight fetches for those queries. Logout and AC-24 navigate away, which unmounts the consumers. The AC-22 revalidation path (`applySession` with a different `userId`) does not navigate. So once a protected view uses `injectQuery` (shift coverage, departments), that view can keep rendering Mara's results next to Timo's name until it remounts or refetches. An in-flight fetch that resolves later can also deliver Mara-scoped data to the mounted observer. The new unit test only checks `queryClient.getQueryData(...)` is undefined, so it cannot detect this. The browser-live check (`browser-live-auth.mjs:124-126`) only covers the landing heading. ADR-0006 line 15 says "removes every other query", which is only true of the cache. | Before removing, call `queryClient.cancelQueries({ predicate })`. Then either use `resetQueries` for active non-`auth` queries, or force protected views to remount on a principal change (for example, navigate to the protected entry route or key the outlet on `userId`). Add a test with a mounted `injectQuery` consumer of Mara data. After revalidation returns Timo, assert the consumer's `data()` is no longer Mara's. Add the same assertion to browser-live once the first principal-scoped screen exists. |
| F3 | SUGGESTION | `apps/web/src/app/shared/api/auth-session.ts:78` | Role display | The cache is kept whenever `userId` matches. A new session for the same user with changed `roles` updates the displayed role, but cached data fetched under the old role or scope stays. The server is still authoritative. | Compare `userId` plus sorted `roles` (and department scope if `Session` gains it). Clear the cache when any of them differ. |
| F4 | SUGGESTION | `apps/web/src/app/shared/api/auth-boundary-interceptor.ts:9-11` (outside this delta, existing behaviour) | AC-24 | A late 401 from a protected request sent under the previous principal calls `handleProtectedError` with no epoch check. It can clear a newly signed-in session. This fails closed. | Once F1's epoch exists, tag protected requests with it (for example via an `HttpContext` token) and ignore 401s from earlier epochs. |

Checks with no finding: concurrent focus and visibilitychange are deduplicated; revalidation does not run outside `authenticated` (AC-38 holds); an ended session clears and routes to sign-in (subject to F2); the interceptor skips `/api/v1/auth/*`, so a revalidation 401 is handled once; CSRF lifecycle unaffected; no credential or PII leakage in the changed code; `@axe-core/playwright` 4.14.1 and `axe-core` 4.14.1 are pinned with registry URL and sha512 integrity, dev-only, no install scripts, MPL-2.0; the new CI line runs in the existing `web` job with `contents: read`, `persist-credentials: false`, no new actions or secrets. The dependency is bundled into this slice; the architecture lane should record it as a significant dependency.

GAP: evidence F3 and round-3 section not read; `sync-contract.mjs` not read; INSIGHTS, `session-landing.css` and profile diffs out of scope; no git diff available (full current files read); F1, F2 and the cross-tab behaviour `pending (api-live)` until a test reproduces them.

## Architecture reviewer · round 3 · 2026-12-01

_Findings tables and F-items are verbatim; the no-finding and GAP lists are condensed by the main session._

Verdict: I found no CRITICAL findings. There are 2 WARNINGs. The first is a real race in the shipped code. The second is a cache-clearing gap that does no harm today but will once feature queries exist. The change still fits ADR-0006 overall. The TanStack Query cache owns the `Session`, `principal` is `computed` from the query's `data()`, and the signals carry only status, busy and error state. Placement in `shared/api` follows the rules. The generated client and the contract are untouched; only `getSession` is called. The listener lifecycle is correct.

**F1 · WARNING · `auth-session.ts:90-97` · SPEC-02-AC-22, ADR-0006 line 15.** `stillCurrent()` checks only the state when the response arrives; it does not check whether login or logout started while the read was in flight. A slow revalidation that outlives sign-out and sign-in as Timo applies Mara's session; a stale 401 would sign the new user out. Fix: a private `epoch` counter incremented in `login()`, `logout()` and `clear()`, captured at `revalidate()` start and required unchanged; optionally reset `revalidating` on login and logout. Verify with a unit test that holds the session read across logout and login as Timo, flushes it with Mara and asserts Timo and a surviving Timo-scoped query.

**F2 · WARNING (latent) · `auth-session.ts:159-163`.** `removeQueries` neither cancels in-flight fetches nor notifies mounted observers; a mounted `injectQuery` keeps a reference to the removed query, so a later department or coverage page could keep Mara's data under Timo's banner, a late Mara fetch could update it, and TanStack's focus refetch would no longer reach it. Fix: `cancelQueries` then `resetQueries` for active queries (remove only inactive), or navigate on a different-user switch; record in ADR-0006. Verify with a mounted observer, a pending fetch, a switch and the old response flushed.

**F3 · SUGGESTION · `auth-session.ts:161`.** `queryKey[0] !== 'auth'` makes the whole `auth` namespace survive a switch. Export one `authSessionKey`, match it exactly, write the rule in `apps/web/AGENTS.md`, and consider clearing the mutation cache.

**F4 · SUGGESTION · `auth-session.ts:19-25, 72-74`.** The unused `queryFn` is misleading and a latent bypass of `applySession`'s check. Prefer `queryFn: skipToken` with a comment. ADR-0006 line 22 ("refetched on every restoration and after login") drifted.

**F5 · SUGGESTION · `docs/sdd-profile.md:28, 38-41`.** Browser acceptance row lists only the smoke script; stack list lacks `@axe-core/playwright` 4.14.1.

Checked, no finding: listener lifecycle, placement and layering, INSIGHTS consistency, unit coverage (late-result test weak, see F1).

GAPs: GAP-A full `browser-mock-a11y.mjs` and CI beyond web steps not read, `test:browser-live` not in CI; GAP-B mock `GET /auth/session` behaviour not inspected; GAP-C F2 TanStack behaviour not reproduced in repo; GAP-D spec wording and `session-landing.css` not read.

## Plan verifier · round 3 (owner-approved) · 2026-12-01

_Condensed by the main session; the full report is the verification file._

**Overall verdict: partial.** Still open: SPEC-02-AC-24 (partial), plan step S3 (unmet) and plan step S4 (unmet). Approved rows FR-002, FR-007, BR-001, BR-008, AC-001, AC-018, AC-022 and OPT-AC-07 are partial with owners in later slices. Report: `docs/plans/2026-11-30-authentication-sign-in.verification.md` (Round: 3/3).

Row changes since round 2: SPEC-02-AC-13 partial → met (emulated zoom, labelled; real zoom shortcut not used, recorded as a limitation); SPEC-02-AC-22 partial → met (real Mara→Timo switch, dispatched activation event, clear-before-render from synchronous order plus unit test); SPEC-02-AC-32 partial → met; SPEC-02-AC-34 partial → met (automated audit accepted under `docs/sdd-profile.md:69`; error, CSRF, unavailable and unconfirmed sign-out states not scanned; error colours compute about 7.4:1); SPEC-02-AC-24 stays partial; S2 partial → met; S3 still unmet because no check covers usable controls at 1023 px; S4 still unmet (self-review not re-stamped, no independent review of the round-3 `auth-session.ts` change, hosted CI not on the round-3 tree).

Remaining owed checks: mock-browser 1023×768 overflow and usable controls; live 401 on a production protected read; independent architecture/security review of the round-3 change then re-stamped `pr-self-review`; hosted CI on the round-3 tree; cause of the first A3 failure; `npm --prefix apps/web ci` after adding `@axe-core/playwright`.

Discrepancies flagged: evidence header still "Verify round: 2/2" and lines 91/97 call AC-13/22/32/34 partial; evidence claims focus contrast ≥ 3:1 at every stop but the script let `null` pass; ADR-0006 line 13 contradicts line 15 and the code; axe pin missing from the profile stack list. Unplanned changes: none in the round-3 diff. Not read: design sources, screenshots, A1 JSON output, A2 mutation run, hosted CI logs.
