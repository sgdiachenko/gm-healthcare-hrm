package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.ScopeGuard;
import de.gmhealthcare.hrm.scheduling.api.ConfirmedAssignment;
import de.gmhealthcare.hrm.scheduling.api.Eligibility;
import de.gmhealthcare.hrm.scheduling.api.EmployeeFacts;
import de.gmhealthcare.hrm.scheduling.api.SchedulingPolicy;
import de.gmhealthcare.hrm.scheduling.api.SchedulingRules;
import de.gmhealthcare.hrm.scheduling.api.ShiftRequirement;
import de.gmhealthcare.hrm.scheduling.domain.WorkloadRules;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftQueries;
import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import de.gmhealthcare.hrm.workforce.api.Employee;
import de.gmhealthcare.hrm.workforce.api.Period;
import de.gmhealthcare.hrm.workforce.api.WorkforceReads;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Coverage, candidates and workload. Each read is one read-only {@code REPEATABLE READ} transaction, so counts,
 * assigned people, version and evaluated facts come from one committed state. The verdicts stay advisory.
 */
@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class CoverageReadService {
    private final ShiftQueries shifts;
    private final WorkforceReads workforce;
    private final SchedulingPolicy policy;

    public CoverageReadService(ShiftQueries shifts, WorkforceReads workforce, SchedulingPolicyProperties properties) {
        this.shifts = shifts;
        this.workforce = workforce;
        this.policy = properties.policy();
    }

    public List<CoverageViews.ShiftSummary> shifts(CallerSnapshot caller, UUID departmentId, BerlinWeek week) {
        requireDepartment(caller, departmentId);
        List<ShiftQueries.ShiftRow> rows = shifts.startingIn(caller.scope(), departmentId, week.range());
        Map<UUID, Map<UUID, UUID>> assignees = shifts.assigneesStartingIn(caller.scope(), departmentId, week.range());
        List<Employee> employees = workforce.employees(caller.scope(), departmentId);
        return rows.stream().map(row -> summary(row, assignees.getOrDefault(row.id(), Map.of()), employees)).toList();
    }

    public CoverageViews.CandidateResponse candidates(CallerSnapshot caller, UUID shiftId) {
        ShiftQueries.ShiftRow row = shifts.find(caller.scope(), shiftId)
                .orElseThrow(ScopeGuard.ScopeNotFoundException::new);
        ScopeGuard.requireRead(caller, row.departmentId());
        ShiftRequirement shift = new ShiftRequirement(row.id(), row.time(), row.requiredRole(),
                row.requiredQualification(), row.requiredHeadcount());
        List<Employee> employees = workforce.employees(caller.scope(), row.departmentId());
        List<UUID> employeeIds = employees.stream().map(Employee::id).toList();
        Map<UUID, Period> periods = workforce.periodsUnscoped(employeeIds);
        BerlinWeek week = BerlinWeek.containing(row.time().start());
        Map<UUID, List<ConfirmedAssignment>> assignments = shifts.evaluationAssignmentsUnscoped(
                employeeIds, week.range(), row.time(), policy.minimumRest());
        List<CoverageViews.Candidate> candidates = employees.stream().map(employee -> {
            Eligibility verdict = SchedulingRules.evaluate(shift, facts(employee, periods.get(employee.id())),
                    assignments.getOrDefault(employee.id(), List.of()), policy);
            return new CoverageViews.Candidate(employee, verdict.eligible(), verdict.reasonCodes(),
                    List.of(new CoverageViews.WeeklyWorkload(verdict.week().monday(), verdict.currentPlannedMinutes(),
                            verdict.projectedPlannedMinutes(), policy.weeklyPlannedLimitMinutes())));
        }).toList();
        return new CoverageViews.CandidateResponse(row.id(), Long.toString(row.version()),
                policy.minimumRestMinutes(), candidates);
    }

    public CoverageViews.WorkloadResponse workload(CallerSnapshot caller, UUID departmentId, BerlinWeek week) {
        requireDepartment(caller, departmentId);
        List<Employee> employees = workforce.employees(caller.scope(), departmentId);
        Map<UUID, List<ConfirmedAssignment>> assignments =
                shifts.assignmentsStartingIn(caller.scope(), departmentId, week.range());
        // Contract order is by employee ID as unsigned bytes, which is the order of the lowercase text form.
        List<CoverageViews.EmployeeWorkload> entries = employees.stream().map(Employee::id)
                .sorted(Comparator.comparing(UUID::toString))
                .map(id -> new CoverageViews.EmployeeWorkload(id,
                        WorkloadRules.plannedMinutes(assignments.getOrDefault(id, List.of()), week),
                        policy.weeklyPlannedLimitMinutes()))
                .toList();
        return new CoverageViews.WorkloadResponse(week.monday(), BerlinWeek.ZONE.getId(), entries);
    }

    private void requireDepartment(CallerSnapshot caller, UUID departmentId) {
        ScopeGuard.requireRead(caller, departmentId);
        if (!workforce.departmentVisible(caller.scope(), departmentId)) throw new ScopeGuard.ScopeNotFoundException();
    }

    private static CoverageViews.ShiftSummary summary(ShiftQueries.ShiftRow row, Map<UUID, UUID> assigned,
                                                      List<Employee> employees) {
        List<CoverageViews.AssignedEmployee> people = employees.stream()
                .filter(employee -> assigned.containsKey(employee.id()))
                .map(employee -> new CoverageViews.AssignedEmployee(employee.id(), assigned.get(employee.id()),
                        employee.displayName()))
                .toList();
        return new CoverageViews.ShiftSummary(row.id(), row.departmentId(), row.time().start(), row.time().end(),
                row.shiftType(), row.requiredRole(), row.requiredQualification(), row.requiredHeadcount(),
                assigned.size(), Math.max(0, row.requiredHeadcount() - assigned.size()), people,
                Long.toString(row.version()));
    }

    private static EmployeeFacts facts(Employee employee, Period period) {
        return new EmployeeFacts(employee.active(), employee.role(), employee.qualifications().stream()
                .map(record -> new EmployeeFacts.Qualification(record.code(), record.validFrom(), record.validUntil()))
                .toList(), period.availability(), period.absences());
    }
}
