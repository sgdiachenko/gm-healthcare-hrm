package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.scheduling.api.ReasonCode;
import java.util.List;

/**
 * What a manual confirmation answers. A business rejection is a value, never an exception, so it cannot mark a shared
 * transaction rollback-only and turn a 409 into a 500 (ADR-0002 section 6). The two failure outcomes carry only a
 * SQLSTATE or exception class name for the one log event.
 */
public sealed interface ConfirmOutcome {
    record Created(AssignmentReceipt receipt) implements ConfirmOutcome {}

    record Replayed(AssignmentReceipt receipt) implements ConfirmOutcome {}

    /** Unknown or out-of-scope shift, and unknown or other-department employee: one answer for all of them. */
    record NotFound() implements ConfirmOutcome {}

    record IdReused() implements ConfirmOutcome {}

    record VersionConflict() implements ConfirmOutcome {}

    record ShiftFull() implements ConfirmOutcome {}

    record Ineligible(List<ReasonCode> reasonCodes) implements ConfirmOutcome {
        public Ineligible {
            reasonCodes = List.copyOf(reasonCodes);
        }
    }

    record TemporarilyUnavailable(String cause) implements ConfirmOutcome {}

    record InternalFailure(String cause) implements ConfirmOutcome {}
}
