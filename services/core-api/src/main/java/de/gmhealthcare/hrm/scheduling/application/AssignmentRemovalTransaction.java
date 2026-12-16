package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.audit.api.AuditLog;
import de.gmhealthcare.hrm.scheduling.domain.RemovalRules;
import de.gmhealthcare.hrm.scheduling.persistence.AssignmentStore;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftLock;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftQueries;
import de.gmhealthcare.hrm.shared.persistence.LockWaitProperties;
import de.gmhealthcare.hrm.workforce.api.WorkforceLocks;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * The transaction of one removal (ADR-0012 section 5, ADR-0002 sections 1 to 3, 6 and 7): {@code READ COMMITTED}, short,
 * no external call, no job lock. Order: scoped shift lookup, the assignment of that shift (its employee is immutable),
 * lock the shift then the employee, fresh re-read, then the checks in the stated order (exact replay, assignment
 * active, shift start in the future, version), then the removal columns, version + 1 and the audit row. Every business
 * rejection is a returned {@link RemoveOutcome}; a database exception leaves unmapped and {@link AssignmentRemoval}
 * maps it after the rollback.
 */
@Service
public class AssignmentRemovalTransaction {
    private final ShiftQueries shifts;
    private final ShiftLock shiftLock;
    private final AssignmentStore assignments;
    private final WorkforceLocks workforceLocks;
    private final AuditLog audit;
    private final LockWaitProperties lockWait;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    public AssignmentRemovalTransaction(ShiftQueries shifts, ShiftLock shiftLock, AssignmentStore assignments,
                                        WorkforceLocks workforceLocks, AuditLog audit, LockWaitProperties lockWait,
                                        JdbcTemplate jdbc, Clock clock) {
        this.shifts = shifts;
        this.shiftLock = shiftLock;
        this.assignments = assignments;
        this.workforceLocks = workforceLocks;
        this.audit = audit;
        this.lockWait = lockWait;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RemoveOutcome remove(CallerSnapshot caller, RemoveCommand command) {
        lockWait.apply(jdbc);

        Optional<ShiftQueries.ShiftRow> found = shifts.find(caller.scope(), command.shiftId());
        if (found.isEmpty() || !caller.mayWrite(found.get().departmentId())) return new RemoveOutcome.NotFound();
        ShiftQueries.ShiftRow shift = found.get();

        Optional<AssignmentStore.Stored> known = assignments.findInShift(command.shiftId(), command.assignmentId());
        if (known.isEmpty()) return new RemoveOutcome.NotFound();
        // An exact replay is answered before any lock (review F19). That is safe only while a removal is one-way: the
        // trigger and the column grant forbid undoing it, and putting a person back is a new assignment with a new id.
        // If an undo is ever added, this early answer must be revisited.
        if (known.get().removed()) return replayOrNotFound(caller, command, known.get());
        UUID employeeId = known.get().employeeId();

        shiftLock.lock(Set.of(command.shiftId()));
        workforceLocks.lockEmployees(Set.of(employeeId));

        // Everything below is a fresh statement after the locks; nothing a pre-lock read returned is used again.
        Optional<AssignmentStore.Stored> current = assignments.findAfterLocks(command.assignmentId());
        if (current.isEmpty() || !current.get().shiftId().equals(command.shiftId())) return new RemoveOutcome.NotFound();
        if (current.get().removed()) return replayOrNotFound(caller, command, current.get());

        // One clock reading serves the start decision, removed_at and occurred_at; microseconds, as the column stores them.
        var now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        if (!RemovalRules.mayRemove(shift.time().start(), now)) return new RemoveOutcome.ShiftStarted();

        ShiftQueries.Occupancy occupancy = shifts.occupancy(command.shiftId()).orElseThrow();
        Long expected = command.storedVersion();
        if (expected == null || expected != occupancy.version()) return new RemoveOutcome.VersionConflict();

        if (assignments.markRemoved(command.assignmentId(), now, caller.userId(), command.reasonCategory()) != 1) {
            throw new IllegalStateException("The assignment changed under the locks.");
        }
        assignments.raiseShiftVersion(command.shiftId());
        audit.append(now, caller.userId(), AuditLog.Action.ASSIGNMENT_REMOVED, command.assignmentId(), null,
                command.traceId(), command.reasonCategory());
        return new RemoveOutcome.Removed(new RemovalReceipt(command.assignmentId(), command.shiftId(), employeeId, now));
    }

    /**
     * An exact replay (same acting user, same assignment and shift, same category, both absent counting as equal)
     * returns the stored receipt; any other request for a removed assignment is the one static 404 (SPEC-06-AC-7, -17).
     */
    static RemoveOutcome replayOrNotFound(CallerSnapshot caller, RemoveCommand command, AssignmentStore.Stored stored) {
        boolean exact = caller.userId().equals(stored.removedByUserId())
                && Objects.equals(command.reasonCategory(), stored.removalReason());
        return exact ? new RemoveOutcome.Replayed(new RemovalReceipt(stored.id(), stored.shiftId(),
                stored.employeeId(), stored.removedAt())) : new RemoveOutcome.NotFound();
    }
}
