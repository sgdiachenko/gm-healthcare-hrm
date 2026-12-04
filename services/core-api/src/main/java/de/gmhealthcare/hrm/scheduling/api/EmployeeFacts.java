package de.gmhealthcare.hrm.scheduling.api;

import de.gmhealthcare.hrm.shared.time.TimeRange;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

/** The facts about one employee that the hard rules read. */
public record EmployeeFacts(boolean active, String role, List<Qualification> qualifications,
                            List<TimeRange> availability, List<TimeRange> absences) {
    public EmployeeFacts {
        Objects.requireNonNull(role);
        qualifications = List.copyOf(qualifications);
        availability = List.copyOf(availability);
        absences = List.copyOf(absences);
    }

    /** Valid in {@code [validFrom, validUntil)}; a missing end means no expiry. */
    public record Qualification(String code, Instant validFrom, Instant validUntil) {
        public Qualification {
            Objects.requireNonNull(code);
            Objects.requireNonNull(validFrom);
        }
    }
}
