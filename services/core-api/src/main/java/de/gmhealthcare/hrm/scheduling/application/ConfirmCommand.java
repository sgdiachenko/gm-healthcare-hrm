package de.gmhealthcare.hrm.scheduling.application;

import java.math.BigInteger;
import java.util.UUID;

/**
 * One manual confirmation, already syntax-checked by the web edge. {@code expectedShiftVersion} is the contract's
 * canonical decimal string; {@code traceId} is the request's, copied into the audit row.
 */
public record ConfirmCommand(UUID shiftId, UUID assignmentId, UUID employeeId, String expectedShiftVersion,
                             String traceId) {
    private static final BigInteger LARGEST_STORED = BigInteger.valueOf(Long.MAX_VALUE);

    /**
     * The version as the database stores it. A value that passes the contract pattern but exceeds {@code bigint}
     * equals no stored version, so it is null here and never equal to anything (SPEC-01-AC-406, AC-445).
     */
    Long storedVersion() {
        BigInteger value = new BigInteger(expectedShiftVersion);
        return value.compareTo(LARGEST_STORED) > 0 ? null : value.longValue();
    }
}
