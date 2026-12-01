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
