package de.gmhealthcare.hrm.scheduling.domain;

import de.gmhealthcare.hrm.scheduling.api.ConfirmedAssignment;
import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import java.util.Collection;

/** Planned minutes: whole shifts, counted in the Berlin week in which they start (BR-010, CR-003). */
public final class WorkloadRules {
    private WorkloadRules() {}

    public static long plannedMinutes(Collection<ConfirmedAssignment> assignments, BerlinWeek week) {
        return assignments.stream()
                .filter(assignment -> week.holdsStart(assignment.time().start()))
                .mapToLong(assignment -> assignment.time().minutes())
                .sum();
    }
}
