package de.gmhealthcare.hrm.scheduling.application;

import java.time.Instant;
import java.util.UUID;

/**
 * Committed identity of one assignment, shaped as the contract's {@code AssignmentReceipt}. {@code removedAt} is set
 * only by the reconciliation read of a removed assignment and is omitted from the JSON while null.
 */
public record AssignmentReceipt(UUID assignmentId, UUID shiftId, UUID employeeId, Instant confirmedAt,
                                Instant removedAt) {
    /** A confirmation receipt: never carries {@code removedAt}. */
    public AssignmentReceipt(UUID assignmentId, UUID shiftId, UUID employeeId, Instant confirmedAt) {
        this(assignmentId, shiftId, employeeId, confirmedAt, null);
    }
}
