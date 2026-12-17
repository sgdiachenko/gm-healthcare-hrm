# CR-006 assignment removal: S14 review brief

Slice plan: `docs/plans/2026-12-14-assignment-removal.md` (approved 2026-12-15). Evidence (all checks, log, parity gate, exploratory pass): `docs/plans/2026-12-14-assignment-removal.evidence.md`. Spec: `specs/2026-12-14-assignment-removal.md` (SPEC-06, approved). ADR: `docs/adr/0012-*.md` with its addendum. Baseline: the "Approved baseline" row of `docs/sdd-profile.md`. Nothing is committed; the branch was synced to `main` (c1cef8d) on 2026-12-15, so `git diff origin/main` is the slice.

## Artifacts (outside the repository; reviewers have no command access)

- Changed tracked files with status: `/private/tmp/claude-501/s/172973187519/scratchpad/review/changed-tracked.txt`; diff stat: `/private/tmp/claude-501/s/172973187519/scratchpad/review/diff-stat.txt`; new untracked files (every file of the slice that Git does not track yet, among them the 7 new main-source files, V007 and the 14 files under `apps/web/src/app/features/coverage/remove/`): `/private/tmp/claude-501/s/172973187519/scratchpad/review/new-files.txt`.
- Contract diff against `main`: `/private/tmp/claude-501/s/172973187519/scratchpad/review/openapi.diff`. Tracked diff of core-api `src/main`: `/private/tmp/claude-501/s/172973187519/scratchpad/review/core-api-main-tracked.diff`.
- `mvn verify` output (197 tests, BUILD SUCCESS): `/private/tmp/claude-501/s/172973187519/scratchpad/review/mvn-verify.log`; surefire summaries: `/private/tmp/claude-501/s/172973187519/scratchpad/review/surefire-summary.txt`; full surefire reports: `services/core-api/target/surefire-reports/`.
- Browser outputs and every S13 log: `/private/tmp/claude-501/s/172973187519/scratchpad/s13/*.log` (`e2e-coverage.log`, `e2e-coverage-mock.log`, `live-remove.log`, `live-test:browser-confirm-live.log`, `mvn.log` and others).
- Visual pairs (frame on the left, running app on the right, 1280 x 800, not committed): `/private/tmp/claude-501/s/172973187519/scratchpad/parity/pairs/*.png`; the frames alone `/private/tmp/claude-501/s/172973187519/scratchpad/parity/frames/`; the app alone `/private/tmp/claude-501/s/172973187519/scratchpad/parity/app/`. Compared by eye in S12: review, review-select-open, conflict-changed, failure-support-ref, success, assigned-empty.

## Where the code is, by lane

- Contract: `contracts/openapi.yaml` (1.2.0: `removeAssignment`, `SHIFT_STARTED`, `assignmentId` on `AssignedEmployee`, `AssignmentRemovalCommand`, `AssignmentRemovalReceipt`, `removedAt`), `contracts/fixtures/icu-demo/*`, `contracts/mock/{handlers,matches}.ts`, `contracts/test/*`.
- Database and backend: `services/core-api/src/main/resources/db/migration/V007__assignment_removal.sql`; `scheduling/application/AssignmentRemoval*.java`, `RemovalReceipt`, `RemoveCommand`, `RemoveOutcome`; `scheduling/domain/RemovalRules.java`; persistence (`AssignmentStore`, `ShiftQueries`), the controller, audit and problem mapping in the tracked diff; tests `Removal*Test`, `ActiveAssignmentOnlyTest`, `ArchitectureTest`, schema tests; support `TestClock`, `TestSql`.
- Web: `apps/web/src/app/features/coverage/remove/*`, `shared/api/coverage-api.ts`, `confirm/confirm-card.ts` (generalised: `view` and `copy` inputs), `confirm/confirm-window.ts` (`giveFocusBack` exported), `shift-details.ts`, `coverage-page.ts`, `coverage-page.css`, `ui/notification-card.ts`; scripts `apps/web/scripts/coverage/{remove,remove-live,mock,support}.mjs`.
- Docs: SPEC-01 revision 3.12, ADR-0012 addendum, `docs/plans/ac-map.md`, `docs/design-frames.md`, `docs/sdd-profile.md`, glossary, `apps/web/INSIGHTS.md`.

## Known deviations and owed items (not findings unless you disagree with the reasoning)

- API design section 11 was not written (an approved snapshot: the rationale lives in SPEC-06, ADR-0012 and the `removeAssignment` description). Evidence log, S1.
- SPEC-06-AC-158 says the reason list is "absolutely placed"; it is `position: fixed` because the scrolling window body cut it off (evidence log, S10).
- The empty Assigned tab now follows SPEC-06-AC-139 and the frame; this replaces the arrangement of SPEC-04-AC-365 (evidence log, S12).
- The browser script `remove.mjs` runs on the intercepted live build (port 4201), not on `start:mock`; the mock half is in `mock.mjs`.
- The live run used an API image under libfaketime in a throwaway override outside the repository, because the demo seed has only 30 Nov and 7 Dec 2026 and the API clock is `Clock.systemUTC()`; no clock code is in `src/main`.
- Owed: AC-028 (five checks, Timefold), CR-008 criteria (SPEC-06-AC-14, 15, 16, 61, optional part of 119), VoiceOver (AC-100, AC-116), AC-104's live run against a future-week seed. CR-009 (started shifts) is deferred.
- S7 deviations the evidence log lists (409 refetch without the shift treated as 404, 403 Close also refetches departments, CSRF_INVALID path, invented announcement text "The selected person was cleared.").

## Round 2 additions (2026-12-16)

Changed since round 1 (fixes for the review ledger in the evidence file): `services/core-api/src/test/java/de/gmhealthcare/hrm/scheduling/RemovalConcurrencyTest.java` (gate-ordered tests, `SKIP_POST_LOCK_REREAD` failing run, employee-lock limit test), `V007__assignment_removal.sql` (partial unique index on `audit_record`), `RemovalSchemaTest.java`, `ActiveAssignmentOnlyTest.java`, `RemovalRules.java`; web: `shared/layout/navigation-lock.ts` (+spec), `features/coverage/coverage-controller.ts` (`windowOpen`), both controllers' `show()`, `shared/api/coverage-api.ts` (generic `answer<R>`), `ui/modal-focus.ts` (new) used by both windows, `remove-logic.spec.ts`; contract: `info.description` line, example `AssignmentReceiptDavidRemoved`. Results: `/private/tmp/claude-501/s/172973187519/scratchpad/s13/f-*.log` (`f-mvn.log`: 208 tests; `mvn-conc.log`: the 17 concurrency tests with the printed NFR1 lines), `final.out`. The old `review/*` artifacts are from round 1; regenerate nothing: read the files themselves.
