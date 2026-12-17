package de.gmhealthcare.hrm.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.scheduling.api.ConfirmedAssignment;
import de.gmhealthcare.hrm.scheduling.api.EmployeeFacts;
import de.gmhealthcare.hrm.scheduling.api.SchedulingPolicy;
import de.gmhealthcare.hrm.scheduling.api.SchedulingRules;
import de.gmhealthcare.hrm.scheduling.api.ShiftRequirement;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftQueries;
import de.gmhealthcare.hrm.shared.PermittedDepartments;
import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import de.gmhealthcare.hrm.shared.time.TimeRange;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.workforce.api.Employee;
import de.gmhealthcare.hrm.workforce.api.Period;
import de.gmhealthcare.hrm.workforce.persistence.WorkforceQueries;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** The Java rules judge the migrated demo seed; they are independent of the generator that wrote it. */
@Testcontainers
class SeedRulesTest {
  private static final UUID ICU = UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  private static final UUID CARDIOLOGY = UUID.fromString("1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e");
  private static final UUID OVER_LIMIT = UUID.fromString("b2000000-0000-4000-8000-000000000001");
  private static final LocalDate DEMO_WEEK = LocalDate.of(2026, 11, 30);
  private static final UUID NIGHT = UUID.fromString("5e000000-0000-4000-8000-000000000001");
  private static final SchedulingPolicy POLICY = new SchedulingPolicy(2400, 660);

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  record Seed(List<ShiftQueries.ShiftRow> shifts, Map<UUID, List<ConfirmedAssignment>> assignments,
              List<Employee> employees, Map<UUID, Period> periods, Map<UUID, Set<UUID>> assignees) {}

  @Test
  void seedAssignmentsBreakNoHardRuleAndAGapShiftHasAnEligibleCandidate() throws Exception {
    JdbcTemplate jdbc = demo("rules_valid");
    Seed seed = load(jdbc, ICU, DEMO_WEEK);
    assertThat(seed.assignees().values().stream().mapToInt(Set::size).sum()).isGreaterThan(200);
    assertThat(violations(seed)).isEmpty();

    assertThat(seed.shifts()).anySatisfy(shift -> {
      assertThat(shift.id()).isNotEqualTo(NIGHT);
      Set<UUID> assigned = seed.assignees().getOrDefault(shift.id(), Set.of());
      assertThat(shift.requiredHeadcount() - assigned.size()).isPositive();
      assertThat(seed.employees()).anyMatch(employee -> verdict(seed, shift, employee,
          seed.assignments().getOrDefault(employee.id(), List.of())).isEmpty());
    });
  }

  /** Rest and overlap are judged against both weeks, so the boundary between them is covered too. */
  @Test
  void theFollowingIcuWeekBreaksNoHardRule() throws Exception {
    JdbcTemplate jdbc = demo("rules_next_week");
    assertThat(violations(load(jdbc, ICU, DEMO_WEEK.plusWeeks(1)))).isEmpty();
    assertThat(violations(load(jdbc, ICU, DEMO_WEEK))).isEmpty();
  }

  /** SPEC-01-AC-504: the only violation outside ICU is the one named employee over the weekly limit. */
  @Test
  void cardiologyBreaksOnlyTheNamedWeeklyLimit() throws Exception {
    assertThat(violations(load(demo("rules_cardiology"), CARDIOLOGY, DEMO_WEEK)))
        .hasSize(6).allMatch(v -> v.endsWith(OVER_LIMIT + " [WORKLOAD_LIMIT]"));
  }

  @Test
  void anInjectedViolationIsReported() throws Exception {
    JdbcTemplate jdbc = demo("rules_broken");
    // Ben Hoffmann holds no ICU qualification.
    jdbc.update("""
        INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
        SELECT 'e7000000-0000-4000-8000-000000000003', id, department_id, starts_at, ends_at,
               'a1000000-0000-4000-8000-000000000002', 'SEED', starts_at
        FROM shift WHERE id = '5e000000-0000-4000-8000-000000000005'""");
    assertThat(violations(load(jdbc, ICU, DEMO_WEEK))).containsExactly(
        "5e000000-0000-4000-8000-000000000005 a1000000-0000-4000-8000-000000000002 [QUALIFICATION_MISSING]");
  }

  private static JdbcTemplate demo(String name) throws Exception {
    String url = Databases.create(postgres, name);
    Databases.flyway(postgres, url, Databases.SCHEMA, Databases.SEED).load().migrate();
    return Databases.owner(postgres, url);
  }

  private static Seed load(JdbcTemplate jdbc, UUID department, LocalDate monday) {
    PermittedDepartments scope = new PermittedDepartments(Set.of(department));
    ShiftQueries shifts = new ShiftQueries(jdbc);
    WorkforceQueries workforce = new WorkforceQueries(jdbc);
    List<ShiftQueries.ShiftRow> rows = shifts.startingIn(scope, department, new BerlinWeek(monday).range());
    List<Employee> employees = workforce.employees(scope, department);
    // The neighbouring weeks' assignments count for overlap and rest.
    TimeRange around = new TimeRange(new BerlinWeek(monday.minusWeeks(1)).range().start(),
        new BerlinWeek(monday.plusWeeks(1)).range().end());
    return new Seed(rows, shifts.assignmentsStartingIn(scope, department, around), employees,
        workforce.periods(employees.stream().map(Employee::id).toList()),
        employeeIdsByShift(shifts.assigneesStartingIn(scope, department, new BerlinWeek(monday).range())));
  }

  /** The read now gives each employee's assignment ID too (CC-R6); the seed rules need the employees only. */
  private static Map<UUID, Set<UUID>> employeeIdsByShift(Map<UUID, Map<UUID, UUID>> assignees) {
    Map<UUID, Set<UUID>> byShift = new java.util.HashMap<>();
    assignees.forEach((shift, employees) -> byShift.put(shift, employees.keySet()));
    return byShift;
  }

  /** Capacity, and every rule for each assignment against the employee's other assignments (SPEC-01-AC-92). */
  private static List<String> violations(Seed seed) {
    List<String> violations = new ArrayList<>();
    for (ShiftQueries.ShiftRow shift : seed.shifts()) {
      Set<UUID> assigned = seed.assignees().getOrDefault(shift.id(), Set.of());
      if (assigned.size() > shift.requiredHeadcount()) violations.add(shift.id() + " over capacity");
      for (UUID id : assigned) {
        Employee employee = seed.employees().stream().filter(e -> e.id().equals(id)).findFirst().orElseThrow();
        var reasons = verdict(seed, shift, employee, seed.assignments().get(id).stream()
            .filter(a -> !a.shiftId().equals(shift.id())).toList());
        if (!reasons.isEmpty()) violations.add(shift.id() + " " + id + " " + reasons);
      }
    }
    return violations;
  }

  private static List<?> verdict(Seed seed, ShiftQueries.ShiftRow shift, Employee employee,
                                 List<ConfirmedAssignment> assignments) {
    Period period = seed.periods().get(employee.id());
    return SchedulingRules.evaluate(
        new ShiftRequirement(shift.id(), shift.time(), shift.requiredRole(), shift.requiredQualification(),
            shift.requiredHeadcount()),
        new EmployeeFacts(employee.active(), employee.role(), employee.qualifications().stream()
            .map(q -> new EmployeeFacts.Qualification(q.code(), q.validFrom(), q.validUntil())).toList(),
            period.availability(), period.absences()),
        assignments, POLICY).reasonCodes();
  }
}
