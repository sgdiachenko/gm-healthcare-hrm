# Independent verification: Authentication and sign-in

Plan: `docs/plans/2026-11-30-authentication-sign-in.md` · Evidence: `docs/plans/2026-11-30-authentication-sign-in.evidence.md` · Round: 2/2 · Verdict: **partial**.

The verdicts below cover this slice only. `api-live` entries for the pre-existing auth probe and backend suite are inherited foundation evidence, not a new backend run in this slice. Check numbers refer to the evidence file.

## Approved baseline and plan steps

| Row | Verdict | Mode and anchor | Owed check or scope |
| --- | --- | --- | --- |
| FR-002 | partial | `browser-live`, #11; `app.routes.ts:14–19` | Authorized department selection belongs to the manual workflow. |
| FR-007 | partial | `browser-live` #11, `browser-mock` #9–10, `unit` #8 | Directory/calendar/candidate/dashboard resilient states and production API behavior belong to later slices. |
| BR-001 | partial | `api-live` inherited auth probe; `browser-live` #11 | Production department-scoped read/write checks remain owed under AC-018. |
| BR-008 | partial | `api-live` inherited auth probe; `browser-live` #11 | Explicit assignment confirmation and server authorization remain owed in the manual workflow. |
| AC-001 | partial | `browser-live` #11; `session-landing.html:7` | Department selector and scoped directory need UI and `api-live` checks. |
| AC-018 | partial | `unit` #8, `browser-live` #11, inherited `api-live` auth probe | Future production scheduling read/write authorization needs `api-live` checks. |
| AC-022 | partial | `browser-mock` #9, `browser-live` #11; `sign-in.html:23` | Mode disclosure throughout later workflows remains owed. |
| OPT-AC-07 | partial | `contract` #2, `browser-live` #11, inherited `api-live` auth | Remaining operations, full workflow, measured solve duration and coverage delta remain owed. |
| S1 | met | `static` #3–7; `package.json:32–46`, `docs/adr/0006-frontend-auth-session.md:10–21` | ADR-0006 remains Proposed pending owner acceptance, as planned. |
| S2 | partial | `unit` #8, `browser-mock` #9–10, `browser-live` #11; `auth-session.ts:19–118` | SPEC-02-AC-22/24 remain untested in browser-live for a principal switch or future protected production read. The current auth-route behavior is tested. |
| S3 | unmet | `browser-mock` #9–10, `manual` #13; `sign-in.html:1–26` | Narrow landing and partial keyboard/contrast checks now pass. Actual 200% browser zoom, complete focus order/visible-focus and WCAG AA audit remain unrecorded done conditions. |
| S4 | unmet | `contract` #2, `unit` #8, `browser-live` #11, `manual` #13; `2026-11-30-authentication-sign-in.reports.md` | Independent reviews are recorded and F1 is closed. Final self-review is pending; `mvn verify` was skipped. |

## SPEC-02 technical criteria

| Row | Verdict | Mode and anchor | Owed check or limit |
| --- | --- | --- | --- |
| SPEC-02-AC-1 | met | `browser-mock` #9; `sign-in.html:23` | — |
| SPEC-02-AC-2 | met | `browser-mock` #9; `sign-in.html:23` | — |
| SPEC-02-AC-3 | met | `browser-live` #11; `sign-in.html:12`; `auth-session.ts:67` | Existing `username` form parameter retained. |
| SPEC-02-AC-4 | met | `unit` #8; `app.spec.ts:19–67` | — |
| SPEC-02-AC-5 | met | `browser-mock` #9; `sign-in.html:13` | — |
| SPEC-02-AC-6 | met | `browser-mock` #9; `sign-in.html:12–13` | — |
| SPEC-02-AC-7 | met | `browser-mock` #9; `browser-mock-smoke.mjs:51–57` | Enter tested; submit button exercised elsewhere in #9/#11. |
| SPEC-02-AC-8 | met | `unit` #8; `app.spec.ts:76–103`; `browser-mock` #10 | Pending duplicate submit calls login once. |
| SPEC-02-AC-9 | met | `browser-mock` #10; `sign-in.html:20` | — |
| SPEC-02-AC-10 | met | `static` #6 and `manual` #13; `sign-in.html:2–7` | Independent DOM/CSS layers are visible in source and captures. |
| SPEC-02-AC-11 | met | `static` #6 and `manual` #13; `sign-in.html:3–5`; `index.html` | Owner-supplied assets are present in `apps/web/public/brand/`. |
| SPEC-02-AC-12 | met | `browser-mock` #9, `manual` #13; `browser-mock-smoke.mjs:67–70` | Mobile and narrow authenticated landing guidance are asserted. |
| SPEC-02-AC-13 | partial | `browser-mock` #10, `manual` #13 | 320 px reflow passed; actual 200% browser zoom was not audited. |
| SPEC-02-AC-14 | met | `browser-live` #11; `app.routes.ts:14–19`, `auth-session.ts:41–48` | — |
| SPEC-02-AC-15 | met | `browser-live` #11; `session-landing.html:7–9` | — |
| SPEC-02-AC-16 | met | `browser-live` #11; `auth-session.ts:43–48`, `app.routes.ts:18` | Signed-out direct protected navigation was tested. |
| SPEC-02-AC-17 | met | `browser-live` #11; `browser-live-auth.mjs:55–57` | Response ordering asserted. |
| SPEC-02-AC-18 | met | `browser-live` #11; `browser-live-auth.mjs:70–78` | Server session returns 401 after confirmed logout. |
| SPEC-02-AC-19 | met | `browser-live` #11; `browser-live-auth.mjs:72–74` | — |
| SPEC-02-AC-20 | met | `browser-live` #11; `browser-live-auth.mjs:37–46`; `auth-session.ts:65–117` | Browser URL, Web Storage and console were inspected for the test credential; debug output now logs field names only. Server-side logs were not in this frontend slice. |
| SPEC-02-AC-21 | met | `browser-live` #11; `app.routes.ts:14–19`, `session-landing.html:9` | Server authorization remains authoritative per SPEC-02 scope. |
| SPEC-02-AC-22 | partial | `static` #6; `auth-session.ts:54–61` | Browser-live principal switch without logout was not recorded. |
| SPEC-02-AC-23 | met | `browser-live` #11; `browser-live-auth.mjs:27–34` | Disabled user gets generic failure. |
| SPEC-02-AC-24 | partial | `unit` #8; `auth-boundary-interceptor.spec.ts:17–25` | Browser-live authenticated production API read is not available until later routes exist. |
| SPEC-02-AC-25 | met | `unit` #8; `auth-boundary-interceptor.spec.ts:27–36` | — |
| SPEC-02-AC-26 | met | `browser-live` #11; `browser-live-auth.mjs:35–72` | Login and logout use explicit retry after real API CSRF failure. |
| SPEC-02-AC-27 | met | `browser-mock` #10; `browser-mock-errors.mjs:24–27,78–98` | Controlled 503 faults on CSRF bootstrap, session read and login each show a manual retry and no false success. These representative 503 outcomes cover the specified fault classes' common UI path; distinct network/500 variants were not separately asserted. |
| SPEC-02-AC-28 | met | `browser-live` #11; `browser-live-auth.mjs:34–36`; `auth-session.ts:64–68` | Initial CSRF 204 is asserted before the first login POST. |
| SPEC-02-AC-29 | met | `browser-live` #11; `browser-live-auth.mjs:58–61,74` | — |
| SPEC-02-AC-30 | met | `browser-mock` #9; `session-landing.html:14` | — |
| SPEC-02-AC-31 | met | `browser-live` #11; `sign-in.html:23` | — |
| SPEC-02-AC-32 | partial | `browser-mock` #9; `browser-mock-smoke.mjs:39–45`; `sign-in.html:12–20` | Username→Password→Reveal→Password Tab/Shift+Tab path passes; full control order and visible-focus audit remain owed. |
| SPEC-02-AC-33 | met | `browser-mock` #9–10, `browser-live` #11; `browser-mock-errors.mjs:52–56`; `browser-live-auth.mjs:29–34` | Validation and server feedback are announced and retain password-field keyboard focus. |
| SPEC-02-AC-34 | partial | `manual` #13; `sign-in.css:4` | Sampled text/control pair measurements in evidence are 4.66–15.83:1 and 3.39:1; full WCAG 2.2 AA contrast audit remains owed. |
| SPEC-02-AC-35 | met | `browser-mock` #9; `sign-in.html:3–6,12–20` | — |
| SPEC-02-AC-36 | met | `browser-mock` #9; `browser-mock-smoke.mjs:68–73` | — |
| SPEC-02-AC-37 | met | `unit` #8; `app.spec.ts:76–119`; `sign-in.ts:22,49` | Password clears on successful login and component destroy. |
| SPEC-02-AC-38 | met | `browser-live` #11; `browser-live-auth.mjs:88–98` | Aborted live logout left server session active and UI hidden until explicit retry. |

## Reconciliation and unread scope

- `docs/plans/2026-11-30-authentication-sign-in.evidence.md` now records checks closing SPEC-02-AC-8/12/20/27/28/33/37. Its partial verdicts for AC-13/22/24/32/34 match this report. AC-27 covers representative 503 responses; network and 500 variants were not individually exercised.
- `docs/plans/2026-11-30-authentication-sign-in.evidence.md` calls SPEC-02-AC-10/11 `met` using manual visual review; the asset provenance from the supplied Downloads files could not be independently inspected in this review. The checked-in assets and app captures were inspected by path/source, so this is a provenance limitation, not a discrepancy with their apparent use.
- `apps/web/AGENTS.md`, `apps/web/INSIGHTS.md` and `docs/plans/assets/auth-login/` are outside the plan's explicit owned-path list. They are relevant module guidance/lesson and visual evidence; the plan should acknowledge them as deviations. `specs/README.md` was pre-existing local work and was not attributed to this implementation.
- `docs/plans/2026-11-30-authentication-sign-in.evidence.md` records no new `mvn verify` or response validator run; local Java/Maven were unavailable. Inherited foundation `api-live` evidence does not close future production authorization or department-scope claims.
- The supplied Login v0.6 HTML in Downloads, Notion Product Design & UX page and actual screenshots were not visually opened by this verifier. Their inspection is represented by the main session's #13/manual evidence and provenance narrative only. No Figma, Notion or external source was independently read in this verification round.
