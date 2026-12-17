package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.audit.api.AuditLog;
import de.gmhealthcare.hrm.scheduling.api.ConfirmedAssignment;
import de.gmhealthcare.hrm.scheduling.api.Eligibility;
import de.gmhealthcare.hrm.scheduling.api.EmployeeFacts;
import de.gmhealthcare.hrm.scheduling.api.SchedulingPolicy;
import de.gmhealthcare.hrm.scheduling.api.SchedulingRules;
import de.gmhealthcare.hrm.scheduling.api.ShiftRequirement;
import de.gmhealthcare.hrm.scheduling.persistence.AssignmentStore;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftLock;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftQueries;
import de.gmhealthcare.hrm.shared.persistence.LockWaitProperties;
import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import de.gmhealthcare.hrm.workforce.api.Employee;
import de.gmhealthcare.hrm.workforce.api.Period;
import de.gmhealthcare.hrm.workforce.api.WorkforceLocks;
import de.gmhealthcare.hrm.workforce.api.WorkforceReads;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * The transaction of one manual confirmation (ADR-0002 sections 1 to 3, 6 and 7): {@code READ COMMITTED}, short, no
 * external call. Order: scoped shift lookup, replay by {@code assignmentId}, employee of the shift's department, lock
 * the shift then the employee, fresh re-read, version, capacity, eligibility, then insert, version + 1 and the audit
 * row. Every business rejection is a returned {@link ConfirmOutcome}. A database exception is not caught here: it
 * leaves unmapped, the transaction rolls back, and {@link AssignmentConfirmation} maps it afterwards.
 */
@Service
public class AssignmentConfirmationTransaction {
    private final ShiftQueries shifts;
    private final ShiftLock shiftLock;
    private final AssignmentStore assignments;
    private final WorkforceReads workforce;
    private final WorkforceLocks workforceLocks;
    private final AuditLog audit;
    private final LockWaitProperties lockWait;
    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final SchedulingPolicy policy;

    public AssignmentConfirmationTransaction(ShiftQueries shifts, ShiftLock shiftLock, AssignmentStore assignments,
                                             WorkforceReads workforce, WorkforceLocks workforceLocks, AuditLog audit,
                                             LockWaitProperties lockWait, JdbcTemplate jdbc, Clock clock,
                                             SchedulingPolicyProperties policy) {
        this.shifts = shifts;
        this.shiftLock = shiftLock;
        this.assignments = assignments;
        this.workforce = workforce;
        this.workforceLocks = workforceLocks;
        this.audit = audit;
        this.lockWait = lockWait;
        this.jdbc = jdbc;
        this.clock = clock;
        this.policy = policy.policy();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ConfirmOutcome confirm(CallerSnapshot caller, ConfirmCommand command) {
        lockWait.apply(jdbc);

        Optional<ShiftQueries.ShiftRow> found = shifts.find(caller.scope(), command.shiftId());
        if (found.isEmpty() || !caller.mayWrite(found.get().departmentId())) return new ConfirmOutcome.NotFound();
        ShiftQueries.ShiftRow shift = found.get();

        Optional<AssignmentStore.Stored> replay = assignments.find(command.assignmentId());
        if (replay.isPresent()) return replayOrReused(caller, command, replay.get());

        if (workforce.employee(caller.scope(), shift.departmentId(), command.employeeId()).isEmpty()) {
            return new ConfirmOutcome.NotFound();
        }

        shiftLock.lock(Set.of(command.shiftId()));
        workforceLocks.lockEmployees(Set.of(command.employeeId()));

        // Everything below is a fresh statement after the locks; nothing a pre-lock read returned is used again.
        Optional<AssignmentStore.Stored> winner = assignments.findAfterLocks(command.assignmentId());
        if (winner.isPresent()) return replayOrReused(caller, command, winner.get());

        ShiftQueries.Occupancy occupancy = shifts.occupancy(command.shiftId()).orElseThrow();
        Long expected = command.storedVersion();
        if (expected == null || expected != occupancy.version()) return new ConfirmOutcome.VersionConflict();
        if (occupancy.assigned() >= occupancy.requiredHeadcount()) return new ConfirmOutcome.ShiftFull();

        Employee employee = workforce.employeeUnscoped(command.employeeId()).orElseThrow();
        Period period = workforce.periodsUnscoped(List.of(command.employeeId())).get(command.employeeId());
        BerlinWeek week = BerlinWeek.containing(shift.time().start());
        List<ConfirmedAssignment> held = shifts.evaluationAssignmentsUnscoped(List.of(command.employeeId()),
                week.range(), shift.time(), policy.minimumRest()).getOrDefault(command.employeeId(), List.of());
        Eligibility verdict = SchedulingRules.evaluate(
                new ShiftRequirement(shift.id(), shift.time(), shift.requiredRole(), shift.requiredQualification(),
                        shift.requiredHeadcount()),
                facts(employee, Objects.requireNonNull(period)), held, policy);
        if (!verdict.eligible()) return new ConfirmOutcome.Ineligible(verdict.reasonCodes());

        // One clock reading serves confirmed_at and occurred_at; microseconds, as the column stores them.
        var now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        assignments.insertManual(command.assignmentId(), command.shiftId(), command.employeeId(), now,
                caller.userId(), expected);
        assignments.raiseShiftVersion(command.shiftId());
        audit.append(now, caller.userId(), AuditLog.Action.ASSIGNMENT_CONFIRMED, command.assignmentId(), null,
                command.traceId());
        return new ConfirmOutcome.Created(new AssignmentReceipt(command.assignmentId(), command.shiftId(),
                command.employeeId(), now));
    }

    /** An exact replay returns the stored receipt; any other use of a stored ID is the one static conflict. */
    static ConfirmOutcome replayOrReused(CallerSnapshot caller, ConfirmCommand command,
                                         AssignmentStore.Stored stored) {
        boolean exact = "MANUAL".equals(stored.source())
                && caller.userId().equals(stored.confirmedByUserId())
                && command.shiftId().equals(stored.shiftId())
                && command.employeeId().equals(stored.employeeId())
                && Objects.equals(command.storedVersion(), stored.expectedShiftVersion());
        return exact ? new ConfirmOutcome.Replayed(receipt(stored)) : new ConfirmOutcome.IdReused();
    }

    /** The confirmation receipt: the original fact, also for an assignment that has since been removed (AC-21). */
    static AssignmentReceipt receipt(AssignmentStore.Stored stored) {
        return new AssignmentReceipt(stored.id(), stored.shiftId(), stored.employeeId(), stored.confirmedAt());
    }

    /** The reconciliation read: the same fields plus {@code removedAt} where the assignment is removed. */
    static AssignmentReceipt readReceipt(AssignmentStore.Stored stored) {
        return new AssignmentReceipt(stored.id(), stored.shiftId(), stored.employeeId(), stored.confirmedAt(),
                stored.removedAt());
    }

    private static EmployeeFacts facts(Employee employee, Period period) {
        return new EmployeeFacts(employee.active(), employee.role(), employee.qualifications().stream()
                .map(record -> new EmployeeFacts.Qualification(record.code(), record.validFrom(), record.validUntil()))
                .toList(), period.availability(), period.absences());
    }
}
