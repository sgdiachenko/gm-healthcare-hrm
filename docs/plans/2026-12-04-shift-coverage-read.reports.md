# Reports: Shift coverage, read side

Verbatim hand-backs of the independent verifier and reviewers.

## plan-verifier · round 1 · 2026-12-05

> Verdict: PARTIAL (round 1 of at most 2). The report is at /Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/docs/plans/2026-12-04-shift-coverage-read.verification.md. I ran no commands, and no plan-to-baseline conflict was found.
>
> The api-live claims for scope, concealment, single-state read and the seed rules are supported by named assertions, except one sub-case of SPEC-01-AC-390.
>
> Open rows:
> - S16 unmet. The S16 record does not show the done condition: some captures were not viewed, FD-1 to FD-10 are recorded only for FD-2 and FD-8, and owner acceptance of the manual IDs is not recorded.
> - S18 unmet (in progress). Reviews, pr-self-review, hosted CI for 085fe89 (also none recorded for a234c9a), the ac-map update (docs/plans/ac-map.md rows 8-26 are stale) and Notion impact are owed.
> - Not verified: SPEC-04-AC-247, SPEC-04 NFR-6, SPEC-03-AC-63, SPEC-03-AC-37. No images were supplied.
> - SPEC-04-AC-122 partial: no unit assertion of history replacement on a user selection change.
> - SPEC-04-AC-171 partial: no test of the calendar-header role and qualification pair.
> - SPEC-04 NFR-4 partial: day buttons and retry are not driven by keyboard.
> - SPEC-04-AC-321 and the NFR-9 compose measurement partial (non-blocking): measured on Testcontainers only.
> - SPEC-01-AC-390 partial: no temporary-failure case for the caller snapshot on a POST with a valid CSRF token.
> - SPEC-02-AC-40 and AC-42 partial: the session-retry paths (200 and 401) have no live assertion.
> - SPEC-02-AC-45 partial: the CSRF_INVALID, network, 500 and 503 sign-in failures are not asserted.
> - SPEC-03-AC-60 and AC-69 partial: the accessible name is asserted for the role only, not the display name.
>
> Also in the report:
> - Unplanned work: the V006 seed, spec revisions made during implementation, and UI additions. SPEC-04-AC-366 is missing from the plan's scope; SPEC-01 IDs 92, 489, 490 and 500 in the plan have been replaced.
> - Technical-spec conflict (not a baseline row): specs/2026-11-28-data-model.md:1549 still says READ COMMITTED, while plan D4 and the code use REPEATABLE READ.
>
> Limits: I sampled browser assertion bodies and relied on the named-ID gate and check #85 for the rest. The changed-file list comes from the brief because I could not compute a diff. The "Not checked" section of the report lists the remaining gaps.

## security-reviewer · round 1 · 2026-12-05

> Result: 0 CRITICAL, 1 WARNING, 1 SUGGESTION.
>
> **F1 · WARNING · confidence HIGH (code path), low data impact**
> - **Where:** `apps/web/src/app/features/coverage/coverage-controller.ts:111-112`, with `team-hours-controller.ts:33-38`.
> - **Boundary:** department scope concealment in the client (SPEC-04-AC-44, "a department or shift read returns 404").
> - **Failure scenario:** the page failure list holds only `shifts`, `workload` and `candidates`, not `employees` (`listDepartmentEmployees`). A user's department scope is revoked mid-session while shifts and workload are cached. The user opens Team hours in the drawer, and the first employees read returns 404. The page stays `ready`, so the calendar keeps showing that department's names, and team hours shows only a load error. If employees data was already cached, a 404 on refetch keeps it, marked as possibly out of date (`team-hours-controller.ts:38`). It clears only when another read refetches and returns 404. The server discloses nothing new.
> - **Fix:** add `this.employees.error()` to `failures` at line 111.
> - **Test:** in `coverage-controller.spec.ts`, let shifts and workload succeed and `api.employees` reject with `new ReadFailure('not-found')`. Assert `page() === 'not-available'`, both for a first read and for a refetch over cached data.
>
> **F2 · SUGGESTION · confidence MEDIUM (assumes default firewall and path matching; pending api-live)**
> - **Where:** `services/core-api/src/main/java/de/gmhealthcare/hrm/access/web/AccessFilter.java:32-33`, with `SecurityConfig.java:43` (`anyRequest().permitAll()`).
> - **Boundary:** authentication on the five reads (AC-4).
> - **Failure scenario:** the filter compares the raw `getRequestURI()` with `/api/v1/`, while MVC matches the decoded path. An anonymous `GET /%61pi/v1/departments` should skip the filter and reach the controller. No data leaks, because the required `@RequestAttribute(CallerSnapshot.ATTRIBUTE)` is missing. The likely answer is 500 `INTERNAL_ERROR` plus an error log line instead of 401. The POST role check is skipped too, which matters for SPEC-05 writes.
> - **Fix:** match on the decoded path within the application, or make everything outside the explicit public paths require the session.
> - **Test:** in `CoverageReadTest`, send anonymous and signed-in requests with one percent-encoded letter for all five reads. Expect 401 when anonymous, and never a 200 without scope applied.
>
> Checked, no finding (static): scope and concealment on the five reads; exposure and absence; logs; return target; epoch and cache; session failure on `/coverage`; mock switches; CI and Docker.
>
> GAP, unread scope: SPEC-04 outside the assigned sections and "API reads" to "Entry, selection and URL"; plan, evidence, SPEC-01/02/03 revisions, ADR-0008/0009, API design, baseline, ac-map, S17 commit; backend `CoverageViews` (grep only), `Employee`, `Period`, domain rules, `AuthController`, `HeaderOnlyCsrfTokenHandler`, header writers, V005/V006, tests except `CoverageReadTest:200-275`; contract `openapi.yaml`, fixtures, mock handlers and matches, tests; web components and models other than page, controller, queries, panel state, team hours controller and region view, shell, time, layout, styles, templates, specs; browser scripts grepped only; `nginx.conf` branch change not checked. Runtime checks pending from this lane.

## domain-transaction-reviewer · round 1 · 2026-12-05

> No CRITICAL findings. `core` = `services/core-api/src`.
>
> **F1 · WARNING** · `core/main/java/de/gmhealthcare/hrm/scheduling/application/CoverageReadService.java:46-47` (also `scheduling/persistence/ShiftQueries.java:56`; `core/test/java/de/gmhealthcare/hrm/architecture/ArchitectureTest.java:25-27`) · SPEC-01-AC-257, AC-254
> - Problem: `shifts()` calls `assigneesUnscoped`. The `*Unscoped` allow-list in SPEC-01 "Scoped reads and authorization data" covers candidate listing, confirmation, apply and snapshot capture, not the week shift list. AC-257 is `verify: static`, but ArchUnit only checks AC-202 and AC-255.
> - Failure scenario: no leak today, because the IDs come from the scoped `startingIn`. A later caller can pass unscoped shift IDs and read another department's assignees while the build stays green.
> - Fix: make the list-read query scoped, for example `assignees(PermittedDepartments, departmentId, range)` filtering `assignment.department_id = ANY(?)`. Add an ArchUnit rule that limits callers of `.*Unscoped` to the allow-listed classes, with a negative control. Amending the allow-list instead is an owner/spec decision.
>
> **F2 · WARNING** · `core/test/java/de/gmhealthcare/hrm/coverage/ReadFixture.java:72-73` and `coverage/CoverageReadTest.java:187-196`; SQL under test `scheduling/persistence/ShiftQueries.java:86-90` · SPEC-04-AC-35, BR-006/BR-007
> - Problem: on PostgreSQL only the preceding-week side of the adjacent-week window is exercised. No fixture assigns a shift in the following week close to a target.
> - Failure scenario: if the second branch is broken, candidates for `SUNDAY_NIGHT` would show someone eligible who starts a shift on Monday 7 Dec within 11 h, and every current test stays green.
> - Test: two employees with next-week assignments against `SUNDAY_NIGHT` (ends 07 Dec 06:00). One starts 07 Dec 05:00 and expects `OVERLAP`. One starts 07 Dec 16:59 and expects `REST_VIOLATION`; 17:00 is eligible. Assert `currentPlannedMinutes` is 0 for week 11-30. A next-week shift starting exactly 07 Dec 00:00 would also pin the exclusive upper bound of AC-9 in SQL.
>
> **F3 · SUGGESTION** · `ReadVolumeTest.java:67-70` · NFR-7: both generated departments have 21 shifts; shift count does not vary. Parameterize it (3 and 21).
>
> **F4 · SUGGESTION** · `SeedSteppingTest.java:157-162`: only V004 has a pinned digest. A later `dataset.ts` edit plus `npm run fixtures` rewrites V005 and `fixtures:check` passes; an existing demo volume then fails Flyway validation. Pin SHA-256 for V005 and V006.
>
> **F5 · SUGGESTION** · `SeedSteppingTest.java:102-107` · SPEC-01-AC-501: "Emergency rows unchanged" is checked only as a count. Compare the 12 `b2000000-*` employee rows before and after V006; only Cardiology `display_name` may differ.
>
> Checked, no finding: eligibility rules; start-week attribution; read-only `REPEATABLE READ` and the concurrent-commit test; scoped lookup before facts reads, constant statement counts; V006 against AC-498, AC-501–504; seed stepping and negative controls; V005 through the generator. SPEC-01 `READ COMMITTED` wording already recorded in ADR-0008.
>
> GAP: nothing executed; evidence and plan body not read; V005 SQL text; `contracts/fixtures/icu-demo/{examples,generate}.ts`; `scheduling/api/*`, `SchedulingPolicyProperties`, `CoverageViews`, `CoverageController`, `workforce/{api,web}`, JPA entities, `access/**`, `shared/web`, `LockWaitProperties`, `application*.yaml`; several tests and `support/*`; SPEC-01 "Time storage" not in full; `docs/product` and ADR-0009 not opened; no claim on a department/start index for `assignmentsStartingIn`.

## plan-verifier · round 2 · 2026-12-05

> Verdict: PARTIAL (verify round 2 of 2). No commands were run; the recorded checks #86-#91 are the evidence.
>
> Closed in this round (met): SPEC-04-AC-122, SPEC-04-AC-171, SPEC-02-AC-27 (new row; the `/coverage` fix is shown by unit and browser-live with an intercepted 503; no browser-mock assertion opens `/coverage` with a failed session read), SPEC-02-AC-40, SPEC-02-AC-42, SPEC-02-AC-45, SPEC-03-AC-60, SPEC-03-AC-69.
>
> Open row IDs:
> - S16: unmet. FD-1 to FD-10 application is now recorded, but the owner has not accepted SPEC-04-AC-247, NFR-6, SPEC-03-AC-63 and AC-37.
> - S18: unmet, in progress (not re-checked).
> - SPEC-04-AC-247, SPEC-04 NFR-6, SPEC-03-AC-63, SPEC-03-AC-37: not verified. No images supplied, including the new session-failure state.
> - SPEC-04 NFR-4: partial. The department select and the week buttons are still only reached by Tab or focused (`acceptance.mjs:961-962`); no coverage script operates them by keyboard.
> - SPEC-01-AC-390: partial. The POST caller-snapshot case is closed (`CoverageReadTest.java:356-372`). However, the criterion requires "the temporary-failure test set" (connection-acquisition timeout from `EXHAUST_POOL`, plus `RAISE_SQLSTATE` 08000-08P01, 57P01-57P03, 53300) at its probe points. The tests inject only a synthetic 08001 at acquisition and 57P03, 08006 or 57P01 in statements. Round 1 missed this. It needs either the full-set test or an owner or spec decision that representative faults suffice.
> - SPEC-04-AC-321 (and the NFR-9 compose measurement): partial, non-blocking.
>
> Also outstanding: no hosted CI result is recorded for the round 2 commit, and the review ledger is empty.

## architecture-reviewer · round 1 · 2026-12-05

> Static review only. No CRITICAL findings; 4 WARNING, 3 SUGGESTION.
>
> ### F1 WARNING: a refetch that changes the selected shift resets the tab and clears the search
> - Where: `apps/web/src/app/features/coverage/panel-state.ts:60-67`
> - Constraint: SPEC-04-AC-249 and AC-276 (reset only when the shift, department or week changes)
> - Cause: both effects call `coverage.shift()?.id` inside the effect, so they depend on the `shift()` object, not on its ID.
> - Failure: the user is on "Candidates" with a query typed. A focus refetch or the AC-77 reconcile returns the same shift ID with a new version or assigned list. The tab jumps to "Assigned" and the query is erased.
> - Fix and proof: depend on a `computed(() => coverage.shift()?.id)`. Unit test with the same shift and a bumped version: tab and query unchanged.
>
> ### F2 WARNING: AC-293 is only partly implemented
> - Where: `summary-model.ts:45-54`, `workload-view.ts:11-15`, `week-summary.ts:62-65`
> - Constraint: SPEC-04-AC-293, AC-292, AC-131
> - Cause: (a) there is no "one refetch" when the workload lacks an assigned employee; (b) the summary tile takes only `workload.data`, not `coverage.over()`.
> - Failure: calendar and phone drop the marks as "unknown", while the full-version tile still shows a count, possibly "0" with no warning icon, until some unrelated refetch.
> - Fix and proof: refetch the workload once on this mismatch; if it persists, render `f-over` as "Not loaded" with retry. Unit test: exactly 2 workload calls, no count in the tile and no marks.
>
> ### F3 WARNING: body scroll lock is never released if the page is destroyed with the drawer open
> - Where: `coverage-page.ts:135-138`
> - Constraint: SPEC-04-AC-122, AC-126, AC-191
> - Failure: at 600-1279 px, open a shift and press browser Back; `/home` keeps `overflow: hidden`.
> - Fix and proof: effect cleanup or `DestroyRef`; test by destroying with the drawer open.
>
> ### F4 WARNING: a `shared` spec imports from a feature
> - Where: `apps/web/src/app/shared/api/coverage-api.spec.ts:4` imports `../../features/coverage/examples.testing`
> - Constraint: `frontend-architecture` dependency direction.
> - Fix and proof: move the example helpers under `shared/api` or read the contract examples directly; a grep for `features/` under `shared/` returns nothing.
>
> ### F5 SUGGESTION: ADR-0008 decision 1 is wider than the code
> `listDepartmentEmployees` uses the default isolation with two statements (`WorkforceDirectory.java:15`, `WorkforceQueries.java:42-61`). No runtime writer of employees today. Set `REPEATABLE_READ` or narrow the ADR wording while it is Proposed.
>
> ### F6 SUGGESTION: two department reads sit outside the shared state handling
> `coverage-controller.ts:103-113`: (a) a failed focus refetch of `listDepartments` with cached data shows no out-of-date marker or retry; (b) a 404 from `listDepartmentEmployees` is missing from `failures`.
>
> ### F7 SUGGESTION: non-reactive state read inside a `computed`
> `team-hours-controller.ts:30-36` reads the plain field `refetchedOnce`. Make it a signal.
>
> Checked with no finding: core-api boundaries; contract version record; web data flow; mock matching; ADR amendments, supersession note and index (ADR-0009 read, not verified against code).
>
> GAP: no diff of `openapi.yaml` against `main`; mock-to-live equivalence not verified. Unread: SPEC-04 API reads, domain rules, calendar, details and team hours criteria beyond grep, edge cases, NFRs, traceability; most of `openapi.yaml`, `contracts/test/**`, fixtures, generated output; core-api domain rules, `scheduling.api`, `access/**`, `shared/**`, seeds, tests except `ArchitectureTest`; most presentational web components, `shell/**`, `features/auth/**`, routes, styles, environments, `angular.json`, `Dockerfile`, most specs; browser scripts, CI workflow, S17 docs other than ADRs, SPEC-01/02/03, ac-map.

## /code-review medium · round 1 · 2026-12-05

> I reviewed the application code inline and ran no tests. I did not read the browser acceptance scripts under `apps/web/scripts/coverage/`, most of the new test files or the `contracts/test` changes in depth.
>
> 1. important · `panel-state.ts:65` · The details panel jumps back to "Assigned" and clears the search when the selected shift's data changes on a refetch (SPEC-04-AC-249, AC-276).
> 2. important · `coverage-page.ts:137` · Page scrolling can stay locked after leaving shift coverage while the drawer is open.
> 3. important · `coverage-page.ts:148` · "Open the first available department" does nothing when the failing department is already the first or only one: it re-selects from the cached list and refetches nothing; errored queries have `retryOnMount: false`, so the cached 404 stays until a full reload.
> 4. nit · `coverage-page.ts:151` · Closing the drawer can leave focus on `body` where buttons are not focused on click (Safari) (SPEC-04-AC-89).
> 5. nit · `calendar-region.ts:94` · The Day view's "today" is computed once and never updates while mounted (SPEC-04-AC-91).
> 6. nit · `calendar-region.ts:47` · From 1024 px the calendar keeps `role="tabpanel"` and `aria-labelledby="view-week"` although no tab list is rendered.

## domain-transaction-reviewer · round 2 · 2026-12-05

> Narrow: F2, F3, F10, static review of commit 9eafd79. **F2: closed.** `assigneesStartingIn` takes `PermittedDepartments` and filters the department and week range; `shifts()` calls no `*Unscoped` read. The ArchUnit rule limits `*Unscoped` calls to `CoverageReadService`, with a negative control.
> **F3: closed.** The following-week branch is covered on PostgreSQL (05:00 `OVERLAP`, 16:59 `REST_VIOLATION`, 17:00 neither, current minutes 0, the 00:00 shift absent from the week list).
> **F10: still open (partial), WARNING.** `TemporaryFailureSetTest.java:93-109`, SPEC-01-AC-390. The `EXHAUST_POOL` part is adequate. Throwing above the pool does matter at the "in the read" and "in the caller snapshot" probes: beneath the pool, HikariCP marks the connection broken for class 08 and 57P01-57P03, the rollback fails and the boundary receives a `TransactionSystemException` that holds the original error. The production code handles that shape (`ProblemWriter.java:91-96`) but no test reaches the branch. Check that would close it: move the throwing wrapper beneath the Hikari pool, assert 503 for each state, and show that the case fails when the `getApplicationException` branch is removed.
> New CRITICAL or WARNING: none. GAP: nothing executed; AC-397, AC-398 not checked for this set.

## architecture-reviewer · round 2 · 2026-12-05

> Narrow, static. F4, F5, F6, F7, F8 closed.
> **F1: still open (partial), WARNING, low data impact.** `coverage-page.ts:125`, `coverage-controller.ts:97-102,112-118`, SPEC-04-AC-44. `directoryRefused` is derived from the live query's error, so it cannot keep the query on when another term of `teamHoursShown` turns false. A 404 in the wide layout, then a resize to 600-1279 px or below 600 px, switches the key to the placeholder, the error disappears and the refused department's cached calendar and names are shown again. Fix: latch the refusal in the controller, keyed by user and department; clear it in `openFirstDepartment`. Proof: a unit test with a 404 at wide width, then 1024 and a phone width.
> New CRITICAL or WARNING: none beyond the F1 residual; no effect loop or request storm. GAP: nothing executed.

## architecture-reviewer · round 3 · 2026-12-05

> **F1: closed** (commit 2aee4b8, static). The latch keeps a directory 404 keyed by user and department; `page()` stays `not-available` at 1024 and phone widths and after switching department and back; another user or department has a different key; `openFirstDepartment` clears the latch only once a first department exists and then resets errored queries. Test gap, not a blocker: no user switch and no `openFirstDepartment` after a directory refusal. New CRITICAL or WARNING: none.

## domain-transaction-reviewer · round 3 · 2026-12-05

> **F10: closed.** Faults are thrown beneath the pool; 503 asserted for all 11 states at the three statement probes and for the real pool timeout; checks #95 and #96 show the test depends on the fix.
> **New F11 (WARNING, breaks a `must` AC):** `TransactionManagerConfiguration.java:21`, `application.yaml:33`; SPEC-01-AC-457, NFR-8, AC-397. `AbstractPlatformTransactionManager` names its logger from `getClass()`, so the `org.springframework.orm.jpa.JpaTransactionManager: OFF` entry no longer applies to the anonymous subclass; a failed commit followed by a failed rollback would log the throwable with exception messages. Fix: set the inherited `logger` to `LogFactory.getLog(JpaTransactionManager.class)`; prove it with a test.
> No loss of isolation, read-only, MANDATORY, nested, rollback-only, lock timeout or write-path behaviour found. **SUGGESTION F12:** Boot's `TransactionManagerCustomizers` are no longer applied; none are configured today.
> GAP: nothing executed; jars not inspected; a commit failure of a read transaction on a lost connection is not probed; the test checks only that the marker is absent from the logs, not AC-397's one event with no throwable.

## architecture-reviewer · owner-change review · 2026-12-06

> Scope: a static read of the code after the owner's changes (head f3cd757); nothing was run.
>
> **F1 · CRITICAL** · `coverage-controller.ts:101-102, 108, 115` (and `:215-221`) · ADR-0010, AC-49, AC-370. `refreshing` is false whenever either new read has failed; `shownShifts` and `shownWorkload` then fall back to the raw `query.data()`, which in TanStack v5 is the previous week (status `success`, `isPlaceholderData() = true`). The user moves to the next week and the workload read fails while shifts is still pending: nothing is inert or dimmed, the old week's shifts show under the new week label, and the shift buttons are clickable. The reverse case leaks the old workload. Fix: private `ownShifts` and `ownWorkload` that return `undefined` for placeholder data, used outside the frame; the same guard for `plan`. Test: shifts pending, workload rejected.
>
> **F2 · WARNING** · `week-summary.ts:64, 69, 71`. `WeekSummary` still reads `coverage.workload.data()` directly while shifts come from the frame; the figures can mix weeks, and lines 69 and 71 have the F1 leak. Fix: `shownWorkload()` and placeholder-aware accessors.
>
> **F3 · WARNING** · `coverage-page.ts:64, 74-77`. The phone overview is never covered or inert; `toggle()` calls `selectShift` without a `refreshing` guard, so a tap on a kept card writes the old week's shift id under the new week's URL and the page shows "Not available". Fix: `inert` on `app-phone-overview`, a guard in `toggle`, a layer on the phone.
>
> **F4 · WARNING** · `calendar-region.ts:58-59` with `coverage-page.ts:71`. The `role="status"` layer is inside the inert host, so it is not announced; `aria-busy="true"` sits on the whole `.cv` wrapper, which holds the week and department controls. Fix: a persistent status element outside the inert regions; `aria-busy` on the inert regions.
>
> **F5 · WARNING** · `coverage-page.ts:67/71/79`. A focused element inside a region that turns inert loses focus to `body`; nothing restores it. Fix: move focus to the week controls when `refreshing` starts and the focus is inside an inert region.
>
> **F6 · WARNING** · `coverage-controller.ts:138-143, 222-226`. `employeesSeen` has no user key and is not cleared when the user goes away; it leaks if the principal changes without the page being destroyed. Fix: store the user, compare it, clear it with the frame.
>
> **F7 · SUGGESTION** · `coverage-controller.ts:199-210`. `visibleSince` is only set when the 250 ms timer fires; a refresh that starts while the layer is visible hides it at once, so the 0.4 s minimum is not honoured. A paused (offline) query stays a placeholder indefinitely, with no retry.
>
> **F8 · SUGGESTION** · `sign-in.ts:44-50, 32-35`. After a successful login the model's password is cleared but the DOM input only on the next render; a poll tick in that window copies the old password back. Fix: stop the watcher after a successful submit.
>
> **F9 · SUGGESTION** · `sign-in.ts:53-58`. A held Enter (`event.repeat`) or an IME confirmation (`event.isComposing`) is not filtered; after a credentials error a held key re-posts the login on every repeat.
>
> **F10 · SUGGESTION** · `app.routes.ts:36, 39`. The routes look correct; unknown paths redirect to `/coverage`. The specs that navigate to `/home` hold only if they use their own route tables (confirm with a run).
>
> Unread: `person-entry.ts`, `team-hours.ts`, the template and CSS of `calendar-region.ts`, `summary-model.ts` beyond a grep, the spec files, `auth-session.ts`, `region-view.ts`, `selection.ts`; the evidence checks #103–#112 and the AC-370–377 and AC-55–59 text. TanStack's placeholder semantics were taken from the v5 documentation.
