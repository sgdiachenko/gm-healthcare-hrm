# Reports: Manual confirmation of one assignment (SPEC-05)

Hand-backs as returned.

## plan-verifier, verify round 1 (2026-12-10)

**Verdict: not closed.** I found no race, replay, audit atomicity or role-denial defect against SPEC-05-AC-1 to AC-32. There is one real code gap, six plan steps miss their done condition, and several evidence rows claim `met` for more than their tests assert. I ran no commands.

Report: /Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/docs/plans/2026-12-09-assignment-confirmation.verification.md

**Most important**
1. **SPEC-01-AC-110 unmet (code gap, missing from the plan).** `AssignmentConfirmation.java:25,49,55` logs `locking_defect` only for 23505, 23P01 and 23503. A 55P03 or 40P01 gets no event, although ADR-0002 line 151 requires one.
2. **SPEC-01-AC-288 partial.** The 500-minute limit and zone run was never done. The evidence says both `met` (line 85) and `not run` (line 89).
3. **SPEC-01-AC-313 / S5.** `deadlock_timeout` is asserted at `@Order(10)`, after the failing races. The `@BeforeAll` named for it is empty (`ConfirmationConcurrencyTest.java:185-188`).
4. **SPEC-05-AC-29 / S4.** Logs are checked only for a success and two of the 409s.
5. **Authorization and concealment variants not asserted:** SPEC-01-AC-245, 246, 250, 252 (no caller scoped to both departments), 433 (no manager scoped only to the other department).

**Open row IDs**
- Steps unmet: S3, S4, S5, S12 (axe does not cover every window state), S14, S16. Steps partial: S10, S11, S15.
- SPEC-05 partial: AC-22, 29, 40, 43, 56, 57, 65, 72, 78, 89, 106, 114, 118, 123, 142, 148.
- SPEC-05 not verified (owner walkthroughs): AC-69, 81, 143.
- Approved rows partial: FR-007, AC-022.
- SPEC-01 in the plan, partial: AC-24, 118, 185, 245, 246, 250, 252, 288, 313, 383, 388, 395, 396, 397, 433, 455. Not verified: AC-82, 253 (an optimization-job criterion, not provable in this slice).
- **SPEC-01 re-check, missing from the plan:**
  - unmet: AC-110
  - partial: AC-114, 236, 398, 458
  - not verified: AC-123, 124, 126, 190, 229, 230, 231, 234, 235, 244, 247, 258, 376, 431, 436, 456
  - already met: AC-125, 127, 131, 188, 233, 240, 378, 393, 412
- Visual: V-1 to V-3 partial (the SPEC-04 page behind the window; owner confirmation owed). V-4 and V-8 not verified, because 13 of the 16 captures predate the S14 fixes.

**ac-map:** no verdict exceeds its evidence mode. The owed columns are incomplete: AC-022 lacks the copy review (SPEC-05-AC-69/143), AC-020 lacks AC-81, and none of the SPEC-01 gaps is listed. The browser-live proof behind AC-012 and AC-013 predates the F5 and S14 changes.

**Missing checks:** the three browser-live scripts were not rerun on the integrated tree; no `npm ci` run is recorded for web or contracts; hosted CI is not recorded.

**Also in the report:** unplanned changes (notably `docs/product/change-requests.md`, with no recorded deviation) and evidence discrepancies (for example, `ConfirmationTest` has 16 tests, not 18). Your task said the spec status was updated in W5, but SPEC-05 still reads "approved" in the spec and in `specs/README.md`, which is correct until verification closes.

Owed as already known: SPEC-05-AC-69, 81, 143; SPEC-01-AC-384, 385; ledger F3.


## security-reviewer, review round 1 (2026-12-10)

## SPEC-05 security review, round 1

Verdict: no CRITICAL or WARNING findings. One SUGGESTION (test gap). I found no exploitable path in the scoped confirmation code. Static reading only; I ran nothing.

### Findings

| F | Severity | path:line | Boundary | Consequence | Defensive assertion to add |
| --- | --- | --- | --- | --- | --- |
| F1 | SUGGESTION (HIGH confidence, test gap, not a live defect) | `/Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/apps/web/src/app/features/coverage/confirm/confirm-controller.spec.ts:293-301` (wiring at `/Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/apps/web/src/app/shared/api/auth-session.ts:106` and `:167`) | Dropping principal-scoped state: notifications that name an employee, and the pending command (SPEC-05-AC-65, AC-137) | The sign-out/session-ended test calls the private `discard(cause)` directly, and notification removal is asserted only for the 401 path. I found no spec that would fail if `this.discard('signed-out')` in `logout()` or `this.discard('replaced')` in `applySession()` were deleted. A later refactor could then show one user's notification, or keep their command, under the next principal. | With one notification and one kept command: (a) call `auth.logout()` and assert `notifications.all()` is empty and `pending.take(USER)` is undefined; (b) drive `revalidate()` to return another principal, or the same user with other roles, and assert the same. |

### Focus items checked, no finding

- **CSRF before role:** `AccessFilter` is added after `CsrfFilter` (`SecurityConfig.java:53`). `ConfirmationTest.java:435-441` asserts 401, then `CSRF_INVALID` for a missing or wrong token, including for the non-manager, then `ACCESS_DENIED`.
- **Filter path matching:** it now matches decoded path patterns. Encoded and dot-segment variants are asserted at `ConfirmationTest.java:456-468`.
- **Scope and concealment:** the shift lookup is scoped in the query and followed by `mayWrite` before any replay lookup. The employee lookup is scoped to the shift's department. The receipt GET authorizes the shift before the assignment lookup and then requires the assignment to belong to that shift. Negative cases are at `ConfirmationTest.java:314-335` and `:592-629`.
- **`ASSIGNMENT_ID_REUSED`:** a stored receipt is returned only on an exact match of source, actor, shift, employee and version, after the URL shift is authorized. The post-rollback re-read uses the same function. The 409 body is static, including for a manager of another department (`ConfirmationTest.java:386-423`).
- **Reason codes:** only enum names leave the server, although evaluation reads the employee's assignments unscoped.
- **Errors and logs:** the new log lines carry only SQLSTATE or class name, code and `traceId`. Audit rows hold IDs, action and `traceId`. The reflected unknown member name is JSON-escaped, and the web client keeps no problem `detail`. No-name assertions exist in `ConfirmationTest.java:558-581` and `ConfirmationFailureTest`.
- **`traceId` and clipboard:** only a 32-character lowercase hex value reaches the UI or clipboard (`traceIdOf`). A clipboard failure is swallowed with no state change.
- **Name rendering:** Angular interpolation only; no `innerHTML` or `bypassSecurityTrust*` in production web code.
- **Notification removal and pending command:** sign-out, ended session and replaced principal all call the discard listeners. The command is held in memory only, dropped on sign-out or replacement, and `take()` drops another user's command. Late answers are ignored through the run and auth-epoch ticket. `login()` calls `clearPrincipal()` without `discard`, but I traced no live-mode path that reaches it with a principal still set.
- **Interceptor change:** a non-GET 403 is now handled by the caller; 401 on any method still ends the session. The server remains authoritative.

### GAP (not read)

- `core-test.diff` in full: I read only parts of `ConfirmationTest.java` and grep hits from `ConfirmationFailureTest.java`. I did not review `ConfirmationConcurrencyTest` or `ConfirmationZoneLimitTest`.
- `contract.diff`, the mock handlers, CSS, and the bodies of the browser scripts (searched for logging of credentials or request data only; none found).
- Parts of `web.diff`: most web spec files, `confirm-table.ts`, `confirm-window.css`, `icon.ts`, `inline-message.ts`, `candidate-list.ts`.
- Surefire summaries and the evidence file: I did not verify that the cited `api-live` tests passed. That is `pending (api-live)` from this lane's point of view and belongs to the main session or plan-verifier.


## domain-transaction-reviewer, review round 1 (2026-12-10)

## domain-transaction review, round 1: SPEC-05 manual confirmation write path

No CRITICAL finding. 2 WARNING, 4 SUGGESTION. This was a static review; I ran no tests and edited no files.

Paths are relative to `/Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/services/core-api/src/`. `…` stands for `java/de/gmhealthcare/hrm`.

| F | Severity | path:line | Rule / AC | Consequence | Check that proves the fix |
| --- | --- | --- | --- | --- | --- |
| F1 | WARNING | `test/…/scheduling/ConfirmationConcurrencyTest.java:461-490` | SPEC-01-AC-286; SPEC-01 line 1496 and "Post-lock reads" (line 1661); ADR-0002 section 12 failing-run rule | The spec requires a failing run for the paused test (`PRE_LOCK_ENTITY_LOAD`: checks use shift data loaded before the lock, and the paused request does not answer `SHIFT_VERSION_CONFLICT`). No such binding or run exists, and the evidence file (line 66) and verification (line 255) mark AC-286 met. The post-lock re-read of version and occupancy therefore has no negative control; `SKIP_POST_LOCK_REREAD` replaces only `findAfterLocks`. | A test binding of `ShiftQueries` whose `occupancy` returns the version and count captured at the pre-lock `find` (thread-local). Run the pause scenario with it, record that the paused request returns something other than `SHIFT_VERSION_CONFLICT` (201), then the passing run. Expressible without any change in `src/main`. |
| F2 | WARNING | `main/…/scheduling/application/AssignmentConfirmation.java:57-68` (branch at 65); no test | ADR-0002 section 6 (23505 re-read: replay or `ASSIGNMENT_ID_REUSED` wins); SPEC-01 mapping table line 1787; AC-234/235 | No test reaches the 23505 path or the `stored.isPresent()` branch of the re-read: the only constraint tests are 23P01 and 23503, both with no stored row. The path is reachable in production: one `assignmentId` sent concurrently for two different shifts and two different employees shares no lock, so the loser gets 23505 on the primary key after rollback. A regression there (500, or `OVERLAP` instead of ID reuse) would pass the suite. | Concurrent api-live test (20 iterations, barrier): same ID, different shifts and employees; expect one 201 and one 409 `ASSIGNMENT_ID_REUSED`, one assignment row, one audit row, loser's shift version unchanged. A rendezvous after `findAfterLocks` forces the interleaving. In the same test assert no active transaction at the re-read (AC-234). |
| F3 | SUGGESTION | `main/…/scheduling/application/AssignmentConfirmation.java:25,51,65-67` | SPEC-01 table lines 1786-1787, AC-274 ("23503 from an `assignment` composite foreign key"), DM-22 (anything else is 500) | Mapping is by SQLSTATE only. A 23505 from another constraint (for example `audit_record UNIQUE (assignment_id)`) with no stored row answers 409 `CANDIDATE_INELIGIBLE`/`OVERLAP`; any 23503 (actor FK, audit FK) answers 404. A server defect would look like a business answer. Practically unreachable today. | Match the constraint name (pair, PK, exclusion, composite FKs) and let the rest fall to `failed`; inject a 23503/23505 from a different constraint and expect the static 500. |
| F4 | SUGGESTION | `main/…/scheduling/application/AssignmentConfirmation.java:58` | SPEC-01-AC-110 (lists 23P01, 40P01, 55P03) | `reread` logs `locking_defect` at ERROR also for the 23505 primary-key race of F2, which the locks were never meant to prevent. A client reusing an ID concurrently produces a false defect signal. ADR-0002 section 6 wording is ambiguous here, so this may be intended. | In the F2 test, assert the intended log behaviour (no `locking_defect` for the PK collision, or a comment/ADR note saying it is intended). |
| F5 | SUGGESTION | `main/…/scheduling/application/AssignmentConfirmationTransaction.java:86, 97-102` | ADR-0002 section 2 "Re-read after the locks" | The comment says nothing from a pre-lock read is used again, but `shift.time()`, `requiredRole`, `requiredQualification`, `requiredHeadcount`, `departmentId` all come from the pre-lock `shifts.find`. No wrong outcome now: it is a plain projection, no P0 writer changes these columns (phantom rule), and version, count, employee facts and assignments are read fresh, as the lock-coverage matrix requires. A future shift writer would inherit a stale read. | Re-read the shift row after the lock and build `ShiftRequirement` from it, or correct the comment and cite the phantom rule. |
| F6 | SUGGESTION | `test/…/scheduling/ConfirmationConcurrencyTest.java:248-250, 447-452` | SPEC-05-AC-11; SPEC-01 NFR-4 (masking) | The OVERLAP passing race cannot detect a missing employee lock: the exclusion constraint answers 23P01, which maps to the same 409 `OVERLAP`. No failing run is recorded for it (stated openly in evidence line 63; plan S5 asked for one per race). Rest and workload races do prove the lock. | Assert that passing runs emit no `locking_defect` event. With `SKIP_EMPLOYEE_LOCK` that assertion fails, which gives the overlap race its failing outcome without dropping the constraint. |

### Checked, no finding
- Lock order and clause: shift then employee, one `ANY(?) ORDER BY id FOR NO KEY UPDATE` statement each, set comparison, `SET LOCAL lock_timeout` first, READ COMMITTED; asserted by statement capture.
- Check order: scoped shift, replay, department-filtered employee, locks, re-read by ID, version, capacity, shared evaluator, insert. Matches SPEC-01 line 1612.
- Replay identity: actor, shift, employee, version and `MANUAL` source; over-`bigint` version never matches; static reuse body.
- Typed outcomes; database exceptions leave the transactional bean and are mapped only after rollback by a non-transactional boundary.
- Atomic assignment, version + 1 and audit (`MANDATORY`); one clock reading; rollback on a failing audit insert is tested.
- New `locking_defect` logging for 40P01 and 55P03: one event with `traceId`, 503, nothing persisted. The additional `request_failure` event is consistent with the spec, since 40P01/55P03 are not in the "temporary database failure" term (line 703) that AC-397's one-event rule covers.
- 503/500 classification matches DM-22.
- Test bindings: `SKIP_SHIFT_LOCK`, `SKIP_EMPLOYEE_LOCK`, `SKIP_POST_LOCK_REREAD` each remove only the protecting port call, with a rendezvous at that point. I found none unfaithful to the production path. `src/main` shows no switch or hook in the reviewed diff.
- No migration change in `core-main.diff`.

### GAP
- GAP: SPEC-01-AC-123, 124, 126, 190, 229-231, 234, 235, 244, 258, 431, 436, 456 are already recorded as not verified (ledger F6, owner decision pending); not re-raised, except that F2 touches 234/235.
- GAP: AC-388/455/395-397 are recorded partial (no `EXHAUST_POOL` run, AC-455 failing runs not recorded, ledger F3).
- GAP: no live 40P01 deadlock; 40P01 is proven by injected SQLSTATE only.
- GAP: not read: surefire summaries, `SqlProbe`, `Fixtures`, `Api`, `NoFaultInjectionInMainTest` body, the rest of the `ArchitectureTest` diff, and the unchanged eligibility domain rules (department, DST and week-boundary behaviour relied on the shared evaluator and the tests that exercise it).

Brief: `/Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/docs/plans/2026-12-09-assignment-confirmation.brief.md`


## architecture-reviewer, review round 1 (2026-12-10)

Architecture review, round 1, SPEC-05. Result: 0 CRITICAL, 2 WARNING, 6 SUGGESTION. All findings come from reading code; I ran nothing. Paths are relative to /Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/.

## Findings

**F1 · WARNING**
- Where: `apps/web/src/app/features/coverage/confirm/confirm-controller.ts:71-75` (also `confirm()` and `tryAgain()`).
- Constraint: SPEC-05-AC-34, AC-40.
- Problem: the phone effect tracks only `phone()` and reads `state()` untracked. If the viewport narrows during `sending`, `checking`, `updating` or `stale-figures` and the state later becomes `changed`, the effect does not run again.
- Consequence: below 600 px the window shows a new review with an enabled "Confirm assignment", and it can send a write. AC-34 says no confirmation action and no window there. The in-flight exception of AC-40 covers the command already sent, not a new one.
- Proof of fix: unit test that sets width 390 while the POST is pending, answers 409 with a still-eligible refetch, and expects no window (or no confirm action) and exactly one POST. It must fail today.

**F2 · WARNING**
- Where: `apps/web/src/app/features/coverage/confirm/committed-write.ts:31`, `apps/web/src/app/features/coverage/coverage-controller.ts:199`, against `contracts/openapi.yaml:1207` and `docs/architecture/api-design-v0.2.md:39`.
- Constraint: contract `ShiftVersion` ("Compare for equality only; no arithmetic or ordering") against SPEC-05-AC-152 (`version` + 1) and ADR-0011 decision 1.
- Consequence: the client now does `BigInt(version) + 1n` in two places, which the executable contract and API design forbid. A server that changes its revision scheme would stay contract-conformant and break the cache write and `awaitingCandidates` (which would then fall into the version-mismatch reconcile). AGENTS.md asks for such a conflict between approved sources to be raised for a decision; ADR-0011 does not mention it.
- Proof of fix: an owner decision, then either the contract description (editorial version step) and API design note state that one committed assignment raises the version by 1, or the client stops predicting it. A targeted grep shows the sources agree.

**F3 · SUGGESTION**
- Where: `docs/adr/0011-post-write-cache-update.md:22` and `:24`; `apps/web/src/app/features/coverage/coverage-page.ts:94,96`; `apps/web/src/app/features/coverage/ui/notification-card.ts:41`.
- Constraint: ADR-0011 decisions 5 and 7; SPEC-05-AC-58, AC-132, AC-133.
- Problem: (a) decision 5 lists 500 and 503 as unknown but not 502/504, which AC-58 and the code include. (b) Decision 7 says one app-level region outside the window and the drawer; the code renders it inside the drawer when one is open, else outside, in the coverage feature.
- Consequence: because the region is destroyed and recreated when the drawer opens or closes, each card's `remaining` resets to 8 s (and the `role=status` text may be announced again). The ADR, still Proposed, describes something else.
- Proof of fix: unit test that advances 5 s, toggles the drawer, advances 3 s and expects the card gone (keep the remaining time in the `Notifications` store); ADR text updated.

**F4 · SUGGESTION**
- Where: `apps/web/src/app/features/coverage/confirm/confirm-queries.ts:40-41` (refetch set).
- Constraint: API design section 11 (invalidate affected queries); SPEC-05-AC-45 and its note that other-shift eligibility may change.
- Problem: the set matches AC-45 and ADR-0011 exactly, but cached candidate lists of other shifts are left as they are. With default `staleTime` 0 they refetch on mount, yet the cached list renders first, and stays if that refetch fails.
- Consequence: a review can be opened on pre-write verdicts and hours for another shift. The server still rejects an ineligible choice, so this affects what is displayed, not integrity.
- Proof of fix: remove (or reset) inactive `getShiftCandidates` queries of that department after a commit; unit test: visit shift B, confirm on shift A, return to B with its read pending, expect no old list or offer.

**F5 · SUGGESTION**
- Where: `apps/web/src/app/features/coverage/confirm/confirm-controller.ts:121-126`.
- Constraint: SPEC-05-AC-73.
- Problem: the "choice cleared after close" rule runs only for `review` and `changed`. A background refetch that moves `shiftVersion` while `failure`, `no-access`, `not-found` or `unverified` is open leaves the choice in place after close, with no announcement. AC-73 says "while the window is open".
- Proof of fix: unit test in the `failure` state: refetch to version 4, close, expect the choice cleared and the announcement (or a spec note limiting AC-73 to the review states, given AC-123).

**F6 · SUGGESTION**
- Where: `apps/web/src/app/features/coverage/confirm/confirm-controller.ts:150`; `apps/web/src/app/shared/api/auth-session.ts:207-210`.
- Constraint: SPEC-05-AC-43, AC-56.
- Problem: `refreshCsrf()` is awaited in state `sending` with no timeout.
- Consequence: a hanging CSRF read leaves the window busy and the navigation lock held although the write was definitively refused; only a reload gets out.
- Proof of fix: unit test with a CSRF read that never answers, expecting the `failure` state after a bounded time (apply `READ_TIMEOUT_MS`, or show the failure first and refresh in the background).

**F7 · SUGGESTION**
- Where: `contracts/mock/handlers.ts` (`outcomeOf` and the `confirmAssignment` branch), `contracts/mock/matches.ts:42-67`.
- Constraint: AC-022, SPEC-05-AC-70; mock and live conformance.
- Problem: a mock 201 for any shift and any employee switches the reads to "Anna confirmed on the fixture night". The receipt echoes the command.
- Consequence: in a mock demo, confirming someone else (for example on the Friday early shift) shows the assignment, then the refetch removes it and adds Anna to Monday night. The behavior is only implicit in `contracts/AGENTS.md:33`.
- Proof of fix: set the outcome only when the path `shiftId` is the fixture night (a path parameter, so request bodies still decide nothing), or document the limit; mock test that a POST for another shift leaves the night at version 3.

**F8 · SUGGESTION**
- Where: `services/core-api/src/test/java/de/gmhealthcare/hrm/architecture/ArchitectureTest.java:52-60`.
- Constraint: `spring-backend-architecture`, Enforcement (add an executable rule once production cross-context calls exist).
- Problem: only audit persistence, access web and the employee lock are enforced. Nothing stops `scheduling` from importing `workforce.persistence` or `workforce.application`, or another context from reaching `scheduling.application`.
- Consequence: the `api`-only boundary stays a reviewer convention. The current diff does respect it.
- Proof of fix: one ArchUnit rule "a context depends on another context only through its `api` package (and `shared`)", with a negative-control fixture.

## Checked, no finding
- Contract: examples only, no change to operations, schemas or codes; 1.1.0 to 1.1.1 as editorial/patch matches the change.
- Generated client is used only through `shared/api`; 2xx bodies are zod-validated; problem `detail` is dropped. I saw no import against the `shell → features → shared → api` direction.
- Query keys reuse the `coverageKeys` factory; the refetch set is shifts, candidates of the shift and workload for the frozen intent's department and week.
- Frozen intent, new `assignmentId` per confirmation, resend of the stored command only on request, no resend after 409, 3-attempt reconciliation, memory-only pending command, epoch ticket and release of the navigation lock on principal discard follow ADR-0011 and the spec.
- `scheduling` reaches other contexts through `access.api`, `audit.api` and `workforce.api`; `audit.persistence` is closed by ArchUnit; the controller maps typed outcomes only; eligibility goes through the shared `SchedulingRules.evaluate`.

## GAPs (not verified)
- No tests, builds, browser scripts or response-conformance validation were run; I relied on neither their results nor a full read of the evidence file.
- Not read: `core-test.diff`, the browser scripts (beyond a grep for AC-40), the generated client and zod output, the generated example JSON files, the full `openapi.yaml` response sections, ADR-0002.
- Mock-to-live parity was compared by reading only; hosted CI was not checked.
- Lock order, transaction semantics and authorization are left to the domain-transaction and security lanes.


## plan-verifier, verify round 2 (2026-12-10)

Round 2 verdict: **Not closed.** The SPEC-01-AC-110 code defect is fixed, with a failing run recorded before the fix (#30). Of 28 rows claimed `met`, 23 are confirmed and 5 are `partial`. I ran no commands.

Claimed `met`, actually `partial`:
- **SPEC-01-AC-24**: the `OPTIMIZATION` case (`ConfirmationTest.java:687-691`) binds `expected_shift_version = 1`, which the check constraint forbids for that source (`V001__workforce_access_scheduling.sql:120`). It gets 23514 with or without the actor requirement. Owed: pass a null version for that case.
- **SPEC-01-AC-383**: 53200 and 57014 now run, but "body otherwise equal for every cause" is never asserted. Owed: compare those bodies and the 42501 body without `traceId`.
- **SPEC-01-AC-458**: the member list is asserted for 55P03 only (`ConfirmationFailureTest.java:235-236`). Owed: the same for 40P01 and the temporary set. Contract conformance does not cover it, because `Problem` allows `reasonCodes`.
- **SPEC-05-AC-43**: `confirm.mjs:687-692` attempts no navigation while "updating", so a wrongly held navigation lock would pass. The code itself is correct. Owed: one Back or in-app navigation in that state.
- **SPEC-05-AC-78**: axe now covers 13 window states, but nothing asserts 3:1 non-text contrast or the unobscured focus indicator (SC 2.4.11). Six of the nine SPEC-04 NFR-1 viewports from 600 px up are not scanned.

Honesty of the remaining `partial` / `not verified` rows:
- **SPEC-01-AC-398** stays `partial`, but its statement is wrong for the temporary cases: `ConfirmationFailureTest.java:336` asserts the log lacks "injected", while the fault throws "sensitive-marker" (`BeneathPoolFaults.java:75`). That assertion cannot fail. Owed: assert absence of "sensitive-marker".
- SPEC-05-AC-57, AC-142, AC-148 and SPEC-01-AC-185, 236, 388, 395 to 397, 455 are honest `partial` rows (AC-148 also lacks the AC-75 focus-target assertion).
- SPEC-01-AC-123, 124, 126, 190, 229, 230, 231, 234, 235, 244, 258, 431, 436, 456 are honestly `not verified` (ledger F6, owner decision).

Open row IDs in this scope: SPEC-01-AC-24, 383, 398, 458; SPEC-05-AC-43, 78; the honest partials and the 14 unverified IDs above. Plan steps, the visual gate and the ac-map were not re-checked; S10 and S12 rest partly on SPEC-05-AC-43 and AC-78.

Report ("Round 2" section appended, round 1 text kept; the file was rewritten whole because I had no edit tool, so a `git diff` or a quick look at the round 1 part is worthwhile if it matters, as the file is untracked): `/Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/docs/plans/2026-12-09-assignment-confirmation.verification.md`

## /code-review (medium), review round 1 (2026-12-10)

I reviewed this inline (4 angles, no verify pass), so these findings come from reading the code; I ran no tests or reproductions. I left out the items you listed as already reported.

```json
[
  {
    "file": "apps/web/src/app/features/coverage/confirm/confirm-controller.ts",
    "line": 135,
    "summary": "If the session ends while the first POST is still in flight, the command is forgotten and never checked after the user signs in again. `send` does not call `pending.keep` (only `check` does), so a 401 from a parallel read or the focus revalidation runs `reset()` with nothing stored (SPEC-05-AC-65). Fix: keep the command before sending and discard it on a definitive answer, deciding explicitly what happens when the POST itself answers 401.",
    "failure_scenario": "The manager presses Confirm and the server commits, but the response is slow. A tab-focus session read answers 401, the epoch changes and the late POST answer is ignored. After sign-in there is no reconciliation and no message about whether the assignment was saved.",
    "severity": "important"
  },
  {
    "file": "services/core-api/src/main/java/de/gmhealthcare/hrm/scheduling/web/AssignmentController.java",
    "line": 47,
    "summary": "A confirmation sent with an Accept header that excludes JSON can commit the assignment and still answer 500. The mapping declares no `produces`, so content negotiation fails only after `confirmation.confirm` has returned, and the catch-all in `ClosedProblemAdvice` turns `HttpMediaTypeNotAcceptableException` into INTERNAL_ERROR. Fix: add `produces = application/json` to the mapping so the request is rejected before the handler runs, and map that exception to a 4xx problem.",
    "failure_scenario": "An authenticated POST with valid CSRF and `Accept: text/html` inserts the assignment, bumps the shift version and writes the audit row. The receipt cannot be serialized, so the caller gets 500 and a request_failure log entry for a write that succeeded.",
    "severity": "important"
  },
  {
    "file": "apps/web/src/app/features/coverage/confirm/confirm-preview.ts",
    "line": 51,
    "summary": "Success notifications can be squeezed to nothing or pushed above the screen when the \"If confirmed\" block sits high in the viewport or is scrolled past it. `floor` is `innerHeight - host.top` with only a lower bound, so a top near or below 0 makes the region's `bottom` as large as the viewport or larger and its `max-height` calc zero or negative. Fix: clamp the floor so the region keeps a usable height, and use 0 when the block is outside the viewport.",
    "failure_scenario": "On a short window the user chooses another candidate while a success notification is showing, then scrolls until the block's top passes the top edge. `floor` exceeds `innerHeight`, the notification disappears from view, and its 8 s timer keeps running.",
    "severity": "important"
  },
  {
    "file": "apps/web/src/app/shared/layout/navigation-lock.ts",
    "line": 10,
    "summary": "The navigation lock also refuses the page's own URL corrections while a write is being sent or checked, and nothing retries them. `CoverageController` writes defaults and clears a vanished shift through `router.navigate`; for the latter it sets `confirmed = null` before navigating. Fix: let `replaceUrl` corrections from the controller pass, or re-run them when the lock is released.",
    "failure_scenario": "A background refetch during `sending` no longer contains the selected shift. `selectShift(null)` is cancelled, so after the write ends the URL still names the unknown shift and the page stays in 'not-available'. Likewise, a check resumed after sign-in on a bare `/coverage` URL can block the default department and week from being written.",
    "severity": "important"
  },
  {
    "file": "apps/web/src/app/features/coverage/confirm/confirm-controller.ts",
    "line": 149,
    "summary": "After a 403 ACCESS_DENIED on confirm, the page keeps offering \"Review assignment\" to a user whose role was removed. The interceptor now ignores 403 on non-GET requests, and the `no-access` branch neither re-reads the session nor clears the choice. Fix: call `auth.revalidate()` in this branch.",
    "failure_scenario": "A manager's role is changed to viewer while the page is open. Confirm shows the no-permission message, but after Close the candidate is still selected and the action is still offered, so every retry fails the same way until a tab-focus revalidation happens.",
    "severity": "nit"
  },
  {
    "file": "services/core-api/src/main/java/de/gmhealthcare/hrm/scheduling/application/AssignmentConfirmationTransaction.java",
    "line": 101,
    "summary": "Eligibility is evaluated with the shift's time, role and qualification as read before the row lock, although the comment says no pre-lock read is used again. Only version and headcount are re-read through `occupancy`, while `insertManual` copies the interval from the locked row. services/core-api/AGENTS.md asks for an \"authoritative re-read\" after the locks. Fix: re-read the shift row after `shiftLock.lock` and build `ShiftRequirement` and the week from it.",
    "failure_scenario": "A writer that changes a shift's time or requirement without raising `version` (no such endpoint was seen, but a data fix or a later feature could) commits between `shifts.find` and the lock. The version check passes, rules run on the old interval and the assignment is stored with the new one.",
    "severity": "nit"
  },
  {
    "file": "contracts/mock/handlers.ts",
    "line": 237,
    "summary": "In the mock, confirming any shift makes the reads show the ICU night shift as the one that changed. `write.outcome` is set from the response alone, ignoring `params.shiftId`, and `afterWrite` always serves the night-shift state. Fix: change the outcome only when the confirmed shift is the fixture night shift.",
    "failure_scenario": "In the mock build the user confirms a candidate on the Friday early shift. The client shows it as assigned, then the refetched `icuWeek` removes that assignment and shows a new one on the Monday night shift.",
    "severity": "nit"
  }
]
```
