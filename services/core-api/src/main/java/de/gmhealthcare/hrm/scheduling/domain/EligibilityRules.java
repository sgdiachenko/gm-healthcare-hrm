package de.gmhealthcare.hrm.scheduling.domain;

import de.gmhealthcare.hrm.scheduling.api.ConfirmedAssignment;
import de.gmhealthcare.hrm.scheduling.api.Eligibility;
import de.gmhealthcare.hrm.scheduling.api.EmployeeFacts;
import de.gmhealthcare.hrm.scheduling.api.ReasonCode;
import de.gmhealthcare.hrm.scheduling.api.SchedulingPolicy;
import de.gmhealthcare.hrm.scheduling.api.ShiftRequirement;
import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import de.gmhealthcare.hrm.shared.time.TimeRange;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * The hard rules of BR-004 to BR-007, one function each. The caller passes every assignment of the employee that
 * starts in the shift's week or lies within the minimum rest of the shift; all applicable reasons are returned.
 */
public final class EligibilityRules {
    private EligibilityRules() {}

    public static Eligibility evaluate(ShiftRequirement shift, EmployeeFacts employee,
                                       Collection<ConfirmedAssignment> assignments, SchedulingPolicy policy) {
        BerlinWeek week = BerlinWeek.containing(shift.time().start());
        long current = WorkloadRules.plannedMinutes(assignments, week);
        boolean holds = assignments.stream().anyMatch(assignment -> assignment.shiftId().equals(shift.shiftId()));
        long projected = holds ? current : current + shift.time().minutes();

        List<ReasonCode> reasons = new ArrayList<>();
        inactive(employee).ifPresent(reasons::add);
        roleMismatch(shift, employee).ifPresent(reasons::add);
        qualification(shift, employee).ifPresent(reasons::add);
        availability(shift, employee).ifPresent(reasons::add);
        absence(shift, employee).ifPresent(reasons::add);
        overlap(shift, assignments).ifPresent(reasons::add);
        rest(shift, assignments, policy).ifPresent(reasons::add);
        workloadLimit(projected, policy).ifPresent(reasons::add);
        return new Eligibility(reasons, week, current, projected);
    }

    static Optional<ReasonCode> inactive(EmployeeFacts employee) {
        return when(!employee.active(), ReasonCode.INACTIVE);
    }

    static Optional<ReasonCode> roleMismatch(ShiftRequirement shift, EmployeeFacts employee) {
        return when(!employee.role().equals(shift.requiredRole()), ReasonCode.ROLE_MISMATCH);
    }

    /** Expired when a record of the qualification ends before the shift does; missing otherwise. */
    static Optional<ReasonCode> qualification(ShiftRequirement shift, EmployeeFacts employee) {
        List<EmployeeFacts.Qualification> records = employee.qualifications().stream()
                .filter(record -> record.code().equals(shift.requiredQualification())).toList();
        List<CoverageRules.Span> spans = records.stream()
                .map(record -> new CoverageRules.Span(record.validFrom(), record.validUntil())).toList();
        if (CoverageRules.covers(spans, shift.time())) return Optional.empty();
        boolean expired = records.stream()
                .anyMatch(record -> record.validUntil() != null && record.validUntil().isBefore(shift.time().end()));
        return Optional.of(expired ? ReasonCode.QUALIFICATION_EXPIRED : ReasonCode.QUALIFICATION_MISSING);
    }

    static Optional<ReasonCode> availability(ShiftRequirement shift, EmployeeFacts employee) {
        List<CoverageRules.Span> spans = employee.availability().stream()
                .map(range -> new CoverageRules.Span(range.start(), range.end())).toList();
        return when(!CoverageRules.covers(spans, shift.time()), ReasonCode.AVAILABILITY_MISSING_OR_PARTIAL);
    }

    static Optional<ReasonCode> absence(ShiftRequirement shift, EmployeeFacts employee) {
        return when(employee.absences().stream().anyMatch(shift.time()::overlaps), ReasonCode.ABSENCE);
    }

    static Optional<ReasonCode> overlap(ShiftRequirement shift, Collection<ConfirmedAssignment> assignments) {
        return when(assignments.stream().anyMatch(assignment -> assignment.time().overlaps(shift.time())),
                ReasonCode.OVERLAP);
    }

    /** Elapsed rest to a neighbouring assignment below the minimum; an overlap is reported by its own rule. */
    static Optional<ReasonCode> rest(ShiftRequirement shift, Collection<ConfirmedAssignment> assignments,
                                     SchedulingPolicy policy) {
        return when(assignments.stream().map(ConfirmedAssignment::time)
                .filter(time -> !time.overlaps(shift.time()))
                .anyMatch(time -> gap(time, shift.time()).compareTo(policy.minimumRest()) < 0),
                ReasonCode.REST_VIOLATION);
    }

    static Optional<ReasonCode> workloadLimit(long projectedMinutes, SchedulingPolicy policy) {
        return when(projectedMinutes > policy.weeklyPlannedLimitMinutes(), ReasonCode.WORKLOAD_LIMIT);
    }

    private static Duration gap(TimeRange other, TimeRange shift) {
        return other.end().isAfter(shift.start())
                ? Duration.between(shift.end(), other.start())
                : Duration.between(other.end(), shift.start());
    }

    private static Optional<ReasonCode> when(boolean violated, ReasonCode code) {
        return violated ? Optional.of(code) : Optional.empty();
    }
}
