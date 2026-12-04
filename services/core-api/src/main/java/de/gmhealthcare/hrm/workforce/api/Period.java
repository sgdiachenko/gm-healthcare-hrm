package de.gmhealthcare.hrm.workforce.api;

import de.gmhealthcare.hrm.shared.time.TimeRange;
import java.util.List;
import java.util.UUID;

/** Availability and absence intervals of one employee. */
public record Period(UUID employeeId, List<TimeRange> availability, List<TimeRange> absences) {}
