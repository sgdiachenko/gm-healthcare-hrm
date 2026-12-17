package de.gmhealthcare.hrm.scheduling.application;

/**
 * What a removal answers. A business rejection is a value, never an exception, so it cannot mark a shared transaction
 * rollback-only and turn a 409 into a 500 (ADR-0002 section 6). The two failure outcomes carry only a SQLSTATE or
 * exception class name for the one log event.
 */
public sealed interface RemoveOutcome {
    record Removed(RemovalReceipt receipt) implements RemoveOutcome {}

    record Replayed(RemovalReceipt receipt) implements RemoveOutcome {}

    /** Unknown or out-of-scope shift, unknown assignment, an assignment of another shift, or one already removed. */
    record NotFound() implements RemoveOutcome {}

    record ShiftStarted() implements RemoveOutcome {}

    record VersionConflict() implements RemoveOutcome {}

    record TemporarilyUnavailable(String cause) implements RemoveOutcome {}

    record InternalFailure(String cause) implements RemoveOutcome {}
}
