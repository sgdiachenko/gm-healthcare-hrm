package de.gmhealthcare.hrm.scheduling.application;

import java.time.Instant;
import java.util.UUID;

/** Immutable committed identity of one assignment, shaped as the contract's {@code AssignmentReceipt}. */
public record AssignmentReceipt(UUID assignmentId, UUID shiftId, UUID employeeId, Instant confirmedAt) {}
