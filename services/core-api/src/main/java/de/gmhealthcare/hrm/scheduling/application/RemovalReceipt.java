package de.gmhealthcare.hrm.scheduling.application;

import java.time.Instant;
import java.util.UUID;

/** Immutable committed identity of one removal, shaped as the contract's {@code AssignmentRemovalReceipt}. */
public record RemovalReceipt(UUID assignmentId, UUID shiftId, UUID employeeId, Instant removedAt) {}
