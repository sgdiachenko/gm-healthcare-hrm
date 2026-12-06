# Plan: Shift coverage, read side

Slug: `2026-12-04-shift-coverage-read` · Type: code · Status: approved by the owner 2026-12-04; in progress, S18 closing (owner acceptance of S16 open); owner review changes of 2026-12-06 in the evidence file
Baseline: `docs/product/v0.2.3/`, `docs/product/v0.2.2/` · API design sections: §11 first, then §2, §3, §6, §10 (synthetic target wording)
Specs: SPEC-04 revision 7, SPEC-01 revision 3.9, SPEC-02 R1 and R2, SPEC-03 R1 and R2
Branch and PR: `feat/shift-coverage`, existing draft PR #14

## Scope

- In scope:
  - FR-002, FR-003, FR-004, FR-006, FR-007; BR-001 to BR-011 (read side).
  - AC-001 (selection), AC-002, AC-003, AC-004 to AC-010, AC-018 (reads), AC-019, AC-020 (calendar, candidates, dashboard), AC-022 (these views).
  - OPT-FR-01 (synthetic seed target only); CR-002, CR-003.
  - SPEC-04: all criteria in force (AC-1 to AC-365) and NFR-1 to NFR-9. SPEC-01, SPEC-02 and SPEC-03 criteria as listed per step.
  - Added by SPEC-04 revisions 9–11 (S16): AC-367–369; AC-38 and AC-161 retired.
- Retired SPEC-04 numbers, excluded from every range below: 59–62, 66, 67, 73, 96, 100, 108, 114, 115, 135, 141, 142, 144, 153, 157, 159, 164, 166, 167, 169, 170, 172, 174, 178, 181, 198–200, 203–206, 209, 214–216, 218, 220, 222, 223, 225, 227, 234, 235.
- Out of scope (stays in `docs/plans/ac-map.md`):
  - AC-011 to AC-017, AC-021 and the write part of AC-018 (SPEC-05).
  - OPT-AC-01 to OPT-AC-07 and the SPEC-01 optimization criteria (Timefold).
  - FR-001 and the directory parts of AC-001 and AC-020.
  - CR-004.

## Decisions

- D1 The whole feature ships in PR #14 as ordered waves and commits (owner).
- D2 One data source for the demo state. A declarative ICU dataset plus a generator under `contracts/fixtures/icu-demo/` emits the example files (`contracts/examples/icu/**`, referenced by `$ref` from `openapi.yaml`, committed) and the V005 SQL. A drift check fails when output differs from the committed files. The Java rules (S4) and the equivalence test (S6) are the independent oracle; generator output is never proof of the rules.
- D3 Tuesday 1 December: the contract step places one ICU shift there and keeps 10 shifts (SPEC-01-AC-491, SPEC-04-AC-313). Intended: V004 shift `…002` (already Tuesday 07:00–15:00Z) replaces one examples-only midweek shift (for example `…009`), so V005 deletes no V004 shift. S1 confirms. V005 raises the version of every changed shift; night `…001` is untouched (SPEC-01-AC-495).
- D4 Coverage reads run in read-only `REPEATABLE READ` transactions, so assigned list, counts and version come from one committed state and candidate facts match `shiftVersion` (SPEC-04-AC-8, -12, -20; SPEC-01-AC-208). Isolation is declared only on the top-level transaction; `workforce.api` reads join it (ADR-0002 §1).
- D5 Mock examples are matched by department, week and shift. An unmatched request gets a contract-conformant miss that the shared adapter turns into a "not in mock" result; features never branch on mode (SPEC-04-AC-116; `frontend-architecture` rule 7). Over-limit and state scenarios are selected by a mock-bootstrap-only switch (SPEC-04-AC-299). All candidate examples served by the default mock belong to the pre-confirmation state (SPEC-04-AC-77).
- D6 One framework-free eligibility, workload and policy implementation in `scheduling.domain`, exposed through `scheduling.api` for SPEC-05 and Timefold (SPEC-04-AC-33; ADR-0002 §3). Exactly one validated Scheduling policy properties type (SPEC-01-AC-97).
- D7 No new dependency. `@angular/cdk` (already pinned) handles drawer focus; the week grid is built natively. A step that needs a dependency stops and adds an ADR.
- D8 Contract version step and compatibility class are decided with `api-contract-governance` in S2 (CC-1 to CC-7).
- D9 V005 is the only seed exception and must be on `main` before any runtime assignment writer; SPEC-05 implementation starts after PR #14 merges.
- ADR tasks (`doc-writer`, `Proposed` until the owner accepts):
  - ADR-0008 "Shift coverage read side": D2, D4, D5, URL as selection state, principal-scoped query keys, auth-epoch tagging, return target, native week grid.
  - ADR-0009 "Shell and sign-in revisions": supersedes the advisory and header bullets of ADR-0007 (SPEC-03 R1 and R2). ADR-0007 is Accepted, so only its status note changes.
  - Amend the Proposed ADR-0003 (wording), ADR-0004 (generated examples, mock matching) and ADR-0006 (epoch, return target) by reference to ADR-0008.

## Owned paths

- `contracts/openapi.yaml`, `contracts/fixtures/**`, `contracts/examples/**`, `contracts/mock/**`, `contracts/test/**`: serial contract step; read-only for both lanes afterwards.
- `contracts/package.json`, `apps/web/package.json`, `apps/web/angular.json`, lockfiles, `.github/workflows/foundation.yml`: integration owner (main session) only.
- `services/core-api/src/**`, `services/core-api/scripts/**`: lane A.
- `apps/web/src/**`: lane B.
- `apps/web/scripts/**`: lane B, or `test-writer` from S14.
- `docs/**`, `README.md`, module `AGENTS.md` and `INSIGHTS.md`, `.claude/**` sweep items: S17 and S18, main checkout.

## Execution mode

Single-agent (owner, 2026-12-04; the token limit matters most): the main session implements S1–S17, one wave per fresh session, loading the skills each step names. "Lane A" and "lane B" below are path groups, not separate writers; `implementer` and `test-writer` are not used, and `doc-writer` is optional for S17. `plan-verifier` and the reviewers still run in S18.

## Waves and commits (owner authorized a commit and push to PR #14 per wave, 2026-12-04)

| Wave | Content | Gate to continue |
| --- | --- | --- |
| W0 | Commit the pending `specs/` approval edits and this plan | owner approval |
| W1 | S1, S2 | `npm --prefix contracts run check` green; contract frozen |
| W2 | Lane A: S3 (first live check), S4, S5, S6. Lane B: S7, S8 | core-api `verify` green; web unit, lint and builds green |
| W3 | S9–S13 | web checks green |
| W4 | Integrate, then S14, S15, S16 | all browser modes recorded |
| W5 | S17, S18 | verification, reviews, self-review |

## Steps

### S1 — Seed feasibility and single-source dataset
- files: `contracts/fixtures/icu-demo/**` (dataset, generator, own validator), new feasibility test under `contracts/test/`
- skills: `ddd-conventions`, `hrm-postgres` (constraints the seed must satisfy)
- insights: `contracts/INSIGHTS.md` 2026-11-29 "tool configs are outside the typecheck scope"
- covers: preconditions for SPEC-01-AC-488–495 and SPEC-04-AC-311–314 (closes none)
- done-when:
  - 96 ICU employees including the original eight; 10 shifts covering all 7 days; 24–36 places on every shift but the fixture night.
  - At least one other shift is filled and at least one has a gap with an eligible candidate. No shift starts in week 2026-12-07.
  - The six fixture outcomes reproduce, with Anna 1440 → 1920 and Felix 2160 → 2640.
  - The validator reports zero hard-rule violations (SPEC-01-AC-92 list); a negative control with one injected rest or limit violation fails.
  - Availability covers the Sunday night to its end; Clara has an absence; Eva has a prior shift ending 16:00 Berlin on 30 November.
  - Post-confirmation state touches only a few gap shifts, including fixture-compatible `…005` and `…007`, so the optimization examples stay consistent.
  - If no valid dataset exists, stop and report to the owner before S2.
- evidence: unit — `npm --prefix contracts test -- <file>`; generator command `TBD` (added in this step)

### S2 — Contract changes, examples and mock
- files: `contracts/openapi.yaml`, `contracts/examples/**`, `contracts/mock/**`, `contracts/test/**`, `contracts/package.json` (generate and drift scripts, integration owner)
- skills: `api-contract-governance`, `ddd-conventions`, `security` (no absence detail in examples)
- insights: `contracts/INSIGHTS.md`: Redocly conditionals on closed schemas; orval zod ignores `if/then/else`; header examples need Ajv; orval overrides and base URL; MSW 3 `onUnhandledFrame` and `*` prefix; `ignore-scripts`
- covers: SPEC-04-AC-311, AC-312; CC-1–CC-7; SPEC-01-AC-452
- done-when:
  - CC-1, CC-2, CC-3 fields exist; CC-5 and CC-7 descriptions are start-week based.
  - Pre-confirmation shifts and workload for week 2026-11-30, and empty shifts and zero workload for 2026-12-07, are named examples.
  - Every candidate example lists all 96 employees; `CandidatesWeekBoundary` has one workload entry; optimization examples use whole-shift minutes.
  - The CC-6 over-limit set has a shift with one over-limit employee and one with more than 3.
  - D5 mock matching and miss are tested.
  - `test/support/checks.ts` counts whole shifts of the week, with negative controls; the drift check is part of `run check`.
  - Version step and compatibility class are recorded.
- evidence: contract — `npm --prefix contracts ci`, `audit signatures`, `run check`; web `build` and `build:mock` still pass

### S3 — V005 seed migration and seed stepping test (first live PostgreSQL check)
- files: `services/core-api/src/main/resources/db/seed/V005__*.sql` (emitted by the S2 generator), new seed validation test and test-only seed locations under `src/test/**`, `SchemaIntegrationTest.java` (demo version count 4 → 5)
- skills: `hrm-postgres`, `spring-boot-best-practices`
- covers: SPEC-04-AC-315; SPEC-01-AC-284, 453, 454, 488–493, 495–499; regression AC-216, 218, 220
- done-when:
  - Stepping test per SPEC-01 "Seed validation method": Flyway `target` per seed version, rows compared before and after, exception only in step 005 for ICU week 2026-11-30.
  - Both negative cases (AC-284, AC-499) fail the validator.
  - The step from V004 proves AC-495 and AC-496.
  - AC-497: V004 equals commit `a87eeff` (pinned digest in a test; `git diff --exit-code a87eeff -- <V004>` recorded as static).
  - Demo and non-demo `validate` pass. V004 is not edited.
- evidence: api-live — `mvn -f services/core-api/pom.xml -Dtest=<SeedValidationTest,SchemaIntegrationTest> test`; static — `node scripts/check-uuids.mjs`, `docker compose --profile demo config --quiet`

### S4 — Scheduling domain rules and seed hard-rule validation
- files: `services/core-api/src/main/java/de/gmhealthcare/hrm/shared/**` (Berlin week, half-open interval), `scheduling/{domain,api}/**`, policy properties, `application.yaml`, `ArchitectureTest.java`, domain tests
- skills: `ddd-conventions`, `spring-backend-architecture`, `spring-boot-best-practices`, `hrm-postgres`
- covers: SPEC-04-AC-21–33; SPEC-01-AC-6, 8, 13, 14, 92, 94, 95, 97, 478, 494
- done-when:
  - Each rule is a named pure function with a BR-tagged test (DST nights, week boundary, rest equal to minimum, projection equal to limit).
  - All applicable reason codes are returned.
  - The architecture test forbids framework imports in domain, drops `allowEmptyShould`, and its negative control still fails.
  - Missing or non-positive policy fails startup.
  - The Java evaluator over the migrated demo seed finds no violation (AC-92, with a negative case) and an eligible candidate on a gap shift (AC-494). A disagreement with the generator goes back to S1/S3; no rule is weakened.
- evidence: unit — JUnit; api-live — startup, AC-92 and AC-494 tests

### S5 — Scoped live reads
- files: `workforce/{api,application,persistence,web}/**`, `scheduling/{application,persistence,web}/**`, `access/{api,web}/**` (only for scope and problems), `shared/web/**`, integration tests, response capture file
- skills: `spring-backend-architecture`, `spring-boot-best-practices`, `hrm-postgres`, `security`
- covers: SPEC-04-AC-1–20, 35, 298, 325, 326; NFR-7; SPEC-01-AC-98, 99, 208, 248–250 (reads), 361–363, 390, 393, 395–398 (read points), 447–451, 477, 479–482
- done-when:
  - The five read operations are served with scope applied in use case and query.
  - Out-of-scope is concealment-equal to a random UUID; 401 covers no session and a user disabled mid-session; every 400 names the field and not the value.
  - Database failures give 500 or 503 with no partial 200; read failure probes (not present today) are built.
  - A concurrent test commits an assignment between the statements of a shifts read and shows one committed state, with a recorded failing run under `READ COMMITTED` (SPEC-04-AC-12).
  - Statement counts are asserted constant; responses pass `validate-responses.mjs`.
  - The runtime role needs no new grant. If it does, stop: that is a new schema migration, reviewed separately.
- evidence: api-live — `mvn -f services/core-api/pom.xml verify`, then `node src/test/contract/validate-responses.mjs target/<file>` (name `TBD`)

### S6 — Seed and example equivalence, volume
- files: `services/core-api/src/test/**`
- skills: `spring-boot-best-practices`, `hrm-postgres`
- covers: SPEC-04-AC-34, 118, 317, 321; NFR-9 (api-live part); SPEC-01-AC-500
- done-when:
  - Every read in the SPEC-01 "Live demo seed and contract examples" table equals its example as parsed JSON for a seeded ICU user, including every shift with a pre-confirmation candidate example.
  - A separate non-demo fixture reproduces `CandidatesIcuNight`.
  - Statement counts are equal for 20 and 200 employees.
  - SPEC-04-AC-321 p95 (20 warm requests) is recorded with machine and dataset on a disposable database; non-blocking; command `TBD`.
- evidence: api-live — core-api `verify`; recorded measurement

### S7 — Web foundation: shell, sign-in, return target, auth epoch
- files: `apps/web/src/app/{shell,shared,features/auth}/**`, `app.routes.ts`, `app.config.ts`, `styles.css`, `viewport-advisory*` (delete), browser scripts that assert the advisory
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`, `security`
- insights: `apps/web/INSIGHTS.md`: form body media type; `removeQueries` leaves an observer stale; `cancelQueries` reverts mounted views; sign-in 1920 contrast; headless Chromium focus events; port 4200
- covers: SPEC-04-AC-36, 37, 111; SPEC-02-AC-39–54; SPEC-03-AC-50–62, 64–74
- done-when:
  - Advisory code, copy and the sign-in recommendation are gone.
  - Return-target unit tests cover every SPEC-02-AC-44 value, and AC-45–47.
  - Query-only navigation keeps focus (SPEC-03-AC-53), with a test that fails without the change.
  - A late 401 or 403 from an earlier epoch leaves the new session intact, failing-first (closes sign-in F11).
  - A style test allows only the 600, 1024, 1280 width and 700 height breakpoints, Tailwind theme defaults included (SPEC-02-AC-51, SPEC-03-AC-66).
  - Control heights and type scale apply to header and `/home`; `/home` links to `/coverage`; component styles stay within the 8 kB budget.
- evidence: unit, browser-mock; browser-live parts close in S15

### S8 — Coverage data layer, URL state and pure view logic
- files: `apps/web/src/app/features/coverage/**` (queries, controller, models), `apps/web/src/app/shared/**` (API adapter, Berlin time and duration formatting)
- skills: `frontend-architecture`, `angular-developer`, `angular-testing`
- covers: SPEC-04-AC-39–41, 43, 48–51, 77, 78, 80, 107, 112, 119–123, 219; NFR-8; implements AC-42
- done-when:
  - Query keys carry user ID, operation and parameters; retries are 0.
  - Every response is zod-validated and checked against requested IDs and week; stale responses are not displayed.
  - A URL-named shift is requested only after the week contains it; one refetch, then data-changed.
  - Time tests use fixed instants around DST and week boundaries, independent of the browser zone.
  - The demo week is a build configuration; tests use contract examples as fixtures.
- evidence: unit — `npm --prefix apps/web test -- --watch=false`, `run typecheck`, `run lint`

### S9 — Page frame, week selector, summary, region states
- files: `features/coverage/**` (page, context row, summary, state components)
- skills: `angular-developer`, `frontend-architecture`, `angular-testing`
- covers: SPEC-04-AC-44–47, 52, 56–58, 102–106, 129–131, 140, 143, 145–152, 154, 224, 226, 229–233, 236, 237, 297, 301, 302, 327, 337–341, 347
- done-when: loading, empty, error, partial, possibly-out-of-date, not-available, no-department and read-only states each have a DOM test; the week label handles week 53 and two-year weeks
- evidence: unit; browser rows proven in S14

### S10 — Calendar: Week and Day views, over-limit marks
- files: `features/coverage/calendar/**`
- skills: `angular-developer`, `angular-testing`
- covers: SPEC-04-AC-53–55, 90–93, 128, 155, 156, 158, 160–163, 165, 168, 171, 173, 175–177, 179, 180, 182–186, 240, 279–290, 292, 293, 304–306, 308, 323, 324, 346
- done-when: the roving single-tab-stop keyboard model is tested; name shortening, N limits, `+k` and over-limit ordering are unit-tested; missing workload never shows "nobody over limit"
- evidence: unit; browser rows in S14

### S11 — Panel and drawer: shift details, Assigned, Candidates
- files: `features/coverage/shift-details/**`, `features/coverage/panel/**`
- skills: `angular-developer`, `frontend-architecture`, `angular-testing`, `security`
- covers: SPEC-04-AC-63–65, 68–72, 74–76, 79, 86–89, 126, 127, 134, 136, 138, 139, 187–195, 197, 201, 202, 207, 208, 210–213, 221, 238, 239, 241, 248–268, 291, 309, 310, 322, 355–358, 365
- done-when:
  - No eligibility is derived on the client (SPEC-04-AC-69 test with contradicting hours); non-demo limit and rest values change the display.
  - No preselection, no assignment control; the SPEC-05 hand-off values are exposed.
  - Focus on open and return is tested; a scan shows no "overtime".
- evidence: unit; browser rows in S14

### S12 — Team hours and name search
- files: `features/coverage/team-hours/**`, `features/coverage/search/**`
- skills: `angular-developer`, `angular-testing`
- covers: SPEC-04-AC-81–85, 109, 137, 196, 217, 269–278, 307, 328–336, 348–354, 363, 364
- done-when: search match tests cover NFD and diacritics; queries cause no request, URL or storage write; group state survives week and department changes and is discarded on reload and session end
- evidence: unit; browser rows in S14

### S13 — Phone overview
- files: `features/coverage/phone/**`
- skills: `angular-developer`, `angular-testing`, `security`
- covers: SPEC-04-AC-95, 97–99, 101, 132, 133, 228, 242–246, 294–296, 300, 303, 342–345, 362
- done-when: below 600 px no candidates or directory request is sent (request spy); only the listed content renders for both roles
- evidence: unit; browser rows in S14

### S14 — Mock and browser acceptance suites
- files: new coverage scripts under `apps/web/scripts/`, `apps/web/src/mock/**`, `apps/web/package.json` and `.github/workflows/foundation.yml` (integration owner)
- skills: `angular-testing`, `security` (workflow change)
- insights: MSW `onUnhandledFrame`; focus start after route change; port 4200 and Playwright browser; headless focus events and emulated zoom
- covers: SPEC-04-AC-94, 113, 116, 299, 313, 314, 316, 318–320, 359–361; NFR-1–5, NFR-9 (browser part); browser-mock rows of S7 and S9–S13
- done-when:
  - Every `verify: browser-mock` criterion of S7 and S9–S13 has a named assertion.
  - Axe is clean for the NFR-1 states and sizes; no document horizontal scroll; 200% zoom is labelled emulated.
  - The 200-employee dataset is generated by test code; SPEC-04-AC-318–320 timings are recorded.
  - The German string set passes at the three sizes.
  - Scripts run in CI; intercepted runs are labelled as such.
- evidence: browser-mock — `test:browser-mock`, `test:browser-mock-a11y`, `test:browser-mock-errors` and new scripts (names `TBD`)

### S15 — Live browser flow
- files: `apps/web/scripts/browser-live-*.mjs`, demo build configuration (`apps/web/Dockerfile`, environments) for the demo week
- skills: `angular-testing`, `security`
- insights: rebuild `web-demo` before `test:browser-live`
- covers: SPEC-04-AC-367, 368 (replace 38), 42, 110, 117, 124, 125; SPEC-02-AC-24, 40, 42, 43; SPEC-03-AC-3
- precondition: V005 is final, because an edit after it has run on the demo volume breaks the checksum
- done-when:
  - A seeded manager sees ICU night 2 of 3, gap 1, David Wagner and Greta Neumann.
  - A deep link survives reload and sign-in; session expiry on `/coverage` returns there.
  - A user without ICU scope (seed user 4) sees not-available with no ICU data, cached data included.
  - The existing demo volume migrates from V004 to V005 on startup without removal.
- evidence: browser-live — `test:browser-live` and the new coverage live script (`TBD`) against the demo API

### S16 — Visual parity gate and manual checks
- files: evidence file only; fixes go back to the owning step
- skills: `angular-testing`
- covers: SPEC-04-AC-247; NFR-6; SPEC-03-AC-63, AC-37 (header re-review)
- frames the main session fetches (all 45 `coverage-*.png` in `docs/design-frames.md`, sha256 prefixes verified; prefix and extension omitted):
  - 1920×1080: 1920-assigned, 1920-candidates, 1920-team
  - 1280×800: 1280-assigned, 1280-candidates, 1280-team, 1280-team-collapsed
  - 1280×560: 1280-short, over-short
  - 1024×768: 1024-assigned, 1024-candidates, 1024-closed, 1024-team, over-1024, over-1024-drawer
  - tablet and short: 768-day, 768-drawer, 768-week, 600-day, 640-short
  - phone 390×844: phone, phone-states, over-phone
  - size taken from the frame: edge-content, full-shift, no-gaps, week-boundary, over-limit, over-assigned, over-candidates, over-many, search-assigned, search-candidates, search-none, search-tablet, search-team, search-team-one-group, state-error, state-loading, state-no-eligible, state-not-available, state-not-planned, state-other, state-partial, state-readonly
  - sign-in captures in `docs/design-frames.md` are before-images for SPEC-02 R2, not mockups; the `app-shell-*` captures show the old header and are not parity targets
- done-when: each Mock capture sits next to its frame; Live captures where they differ; every difference is closed or accepted by the owner; known defects FD-1–FD-10 are applied; mock numbers are illustrative; captures stay outside the repository
- evidence: manual

### S17 — Documentation, ADRs and harness sweep (`doc-writer`, main checkout)
- files:
  - `docs/architecture/api-design-v0.2.md` (week-intersection and 20-employee wording)
  - `docs/architecture/overview.md`; `docs/kickoff.md` (seed scale, milestone status)
  - `docs/adr/0003` (20 employees, load window per DM-28), `0004`, `0006`, new `0008` and `0009`, status note in `0007`, `docs/adr/README.md`
  - `apps/web/AGENTS.md` (advisory removed, coverage feature, commands), `apps/web/README.md`, `contracts/AGENTS.md` (generator, mock matching, version), `services/core-api/AGENTS.md`, `README.md`
  - `docs/sdd-profile.md` (new commands and scripts)
  - `.claude/skills/ddd-conventions/references/glossary-and-contexts.md` (target shift); the `domain-transaction-reviewer` eval case and fixture that still expect start-week bucketing to be flagged
  - `docs/plans/ac-map.md` (v0.2.3 AC-019 wording)
- skills: `ddd-conventions`, `engineering-insights`, `skill-creator` (eval case), `mermaid-diagram` if a diagram changes
- insights: root `INSIGHTS.md`: `doc-writer` worktree starts from `main`; agent definitions load at session start
- done-when: targeted `grep` for the old week-membership and 20-employee wording returns only historical records and spec history; `npm --prefix evals run eval:static` passes; new ADRs are `Proposed`
- evidence: static — links, grep, `npm --prefix evals ci`, `run typecheck`, `run eval:static`

### S18 — Integrate, verify, review, close
- files: `docs/plans/2026-12-04-shift-coverage-read.{evidence,verification,reports}.md`
- skills: `pr-self-review`, `engineering-insights`, `workflow-retro` (if multi-agent)
- done-when: full checks rerun on the integrated tree; `plan-verifier` rows owned by this slice are met; no open CRITICAL or WARNING; hosted CI green on PR #14; ac-map updated; Notion impact recorded
- evidence: all modes as recorded

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| Contract install and signatures | contract | `npm --prefix contracts ci` · `npm --prefix contracts audit signatures` | static | yes |
| Contract full | contract | `npm --prefix contracts run check` | contract | yes |
| Seed generator and drift | contract | `TBD` (S1, S2) | unit / contract | yes |
| core-api full | core-api | `mvn -f services/core-api/pom.xml verify` | unit / api-live | yes |
| Response conformance | core-api | from `services/core-api/`: `node src/test/contract/validate-responses.mjs target/live-auth-responses.json` and `… target/contract-spike-responses.json`; coverage capture `TBD` | api-live | yes |
| UUID scan | database | from `services/core-api/`: `node scripts/check-uuids.mjs` | static | yes |
| Compose | database | `docker compose config --quiet` · `docker compose --profile demo config --quiet` | static | yes |
| Web | web | `npm --prefix apps/web ci`; `run typecheck`; `run lint`; `run build`; `run build:mock`; `test -- --watch=false` | unit / static | yes |
| Browser mock | e2e | with `start:mock`: `test:browser-mock`, `test:browser-mock-a11y` | browser-mock | yes |
| Browser intercepted | e2e | with `start` on 4201: `test:browser-mock-errors` | browser-mock | yes |
| Browser live | e2e | with demo API on 8080: `test:browser-live`; coverage live script `TBD` | browser-live | yes |
| Harness | harness | `npm --prefix evals ci` · `run typecheck` · `run eval:static` | static | yes |
| Model-backed reviewer eval for the edited case | harness | `npx --prefix evals vitest run <suite path>` | local, model-backed | optional (cost) |
| SPEC-04-AC-321 timing | core-api | `TBD` | api-live | yes, non-blocking |

## Review routing

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| `plan-verifier` | yes | All covered IDs and modes, retired numbers, owed rows |
| `domain-transaction-reviewer` | yes | V005 and the seed exception, stepping test, eligibility rules, start-week attribution, read isolation, SQL and query counts, PostgreSQL tests; reads API design §11 before judging S4 and S5 |
| `architecture-reviewer` | yes | Contract change and version, generated examples, mock matching, module boundaries, Angular data flow, URL state, states and reconciliation, ADR-0008/0009 |
| `security-reviewer` | yes | Scope and concealment, employee data exposure, no absence detail, return target and open redirect, auth epoch, cache clearing, CI workflow change |
| Host code review (`/code-review`) | yes | Full code diff; Codex lanes n/a while the slice runs in Claude Code |

SPEC-04 and SPEC-01 are large: reviewers get anchors and criterion ranges; full-read ranges of SPEC-04 are split so together they cover the file, and the coverage is recorded. SPEC-01 reviewers get the revision 3.9 sections. 96-entry candidate examples are reviewed through the dataset and generator, not the output.

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| AC-011–017, AC-021, write part of AC-018 | api-live, browser-live | SPEC-05 | No write here |
| SPEC-01-AC-483, 485–487 | unit, api-live | Timefold | Proposal targets, affected window, workload changes |
| SPEC-01-AC-484 | api-live | Timefold (needs SPEC-05) | Manual-versus-apply race |
| SPEC-01-AC-48, 158 and other optimization criteria; OPT-AC-01–07 | as listed | Timefold | Not in this slice |
| Solve time and result quality at 96 ICU employees | api-live | Timefold | Unmeasured (CR-002) |
| AC-001 and AC-020 directory parts | browser-live | directory slice | FR-001 not built |
| AC-022 optimization views | browser-mock | Timefold | Later workflow |
| SPEC-04-AC-247, NFR-6, SPEC-03-AC-63 | manual | this slice, owner acceptance | Human judgement |
| SPEC-04-AC-318–321 | measurement | this slice, non-blocking | "should" targets; pagination only if one fails |
| 320 px reflow (WCAG 1.4.10) | none | not claimed | Accepted limit |

ac-map expectations at close, each only if its evidence exists: AC-002, AC-003, AC-005–010 and AC-019 candidates for met; AC-001, AC-004 (confirm flow absent), AC-018, AC-020 and AC-022 stay partial with the owners above; the write-side overlap of AC-007 stays owed under AC-015.

## Documentation and Notion impact

- Contract and examples, API design wording, overview, kickoff, ADR-0003/0004/0006 amendments, ADR-0008 and ADR-0009 (`Proposed`), module `AGENTS.md` and `INSIGHTS.md`, SDD profile, README, ac-map; `docs/design-frames.md` only if frames change. No new module.
- SPEC-04 still calls the SPEC-01 revision "not yet written", and SPEC-01 decision rows may still read "draft"; both are editorial and wait for the next `spec-creator` revision.
- Notion: status update after merge (requirement revisions, PR #14, checks). No change request.

## Risks and open questions

Risks:
- Seed validity at 24–36 places is unproven until S1, and confirmed independently only at S4.
- Generator and Java rules can disagree. SPEC-01-AC-500 and AC-92 are the arbiters.
- V005 is immutable once applied anywhere. Never start the compose demo on a draft V005; never remove a volume. Version 005 is reserved for it.
- Web scope is large: component style budget and initial bundle budget. The coverage route is lazy-loaded.
- Breakpoint and type-scale changes can regress sign-in and shell. The accepted 1920 contrast finding covers the current layout only; a new contrast failure at 1440 or 1280 after SPEC-02-AC-51 goes to the owner.
- One large PR raises review cost; waves and anchored briefs are the mitigation.

Owner decisions at plan approval (2026-12-04):
1. Execution mode: single-agent (see Execution mode).
2. Default week: the mock and Docker demo builds open week 2026-11-30; any other live build opens the current Berlin week (SPEC-04-AC-41).
3. Commit and push each wave to PR #14; ADR-0007 is superseded in part by ADR-0009, not edited.
4. Frontend: no NgRx SignalStore, no user-selectable sorting and no `@boundary` (developer preview) in this slice; TanStack Query caching by principal, department and week is enough while the screen only reads; invalidation after writes belongs to SPEC-05; `@defer` only if a bundle budget requires it.

## Not checked by the planner

No command was run. SPEC-01, SPEC-02, SPEC-03, API design (§11 located, not read), `contracts/openapi.yaml`, `checks.ts`, backend and web sources were read in part or sampled. `docs/product/v0.2.2/` and `v0.2.3/` rows were taken from spec quotations and `change-requests.md`. Optimization examples, `contract.test.ts`, `mock.test.ts`, browser scripts and design frames were not read; frame sizes in S16 are inferred from names.

## Traceability

SPEC-04 ranges exclude the retired numbers listed under Scope.

| ID | Step | Evidence mode |
| --- | --- | --- |
| SPEC-04-AC-1–20 | S5 | api-live |
| SPEC-04-AC-21–33 | S4 | unit |
| SPEC-04-AC-34 | S6 | api-live |
| SPEC-04-AC-35, 298, 325, 326 | S5 | api-live |
| SPEC-04-AC-36, 37 | S7, S14 | unit, browser-mock |
| SPEC-04-AC-367, 368 (replace 38), 42, 110, 117, 124, 125 | S7/S8 build, S15 proof | browser-live |
| SPEC-04-AC-39–41, 43, 48–51, 77, 78, 80, 107, 112, 119–123, 219 | S8 | unit |
| SPEC-04-AC-44–47, 52, 56–58, 102–106, 129–131, 140, 143, 145–152, 154, 224, 226, 229–233, 236, 237, 297, 301, 302, 327, 337–341, 347 | S9, S14 | unit, browser-mock |
| SPEC-04-AC-53–55, 90–93, 128, 155, 156, 158, 160–163, 165, 168, 171, 173, 175–177, 179, 180, 182–186, 240, 279–290, 292, 293, 304–306, 308, 323, 324, 346 | S10, S14 | unit, browser-mock |
| SPEC-04-AC-63–65, 68–72, 74–76, 79, 86–89, 126, 127, 134, 136, 138, 139, 187–195, 197, 201, 202, 207, 208, 210–213, 221, 238, 239, 241, 248–268, 291, 309, 310, 322, 355–358, 365 | S11, S14 | unit, browser-mock |
| SPEC-04-AC-81–85, 109, 137, 196, 217, 269–278, 307, 328–336, 348–354, 363, 364 | S12, S14 | unit, browser-mock |
| SPEC-04-AC-95, 97–99, 101, 132, 133, 228, 242–246, 294–296, 300, 303, 342–345, 362 | S13, S14 | unit, browser-mock |
| SPEC-04-AC-94, 113, 116, 299, 313, 314, 316, 318–320, 359–361 | S14 | browser-mock |
| SPEC-04-AC-111 | S7 | unit |
| SPEC-04-AC-118, 317, 321 | S6 | api-live |
| SPEC-04-AC-247 | S16 | manual |
| SPEC-04-AC-311, 312 | S1, S2 | contract |
| SPEC-04-AC-315 | S3 | api-live |
| SPEC-04 NFR-1–5 / NFR-6 / NFR-7, NFR-9 / NFR-8 | S14 / S16 / S5, S6, S14 / S8 | browser-mock / manual / api-live, browser-mock / unit |
| SPEC-01-AC-6, 8, 13, 94, 95, 478 | S4 | unit |
| SPEC-01-AC-14, 92, 494 | S4 | api-live |
| SPEC-01-AC-97 | S4 | static |
| SPEC-01-AC-98, 99, 208, 248–250, 361, 363, 390, 393, 395–398, 447–451, 477, 479–482 | S5 | api-live |
| SPEC-01-AC-362 | S5 | static |
| SPEC-01-AC-216, 218, 220, 284, 454, 488–493, 495, 496, 498, 499 | S3 | api-live |
| SPEC-01-AC-453, 497 | S3 | static |
| SPEC-01-AC-452 | S2 | contract |
| SPEC-01-AC-500 | S6 | api-live |
| SPEC-02-AC-39, 48–50, 52–54 | S7, S14 | browser-mock |
| SPEC-02-AC-41, 44–47, 51 | S7 | unit |
| SPEC-02-AC-24, 40, 42, 43; SPEC-03-AC-3 | S7 build, S15 proof | browser-live |
| SPEC-03-AC-50–52, 54–58, 61, 62, 64, 65, 67, 68, 70–74 | S7, S14 | browser-mock |
| SPEC-03-AC-53, 59, 60, 66, 69 | S7 | unit |
| SPEC-03-AC-63, 37 | S16 | manual |
