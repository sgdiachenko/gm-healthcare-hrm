package de.gmhealthcare.hrm.scheduling.application;

import java.math.BigInteger;
import java.util.UUID;

/**
 * One removal, already syntax-checked by the web edge. The identity of the removal is the path's
 * {@code assignmentId}; {@code reasonCategory} is one of the closed categories or null (none submitted);
 * {@code traceId} is the request's, copied into the audit row.
 */
public record RemoveCommand(UUID shiftId, UUID assignmentId, String expectedShiftVersion, String reasonCategory,
                            String traceId) {
    private static final BigInteger LARGEST_STORED = BigInteger.valueOf(Long.MAX_VALUE);

    /** The version as the database stores it; a value beyond {@code bigint} equals no stored version (null). */
    Long storedVersion() {
        BigInteger value = new BigInteger(expectedShiftVersion);
        return value.compareTo(LARGEST_STORED) > 0 ? null : value.longValue();
    }
}
