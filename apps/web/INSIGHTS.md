# Insights — apps/web

Append-only verified findings. Follow `.claude/skills/engineering-insights/SKILL.md`.

## What Works

## What Doesn't Work

### 2026-12-01 — Generated form body needs an explicit media type in Angular
- **Context:** SPEC-02 live sign-in returned `AUTHENTICATION_FAILED` for valid synthetic `mara`, while a direct form-encoded API probe succeeded.
- **Finding:** Orval's generated Angular call passes a native `URLSearchParams` body, but Angular HttpClient sent it with `Content-Type: application/json`; Spring rejected the otherwise correct form body.
- **Evidence:** initial `test:browser-live` returned 401 for both disabled and valid users; Playwright request inspection showed the wrong content type; `apps/web/src/app/shared/api/auth-session.ts` now sets `application/x-www-form-urlencoded`, and the same live test passes with a header assertion.
- **Action:** Keep the explicit header in the adapter and assert the wire content type in live browser tests when regenerating the client. Do not hand-edit generated code.

## Codebase Patterns

## Tool & Library Notes

## Recurring Errors & Fixes

## Session Notes

## Open Questions
