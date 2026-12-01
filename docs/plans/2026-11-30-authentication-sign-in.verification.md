# Independent verification: Authentication and sign-in

Plan: `docs/plans/2026-11-30-authentication-sign-in.md` · Evidence: `docs/plans/2026-11-30-authentication-sign-in.evidence.md` · Round: 3/3 (owner-approved beyond the two-round limit) · Verdict: **partial**.

The verdicts below cover this slice only. `api-live` entries for the existing auth probe and backend suite are inherited foundation evidence, not a new backend run in this slice. Check numbers (#1–#13, A1–A5) refer to the evidence file. The round 3 diff is the uncommitted working tree over `63a2be2`. Hosted CI run 46661488995 passed on `63a2be2` and therefore does not cover that diff.

## Approved baseline and plan steps

| Row | Verdict | Mode and anchor | Owed check or scope |
| --- | --- | --- | --- |
| FR-002 | partial | `browser-live`, #11; `app.routes.ts:14–19` | Authorized department selection belongs to the manual workflow. Unchanged since round 2. |
| FR-007 | partial | `browser-live` #11 and A3, `browser-mock` #9–10 and A1, `unit` #8 and A2 | Directory, calendar, candidate and dashboard resilient states, plus production API behavior, belong to later slices. |
| BR-001 | partial | inherited `api-live` auth probe; `browser-live` #11 | Production department-scoped read/write checks remain owed under AC-018. |
| BR-008 | partial | inherited `api-live` auth probe; `browser-live` #11 | Explicit assignment confirmation and server authorization remain owed in the manual workflow. |
| AC-001 | partial | `browser-live` #11; `session-landing.html:7–8` | The department selector and scoped directory need UI and `api-live` checks. |
| AC-018 | partial | `unit` #8 and A2, `browser-live` #11 and A3, inherited `api-live` auth probe | Future production scheduling read/write authorization needs `api-live` checks (`ac-map.md:24`). |
| AC-022 | partial | `browser-mock` #9 and A1, `browser-live` #11; `sign-in.html:34`, `session-landing.html:2,13` | Mode disclosure in later workflows remains owed. |
| OPT-AC-07 | partial | `contract` #2, `browser-live` #11 and A3, inherited `api-live` auth | Remaining operations, the full workflow, measured solve duration and coverage delta remain owed. |
| S1 | met | `static` #3–7 and A4; `apps/web/package.json:28–58`; `docs/adr/0006-frontend-auth-session.md:10–18` | ADR-0006 is still Proposed pending owner acceptance, as planned. The round 3 `@axe-core/playwright` 4.14.1 pin appears in `package.json:46` and A1 but is missing from the `docs/sdd-profile.md:30–41` stack list (see discrepancies). |
| S2 | met | `unit` #8 and A2, `browser-mock` #9–10, `browser-live` #11 and A3; `auth-session.ts:47–163` | All S2 done conditions now have recorded evidence. A 401 on the live `/auth/session` re-read clears state and routes to sign-in (`browser-live-auth.mjs:127–132`), and AC-22 is closed. The 403 `ACCESS_DENIED` UI has `unit` evidence only (#8), because no production route in this slice returns it. SPEC-02-AC-24 stays partial as a separate row. |
| S3 | unmet | `browser-mock` #9–10 and A1, `manual` #13; `browser-mock-a11y.mjs:165–222` | Focus order, visible focus, WCAG contrast and 200% zoom (emulated) are now recorded. The plan's "usable controls at 1023 width" check is not recorded. Checks ran at 1024 (A1), 890×626 (#13), 768, 390 and 320. None of them hits the `sign-in.css:25` range (801–1023 px wide, at least 681 px high), for example 1023×768. Owed: a browser-mock usable-controls and overflow check at 1023×768. |
| S4 | unmet | `contract` #2, `unit` A2, `browser-live` A3, `browser-mock` A1/A4, `manual` #13; `2026-11-30-authentication-sign-in.reports.md` | The final `pr-self-review` has not been re-stamped for the round 3 tree. `reports.md` records no independent architecture or security review of the round 3 `auth-session.ts` change (tab-activation revalidation and the new `clearPrincipal` semantics). Hosted CI, including the new `foundation.yml:84` a11y step, has not run on the round 3 diff. |

## SPEC-02 technical criteria

| Row | Verdict | Mode and anchor | Owed check or limit |
| --- | --- | --- | --- |
| SPEC-02-AC-1 | met | `browser-mock` #9; `sign-in.html:34` | — |
| SPEC-02-AC-2 | met | `browser-mock` #9; `sign-in.html:34` | — |
| SPEC-02-AC-3 | met | `browser-live` #11; `sign-in.html:25`; `auth-session.ts:108–110` | The existing `username` form parameter is retained. |
| SPEC-02-AC-4 | met | `unit` #8; `app.spec.ts:19–67` | — |
| SPEC-02-AC-5 | met | `browser-mock` #9; `sign-in.html:26` | — |
| SPEC-02-AC-6 | met | `browser-mock` #9; `sign-in.html:25–26` | — |
| SPEC-02-AC-7 | met | `browser-mock` #9; `browser-mock-smoke.mjs:51–57` | — |
| SPEC-02-AC-8 | met | `unit` #8; `app.spec.ts:76–103`; `browser-mock` #10 | — |
| SPEC-02-AC-9 | met | `browser-mock` #10; `sign-in.html:31` | — |
| SPEC-02-AC-10 | met | `static` #6 and `manual` #13; `sign-in.html:2–11` | — |
| SPEC-02-AC-11 | met | `static` #6 and `manual` #13; `sign-in.html:4,7`; `index.html` | Asset provenance limitation as in round 2 (see unread scope). |
| SPEC-02-AC-12 | met | `browser-mock` #9, `manual` #13; `sign-in.html:15–17`; `session-landing.html:12` | — |
| SPEC-02-AC-13 | met (emulated zoom) | `browser-mock` #10 (320 px) and A1; `browser-mock-a11y.mjs:191–222` | The required verify mode is `browser-mock`. A1 launches Chromium with `--force-device-scale-factor=2` and a 640×400 DIP window and asserts DPR 2 and a CSS viewport of about 640 px (`:199–201`). These are the two layout inputs Chrome's 200% page zoom produces on a 1280×800 window. With those inputs A1 asserts no document or control overflow (`:202–207`), a full Tab/Shift+Tab walk (`:209`), keyboard sign-in with reveal (`:210–215`) and no overflow on the landing (`:216`). The stricter 320 CSS px reflow passes in #10. The browser-UI zoom shortcut was not exercised; the evidence labels this, and headless `browser-mock` cannot drive it. This residual limitation does not change the verdict. The emulation covers only a 1280 px base window. |
| SPEC-02-AC-14 | met | `browser-live` #11; `app.routes.ts:14–19`, `auth-session.ts:47–59` | — |
| SPEC-02-AC-15 | met | `browser-live` #11; `session-landing.html:7–8` | — |
| SPEC-02-AC-16 | met | `browser-live` #11; `auth-session.ts:49–59`, `app.routes.ts:18` | — |
| SPEC-02-AC-17 | met | `browser-live` #11; `browser-live-auth.mjs:59–61` | — |
| SPEC-02-AC-18 | met | `browser-live` #11; `browser-live-auth.mjs:73–79` | — |
| SPEC-02-AC-19 | met | `browser-live` #11; `browser-live-auth.mjs:73–75` | — |
| SPEC-02-AC-20 | met | `browser-live` #11; `browser-live-auth.mjs:37–45` | Server-side logs are outside this frontend slice. |
| SPEC-02-AC-21 | met | `browser-live` #11; `app.routes.ts:14–19`, `session-landing.html:9` | — |
| SPEC-02-AC-22 | met | `browser-live` A3, `unit` A2; `browser-live-auth.mjs:108–126`; `auth-session.ts:76–82`; `auth-session.spec.ts:38–53,84–94` | This meets the required `browser-live` mode. The server principal switch from Mara to Timo through a second tab is real, and so are the cookies and the `/auth/session` read. The test asserts that Timo renders and no Mara text remains. Only the tab-activation trigger is dispatched (`browser-live-auth.mjs:110,124`), because headless Chromium fires no native `focus` or `visibilitychange`. The criterion is about clearing state on a user change, not about what triggers detection. The live app holds no principal-scoped cache besides the session. "Clear before render" therefore rests on the synchronous order at `auth-session.ts:78–79` and the unit assertion at `auth-session.spec.ts:43` (main session says the test is mutation-checked; not independently re-run). The first A3 run failed right after container start and the failure was not diagnosed (see missing checks). |
| SPEC-02-AC-23 | met | `browser-live` #11; `browser-live-auth.mjs:30–34` | — |
| SPEC-02-AC-24 | partial | `unit` #8 (`auth-boundary-interceptor.spec.ts:17–25`); `browser-live` A3 (`browser-live-auth.mjs:127–132`) | A3 now shows in `browser-live` that a 401 on the authenticated `/auth/session` re-read clears principal state and requests sign-in, through `auth-session.ts:97,152–154`. The interceptor path for production protected reads has `unit` evidence only. Owed: a `browser-live` 401 on a production protected read when the manual workflow adds one. |
| SPEC-02-AC-25 | met | `unit` #8; `auth-boundary-interceptor.spec.ts:27–36` | — |
| SPEC-02-AC-26 | met | `browser-live` #11; `browser-live-auth.mjs:46–54,65–72` | — |
| SPEC-02-AC-27 | met | `browser-mock` #10; `browser-mock-errors.mjs:24–27,78–98`; `browser-live` #11 aborted logout | The network and 500 variants were not asserted separately (unchanged since round 2). |
| SPEC-02-AC-28 | met | `browser-live` #11; `browser-live-auth.mjs:35–36` | — |
| SPEC-02-AC-29 | met | `browser-live` #11; `browser-live-auth.mjs:59–64,74–75` | — |
| SPEC-02-AC-30 | met | `browser-mock` #9; `session-landing.html:13` | — |
| SPEC-02-AC-31 | met | `browser-live` #11; `sign-in.html:34` | — |
| SPEC-02-AC-32 | met | `browser-mock` A1; `browser-mock-a11y.mjs:44–90`, `:173,187,209` | Forward Tab order equals the DOM order of all visible focusable controls (`:71–74`), and Shift+Tab reverses it (`:76–83`). Every stop has a programmatic name and `:focus-visible` with an outline of at least 2 px (`:85–86`). This holds on sign-in and the landing at 1440, 1024, 768 and 390 px and at emulated 200% zoom. Error, unconfirmed sign-out and service-unavailable states were not walked; their Retry buttons are outside "the form" defined in AC-32. |
| SPEC-02-AC-34 | met | `browser-mock` A1; `browser-mock-a11y.mjs:35–41,93–107,111–153`; `session-landing.css:1` (F4) | The required verify mode is `manual`. I accept the automated A1 audit for it because `docs/sdd-profile.md:69` says `manual` never substitutes for an automated check that can run. The owner may overrule this judgment. A1 covers 17 axe WCAG 2.2 A/AA scans (default, revealed, validation and landing states at four viewports, plus zoom), worst-pixel text contrast over the brand artwork (5.69:1 minimum per evidence), and non-text borders, reveal icon and button at least 3:1 on sign-in. Credential, CSRF, service-unavailable and unconfirmed sign-out states were not scanned. From `sign-in.css:7`, the error feedback pair `#92252d` on `#fceeee` computes to about 7.4:1 (verifier static arithmetic). The landing page's non-text indicators were not measured by `indicatorContrast`. |
| SPEC-02-AC-35 | met | `browser-mock` #9; `sign-in.html:4,7,25–26` | — |
| SPEC-02-AC-36 | met | `browser-mock` #9; `browser-mock-smoke.mjs:68–73` | — |
| SPEC-02-AC-37 | met | `unit` #8; `app.spec.ts:76–119` | — |
| SPEC-02-AC-38 | met | `browser-live` #11; `browser-live-auth.mjs:91–103` | — |

## Unplanned changes

- The round 3 diff (`auth-session.ts`, `auth-session.spec.ts`, `browser-mock-a11y.mjs`, `browser-live-auth.mjs`, `session-landing.css`, `package*.json`, `foundation.yml`, ADR-0006, `docs/sdd-profile.md`, `apps/web/INSIGHTS.md`, evidence file) stays inside the plan's owned paths (plan lines 27–32).
- Correction to round 2: `apps/web/AGENTS.md`, `apps/web/INSIGHTS.md` and `docs/plans/assets/auth-login/**` are owned by the plan (lines 31–32), so they are not deviations.
- Earlier commits in this slice changed `README.md` and `docs/assets/sign-in-live.png`, and added `docs/assets/sign-in-mobile-live.png` (evidence lines 101, 124, 132). These files are outside the plan's owned paths.

## Recorded checks missing, skipped or not yet covering the diff

- Hosted CI run 46661488995 covers `63a2be2` only. The round 3 working tree has not run in hosted CI: new a11y CI step (`foundation.yml:84`), new `@axe-core/playwright` lockfile entry and new unit spec.
- A3: the first `browser-live` run directly after container start failed, and the evidence records no cause. Three later runs passed.
- `browser-live` (`test:browser-live`) is not in CI; A3 is local only.
- `npm --prefix contracts run check` was not re-run in round 3. There was no contract change, and it passed in hosted CI on `63a2be2`.
- `mvn verify` was skipped locally (no Maven). Hosted CI `core-api` passed on `63a2be2`, and no backend file changed.
- `npm --prefix apps/web ci` was not recorded after the `@axe-core/playwright` addition.
- No 1023 px usable-controls check (S3).
- No independent review of the round 3 `auth-session.ts` change, and no re-stamped `pr-self-review` (S4).
- There is no separate Visual Review entry after the round 3 `session-landing.css` color change (F4). It is a color-only change and A1 covers it with axe.

## Discrepancies between evidence and code

- Evidence line 3 still reads "Verify round: 2/2". Lines 91 and 97 still call SPEC-02-AC-13/22/32/34 partial, which contradicts the updated rows at lines 51, 53, 60 and 62 and section A.
- Evidence line 60 (SPEC-02-AC-32) claims "≥ 3:1 contrast at every stop". `browser-mock-a11y.mjs:87` passes a stop whose `outlineContrast` is `null`, which happens when the backdrop is translucent or an image (`:27–28`). I could not confirm from the recorded output that no stop was `null`. Every focusable control in `sign-in.html` and `session-landing.html` sits on a panel, not on the brand artwork. Focus-indicator contrast is not required by the AC-32 text.
- `docs/adr/0006-frontend-auth-session.md:13` says "All query data is removed at logout". The code empties the session query and removes the others (`auth-session.ts:159–163`). ADR line 15 explains the change, so the ADR is internally inconsistent; it does not conflict with the code's behavior.
- `docs/sdd-profile.md:30–41` does not list the `@axe-core/playwright` 4.14.1 pin, although `docs/sdd-profile.md:55` uses the tool.

## Unread scope

- The supplied Login v0.6 HTML, the Notion Product Design & UX page, Figma, the screenshots in `docs/plans/assets/auth-login/` and `docs/assets/*.png` were not visually opened in this round. SPEC-02-AC-10/11 provenance rests on the main session's #13 record.
- The A1 JSON report output (`HRM_A11Y_REPORT`) and the A2 mutation run were not supplied. Their counts are taken from the evidence file.
- Hosted CI logs for runs 46660499176 and 46661488995 were not read. Their results are taken from the prompt and evidence A5.
