# Concurrent write tests

Reference check: two simultaneous assignment requests. The same shape applies to concurrent apply (OPT-AC-05/06).

## Shape

1. Arrange with synthetic data through the application or SQL fixtures in a Testcontainers PostgreSQL migrated by Flyway.
2. Start two workers that each call the real write path (application service in its own transaction, or HTTP with separate sessions and CSRF tokens). Hold both at a `CyclicBarrier` (or `CountDownLatch`) and release them together.
3. Collect both outcomes with a timeout; a deadlock or hang fails the test.
4. Assert on outcomes and on database state read in a fresh transaction.
5. Repeat the scenario in one test (for example 20 iterations with fresh data each time) to reduce false greens from unlucky timing.

## AC-014 — last slot (FR-005; BR-003, BR-009)

- Given: a shift with one open slot and version `v`; two eligible employees in scope.
- When: two requests with different `assignmentId`s, different employees and `expectedShiftVersion = v` run together.
- Then: exactly one `201`; the other `409` (`SHIFT_VERSION_CONFLICT` or the capacity conflict code from the contract); assignments for the shift equal capacity; shift version is `v + 1`; exactly one audit row; the rejected request left no rows.

## AC-015 — one employee, conflicting shifts (FR-005; BR-006, BR-007, BR-009)

- Given: one employee and two shifts that overlap or violate minimum rest; each shift has capacity.
- When: two requests assign that employee to the two shifts together.
- Then: exactly one succeeds; no persisted overlap, rest or weekly-limit violation. This proves the employee lock: each request's shift version check passes on its own.

## Proving the test bites

Record a run that fails when the lock or re-read is removed (before the implementation, or with a test-only toggle that is not shipped). Without that run, record the AC as `partial` with the reason.

## Not sufficient

Unit tests with mocked repositories, H2, or the frontend mock cannot establish these ACs; record them as `partial` with the owed `api-live` check.
