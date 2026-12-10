# 0011. Post-write cache update and refetch after a confirmed assignment

Status: Proposed · Date: 2026-12-09 · Deciders: owner
Requirements: FR-005, FR-006, FR-007, BR-012, AC-012, AC-013, AC-017, AC-020; SPEC-05-AC-44, SPEC-05-AC-45, SPEC-05-AC-47, SPEC-05-AC-59–SPEC-05-AC-65, SPEC-05-AC-152 · Sources: [SPEC-05](../../specs/2026-12-07-assignment-confirmation.md) (B11, B14); [plan](../plans/2026-12-09-assignment-confirmation.md) D3, D8; API design v0.2 section 11 ("No optimistic roster update; invalidate affected server queries after confirmed mutation or conflict"); [ADR-0008](0008-shift-coverage-read-side.md) decision 6 and Consequences; [ADR-0010](0010-keep-the-last-read-week-on-screen.md); [ADR-0006](0006-frontend-auth-session.md)

## Context

[ADR-0008](0008-shift-coverage-read-side.md) left the invalidation after a write to the confirmation slice, because no write existed. SPEC-05 adds the first one. API design section 11 forbids an optimistic roster update and asks for the affected server queries to be invalidated after a confirmed mutation or conflict. The owner (B11) asked that, once the server has confirmed the assignment, the screen show it at once and not after the next read, which would otherwise leave the old roster visible for the time of three requests.

A confirmed assignment can change more than the shift: the employee's hours in the week, and through rest, overlap and limit rules the candidate lists of other shifts. The client computes none of these rules ([apps/web/AGENTS.md](../../apps/web/AGENTS.md), "The client never derives eligibility, limits or rest").

## Decision

1. **A write after verified success, not an optimistic update.** Nothing on screen changes before the server answers. Once it has answered, the screen does not wait for anything else: the cache is updated in the same step and the views show the result at once. On 201, or on 200 for an exact replay, with a body that passes runtime validation and whose `assignmentId`, `shiftId` and `employeeId` equal the command's (SPEC-05-AC-44), the client writes the cache of that department and week at once (SPEC-05-AC-152):
   - the shift: `assignedHeadcount` + 1, `staffingGap` − 1 (floor 0), the employee added to `assignedEmployees`, `version` + 1, only when the shift's `version` in the cache equals the command's `expectedShiftVersion`;
   - the employee's weekly `plannedMinutes`, set to the `projectedPlannedMinutes` of the frozen candidate entry (the server's own projection), only when the cached value equals that entry's `currentPlannedMinutes`.

   When a guard fails, that value is not written and the refetch alone updates it. No eligibility, rest, overlap or limit rule is computed.
2. **Then one refetch set, in the background.** After the write the client refetches the week shifts, the candidates of the shift and the week workload of the same department and week (SPEC-05-AC-45). The refetches block nothing: the screen already shows the written values, and each answer replaces the cached data of its own read when it arrives. The receipt of the 201 carries only the identifiers and `confirmedAt`, so the server's own counts, version and hours, and the candidate list (the employee now holds the shift, and other eligibility may change; the client derives none of it), arrive only through these reads. The workload read is the source of the week summary, the team hours and the over-limit marks, which do not depend on a selected shift; the candidates carry hours for one shift's week only. A refetch that fails keeps the written values, marked possibly out of date (SPEC-05-AC-47; SPEC-04-AC-106).
3. **A conflict is a re-freeze, never a resend.** A 409 triggers one refetch of the same three reads, each limited to `READ_TIMEOUT_MS` (10 s), without resending the command and without reusing the `assignmentId`. Its result decides the window state (changed, shift full, ineligible, no longer in the week, figures not updated) and a "changed" outcome takes a new frozen intent from the refetched frame. "Try again" in the figures-not-updated state repeats only the reads (SPEC-05-AC-50, SPEC-05-AC-51).
4. **A frozen intent.** The command holds the shift, employee, department, week and `shiftVersion` of the frame on screen at activation. A background refetch cannot change it (the test fails without the freeze).
5. **Unknown outcome is reconciled by reading.** A missing response, a timeout, a 500, a 503, or a 2xx body that fails validation or names other IDs is unknown. The client reads `getAssignment` for the same `assignmentId` (3 attempts after 0, 1 s and 3 s, each limited to 10 s); a 200 with matching IDs continues as a success. "Try again" reuses the stored command unchanged (SPEC-05-AC-59–SPEC-05-AC-63).
6. **The pending command lives in memory only.** It is kept across a 401 for the same server `userId`, run once after sign-in, and discarded for another user, on sign-out and on reload (SPEC-05-AC-65). It is never written to storage.
7. **The notification region is shared UI state.** Success notifications live in one app-level region, outside the window and the drawer. A principal discard (sign-out, user switch) removes every notification, as it clears the principal-scoped queries ([ADR-0006](0006-frontend-auth-session.md)).
8. **Key and cancellation hazards** (from `apps/web/INSIGHTS.md`; each is a test of the step that touches it):
   - Views read the `shown*` frame ([ADR-0010](0010-keep-the-last-read-week-on-screen.md)); logic that decides on the selection reads fresh data. The cache write targets the keys of the department and week of the frozen intent, not the keys of whatever selection is on screen when the answer arrives (2026-12-06, placeholder data).
   - One owner starts each automatic refetch. `refetch()` cancels an in-flight fetch by default, so the three refetches of this decision are started once, by the confirmation controller, and not by effects as well (2026-12-05, two effects).
   - A principal discard resets active queries first and removes or empties the rest; it never removes a query that a long-lived observer reads, and never `cancelQueries` before the reset (2026-12-01, `cancelQueries` and `removeQueries`).
   - A response of an earlier auth epoch changes nothing (`auth-session.ts`, ADR-0006).

## Consequences

- API design section 11 is kept in its wording: nothing changes before a verified answer, and the affected server queries are refetched. The immediate write is a presentation of data the server has already committed, within guards that fall back to the refetch. [AGENTS.md of apps/web](../../apps/web/AGENTS.md) names "no optimistic assignment state"; at close it points to SPEC-05-AC-152 and keeps "no silent retry with a new identity".
- For the time of the refetch the screen shows the client's written values, not server-computed ones. The guards limit this to the case where the cached version and minutes are the ones the command was built on; the candidate lists of other shifts are never written.
- The consequence line of ADR-0008, "Invalidation after a write is decided with the confirmation slice", is settled by this decision.
- The mock becomes stateful after a mock 201 for the same reason (plan D7; contract step CC-1), so the browser scripts reset it between runs.
- A failed refetch after a verified write leaves possibly out-of-date regions with a retry, and the success notification stays until dismissed (SPEC-05-AC-134).

## Alternatives considered

- **Refetch only (API design 11 as written).** The roster stays unchanged for the time of three reads after the user was told it succeeded. Rejected by the owner (B11).
- **Optimistic update before the answer.** Rejected: API design 11, SPEC-05-AC-44, and a rejected write would need a rollback of a roster the user acted on.
- **Write the candidate lists and other shifts as well.** It needs the client to derive rest, overlap and limit rules (SPEC-05-AC-4). Rejected.
- **Persist the pending command in browser storage.** It outlives the session and the user who issued it. Rejected (SPEC-05-AC-65; SPEC-01 OQ-10).
- **Resend the command with a new `assignmentId` after an unknown outcome.** It could assign twice; the identity is fixed per command (ADR-0002, replay identity).

## Verification

`unit`: the cache-write function (guards, floor, ordering), the frozen intent, the classification table, the retry plan with a fake clock, principal discard, the epoch check. `browser-mock` (labelled): the immediate values, then the refetched ones, and the failed-refetch states, against the stateful mock. `browser-live`: the same flow against the demo API. Mock evidence never closes a concurrency or authorization claim. Results go in the [evidence file](../plans/2026-12-09-assignment-confirmation.evidence.md).
