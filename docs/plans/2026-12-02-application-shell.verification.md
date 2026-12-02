# Verification: Authenticated application shell (UI-SHELL-01)

Plan: `docs/plans/2026-12-02-application-shell.md` · Evidence: `docs/plans/2026-12-02-application-shell.evidence.md` · Spec: SPEC-03 (48 active ACs, AC-46 retired) · Baseline: `docs/product/v0.2.1/`, `docs/product/v0.2/` · ADR-0007, CR-001.
No commands were run by this verifier; recorded results in the evidence file are taken as given (typecheck, lint, 54 unit tests, builds, browser-mock, browser-mock-errors, browser-live all reported passed). Where a script was read, the assertion is cited by line.

## Verdict

PARTIAL. 27 met, 17 partial, 1 not met (AC-36 order), 3 not verified (AC-18, AC-27, AC-37 manual owed). Counts as of the verifier run, before the owner follow-up listed in the evidence file (a corrected recount paragraph under the AC table is authoritative; the verdict line was miscounted by the verifier and was corrected here). CR-001 stays Approved until AC-3, 17, 22, 23, 48 are accepted as proven (see rows).

Mode rank used: static < unit < contract < api-live < browser-mock < browser-live < manual. Browser-mock proves presentation only.

Paths: `S` = `apps/web/src/app/shell/`, `M` = `apps/web/src/app/shared/mode/`, `A` = `apps/web/src/app/features/auth/`, `scripts` = `apps/web/scripts/`.

## SPEC-03 AC matrix

| AC | Verdict | Mode reached (spec asks) | Code | Test / assertion | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | met | unit (unit) | `app.routes.ts:24-37` | `app.routes.spec.ts:9-24` | Layout route with Shell, sign-in outside. |
| 2 | met | unit (unit) | `app.routes.ts:29-30` | `app.routes.spec.ts:11-16` | Guard on parent via canActivate and canActivateChild (F1); children assert no `canActivate`. "Display only" is code comment only (`app.routes.ts:8`). |
| 3 | partial | browser-live (browser-live) | `app.routes.ts:9-14` | `scripts/browser-live-auth.mjs:27-29,81-82` | Script asserts only the Sign in heading after `/home` without session. It does not assert header, identity or content are absent, and covers only the load-time 401, not a 401 after navigation. Evidence claim "shell absent after 401" is not asserted. Owed: explicit `header` count 0 assertion. |
| 4 | partial | static (unit) | `eslint.config.mjs:11-15` | lint passed; `package.json` not in changed list | Lint rule forbids `@angular/material` in `shell/` and `shared/mode/` only; no unit test. Mode is below the spec's unit mode. |
| 5 | met | browser-mock+unit (browser-mock) | `shell.html:2,14-19`, `shell.css:15` | `shell.spec.ts:40-50`; `scripts/browser-mock-smoke.mjs:79-80,92` | One header, one main, empty sidebar, width 0. Presentation only. |
| 6 | met | browser-mock+unit | `shell.html:15` | `shell.spec.ts:46`; `scripts/browser-mock-smoke.mjs:81` | No `nav`. |
| 7 | met | browser-mock | `shell.css:4` | `scripts/browser-mock-smoke.mjs:87-88,110-113` | 52 px and sticky at 1440; height 52 at 1440, 1280, 1024, 890, 768, 640, 390. Sticky is asserted only at 1440. |
| 8 | partial | unit (browser-mock) | `shell.html:3`, `shell.css:4` (`padding: 0 16px`) | `shell.spec.ts:52-57`; smoke `:90` | Name and href asserted. 16 px padding and "no fixed-width left zone" are in CSS only, not measured. |
| 9 | partial | static+browser-mock (browser-mock) | `shell.css:19` (`.word` hidden below 480 px) | smoke `:118` (fit at 390) | No assertion that the wordmark shows at >=480 and is hidden below; `aria-label` unchanged is covered by AC-8 test. |
| 10 | partial | static (browser-mock) | `shell.css:4,6` (gap 14, `padding-left: 14`, `border-left: 1px`) | none | No script measures separator or the 14 px gaps. Code matches the spec by reading only. |
| 11 | met | unit | `shell.ts:31-36`, `shell.html:7-8` | `shell.spec.ts:69-76` | Name, role label, no "department". Role shown as label ("Staffing manager"). |
| 12 | met | unit | `shell.ts:31-33,39`, `shell.html:7-12` | `shell.spec.ts:82-86,115-127` | `checking`, `error`, `signout-unconfirmed` hide identity and Sign out; pending sign-out shows disabled "Signing out…" without identity (N2). |
| 13 | met | unit | `shell.html:9` | `shell.spec.ts:78-80` | One direct button, no menu. |
| 14 | met | unit | `shell.html:8` (interpolation) | `shell.spec.ts:69-73` | `<img onerror>` name stays text. |
| 15 | partial | browser-mock, zoom emulated (browser-mock) | `shell.css:10-11,18-23` | smoke `:110-113` (overflow 0 at 640 real viewport); `scripts/browser-mock-a11y.mjs:202-227` (zoom emulation, landing scrollWidth) | Zoom emulated, labelled owed. No test uses a long display name; truncation and full accessible name are asserted by no script or unit test (`.who` aria-label is only checked with the short name). |
| 16 | met | unit (unit) | `M/mock-pill.ts:9-27` | `M/mock-pill.spec.ts:22-48`; `shell.spec.ts:129-137` | Label, `role=status`, `tabindex=0`, `aria-label`, tooltip on focus and hover. `white-space: nowrap` is CSS-only (single line checked indirectly by smoke 640/390 fit). Tooltip wording N3 open for the owner. |
| 17 | met | browser-live+unit (browser-live) | `M/mock-pill.ts:12,30` | `scripts/browser-live-auth.mjs:29,60`; `shell.spec.ts:129-133`; `A/sign-in-mode.spec.ts:29-34` | Absence regex counts 0 on sign-in and shell in Live. |
| 18 | not verified | none (unit) | no runtime control exists in changed files | no test | Evidence lists AC-18 under unit but no spec asserts it; absence is by inspection only. |
| 19 | partial | unit+browser-mock (browser-mock) | `A/sign-in.html:35` | `A/sign-in-mode.spec.ts:21-27`; smoke `:23-24` | Sentence present, "Mock demo mode" and "Live API mode" absent in the right modes. The sentence is in the bottom `demo-note`, not "beside the pill" (evidence F9 acknowledges). Deviation from AC-19 and AC-47 wording; no approved change. |
| 20 | met | unit | `shell.ts:56-58` | `shell.spec.ts:88-95` | `logout` called once. Evidence file says "AC-20 stays uncovered by design" and omits AC-20 from its unit list; both are stale. |
| 21 | met | unit | `shell.html:9` | `shell.spec.ts:106-113` | Test is labelled SPEC-03-AC-22 in its title; ID mislabelled (AC-21 content). |
| 22 | partial | browser-live (browser-live) | `shell.ts:56-58` | `scripts/browser-live-auth.mjs:76-79`; `shell.spec.ts:88-95` | Live asserts sign-in heading and CSRF refresh after 204. "Principal-scoped queries cleared" is not asserted in the live script (covered earlier by SPEC-02 unit tests, not re-read here). |
| 23 | met | browser-live+unit | `shell.html:7-12`, `A/session-landing.html:4` | `scripts/browser-live-auth.mjs:73-76,99-100`; `shell.spec.ts:82-86`; `A/session-landing.spec.ts:33-42` | Heading, retry, identity count 0 in live; hidden Sign out by unit. |
| 24 | met | unit | `S/app-title-strategy.ts:14-18` | `S/app-title-strategy.spec.ts:16-45` | Also `app.config.ts` registers it. |
| 25 | met | unit | `S/app-title-strategy.ts:12`, `shell.html:4` | `app-title-strategy.spec.ts:29-34`; `shell.spec.ts:59-67` | Empty signal, no `h1`. |
| 26 | partial | browser-mock (browser-mock) | `shell.ts:41-69` | smoke `:82` | Only the post-sign-in navigation is asserted, with a titled route. The no-title fallback to the first heading and later navigations have no test. |
| 27 | not verified | none (browser-mock) | `shell.ts:62-63` | none | No script or unit test focuses an element and checks it is kept on initial render. |
| 28 | partial | unit (browser-mock) | `shell.html:1`, `shell.ts:51-54` | `shell.spec.ts:47-49` | First anchor and `href=#main` asserted. Activation moving focus to `main` is asserted nowhere; `focusAudit` (`scripts/browser-mock-a11y.mjs:44-95`) compares only DOM order and does not name the skip link. |
| 29 | met | browser-mock | `apps/web/src/styles.css:5` (`html{scroll-padding-top:52px}`) | smoke `:85,89` | Value is set globally in `styles.css`, not in the shell, and `styles.css` is outside the plan's owned paths (see unplanned). |
| 30 | met | browser-mock+unit | `S/viewport-advisory.ts:13-20` | smoke `:117-120`; `viewport-advisory.spec.ts:22-30` | Region with label, no `role=alert`. |
| 31 | partial | browser-mock (browser-mock) | `shell.html:13-19` | smoke `:121-124`; a11y landing focus audit at 768/390 | Sign out works at 390 and no trap is implied by the Tab walk, but nothing asserts header and content usable with the advisory visible beyond that. Order issue: see AC-36. |
| 32 | met | unit (unit) | `viewport-advisory.ts:3,41-44` | `viewport-advisory.spec.ts:37-46`; smoke `:123` | One boolean, one key. "Other profile" is inherent to `localStorage`. |
| 33 | met | unit | `viewport-advisory.ts:4,35-36` | `viewport-advisory.spec.ts:32-35` | `matchMedia` is stubbed; no real-width assertion. |
| 34 | partial | browser-mock (browser-mock) | `shell.css` | smoke `:110-118`; `a11y.mjs:170` | Header fit swept 1440, 1280, 1024, 890, 768, 640, 390 at height 800 or 844. 1920x1080 and 890x626 (and the exact 1280x800, 1024x768 pairs) not captured; no visual screenshot review (evidence "Not done"). |
| 35 | partial | browser-mock (browser-mock) | n/a | `scripts/browser-mock-a11y.mjs:170-198,219` | Axe WCAG 2.2 AA runs on the authenticated landing at 1440, 1024, 1023, 768, 390 and on zoomed sign-in (21 scans). The error and unconfirmed-sign-out shell states are not scanned in any axe run; 1920, 1280, 890x626 missing. |
| 36 | not met | browser-mock (browser-mock) | `shell.html:6-12,17` | `a11y.mjs:76-79` (order = DOM order) | DOM order is skip link, logo, mock pill (tabindex 0), Sign out, then the advisory Dismiss (inside `main`). AC-36 requires skip link, logo, advisory dismiss, Sign out. The pill stop is also not listed. The audit compares only to DOM order, so it cannot catch the mismatch. Visible focus indicator at 3:1 is asserted (`a11y.mjs:89-93`). |
| 37 | not verified | manual (manual) | pill `M/mock-pill.ts:24`, advisory `viewport-advisory.ts:22-24` | none | Owed human contrast review; axe has run on the authenticated landing at five widths only. Not recorded as done. |
| 38 | met | unit+browser-mock | `A/session-landing.html:1-9` | `A/session-landing.spec.ts:20-25`; smoke `:79-80` | No header, main, mode text, brand or guidance in the landing; one `main` and one `header` in the page. |
| 39 | met | unit | `A/session-landing.html:3-6` | `A/session-landing.spec.ts:20-22,27-42` | No `h1`; `h2` texts kept. |
| 40 | met | unit | `A/session-landing.html:4,6,7` | `A/session-landing.spec.ts:27-51` | "Role: STAFFING_MANAGER", `role="alert"`, no Sign out button. Browser-mock does not assert the access-denied alert. |
| 41 | partial | unit (unit) | `A/session-landing.html:7` | `A/session-landing.spec.ts:44-51` | Asserts status stays `authenticated` and alert shown. The shell header and identity are not rendered in that test. |
| 42 | partial | browser-mock (browser-mock) | `A/sign-in.html`, `sign-in.css` | smoke `:155-165`; `a11y.mjs:170-181` | Overflow checked at 1440, 1024, 1023, 768, 767, 390. 1280x800 and 890x626 absent. `sign-in.css` 7.06 kB exceeds the 6 kB budget (warning). |
| 43 | met | unit | `viewport-advisory.ts:6-8,43` | `viewport-advisory.spec.ts:48-61` | Read and write throws handled. |
| 44 | partial | unit (browser-mock) | `shell.ts:65` | `A/session-landing.spec.ts:27-31` | Landing has an `h2`. The fallback with a title-less route is not tested in any mode; the app has no title-less route. |
| 45 | met | browser-mock | `M/mock-pill.ts:24`, `shell.css:21-23` | smoke `:99-118` | Fit checked at 640 and 390 with pill clear of identity and Sign out, header 52 px, no overflow. |
| 47 | partial | browser-mock+unit (browser-mock) | `A/sign-in.html:13,15`, `sign-in.css:8,13` | smoke `:21-22,129,156`; `sign-in-mode.spec.ts:23` | Pill visible with label "Mock data". Position above the form heading (two-column) and top row (stacked) is not measured, and the sentence is not beside the pill (see AC-19). Accessible name and tooltip identity at each width are not asserted on sign-in. |
| 48 | met | browser-live+unit | `M/mock-pill.ts:12` | `scripts/browser-live-auth.mjs:29,60`; `shell.spec.ts:129-133` | Regex covers "Mock data", "Mock demo mode", "Live API mode", "API mode". |
| 49 | met | browser-mock+unit | `M/mock-pill.ts:16` | smoke `:93-98`; `M/mock-pill.spec.ts:31-41` | Escape dismisses, focus stays; name stays. |

Count: met 26 (1, 2, 5, 6, 7, 11, 12, 13, 14, 16, 17, 20, 21, 23, 24, 25, 29, 30, 32, 33, 38, 39, 40, 43, 45, 48, 49 = 27 rows listed; AC-40 is met in unit only). Recount from the table: met = 1, 2, 5, 6, 7, 11, 12, 13, 14, 16, 17, 20, 21, 23, 24, 25, 29, 30, 32, 33, 38, 39, 40, 43, 45, 48, 49 (27); partial = 3, 4, 8, 9, 10, 15, 19, 22, 26, 28, 31, 34, 35, 41, 42, 44, 47 (17); not met = 36 (1); not verified = 18, 27, 37 (3). Total 48. The verdict line above is superseded by this count (27 / 17 / 1 / 3).

## Plan steps

| Step | Verdict | Reason |
| --- | --- | --- |
| S1 | partial | AC-1, 2, 4, 24, 25 met; AC-5, 6, 7 met; AC-8, 9, 10 partial (CSS not measured). Typecheck, lint, build recorded. |
| S2 | met | AC-38, 39, 40, 41, 44: unit and `build:mock` recorded; AC-41 and 44 partial as rows. Done condition (landing in shell `main`) met. |
| S3 | partial | AC-11..15, 20, 21 met except AC-15 (zoom emulated, no long-name test). |
| S4 | partial | AC-16..19, 42, 45, 47..49: scripts updated at the listed lines (`browser-live-auth.mjs:29`, `browser-mock-smoke.mjs:21,24,157`); AC-18 not verified, AC-19/47 sentence placement, AC-42 matrix gaps. |
| S5 | partial | AC-30, 32, 33, 43 met; AC-31 partial. |
| S6 | unmet | Done condition is browser-mock evidence for AC-26..29, 36: AC-27 untested, AC-26 and 28 partial, AC-36 not met. |
| S7 | partial | Matrix not complete (1920x1080, 890x626 landing, error/unconfirmed axe states); zoom emulated. 320 px sign-in guard green per evidence (`browser-mock-errors.mjs:11,75`). |
| S8 | partial | `test:browser-live` passed against a rebuilt demo stack; AC-3 and AC-22 assertions thin (see rows). |
| S9 | partial | `AGENTS.md`, `README.md:3`, `INSIGHTS.md`, `ac-map.md:28` updated; AC-37 manual review not done. |

## Unplanned changes (outside the plan's owned paths)

- `apps/web/src/app/shared/api/auth-session.ts`: modified (reads mode from `API_MODE`, line 26 and 65), yet the plan lists it under "Not touched". Cause is review fix F2; the plan was not updated.
- `apps/web/src/styles.css` (global `scroll-padding-top`, AC-29) and `apps/web/eslint.config.mjs` (AC-4 rule): not in the owned-path list; `apps/web/src/app/app.html` is listed but not changed.
- Harness and repository docs changed with no plan entry: `.claude/agents/{doc-writer,implementation-planner,plan-verifier,researcher,spec-creator}.md`, `.claude/skills/hrm-delivery/templates/plan.md`, `.claude/skills/pr-self-review/{SKILL.md,severity.md}`, root `AGENTS.md`, `docs/README.md`, `docs/adr/README.md`, `docs/harness/delivery.md`, `docs/harness/reviewers/domain-transaction.md`, `docs/kickoff.md`, `docs/sdd-profile.md`, `specs/2026-11-28-data-model.md`, `specs/2026-11-30-authentication-sign-in.md` (annotation, part of CR-001), `specs/README.md`, `docs/product/change-requests.md` (CR-001). I did not read their diffs; the harness files and `specs/2026-11-28-data-model.md` have no link to UI-SHELL-01.
- `apps/web/scripts/browser-mock-errors.mjs` is unchanged; the plan lists `browser-*.mjs` as owned and the spec asked for a re-grep. It passes per evidence.

## Missing or skipped recorded checks

- `npm --prefix apps/web ci` is not in the evidence table (plan Checks list it).
- AC-37 manual contrast review not done (owed).
- 1920x1080 and 890x626 landing captures and any visual screenshot review not done.
- Axe on the error and unconfirmed-sign-out states not run.
- `build` warning: `sign-in.css` 7.06 kB over the 6 kB component budget (recorded, not resolved).
- Two runs (smoke, a11y) failed once before passing on rerun; recorded as a race, no re-evidence of the cause beyond the evidence note.

## Evidence versus code discrepancies

- Evidence unit list omits AC-20 and the "Owed" line says "AC-20 stays uncovered by design", but `shell.spec.ts:88-95` asserts AC-20.
- Evidence lists AC-18 as unit; no test asserts it.
- Evidence lists AC-3 and AC-22 as covered by live ("shell absent after 401", "principal-scoped queries cleared"); the script asserts neither (`scripts/browser-live-auth.mjs:27-29,76-79`).
- Evidence lists AC-26..31, 34..36 as browser-mock; AC-27 has no assertion, AC-28 activation and AC-36 order are not asserted, and AC-36 contradicts the code order.
- Test titles in `shell.spec.ts:97,106,115` cite AC-21, AC-22 with swapped content (AC-21 is pending state, AC-22/23 are live outcomes).
- Evidence F8 note: the focusable pill has `role="status"` (as AC-16); axe passed.

## Stale docs

- `apps/web/INSIGHTS.md:54` session note says reviews and the verification report are still owed; reviews are done and this report supersedes it.
- `docs/plans/ac-map.md:28` lists UI-SHELL-01 as partial with contract and api-live evidence terms that this slice did not run; it names only AC-37 as owed and omits the gaps above (AC-27, 36, 18).
- `scripts/browser-mock-a11y.mjs:1,169,202` comments cite SPEC-02 ACs only.
- The plan lists `app.html` and "Not touched: auth-session.ts"; both statements are out of date.

## Review outcomes carried in

- Architecture-reviewer F1 (`canActivateChild`, asserted at `app.routes.spec.ts:12`), F2 (`auth-session.ts:26,65` uses `API_MODE`), F3 (stale `.portrait-mode` selector removed from `browser-mock-a11y.mjs:160`) are present in the code. F4..F10 are notes.
- Security N2 fixed: `shell.html:10-12` and `shell.spec.ts:115-127`. N3 (tooltip wording, `M/mock-pill.ts:5`) open for the owner; N1, N4 are standing notes.

## Plan versus baseline

No plan ↔ baseline conflict found. AC-19 and AC-47 deviate from the approved SPEC-03 wording (sentence placement); that is an implementation gap, not a plan conflict.

## Artifacts not read

- Diffs of the harness files and docs listed under unplanned changes (content not opened).
- `session-landing.css`, `sign-in.css` (long lines), `sign-in.ts`, `app.config.ts`, `auth-session.ts` beyond the cited lines; `browser-mock-errors.mjs` beyond keyword hits; ADR-0007 beyond cited lines.
- Prototype artifact URL (design input only).

## Open row IDs

Not met: AC-36. Not verified: AC-18, AC-27, AC-37. Partial: AC-3, 4, 8, 9, 10, 15, 19, 22, 26, 28, 31, 34, 35, 41, 42, 44, 47. Steps: S6 unmet; S1, S3, S4, S5, S7, S8, S9 partial.
