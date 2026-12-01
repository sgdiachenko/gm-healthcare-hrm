# Authentication & Sign-in review brief

Plan: `docs/plans/2026-11-30-authentication-sign-in.md` · Evidence: `docs/plans/2026-11-30-authentication-sign-in.evidence.md` · Technical spec: `specs/2026-11-30-authentication-sign-in.md` (SPEC-02, approved). Review the local diff, including untracked files. Preserve all existing local changes; do not edit implementation files.

Focus: SPEC-02 technical criteria AC-1–38; approved FR-002/007, BR-001/008 and partial AC-001/018/022/OPT-AC-07. Auth contract remains `username` form-urlencoded and is not changed. Brand input is the owner-supplied Login v0.6 HTML, with A2 logo/C favicon and v0.4 heart/background. `docs/plans/assets/auth-login/` holds final visual captures.

Architecture focus: `apps/web/src/app/shared/api/auth-session.ts`, interceptor, routes, Signal Form, TanStack query cache ownership, generated-client transport header, mock/live separation, ADR-0006 and pinned dependencies.

Security focus: login/logout CSRF and session lifecycle, 401 vs 403, cache clearing, generic credential error, unknown logout, credentials in storage/logs and UI guard boundaries. The demo API is unchanged; live browser script uses six synthetic users.

Verification focus: evidence mode and commands, criterion verdicts, reviewable screenshots and explicitly owed checks. The initial `Content-Type` failure and corrected test are recorded in evidence. The existing JAR was run in an official Java 25 container because local Java/Maven were unavailable.
