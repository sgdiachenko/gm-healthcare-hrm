# Reviewer and verifier hand-backs: assignment-removal (CR-006)

Verbatim reports of the agents, with agent, round and date (docs/harness/delivery.md, Phase 4 and 5). The plan-verifier's own reports are in `2026-12-14-assignment-removal.verification.md` (round 2 rewrote the file with the requested rows updated).

## plan-verifier, round 1, 2026-12-15

Verdict: not closed, round 1 of 2.

Report: docs/plans/2026-12-14-assignment-removal.verification.md

Met
- FR-008, BR-013 and AC-023 to AC-027 and AC-029 are met at api-live. Tests exist for role, scope, the start-time boundary, replay, version and the 20-iteration races, and verify ran 197 tests green.
- BR-001, 003, 006 to 010 and 012 are met. FR-003 to FR-007 are met; FR-007 is partial in the UI.
- The static check for direct reads of the assignment table matches the plan.

Open rows
- AC-028: partial. Owed checks are SPEC-06-AC-28, 49, 51, 52 and 53 (Timefold slice).
- S12 (parity gate): unmet. No comparison with the five SPEC-05 confirm frames is recorded, and none was supplied, so SPEC-06-AC-131 to 133 are not verified visually. VoiceOver (AC-100, 116) was not run.
- S9: partial. The a11y script has no removal states. The remove script runs on the intercepted build, not `start:mock`.
- S1: partial. API design section 11 was not written, which the owner already accepted.
- S14: open. Reviews are pending and the review ledger is empty.
- Visual rows, unmet: V2 assigned-empty (the pair shows the old SPEC-04 arrangement, while the evidence says it was closed); V6 figures-not-updated ("Try again" is secondary instead of primary, a support reference line was added, and a stale-plan banner shows behind the window); V7 not-available (the chosen card stays open with its buttons clipped, where the frame shows the choice cleared).
- Visual rows, not verified: V3, V4 and V5 (already-removed, shift-started, unknown-notfound). The app captures show no window.
- Compared: all 17 pairs at 1280 only.

Deferred: CR-007 (SPEC-06-AC-14, 15, 16, 61, optional part of 119); CR-008.

Other findings
- Unplanned: `docs/product/change-requests.md` and `specs/README.md` are outside the owned paths. The confirm-card focus ring change affects the SPEC-05 card.
- Discrepancies: schema test counts do not reconcile (evidence says 26/26, surefire lists 13 + 6); the `hrm-s13b` live-run timeout has an unproven cause; AC-104 ran under libfaketime; the evidence file's AC status table is nearly empty.
- Missing checks: no `git diff --stat` for V001 to V006 is recorded.

(Main-session note: V2, V3, V4, V5 and V7 came from stale or badly timed captures made by the main session, not from the app; recaptured, see the evidence Log.)

## plan-verifier, round 2, 2026-12-15

Verdict: not closed. Round 1 code-level and stale-capture findings are closed; the remaining items are open for the owner or reviewers.

Closed this round
- V2, V3, V4, V7: met. The recaptured pairs show the drawn state.
- V8 to V10: unchanged, accepted or met as in round 1.
- V11 to V13: met. The SPEC-05 pairs at 1024 and 768 (review and conflict-changed) match the frames: same shell, table and footer, plus the reason field. SPEC-06-AC-131 and 132 are met visually at these widths.
- V15: SPEC-06-AC-133 (zero balance) is met by unit test only. It is not a visual verdict.
- S3: met. Check 25 shows no change to V001-V006 or the seed files.
- AC status table: now filled in the evidence.
- Unplanned changes: now listed in the evidence section. `specs/README.md` and the shared SPEC-05 card files are still outside the plan's owned paths.

Open row IDs
- V5 and V6: not verified, reason "plan ↔ baseline conflict (spec text vs frame)". The frames draw "Try again" primary; SPEC-06-AC-148 and AC-151 say both buttons are secondary. I did not pick a side. In V6 the support reference and the "This plan may be out of date" banner are allowed by the spec text and are not defects.
- V14: not verified for the pinned footer at 640 x 400. The app capture is scrolled to the top and shows no footer. Name wrapping is met. A capture scrolled to the end would close it.
- S12: partial. Waiting on V5/V6, V14 and VoiceOver (SPEC-06-AC-100 and 116, manual, not run).
- S9: partial. `browser-mock-a11y.mjs` has no removal states; the equivalent coverage is in `remove.mjs` 41/41.
- AC-028: partial. SPEC-06-AC-28, 49, 51, 52 and 53 are owed to the Timefold slice.
- S14: reviews pending.
- Deferred or conditional: CR-007 criteria, and AC-104, whose live run used libfaketime.
- Note only: the schema test counts (check 26 gives 6 + 13 = 19; the "26/26" in Log S6 stays unreconciled).

## security-reviewer, round 1, 2026-12-15

Security review, round 1, slice assignment-removal (CR-006). Verdict: no CRITICAL or WARNING findings. Two SUGGESTIONs and the GAP rows below.

Evidence is by reading code and tests plus the logs. I ran nothing. mvn-verify.log ends in BUILD SUCCESS with no failed or errored test lines. I did not open surefire-summary.txt or s13/*.log.

Checked and holding
- Role (A01/A06). `AccessFilter.java:58` refuses every POST from a non-STAFFING_MANAGER with 403 ACCESS_DENIED. `AssignmentRemoval.java:31` repeats the check on the caller snapshot. The role check does not depend on whether the shift or assignment exists. `RemovalApiTest` ac3 covers random and malformed IDs, malformed bodies, and percent-encoded segments (`%72emoval`, `%61ssignments`, `%61pi`, `%73hifts`). Literal dot segments get 400 from the servlet container, for the department manager and for mara.
- CSRF and authentication order. ac4 shows CSRF_INVALID (missing or wrong token) wins over role and scope, 401 comes for no session, and a disabled user gets 401.
- Scope and concealment. `AssignmentRemovalTransaction.java:58-59` looks the shift up with `caller.scope()` and also requires `mayWrite(departmentId)`. `findInShift` (line 62) binds the assignment to that shift. After the locks, line 72 re-checks that the assignment belongs to the shift. Unknown shift, unknown assignment, another shift's assignment, another department's assignment, a manager of another department, and a removed assignment from a non-exact replay all return the same static 404. ac5, ac6, ac7 and ac19 compare the whole body without traceId. ac22 shows that reusing a removed ID on confirm returns the same 409 for another employee, shift or actor.
- Replay authorization. `replayOrNotFound` (line 96) runs only after scope, shift and assignment lookup. It requires the same actor and the same category. Another in-scope manager gets 404, so nothing leaks about who removed it.
- Order of checks. Exact replay comes first, then active, then SHIFT_STARTED, then version, all after the locks. The clock is read once, so the start decision, `removed_at` and the audit `occurred_at` use one value. `removedAt` cannot be set by the client, because `REMOVAL_MEMBERS` accepts only `expectedShiftVersion` and `reasonCategory`, and unknown members get 400 (ac10).
- Input validation (A05). `RequestFields.bodyChoice` accepts a closed enum string only, and `pathId` accepts UUID text only. The error detail names the field and never the value; ac10 plants a "SECRET" marker and asserts it never appears. All SQL uses bound parameters (`AssignmentStore.markRemoved`, `AuditStore.insert`).
- Database grants and triggers (V007). The runtime role gets only `UPDATE (removed_at, removed_by_user_id, removal_reason)`. The BEFORE UPDATE trigger (`V007:48-68`) allows only the one-way NULL-to-set change and compares every other column. The BEFORE DELETE trigger refuses all deletes. The CHECK constraint closes the reason set. The view `active_assignment` uses `security_invoker` with a SELECT grant only. `audit_record` has UNIQUE (assignment_id, action), so a double audit row is impossible. `RemovalSchemaTest` exists; I did not read it.
- Audit and logs (A09). The audit row is written in the same transaction (`AuditLog` is MANDATORY propagation). It carries the actor, assignment ID, trace ID and the closed category, never a name. ac35 rolls back the whole removal when the audit insert fails. ac30 and ac37 assert that a SQL marker, names, the body, and `MISTAKEN_ASSIGNMENT` or `reasonCategory` do not appear in the response or the logs. The `locking_defect` log line holds only the SQLSTATE and traceId.
- Failure mapping (A10). The database exception is mapped to 503 or 500 only after the rollback, in the non-transactional boundary (`AssignmentRemoval.java:34-45`). Responses carry no detail; ac29 shows 503 with no "55P03" or "lock" text, and a repeat then commits once.
- Read side. `getAssignment` keeps its scope and read rules, and `removedAt` is omitted while null. The reads and rule inputs now use `active_assignment` (`ShiftQueries`), so a removed row cannot count toward coverage or rule checks.
- Web client. `remove-copy.ts` and `remove-states.ts` show fixed copy. The traceId is shown only if it matches `/^[0-9a-f]{32}$/`, through the support-reference component. No `bypassSecurityTrust`, `innerHTML`, `localStorage`, `sessionStorage` or `console` in `remove/`. `remove-outcome.ts` maps by status and code only. A 404 maps to the generic not-available outcome. The pending-unknown-outcome command is held in memory only (`pending-removal.ts`). It is dropped on sign-out or reload, and `take(userId)` hands it back only to the same user. No session secret or personal field is stored.

Findings
- F1 · SUGGESTION · `apps/web/src/app/features/coverage/remove/remove-outcome.ts:26-31` · Browser failure-mapping boundary · An unexpected 4xx answer, such as 400, 405, 406 or 415, falls into a generic `failure` outcome. Nothing leaks, because only a valid traceId is shown. The one 400 detail the client reads is `namesReasonCategory` (in `coverage-api.ts`), which is used only to pick copy. Assertion to verify: a unit test that a 400 with a hostile `detail` or `code` string renders only the fixed failure copy. I did not see one in `remove-controller.spec.ts` or `remove-logic.spec.ts`, but I only grepped those files.
- F2 · SUGGESTION · `services/core-api/src/main/resources/db/migration/V007__assignment_removal.sql:46` · Database grant boundary · The column-level UPDATE grant plus the trigger enforce one-way removal. The grant for removing the old overlap guard and the unique constraint is inside a DO block that matches by constraint definition. Assertion to verify: after migrating, exactly one partial unique index and one EXCLUDE constraint exist on `assignment`, and `hrm_runtime` has no DELETE or TRUNCATE privilege. `RemovalSchemaTest` probably covers this, but I did not open it.

GAP (not read or not verified)
- `RemovalSchemaTest`, `RemovalConcurrencyTest`, `RemovalActiveOnlyTest`, `RemovalSupport` and `Scene`: only the names were listed; I did not read their content.
- `RemovalRules.java`, `RemovalReceipt.java`, `RemoveOutcome.java`, `ProblemWriter` and the `problems.resourceNotFound` implementation. The static 404 is relied on from the test assertions (identical bodies without traceId), not read in source.
- `AccessService.callerSnapshot` and `ShiftQueries.find` and `findInShift` bodies. Scope is confirmed only through the behavior of the tests.
- The Spring Security chain for CSRF, session fixation, security headers, and `Cache-Control: no-store`. ac4 and RemovalApiTest assert CSRF and no-store; the configuration was not read.
- The web files `remove-controller.ts`, `remove-window.ts`, `reason-select.ts`, `assigned-list.ts`, `committed-removal.ts`, `remove-queries.ts`, `coverage-api.ts` outside the grepped lines, and the scripts `remove.mjs`, `remove-live.mjs`, `support.mjs`. Browser-script login logging was not inspected.
- `contracts/openapi.yaml` and the mock handlers. I did not compare the contract's 403, 404 and 409 shapes with the controller.
- `surefire-summary.txt`, `s13/*.log`, the evidence and plan files, and SPEC-06, ADR-0002 section 10 and ADR-0012. I reviewed against the brief, the code and the tests, not against those documents.
- pending (api-live): CSRF, 401 and 403 ordering against the real proxy build, and `Cache-Control` on error responses. The s13 live logs were not opened. Browser-side cookie attributes `HttpOnly`, `Secure` and `SameSite` for the libfaketime run are likewise unverified.

## domain-transaction-reviewer, round 1, 2026-12-15

Domain-transaction review, round 1, slice assignment-removal (CR-006). Result: no CRITICAL findings. Two WARNINGs (test strength, not a code defect I could demonstrate) and three SUGGESTIONs.

What held up on my reading
- V007 is forward-only, and the new partial unique index and partial exclusion constraint are created before the old ones are dropped, in one transaction. The old constraint names are looked up, not assumed. The migration raises if no overlap guard is left. RemovalSchemaTest applies V007 over V001 to V003 data and over the demo seed V004 to V006.
- The CHECK `assignment_removal_check` combines the three removal columns correctly. The column-scoped `UPDATE` grant is limited to those three columns. The update trigger blocks un-removal, partial sets and edits of the other columns. The delete trigger applies to the owner role too.
- Transaction order in `AssignmentRemovalTransaction` is: scoped shift lookup, shift lock, employee lock (`FOR NO KEY UPDATE`), fresh re-read, then replay, active, `SHIFT_STARTED`, version. It runs at READ COMMITTED with no job lock and no external call. Audit, version +1 and the removal update are in one transaction. `now` is read once and truncated to microseconds, so `removed_at` and `occurred_at` match.
- Replay is decided before the stale checks. A non-exact request for a removed ID gives the same static 404, so nothing leaks.
- `expected != occupancy.version()` compares a `Long` with a primitive `long`, so it unboxes correctly.
- Every rule input I saw in `ShiftQueries` reads `active_assignment`. The only direct table uses are in `AssignmentStore`: the by-ID read, the insert and the removal update.
- Tests passed: 197 tests, BUILD SUCCESS. Failing runs with `SKIP_SHIFT_LOCK` produced the failing outcome in 20 of 20 iterations for two-removals and for removal-vs-confirm (mvn-verify.log lines 1009-1010).

F1 · WARNING · `services/core-api/src/test/java/de/gmhealthcare/hrm/scheduling/RemovalConcurrencyTest.java:285-364, 368-406` (the passing runs) · SPEC-06-AC-26, AC-27, AC-33, NFR-1, ADR-0002 section 12
- Consequence: the passing races only ever run in one order. The log shows `removal-vs-confirm removalWon=20 confirmWon=0` (line 1014), `freed-slot versionConflict=20 full=0` (line 1016) and `removalFirst=20 confirmationFirst=0` (line 1017). So these paths were never run: the confirmation locking first, which gives `SHIFT_FULL` on a full shift; the confirmation locking first on the overlap race, which gives `CANDIDATE_INELIGIBLE` with `OVERLAP`; the removal waiting behind a confirmation that holds the shift lock. The comments and display names say "either order". They do not hold.
- Check that proves the fix: force both orders. Use the existing rendezvous hook, or a holder connection that takes the shift lock before releasing the request that must go second. Then assert each branch occurred at least once. Alternatively, run two deterministic variants, one per order.

F2 · WARNING · `RemovalConcurrencyTest.java` (header comment lines 55-59) and `AssignmentRemovalTransaction.java:67-73` · SPEC-06-AC-18, AC-25, AC-27, NFR-1
- Consequence: the employee lock and the post-lock re-read of the removal have no failing run. The brief admits this. AC-27 also cannot show that the removal's employee lock matters, because the new exclusion constraint on active rows would stop two overlapping active rows anyway. A removal that dropped the employee lock, or the re-read, could pass today. For AC-25, a missing re-read would give 500 through the `IllegalStateException` on `markRemoved != 1`. The race test would catch that 500 only by luck of timing.
- Check that proves the fix: add test bindings `SKIP_EMPLOYEE_LOCK` and `SKIP_POST_LOCK_REREAD` for the removal path, as `ConfirmationConcurrencyTest` already has. Record a failing run with the outcome. If a failing run cannot be built, record the limit in the evidence file under the `ADR-0002` section 12 exception.

F3 · SUGGESTION · `V007__assignment_removal.sql:108` · ADR-0012 section 4
- Consequence: replacing `UNIQUE (assignment_id)` with `UNIQUE (assignment_id, action)` also allows one assignment to carry both `ASSIGNMENT_CONFIRMED` and `PROPOSAL_ASSIGNMENT_APPLIED` audit rows. The old constraint forbade that. It is weaker than needed.
- Check that proves the fix: a partial unique index over the two creation actions, `(assignment_id) WHERE action IN ('ASSIGNMENT_CONFIRMED','PROPOSAL_ASSIGNMENT_APPLIED')`, plus a `RemovalSchemaTest` case that inserts both and expects 23505.

F4 · SUGGESTION · `services/core-api/src/test/java/de/gmhealthcare/hrm/architecture/ActiveAssignmentOnlyTest.java:20` · SPEC-06-AC-45
- Consequence: the regex `(FROM|JOIN|INTO|UPDATE)\s+assignment\b` misses comma joins (`FROM shift s, assignment a`) and `public.assignment`. It only walks `.java` files and non-`db/` `.sql` files. The check `allowedUses == 3` counts uses and does not identify statements, so a swapped use inside `AssignmentStore` would pass.
- Check that proves the fix: extend the pattern to `,\s*(public\.)?assignment\b` and the schema-qualified form, with a negative control for each.

F5 · SUGGESTION · `services/core-api/src/main/java/de/gmhealthcare/hrm/scheduling/domain/RemovalRules.java:18` · ddd-conventions rule 7 (no ceremony)
- Consequence: `reasonRequired(UUID)` is a hook that is always true and is not used by the transaction. It is harmless. The CR-007 hook is documented in the Javadoc.
- Check that proves the fix: remove it until CR-007 needs it, or keep it and add a use or a test.

GAP rows (not read, or not verifiable by me)
- I did not read `RemovalReceipt.java`, `RemoveCommand.java` and `RemoveOutcome.java`. Only the glob result and the usage in the transaction and controller were checked.
- I did not read the full `AssignmentConfirmationTransaction`, so I did not verify that confirmation revalidation uses `active_assignment` through every path. I relied on the `ShiftQueries` diff and `RemovalActiveOnlyTest`.
- `ShiftLock`, `WorkforceLocks`, `LockWaitProperties` and `AssignmentStore.findAfterLocks` were not read in full. I assumed `findAfterLocks` is a fresh statement.
- I did not read `RemovalSupport`, `Scene`, `TestClock` or `SqlProbe`. `SchemaIntegrationTest` was checked only by grep (the privilege allow-list line 221).
- I could not see the V001 `assignment` column list. The update trigger's `ROW(...)` comparison omits any column other than the ten it names. The runtime grant covers the three removal columns only, so the runtime role is safe. An owner-role edit of an unlisted column would pass the trigger.
- Not read: ADR-0012, the spec, the plan, the evidence file, the verification report, API design section 11, `ProblemWriter` and the problem mapping. Not read: the web lane, the contract, and the surefire XML.
- Not verifiable: the optimization apply path (AC-028) does not exist yet. Its use of `active_assignment` and lock order cannot be checked in this round.

## architecture-reviewer, round 1, 2026-12-15

Architecture review, round 1 of 3, slice assignment-removal (CR-006). Verdict: no CRITICAL findings. 3 WARNING, 4 SUGGESTION, 4 GAP.

Contract classification (`api-contract-governance`): 1.1.2 to 1.2.0.
- New operation `removeAssignment`: compatible.
- `AssignedEmployee.assignmentId` as a required response property: compatible for consumers. It is a response-only addition, and the mock, fixtures and V005 all read the same `assignment-ids.ts`.
- `removedAt` on the `getAssignment` body: optional, omitted rather than null, so compatible.
- `ProblemCode.SHIFT_STARTED`: breaking for clients with a closed zod enum.
- The owner accepted that enum addition with a minor step (SPEC-06 R8, 2026-12-14). A minor step therefore matches the approval, and I do not raise it as CRITICAL (F1 is about the wording).
- `removeAssignment` reuses the confirmation conventions: 200 replay and 201 create, a Location header, CSRF security, 404 for unknown, other-department or already-removed, and 409 for `SHIFT_VERSION_CONFLICT` or `SHIFT_STARTED`.

Findings:

| ID | Severity | Location | Constraint | Consequence | Verification |
| --- | --- | --- | --- | --- | --- |
| F1 | WARNING | `contracts/openapi.yaml`, ProblemCode enum and the 409 description of `removeAssignment` (diff lines 153 and 266) | api-contract-governance, section 2 | The enum value is breaking, yet the contract says only "SHIFT_STARTED: the shift has started". The breaking note lives in `contracts/AGENTS.md` and SPEC-06 R8, not in `info` or the changelog. A consumer reading the contract sees a plain minor bump. | Add one line in `info.description` or the changelog naming the closed-enum point and R8. Show that a client with the old enum fails the zod parse of a `SHIFT_STARTED` body, or state that this is accepted. |
| F2 | WARNING | `apps/web/src/app/features/coverage/remove/remove-controller.ts:305-306`; `confirm/confirm-controller.ts:242-243` | frontend-architecture rule 5 (UI state as signals, one owner) | Both controllers overwrite the shared `coverage.confirmOpen` flag and `lock.held` with `show()`, and the last writer wins. Today both are reset together, so I found no failing path. A later `reset()` or `show(closed)` of the idle controller would clear the busy flag of the other. That would release the navigation lock during an in-flight removal, or re-enable the version-reconcile effect behind an open window. | Derive both flags as a `computed` of the two controller states, or count open windows. Add a spec: confirm idle, remove `sending`, `confirm.reset()`, then `lock.held` must stay true. |
| F3 | WARNING | `apps/web/src/app/shared/api/coverage-api.ts:85, 92-96` | contract conformance; frontend-architecture rule 8 | `removeAssignment` casts with `as unknown as Promise<RemovalAnswer>`, and `answer()` parses with `RemoveAssignment201Response` but types the receipt as `AssignmentReceipt & AssignmentRemovalReceipt`. The compiler no longer checks the removal-receipt shape. A contract change to the receipt would not break the build. The 200 replay shares the 201 schema, which is correct only because the bodies are identical. | Make `answer<R>` generic over the receipt type and drop the cast. Add a spec that a 200 replay body is validated with the removal-receipt schema. |
| F4 | SUGGESTION | `remove/remove-window.ts:74-137` against `confirm/confirm-window.ts:76-141` | frontend-architecture, splitting | About 60 lines are duplicated: opening focus, the 100 ms inert delay, `blockBackground`, `keepFocus`, the beforeunload guard and the focus return. Accessibility fixes (VoiceOver ordering, AC-100 and AC-116 are still owed) must now be applied twice. `giveFocusBack` is the only part shared. | Extract a shared window-shell directive or helper. Both window specs should still pass unchanged. |
| F5 | SUGGESTION | `remove/remove-controller.ts` (`send`, `check`, `ticket`, `pending`) against the confirm controller | frontend-architecture rule 4 | The unknown-outcome loop and `RECONCILE_DELAYS_MS` are reused, but the state machine is copied. Evidence S7 already lists divergences (a 409 refetch without the shift treated as 404, and a 403 Close that also refetches departments). | Optional. If left as is, record in the module INSIGHTS file which differences are intended. |
| F6 | SUGGESTION | `contracts/openapi.yaml`, example `AssignmentReceiptDavidRemoved` (diff lines 285-292) | contract examples | `removedAt` (10:05:12Z) is earlier than `confirmedAt` (12:00:00Z). The example is schema-valid, but it shows an impossible timeline to consumers. | Set `removedAt` after `confirmedAt`, or `confirmedAt` before it. Re-run `contracts` lint and the mock tests. |
| F7 | SUGGESTION | `scheduling/domain/RemovalRules.java:18-29` | spring-backend-architecture rule 7 (no ceremony) | `reasonRequired(UUID)` always returns true and has no callers. `reasonRequiredEverywhere()` is the only use. This is a placeholder for CR-007 with no second implementation. | Drop `reasonRequired(UUID)` until CR-007 needs it. |

Checked and consistent:
- Backend layering: the `web` controller calls the `application` service. `AssignmentRemoval` (non-transactional, role check, SQLSTATE mapping after rollback) and `AssignmentRemovalTransaction` mirror the confirmation pair. `RemovalRules` is framework-free, and BR-013 is in the domain.
- Backend scope and locks: the shift is looked up with `caller.scope()` and `mayWrite` in the use case. Locks run shift, then employee, then a fresh re-read, then the checks. The audit row is written in the same transaction.
- `ActiveAssignmentOnlyTest`: it has a negative control. Its exact count of 3 direct table uses is brittle but intentional.
- Contract and mock: the removed-state example set (CC-R5, CC-R6) matches the contract. The reconciliation read treats `removedAt` as the proof of commit.
- Angular state ownership: reads and writes go through TanStack (`injectMutation` with `retry: false` and `networkMode: 'always'`), and UI state is in signals.
- Frozen intent: the command is frozen with `Object.freeze`, and `assignmentId` is the entry's own.
- No optimistic roster update: the cache is written only after a verified 2xx, and only when the shown shift version equals the reviewed one. The reads are then invalidated, and `watchRemoved` disposes its subscription.
- Cancelled reads: `cancel()` runs before the write into the cache.
- Unknown outcome: this is a state with `checking`, `not-found` and `unverified`, and retry resends the same command. The server replays before the version check, so a late commit returns 200.
- 409 handling: after a 409 the controller only refetches, and the "changed" path re-freezes a new intent that the user must confirm again.
- Import direction: `remove/` imports `confirm/` inside the same feature, and `shared/` imports no feature.

GAP, not verified:
- GAP-1: I have no mvn, vitest, Playwright or browser results. I did not read `/private/tmp/claude-501/s/172973187519/scratchpad/s13/*.log`, `review/mvn-verify.log`, or the parity pairs. The claims of 197 tests passing and of live parity rest on the brief.
- GAP-2: I did not read the generated client and zod output, `contracts/mock/handlers.ts` beyond the removal grep, `contracts/mock/matches.ts` beyond the removal grep, `contracts/test/*`, or the fixture example JSON. I could not check that the mock's 409 `SHIFT_STARTED` and 200 replay scenarios conform to the live API beyond the declared CC-R5.
- GAP-3: I did not read `AssignmentStore`, `ShiftQueries`, `AssignmentReadService`, the audit and problem mapping beyond the controller, the `Removal*` tests, `ArchitectureTest` internals, `confirm-card.ts`, `assigned-list.ts`, `reason-select.ts`, the web specs, the browser scripts, or the docs (ADR-0012, evidence log, SPEC-01 revision). Transaction and locking correctness is for the domain-transaction-reviewer lane.
- GAP-4: The AC-104 live run against a future-week seed, VoiceOver (AC-100, AC-116), AC-028 and the CR-007 criteria are owed per the brief. I cannot verify browser-live recovery paths or the SPEC-02-AC-38 regression, because I have no run output for them.

## architecture-reviewer, round 2, 2026-12-16

Round 2 architecture review, assignment-removal (CR-006). Review only, no files edited. All six findings I checked are closed, and the fixes introduced no new findings. F5 is outside my read scope (below).

Race-freedom and old semantics (the owner-set approach)
- Navigation lock: `navigation-lock.ts` keeps a set of owner names, and `held` is `size > 0`. `hold(owner, on)` is idempotent per owner and replaces the set instead of mutating it. `confirm-controller.ts:243` and `remove-controller.ts:306` each call `hold('<own name>', sending || checking)` from `show()`, so an idle controller going closed cannot release the other's hold. `unlockedEnter` and `unlockedLeave` still use `held()`, and the `dropShift` effect at `coverage-controller.ts:306` still reads `lock.held()`. A controller destroyed mid-write calls `reset()`, which goes through `show(closed)` and releases only its own owner. That is the same lifecycle as before, so the old semantics are kept.
- Open-window flag: `windowOpen(owner, open)` at `coverage-controller.ts:61` follows the same pattern, and `confirmOpen` is `size > 0`. Both `show()` methods report under their own name. The version-reconcile effect (line 314) is off while any window is open, as before. `dropShift` (line 335), `remove-controller.ts:98` and `shift-details-controller.ts:50` still read `confirmOpen()`. The `openWindows` signal lives with the page-scoped `CoverageController`, so it cannot outlive the page.
- Spec: "the shared window flags" in `remove-controller.spec.ts:258` resets the idle `ConfirmController` during a removal in flight. It asserts that the lock and `confirmOpen` stay true, which is the scenario that raced before.

F1, closed. `info.description` (`openapi.yaml:16`) now says the 1.2.0 step is minor, that `SHIFT_STARTED` breaks a client validating `code` against a closed enum (the generated zod schema does), and that the owner accepted it (SPEC-06 R8). That is honest, and the classification matches `api-contract-governance`.

F2, closed. See the race-freedom section above.

F3, closed. `coverage-api.ts:43-104` takes a generic `answer<R>` and a `SchemaFor` that is either a schema or a function of the status. `removeAssignment` picks `RemoveAssignment200Response` for a 200 replay and `...201Response` otherwise. `confirmAssignment` and `assignment` pass a plain schema. A schema failure drops `receipt` but keeps the status, which keeps the unknown-outcome path intact. I did not open the 200-replay spec in `coverage-api.spec.ts`; I rely on your results log.

F4, closed (focus extraction). Both windows now only call `keepModalFocus({ heading, state, committed })` (`confirm-window.ts:71`, `remove-window.ts:68`). Neither window has any remaining `setTimeout`, `document.` or `effect(` code, so nothing is duplicated or left behind. In `modal-focus.ts`: focus goes to the heading in `afterNextRender`; the page behind turns inert 100 ms later (`BLOCK_BACKGROUND_DELAY_MS`), skipping siblings that are already inert, live regions, `script` and `style`; every new state or layout re-runs a microtask after the next render, re-blocks only once `opened` is true, then calls `keepFocus`; on destroy it clears the timer, removes only the `inert` attributes it set, and gives focus back after the render that removes the window; focus goes back to the opener, or after a commit to the selected tab with `data-ring`, otherwise to the panel heading, with the same rules as before. The `heading` getter is read lazily, so the `viewChild` is resolved by the time it is called. The function must be called in an injection context, and both call sites are constructors. I could not compare against the pre-extraction code, because I have no git access. My judgement rests on this reading and your green browser suites. The suites are the proof for timing and focus, so please confirm that they cover the inert delay and the focus return for both windows.

F5, closed (as numbered in my round 2 list: the placeholder). The web `reasonRequired` in `remove-model.ts:18` is a different constant from the Java one, and I read it as out of scope. In Java, only `RemovalRules.reasonRequiredEverywhere()` remains, and `AssignmentController.java:108` still calls it.

GAP rows
- `apps/web/INSIGHTS.md`; the contract example `AssignmentReceiptDavidRemoved`; the 200-replay case in `coverage-api.spec.ts`; the scratchpad results, `final.out` and `f-*.log`; `contracts/mock`, `services/core-api` behaviour, and the full `git diff` for `modal-focus.ts`.
For these, a one-line confirmation from the ledger is enough if you want them closed formally.

## domain-transaction-reviewer, round 2, 2026-12-16

Domain-transaction review, round 2 of 3, slice assignment-removal (CR-006). Delta round: only F1 to F5.

Answers
- F1 (forced orders): closed. F2 (post-lock re-read and employee lock): closed; the re-read has a failing run (Order 3); the employee lock has a recorded limit that holds for overlap only. F3 (V007 partial unique index): closed. F4 (ActiveAssignmentOnlyTest pattern): closed. F5 (reasonRequired removed): closed.

Findings, one row per finding. I raised no CRITICAL or WARNING this round.

F8 · SUGGESTION · RemovalConcurrencyTest.java:61-68 (header) and Order 3 · SPEC-06-AC-25 · The header says the second removal "ends in a 500" when the re-read is skipped. In `AssignmentRemovalTransaction.remove`, the version check (line 81) runs before `markRemoved` (line 83). Both managers send version 1 and the shift is then at 2, so a stale `current` leads to 409 SHIFT_VERSION_CONFLICT, not 500. The test only asserts "not [201, 404]", so it passes either way. The log prints only failingOutcome=20, not the status codes. A comment that is probably wrong, not a defect. Print or assert the failing run's status set, then correct the comment.

F9 · SUGGESTION · RemovalConcurrencyTest.java:292-311 (Order 12) · SPEC-06-AC-25 · The passing run has no rendezvous at the pre-lock read. If production dropped `findAfterLocks`, the stale path would only show when both pre-lock reads happen before the first commit. Order 12 releases both requests together, so this is likely but not forced. Only the failing run (Order 3) forces it, and it does so through the test binding. To make the guarantee deterministic, add the same rendezvous to the passing run, in a binding that keeps the real re-read. Optional.

Judgment on the questions
1. Does each forced-order test force the order it names? Yes, as far as the order of the decisions goes. `ordered()` holds the gated request inside `ShiftLock.lock`, before the real lock. Its pre-lock reads are done and no lock is held. The gate opens only after `pool.submit(other).get(...)` returns, so the other request is answered and committed first. The gate is released in a `finally` as well, and the latch wait is bounded at 15 s. The suffix match separates the requests. I traced the expected outcomes against the transaction's check order (replay, active, started, version) and they hold: Orders 17 and 20: stale version gives 409 SHIFT_VERSION_CONFLICT; Order 19: the confirmation decided first on a full shift gives SHIFT_FULL, then the removal succeeds on an unchanged version; Order 21: a confirmation decided first sees the still-active overlap and gets 409 CANDIDATE_INELIGIBLE with OVERLAP; Order 22: after the removal is decided first, the confirmation succeeds. Two limits: the 300 ms sleep only makes it likely that the gated request has done its pre-lock reads (every assertion still holds, because the outcome is decided by version and state after the locks); "its reads before the lock are older" in the `ordered()` javadoc is probable, not guaranteed.
2. Would a removal without its post-lock re-read or without its shift lock fail a test? Neither omission fails a forced-order test: the forced-order tests prove the logic after the locks, not the locks. The locks are covered elsewhere: Shift lock: Orders 1 and 2 fail with `SKIP_SHIFT_LOCK` (failingOutcome=20 of 20 in both); Orders 13 and 14 would fail in production if the lock were removed. Re-read: Order 3 fails with `SKIP_POST_LOCK_REREAD` (failingOutcome=20); the binding is a Spring test binding of the store, with nothing in src/main. Order 12 is the passing counterpart (see F9).
3. Is the employee-lock limit sound? Yes for overlap. V007 backs one active row per overlapping interval with `assignment_active_employee_interval_excl`, an exclusion constraint with `WHERE removed_at IS NULL`. If a confirmation inserts while the removal is uncommitted, the exclusion check waits for that transaction. After the removal commits, its old row is dead in the partial index and the insert succeeds. If the confirmation read S1 as still active, it answers 409 OVERLAP. Either way there are never two active rows, and the 7/13 split in the log is consistent with that. Order 24 asserts only "at most one active row". It passes with and without the lock, which is why it is honestly labelled a limit and not a failing run. The limit is narrow: the constraint does not cover minimum rest or weekly totals, but a removal only lowers load, so a stale view in a confirmation can only refuse spuriously. Confirmation against confirmation for one employee stays under the existing employee-lock tests, which I did not re-read. State this scope in the evidence note under ADR-0002 section 12: it holds for removal against confirmation, not for the employee lock in general. Lock order is shift then employee in both writers.

F3: closed. `audit_record_assignment_creation_key` is a partial unique index on `(assignment_id)` for the two creation actions. The schema test checks the index definition in `pg_indexes`, not an actual duplicate insert; a behavioural assertion would be stronger, but I do not require it.
F4: closed. The pattern now covers FROM, JOIN, INTO, UPDATE, `public.` and the first comma join, and the negative controls cover each. Residual blind spots accepted: a comma join with three or more tables; SQL assembled across Java string concatenations.
F5: closed. `reasonRequired(UUID)` is gone; `reasonRequiredEverywhere()` remains and has a real caller at `AssignmentController.java:108`.

GAP: `ShiftLock`, `WorkforceLockService` and `WorkforceQueries` internals; `Api.prepared`, `Scene` and `RemovalSupport` beyond `removalPath`; the body of the F13 test in `RemovalSchemaTest`; `f-mvn.log`; the web and contract files; status codes of the failing runs (not printed).

## /code-review (host code-review lane, medium), 2026-12-16

Read-only review of the working-tree diff (`git diff HEAD` plus the untracked files); no checks were run. Result, verbatim:

```json
[
  {
    "file": "contracts/mock/handlers.ts",
    "line": 80,
    "summary": "A mocked removal that answers 409 SHIFT_VERSION_CONFLICT puts the mock into the confirmation's 'shiftChanged' state. `outcomeOf` ignores `operationId` for 409 and maps that code to 'shiftChanged'. The matched reads then serve ShiftsIcuWeekShiftChanged, the follow-up of a confirmation conflict. That follow-up shows someone else's assignment on the shift, not the shift as it stands for a removal. Fix: for `removeAssignment`, return undefined (or a dedicated outcome) on every 409, or add a removal-conflict example set.",
    "failure_scenario": "A mock or browser test forces `removeAssignment` to 409 SHIFT_VERSION_CONFLICT. The refresh after the conflict reads the confirmation-conflict example instead of a removal-conflict state. The 'changed' or 'already-removed' window states are checked against the wrong data, and the mock evidence is wrong.",
    "severity": "important"
  },
  {
    "file": "apps/web/src/app/features/coverage/remove/remove-controller.ts",
    "line": 90,
    "summary": "The client clock `now` goes stale, so removal can be offered for a shift that has already started. The effect that advances `now` returns early when `delay <= 0`, and nothing else updates `now` outside `open()`. `choosable` and `offer` use `startsAfter(shift, this.now())`. Fix: when `delay <= 0`, call `this.now.set(Date.now())` before returning, or make `choosable` read the live time.",
    "failure_scenario": "The manager leaves the page open past a shift's start time, then selects that shift. `now` is still the construction-time value, so the Assigned entries show as radios. They can be chosen, and 'Review removal' opens the window before the server answers 409 SHIFT_STARTED. The UI offers an action the rules forbid, which contradicts SPEC-06-AC-117.",
    "severity": "nit"
  },
  {
    "file": "apps/web/src/app/features/coverage/remove/remove-outcome.ts",
    "line": 49,
    "summary": "The reconciliation read treats any removed assignment with matching IDs as proof that this command committed. `reconciliationOutcome` returns 'committed' as soon as `removedAt` is present. It does not check that this user's command is the one that removed it. The server's replay path returns 404 when the actor or category differs, but the plain GET does not. Fix: accept this as a documented limitation, or compare against data that identifies this actor's removal.",
    "failure_scenario": "A write times out, and meanwhile another manager removes the same person with a different reason. The check finds `removedAt` and shows 'removed' with a success notice. The audit row names the other manager and category, while this user is told their own removal committed.",
    "severity": "nit"
  },
  {
    "file": "services/core-api/src/main/java/de/gmhealthcare/hrm/scheduling/application/AssignmentRemovalTransaction.java",
    "line": 62,
    "summary": "An exact replay is answered before the shift lock is taken and before the shift-start and version checks. This is intended by the spec comment, but the pre-lock `known.get().removed()` read is a plain READ COMMITTED read. Its result is returned as 200 without any lock or re-read. This is only safe because removal is one-way, enforced by the trigger and the `removed_at IS NULL` guard in `markRemoved`. Fix: keep the one-way trigger as the stated invariant and add a test that a replay never needs the locks.",
    "failure_scenario": "No concrete failure today. If a later change makes removal reversible, such as re-activating an assignment, this unlocked replay would return a stale 200 receipt for an assignment that is active again.",
    "severity": "nit"
  }
]
```

The reviewer found no defect in the migration, the audit changes or the active-only read paths.
