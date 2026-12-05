package de.gmhealthcare.hrm.scheduling.api;

import de.gmhealthcare.hrm.shared.time.TimeRange;
import java.util.Objects;
import java.util.UUID;

/** A confirmed assignment of the employee under evaluation. */
public record ConfirmedAssignment(UUID shiftId, TimeRange time) {
    public ConfirmedAssignment {
        Objects.requireNonNull(shiftId);
        Objects.requireNonNull(time);
    }
}
