package de.gmhealthcare.hrm.scheduling.api;

import de.gmhealthcare.hrm.shared.time.TimeRange;
import java.util.Objects;
import java.util.UUID;

/** What a shift asks of an employee. Construction rejects an empty interval and a headcount below 1 (BR-002). */
public record ShiftRequirement(UUID shiftId, TimeRange time, String requiredRole, String requiredQualification,
                               int requiredHeadcount) {
    public ShiftRequirement {
        Objects.requireNonNull(shiftId);
        Objects.requireNonNull(time);
        Objects.requireNonNull(requiredRole);
        Objects.requireNonNull(requiredQualification);
        if (requiredHeadcount < 1) throw new IllegalArgumentException("A shift requires at least one person.");
    }
}
