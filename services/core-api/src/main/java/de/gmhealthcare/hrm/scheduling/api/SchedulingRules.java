package de.gmhealthcare.hrm.scheduling.api;

import de.gmhealthcare.hrm.scheduling.domain.EligibilityRules;
import java.util.Collection;

/** The one implementation of eligibility, for reads today and for confirmation and optimization later. */
public final class SchedulingRules {
    private SchedulingRules() {}

    /**
     * Evaluates one employee for one shift. {@code assignments} holds every assignment of the employee that starts in
     * the shift's Berlin week or lies within the minimum rest of the shift.
     */
    public static Eligibility evaluate(ShiftRequirement shift, EmployeeFacts employee,
                                       Collection<ConfirmedAssignment> assignments, SchedulingPolicy policy) {
        return EligibilityRules.evaluate(shift, employee, assignments, policy);
    }
}
