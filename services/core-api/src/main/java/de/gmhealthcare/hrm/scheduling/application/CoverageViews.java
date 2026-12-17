package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.scheduling.api.ReasonCode;
import de.gmhealthcare.hrm.workforce.api.Employee;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Read models of the coverage reads, shaped as the contract schemas of the same names. */
public final class CoverageViews {
    private CoverageViews() {}

    /** One assigned employee with the identity of the active assignment (CC-R6): the path identity of a removal. */
    public record AssignedEmployee(UUID id, UUID assignmentId, String displayName) {}

    public record ShiftSummary(UUID id, UUID departmentId, Instant startsAt, Instant endsAt, String shiftType,
                               String requiredRole, String requiredQualification, int requiredHeadcount,
                               int assignedHeadcount, int staffingGap, List<AssignedEmployee> assignedEmployees,
                               String version) {}

    public record WeeklyWorkload(LocalDate weekStart, long currentPlannedMinutes, long projectedPlannedMinutes,
                                 int weeklyPlannedLimitMinutes) {}

    public record Candidate(Employee employee, boolean eligible, List<ReasonCode> reasonCodes,
                            List<WeeklyWorkload> workloadByWeek) {}

    public record CandidateResponse(UUID shiftId, String shiftVersion, int minimumRestMinutes,
                                    List<Candidate> candidates) {}

    public record EmployeeWorkload(UUID employeeId, long plannedMinutes, int weeklyPlannedLimitMinutes) {}

    public record WorkloadResponse(LocalDate weekStart, String zone, List<EmployeeWorkload> employees) {}
}
