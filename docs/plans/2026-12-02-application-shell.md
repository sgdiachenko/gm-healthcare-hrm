# Plan: Authenticated application shell (UI-SHELL-01)

Slug: `2026-12-02-application-shell` · Type: code · Status: approved (owner, 2026-12-02), in progress
Baseline: `docs/product/v0.2.1/`, `docs/product/v0.2/` · API design sections: none (no contract change)
Execution mode: single agent in the main session; no commit, push or PR without owner authorization.

## Scope

- In scope: FR-007; AC-001, AC-018, AC-022 (v0.2.1); SPEC-03-AC-1..45, 47, 48, 49 (48 active IDs); SPEC-02-AC-1 and -31 revisions (applied here per CR-001); SPEC-02-AC-12, 15, 16, 18, 19, 21, 22, 24, 25, 30, 38 (refined).
- Out of scope (stays in `docs/plans/ac-map.md`): SPEC-03-AC-46 (retired); AC-020; Phase 2 navigation; Employees page (FR-001); coverage board; contract and backend IDs.

## Decisions

- D1 Layout route with `ShellComponent` parents all authenticated routes; guard moves to the parent; `/sign-in` stays outside (ADR-0007, accepted 2026-12-02).
- D2 Header-only shell: 52 px sticky header; empty sidebar region in the DOM, 0 px, no `nav`. No Angular Material, no new dependency.
- D3 One `TitleStrategy` for every page: `{title} - GM HWM`, or `GM HWM` without a title; header `h1` from a title signal. `/home` title `Home`; `/sign-in` title `Sign in` (owner, 2026-12-02); routes without a title show no header title.
- D4 One shared "Mock data" pill used by shell and sign-in, sized to its content (never stretched to the container width), single line; mode injected through an `InjectionToken` defaulting to `environment.mock`; Live shows no mode text anywhere; no runtime switch.
- D5 Advisory below 1024 px: `role="region"`, dismissal as one boolean in `localStorage` under one global key, try/catch.
- D6 Session landing moves into the shell `main` with `h2` headings and no own header or mode label; the only Sign out button is in the header.
- D7 `.portrait-mode`, `.tablet-mode-label` and `.mobile-mode-label` on sign-in are removed; the pill replaces them.
- ADR tasks: none new. ADR-0007 accepted.

## Owned paths

- `apps/web/src/app/shell/**` (new), shared pill under `apps/web/src/app/shared/` if both sign-in and shell import it.
- `apps/web/src/app/app.routes.ts`, `app.config.ts`, `app.html`.
- `apps/web/src/app/features/auth/session-landing.*`, `sign-in.*`; `apps/web/src/index.html` only if needed.
- `apps/web/scripts/browser-*.mjs`; `apps/web/README.md`, `AGENTS.md`, `INSIGHTS.md`; `docs/plans/ac-map.md`.
- Added during the slice: `apps/web/src/app/shared/api/auth-session.ts` (one-line change so the session reads the build-time mode from `API_MODE`, architecture review F2), `apps/web/src/styles.css` (global `scroll-padding-top` for SPEC-03-AC-29), `apps/web/eslint.config.mjs` (no Angular Material in the shell, SPEC-03-AC-4).
- Documentation pointer package (owner-approved 2026-12-02, baseline v0.2.1): `AGENTS.md`, `docs/sdd-profile.md`, `docs/harness/*`, `docs/README.md`, `docs/kickoff.md`, `.claude/agents/*`, `.claude/skills/*`, `specs/*` annotations and `docs/adr/*`.
- Not touched: `contracts/**`, `services/**`, generated client, `package.json`.

## Steps

- S1 Layout route, guard move, title strategy, shell frame. Covers AC-1, 2, 4, 5..10, 24, 25. Evidence: unit; typecheck, lint, build.
- S2 Session landing migration. Covers AC-38, 39, 40, 41, 44. Evidence: unit; `build:mock`.
- S3 Header identity, Sign out and session states. Covers AC-11..15, 20, 21. Evidence: unit.
- S4 Mock pill and sign-in mode text (scripts updated: `browser-live-auth.mjs:29`, `browser-mock-a11y.mjs:159`, `browser-mock-smoke.mjs:21,73,79,106,107`, `README.md:3`). Covers AC-16..19, 42, 45, 47, 48, 49. Evidence: unit in both modes.
- S5 Narrow-viewport advisory. Covers AC-30..33, 43. Evidence: unit.
- S6 Focus management, skip link, scroll padding. Covers AC-26..29, 36. Evidence: browser-mock (S7).
- S7 Browser acceptance (mock): viewports 1920x1080, 1440x900, 1280x800, 1024x768, 890x626, 768x1024, 390x844 and 200% zoom; axe WCAG 2.2 AA; 320 px sign-in guard stays green. Evidence: browser-mock (zoom emulated).
- S8 Live acceptance with the local demo API on port 8080 (owner allowed local start; never `docker compose down -v`, never remove `hrm-pgdata`). Covers AC-3, 17, 22, 23, 48. Evidence: browser-live; if it cannot run, mark partial and owed.
- S9 Docs and manual review: `AGENTS.md`, `README.md`, `INSIGHTS.md`, `ac-map.md`; AC-37 manual contrast review.

## Checks (from `docs/sdd-profile.md`)

`npm --prefix apps/web ci`, `run typecheck`, `run lint`, `test -- --watch=false`, `run build`, `run build:mock`; with `start:mock` on 4200: `test:browser-mock`, `test:browser-mock-a11y`; with `start` on 4201: `test:browser-mock-errors`; with the demo API on 8080: `test:browser-live`. Contract, core-api and database checks are not run (no change).

## Review routing

plan-verifier after S9; architecture-reviewer (layout route, guard move, title strategy, shared pill placement); security-reviewer (display-only guard, identity hidden in non-authenticated states, untrusted text as text, one non-personal localStorage boolean); host /code-review on the diff; pr-self-review before any PR.

## Owed checks

| AC | Missing mode | Reason |
| --- | --- | --- |
| SPEC-03-AC-37 | manual | Human contrast review of the pill and advisory |
| SPEC-03-AC-3, 17, 22, 23, 48 | browser-live | Only if the demo API cannot run; CR-001 stays Approved until verified |
| SPEC-03-AC-15 (zoom part) | emulated 200% zoom | Headless Chromium emulation, labelled as such |

## Notion impact

Status update after merge; CR-001 outcome recorded there.
