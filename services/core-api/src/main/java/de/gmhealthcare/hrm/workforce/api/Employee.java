package de.gmhealthcare.hrm.workforce.api;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record Employee(UUID id, String displayName, UUID departmentId, String role,
                       List<Qualification> qualifications, boolean active) {
    /** A missing end means no expiry. */
    public record Qualification(String code, Instant validFrom, Instant validUntil) {}
}
