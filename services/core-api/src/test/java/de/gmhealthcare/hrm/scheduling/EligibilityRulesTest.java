package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.ABSENCE;
import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.AVAILABILITY_MISSING_OR_PARTIAL;
import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.INACTIVE;
import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.OVERLAP;
import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.QUALIFICATION_EXPIRED;
import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.QUALIFICATION_MISSING;
import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.REST_VIOLATION;
import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.ROLE_MISMATCH;
import static de.gmhealthcare.hrm.scheduling.api.ReasonCode.WORKLOAD_LIMIT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import de.gmhealthcare.hrm.scheduling.api.ConfirmedAssignment;
import de.gmhealthcare.hrm.scheduling.api.Eligibility;
import de.gmhealthcare.hrm.scheduling.api.EmployeeFacts;
import de.gmhealthcare.hrm.scheduling.api.ReasonCode;
import de.gmhealthcare.hrm.scheduling.api.SchedulingPolicy;
import de.gmhealthcare.hrm.scheduling.api.SchedulingRules;
import de.gmhealthcare.hrm.scheduling.api.ShiftRequirement;
import de.gmhealthcare.hrm.scheduling.domain.WorkloadRules;
import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import de.gmhealthcare.hrm.shared.time.TimeRange;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

class EligibilityRulesTest {
  private static final SchedulingPolicy POLICY = new SchedulingPolicy(2400, 660);
  /** The approved fixture night: 30 November 22:00 to 1 December 06:00 Berlin. */
  private static final TimeRange NIGHT = berlin("2026-11-30T22:00", "2026-12-01T06:00");
  private static final ShiftRequirement SHIFT = shift(NIGHT);

  private static Instant at(String local) {
    return LocalDateTime.parse(local).atZone(BerlinWeek.ZONE).toInstant();
  }

  private static TimeRange berlin(String start, String end) {
    return new TimeRange(at(start), at(end));
  }

  private static ShiftRequirement shift(TimeRange time) {
    return new ShiftRequirement(UUID.randomUUID(), time, "NURSE", "ICU", 3);
  }

  private static EmployeeFacts.Qualification icu(String from, String until) {
    return new EmployeeFacts.Qualification("ICU", at(from), until == null ? null : at(until));
  }

  private static EmployeeFacts facts(boolean active, String role, List<EmployeeFacts.Qualification> qualifications,
                                     List<TimeRange> availability, List<TimeRange> absences) {
    return new EmployeeFacts(active, role, qualifications, availability, absences);
  }

  private static final TimeRange ALWAYS = berlin("2026-01-01T00:00", "2028-01-01T00:00");
  private static final EmployeeFacts FIT =
      facts(true, "NURSE", List.of(icu("2024-01-01T00:00", null)), List.of(ALWAYS), List.of());

  private static ConfirmedAssignment held(String start, String end) {
    return new ConfirmedAssignment(UUID.randomUUID(), berlin(start, end));
  }

  private static Eligibility evaluate(EmployeeFacts employee, ConfirmedAssignment... assignments) {
    return SchedulingRules.evaluate(SHIFT, employee, List.of(assignments), POLICY);
  }

  @Test
  @Tag("BR-002")
  void shiftRejectsAnEmptyIntervalAndAHeadcountBelowOne() {
    assertThatThrownBy(() -> new TimeRange(NIGHT.end(), NIGHT.end())).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new TimeRange(NIGHT.end(), NIGHT.start())).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new ShiftRequirement(UUID.randomUUID(), NIGHT, "NURSE", "ICU", 0))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void anEmployeeWhoPassesEveryRuleIsEligible() {
    Eligibility verdict = evaluate(FIT);
    assertThat(verdict.eligible()).isTrue();
    assertThat(verdict.reasonCodes()).isEmpty();
    assertThat(verdict.currentPlannedMinutes()).isZero();
    assertThat(verdict.projectedPlannedMinutes()).isEqualTo(480);
  }

  @Test
  @Tag("BR-004")
  void inactivityAndAnotherRoleAreReported() {
    assertThat(evaluate(facts(false, "CARE_ASSISTANT", FIT.qualifications(), FIT.availability(), List.of()))
        .reasonCodes()).containsExactly(INACTIVE, ROLE_MISMATCH);
  }

  @Test
  @Tag("BR-004")
  void qualificationMustCoverTheWholeShift() {
    assertThat(qualified(icu("2024-01-01T00:00", "2026-11-01T00:00"))).containsExactly(QUALIFICATION_EXPIRED);
    assertThat(qualified(icu("2024-01-01T00:00", "2026-12-01T05:59"))).containsExactly(QUALIFICATION_EXPIRED);
    assertThat(qualified(icu("2024-01-01T00:00", "2026-12-01T06:00"))).isEmpty();
    assertThat(qualified()).containsExactly(QUALIFICATION_MISSING);
    assertThat(qualified(icu("2026-11-30T22:01", null))).containsExactly(QUALIFICATION_MISSING);
    assertThat(qualified(new EmployeeFacts.Qualification("CARD", at("2024-01-01T00:00"), null)))
        .containsExactly(QUALIFICATION_MISSING);
    // Renewal: [a, b) and [b, open end) cover a shift across b; a gap between them does not.
    assertThat(qualified(icu("2024-01-01T00:00", "2026-12-01T00:00"), icu("2026-12-01T00:00", null))).isEmpty();
    assertThat(qualified(icu("2024-01-01T00:00", "2026-12-01T00:00"), icu("2026-12-01T00:01", null)))
        .containsExactly(QUALIFICATION_EXPIRED);
  }

  private static List<ReasonCode> qualified(EmployeeFacts.Qualification... records) {
    return evaluate(facts(true, "NURSE", List.of(records), List.of(ALWAYS), List.of())).reasonCodes();
  }

  @Test
  @Tag("BR-005")
  void availabilityIsTheMergedUnionAndAbsenceOverridesIt() {
    assertThat(available(berlin("2026-11-30T00:00", "2026-12-01T00:00"), berlin("2026-12-01T00:00", "2026-12-01T06:00")))
        .isEmpty();
    assertThat(available(berlin("2026-11-30T00:00", "2026-12-01T05:59"))).containsExactly(AVAILABILITY_MISSING_OR_PARTIAL);
    assertThat(available()).containsExactly(AVAILABILITY_MISSING_OR_PARTIAL);
    assertThat(absent(berlin("2026-12-01T00:00", "2026-12-01T04:00"))).containsExactly(ABSENCE);
    assertThat(absent(berlin("2026-12-01T06:00", "2026-12-02T00:00"), berlin("2026-11-30T00:00", "2026-11-30T22:00")))
        .isEmpty();
  }

  private static List<ReasonCode> available(TimeRange... ranges) {
    return evaluate(facts(true, "NURSE", FIT.qualifications(), List.of(ranges), List.of())).reasonCodes();
  }

  private static List<ReasonCode> absent(TimeRange... ranges) {
    return evaluate(facts(true, "NURSE", FIT.qualifications(), List.of(ALWAYS), List.of(ranges))).reasonCodes();
  }

  @Test
  @Tag("BR-006")
  void overlappingAssignmentsConflictAndTouchingOnesDoNot() {
    assertThat(evaluate(FIT, held("2026-12-01T05:00", "2026-12-01T13:00")).reasonCodes()).containsExactly(OVERLAP);
    assertThat(evaluate(FIT, held("2026-12-01T06:00", "2026-12-01T14:00")).reasonCodes()).containsExactly(REST_VIOLATION);
  }

  @Test
  @Tag("BR-007")
  void restEqualToTheMinimumPassesOnBothSidesAndAcrossTheWeekBoundary() {
    assertThat(evaluate(FIT, held("2026-11-30T03:00", "2026-11-30T11:00")).reasonCodes()).isEmpty();
    assertThat(evaluate(FIT, held("2026-11-30T03:01", "2026-11-30T11:01")).reasonCodes()).containsExactly(REST_VIOLATION);
    assertThat(evaluate(FIT, held("2026-12-01T17:00", "2026-12-02T01:00")).reasonCodes()).isEmpty();
    assertThat(evaluate(FIT, held("2026-12-01T16:59", "2026-12-02T01:00")).reasonCodes()).containsExactly(REST_VIOLATION);
    // The Sunday of the earlier week ends 10 h before a Monday morning shift.
    Eligibility boundary = SchedulingRules.evaluate(shift(berlin("2026-11-30T06:00", "2026-11-30T14:00")), FIT,
        List.of(held("2026-11-29T12:00", "2026-11-29T20:00")), POLICY);
    assertThat(boundary.reasonCodes()).containsExactly(REST_VIOLATION);
    assertThat(boundary.currentPlannedMinutes()).isZero();
  }

  @Test
  @Tag("BR-007")
  void restIsElapsedTimeAcrossAClockChange() {
    // 28 March 2027 skips 02:00-03:00: 18:00 to 05:00 shows 11 h on the clock but lasts 10 h.
    ShiftRequirement morning = shift(berlin("2027-03-28T05:00", "2027-03-28T13:00"));
    assertThat(SchedulingRules.evaluate(morning, FIT, List.of(held("2027-03-27T10:00", "2027-03-27T18:00")), POLICY)
        .reasonCodes()).containsExactly(REST_VIOLATION);
  }

  @Test
  @Tag("BR-007")
  void projectionEqualToTheWeeklyLimitPasses() {
    List<ConfirmedAssignment> week = new ArrayList<>(List.of(held("2026-12-02T08:00", "2026-12-02T20:00"),
        held("2026-12-03T08:00", "2026-12-03T20:00"), held("2026-12-04T08:00", "2026-12-04T16:00")));
    Eligibility atLimit = SchedulingRules.evaluate(SHIFT, FIT, week, POLICY);
    assertThat(atLimit.projectedPlannedMinutes()).isEqualTo(2400);
    assertThat(atLimit.reasonCodes()).isEmpty();
    week.add(held("2026-12-05T08:00", "2026-12-05T08:01"));
    assertThat(SchedulingRules.evaluate(SHIFT, FIT, week, POLICY).reasonCodes()).containsExactly(WORKLOAD_LIMIT);
  }

  @Test
  @Tag("BR-007")
  void aHolderOfTheShiftOverlapsAndKeepsTheirPlannedMinutes() {
    Eligibility verdict = evaluate(FIT, new ConfirmedAssignment(SHIFT.shiftId(), NIGHT));
    assertThat(verdict.reasonCodes()).containsExactly(OVERLAP);
    assertThat(verdict.currentPlannedMinutes()).isEqualTo(480);
    assertThat(verdict.projectedPlannedMinutes()).isEqualTo(480);
  }

  @Test
  void everyApplicableReasonIsReported() {
    EmployeeFacts unfit = facts(false, "CARE_ASSISTANT", List.of(), List.of(), List.of(NIGHT));
    assertThat(SchedulingRules.evaluate(SHIFT, unfit, List.of(held("2026-12-01T05:00", "2026-12-01T13:00"),
        held("2026-11-30T08:00", "2026-11-30T20:00"), held("2026-12-02T00:00", "2026-12-03T06:00")),
        POLICY).reasonCodes()).containsExactly(INACTIVE, ROLE_MISMATCH, QUALIFICATION_MISSING,
            AVAILABILITY_MISSING_OR_PARTIAL, ABSENCE, OVERLAP, REST_VIOLATION, WORKLOAD_LIMIT);
  }

  @Test
  @Tag("BR-010")
  void aShiftCountsWhollyInTheWeekItStarts() {
    List<ConfirmedAssignment> sunday = List.of(held("2026-12-06T22:00", "2026-12-07T06:00"));
    assertThat(WorkloadRules.plannedMinutes(sunday, week("2026-11-30"))).isEqualTo(480);
    assertThat(WorkloadRules.plannedMinutes(sunday, week("2026-12-07"))).isZero();
  }

  @Test
  @Tag("BR-010")
  void berlinWeeksFollowTheClockChanges() {
    assertThat(week("2026-10-19").range().minutes()).isEqualTo(169 * 60);
    assertThat(week("2027-03-22").range().minutes()).isEqualTo(167 * 60);
    assertThat(week("2026-10-19").range().start()).isEqualTo(Instant.parse("2026-10-18T22:00:00Z"));
    assertThat(week("2026-10-19").range().end()).isEqualTo(Instant.parse("2026-10-25T23:00:00Z"));
    assertThat(BerlinWeek.containing(Instant.parse("2026-11-29T23:00:00Z"))).isEqualTo(week("2026-11-30"));
    assertThat(BerlinWeek.containing(Instant.parse("2026-11-29T22:59:00Z"))).isEqualTo(week("2026-11-23"));
    assertThat(Duration.ofMinutes(berlin("2026-10-24T22:00", "2026-10-25T06:00").minutes())).isEqualTo(Duration.ofHours(9));
    assertThatThrownBy(() -> week("2026-12-01")).isInstanceOf(IllegalArgumentException.class);
  }

  private static BerlinWeek week(String monday) {
    return new BerlinWeek(LocalDate.parse(monday));
  }
}
