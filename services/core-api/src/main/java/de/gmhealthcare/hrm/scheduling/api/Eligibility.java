package de.gmhealthcare.hrm.scheduling.api;

import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import java.util.List;

/** Verdict for one employee and one shift, with planned minutes of the week in which the shift starts. */
public record Eligibility(List<ReasonCode> reasonCodes, BerlinWeek week, long currentPlannedMinutes,
                          long projectedPlannedMinutes) {
    public Eligibility {
        reasonCodes = List.copyOf(reasonCodes);
    }

    public boolean eligible() {
        return reasonCodes.isEmpty();
    }
}
