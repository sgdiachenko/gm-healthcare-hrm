package de.gmhealthcare.hrm.coverage;

import de.gmhealthcare.hrm.support.TestSql;
import static de.gmhealthcare.hrm.coverage.ReadFixture.*;
import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static de.gmhealthcare.hrm.support.Fixtures.OTHER;
import static de.gmhealthcare.hrm.support.Fixtures.berlin;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.SqlProbe;
import java.net.http.HttpResponse;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** The five coverage reads over real HTTP on PostgreSQL, with the application on the runtime role. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
@Import(SqlProbe.Config.class)
class CoverageReadTest {
  private static final String RANDOM_ID = "88888888-8888-4888-8888-888888888888";
  private static final String WEEK = "?weekStart=2026-11-30";

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static String url;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    url = Databases.create(postgres, "coverage");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    ReadFixture.insert(Databases.owner(postgres, url));
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  @Value("${local.server.port}") int port;

  @BeforeEach
  @AfterEach
  void clearProbe() {
    SqlProbe.reset();
  }

  private static List<String> reads(String department, String shift) {
    return List.of("departments/" + department + "/shifts" + WEEK, "departments/" + department + "/workload" + WEEK,
        "departments/" + department + "/employees", "shifts/" + shift + "/candidates");
  }

  private static List<String> allReads() {
    List<String> paths = new ArrayList<>(reads(ICU, MONDAY_EARLY));
    paths.add("departments");
    return paths;
  }

  private static List<String> texts(JsonNode array, String field) {
    List<String> values = new ArrayList<>();
    array.forEach(node -> values.add(node.path(field).asString()));
    return values;
  }

  private static JsonNode candidate(JsonNode response, String employee) {
    for (JsonNode candidate : response.path("candidates")) {
      if (candidate.path("employee").path("id").asString().equals(employee)) return candidate;
    }
    throw new AssertionError("no candidate " + employee);
  }

  private static JsonNode entry(JsonNode workload, String employee) {
    for (JsonNode entry : workload.path("employees")) {
      if (entry.path("employeeId").asString().equals(employee)) return entry;
    }
    throw new AssertionError("no entry " + employee);
  }

  @Test
  void servesTheFiveReadsAlikeToBothRolesAndConformsToTheContract() throws Exception {
    Api staffing = Api.signedIn(port, "mara");
    Api manager = Api.signedIn(port, "timo");
    Api.Captures captures = new Api.Captures();
    List<String> operations = List.of("listDepartmentShifts", "getDepartmentWorkload", "listDepartmentEmployees",
        "getShiftCandidates", "listDepartments");
    List<String> paths = allReads();
    for (int i = 0; i < paths.size(); i++) {
      HttpResponse<String> response = captures.add(operations.get(i), staffing.get(paths.get(i)));
      assertThat(response.statusCode()).as(paths.get(i)).isEqualTo(200);
      assertNoStoreAndNoValidators(response);
      assertThat(response.headers().firstValue("X-HRM-Data-Source")).isEmpty();
      assertThat(manager.read(paths.get(i))).isEqualTo(Api.JSON.readTree(response.body()));
    }
    for (String path : List.of("departments/not-a-uuid/shifts" + WEEK, "departments/" + RANDOM_ID + "/shifts" + WEEK)) {
      assertNoStoreAndNoValidators(captures.add("listDepartmentShifts", staffing.get(path)));
    }
    captures.add("getShiftCandidates", staffing.get("shifts/" + RANDOM_ID + "/candidates"));
    captures.add("listDepartments", Api.anonymous(port).get("departments"));
    SqlProbe.beforeStatement(sql -> fail(sql, "FROM department", "57P03"));
    captures.add("listDepartments", staffing.get("departments"));
    SqlProbe.beforeStatement(sql -> fail(sql, "FROM department", "42P01"));
    HttpResponse<String> broken = captures.add("listDepartments", staffing.get("departments"));
    assertThat(broken.statusCode()).isEqualTo(500);
    captures.write("coverage-read-responses.json");
  }

  private static void assertNoStoreAndNoValidators(HttpResponse<String> response) {
    assertThat(response.headers().allValues("Cache-Control")).singleElement().asString().contains("no-store");
    assertThat(response.headers().firstValue("ETag")).isEmpty();
    assertThat(response.headers().firstValue("Last-Modified")).isEmpty();
  }

  private static void fail(String sql, String fragment, String state) throws SQLException {
    if (sql.contains(fragment)) throw new SQLException("sensitive-marker", state);
  }

  @Test
  void departmentsAndListsFollowTheCallerScopeAndTheContractOrder() throws Exception {
    assertThat(texts(Api.signedIn(port, "noah").read("departments"), "name"))
        .containsExactly("Cardiology", "Intensive Care Unit");
    assertThat(texts(Api.signedIn(port, "lena").read("departments"), "id")).containsExactly(OTHER);
    assertThat(texts(Api.signedIn(port, "orla").read("departments"), "id"))
        .containsExactly(SAME_DEPARTMENT_LOW, SAME_DEPARTMENT_HIGH, ZOE_DEPARTMENT, OEZLEM_DEPARTMENT);

    Api api = Api.signedIn(port, "mara");
    JsonNode directory = api.read("departments/" + ICU + "/employees");
    List<String> ids = texts(directory, "id");
    assertThat(ids).hasSize(10).doesNotContain(OUTSIDER).contains(INACTIVE);
    assertThat(texts(directory, "displayName")).containsSubsequence("Same Name", "Same Name", "Zoe Adler", "Özlem Kaya");
    assertThat(ids).containsSubsequence(SAME_LOW, SAME_HIGH, ZOE, OEZLEM);

    JsonNode shifts = api.read("departments/" + ICU + "/shifts" + WEEK);
    // AC-479: the Sunday night that starts in the week is in; the one that started the week before is not.
    assertThat(texts(shifts, "id")).containsExactly(MONDAY_EARLY, EQUAL_LOW, EQUAL_HIGH, LATER_LOW_ID, SUNDAY_NIGHT);
    JsonNode filled = shifts.get(1);
    assertThat(texts(filled.path("assignedEmployees"), "id")).containsExactly(SAME_HIGH, ZOE);
    assertThat(filled.path("assignedHeadcount").asInt()).isEqualTo(2);
    assertThat(filled.path("staffingGap").asInt()).isZero();
    assertThat(shifts.get(0).path("staffingGap").asInt()).isEqualTo(3);
    assertThat(shifts.get(0).path("assignedEmployees").isEmpty()).isTrue();
    assertThat(shifts.get(0).path("version").asString()).isEqualTo("4");
    assertThat(api.read("departments/" + ICU + "/shifts?weekStart=2027-01-04").isEmpty()).isTrue();

    assertThat(texts(api.read("departments/" + ICU + "/workload" + WEEK).path("employees"), "employeeId"))
        .containsExactlyElementsOf(ids.stream().sorted().toList());
    assertThat(api.read("shifts/" + MONDAY_EARLY + "/candidates").path("candidates").valueStream()
        .map(node -> node.path("employee").path("id").asString()).toList())
        .containsExactlyElementsOf(ids);
  }

  @Test
  void workloadCountsWholeShiftsOfTheStartWeekWithRealElapsedTime() throws Exception {
    Api api = Api.signedIn(port, "mara");
    assertThat(minutes(api, "2026-10-19", OCTOBER)).isEqualTo(540);
    assertThat(minutes(api, "2027-03-22", MARCH)).isEqualTo(420);
    assertThat(minutes(api, "2026-11-30", SUNDAY)).isEqualTo(480);
    assertThat(minutes(api, "2026-12-07", SUNDAY)).isZero();
    JsonNode week = api.read("departments/" + ICU + "/workload" + WEEK);
    assertThat(week.path("zone").asString()).isEqualTo("Europe/Berlin");
    assertThat(week.path("employees").size()).isEqualTo(10);
    assertThat(entry(week, INACTIVE).path("plannedMinutes").asInt()).isZero();
    assertThat(entry(week, INACTIVE).path("weeklyPlannedLimitMinutes").asInt()).isEqualTo(2400);
  }

  private static int minutes(Api api, String week, String employee) throws Exception {
    return entry(api.read("departments/" + ICU + "/workload?weekStart=" + week), employee).path("plannedMinutes").asInt();
  }

  @Test
  void candidatesReadTheAdjacentWeekAndReportHolders() throws Exception {
    Api api = Api.signedIn(port, "mara");
    JsonNode monday = api.read("shifts/" + MONDAY_EARLY + "/candidates");
    assertThat(monday.path("minimumRestMinutes").asInt()).isEqualTo(660);
    assertThat(monday.path("shiftVersion").asString()).isEqualTo("4");
    assertThat(reasons(monday, OVERLAPPING)).containsExactly("OVERLAP");
    assertThat(reasons(monday, TIRED)).containsExactly("REST_VIOLATION");
    assertThat(reasons(monday, INACTIVE)).contains("INACTIVE");
    assertThat(candidate(monday, OVERLAPPING).path("workloadByWeek").size()).isEqualTo(1);
    assertThat(candidate(monday, OVERLAPPING).path("workloadByWeek").get(0).path("currentPlannedMinutes").asInt()).isZero();

    JsonNode held = api.read("shifts/" + EQUAL_LOW + "/candidates");
    for (String holder : List.of(ZOE, SAME_HIGH)) {
      assertThat(candidate(held, holder).path("eligible").asBoolean()).isFalse();
      assertThat(reasons(held, holder)).contains("OVERLAP");
      JsonNode week = candidate(held, holder).path("workloadByWeek").get(0);
      assertThat(week.path("projectedPlannedMinutes").asInt()).isEqualTo(week.path("currentPlannedMinutes").asInt())
          .isEqualTo(480);
    }
    assertThat(candidate(held, SAME_LOW).path("eligible").asBoolean()).isTrue();
    assertThat(candidate(held, SAME_LOW).path("workloadByWeek").get(0).path("projectedPlannedMinutes").asInt()).isEqualTo(480);
  }

  @Test
  void candidatesReadTheFollowingWeekWithinTheMinimumRest() throws Exception {
    JdbcTemplate owner = Databases.owner(postgres, url);
    Fixtures f = new Fixtures(owner);
    String overlap = "5e000000-0000-4000-8000-0000000000a1", tooSoon = "5e000000-0000-4000-8000-0000000000a2";
    String rested = "5e000000-0000-4000-8000-0000000000a3", midnight = "5e000000-0000-4000-8000-0000000000a4";
    f.shift(overlap, ICU, berlin("2026-12-07T05:00"), berlin("2026-12-07T13:00"), "EARLY", 1, 1);
    f.shift(tooSoon, ICU, berlin("2026-12-07T16:59"), berlin("2026-12-07T23:00"), "LATE", 1, 1);
    f.shift(rested, ICU, berlin("2026-12-07T17:00"), berlin("2026-12-07T23:00"), "LATE", 1, 1);
    f.shift(midnight, ICU, berlin("2026-12-07T00:00"), berlin("2026-12-07T04:00"), "NIGHT", 1, 1);
    try {
      f.assign(overlap, SAME_LOW);
      f.assign(tooSoon, OCTOBER);
      f.assign(rested, MARCH);
      Api api = Api.signedIn(port, "mara");
      JsonNode night = api.read("shifts/" + SUNDAY_NIGHT + "/candidates");
      assertThat(reasons(night, SAME_LOW)).contains("OVERLAP");
      assertThat(reasons(night, OCTOBER)).containsExactly("REST_VIOLATION");
      assertThat(reasons(night, MARCH)).doesNotContain("OVERLAP", "REST_VIOLATION");
      assertThat(candidate(night, OCTOBER).path("workloadByWeek").get(0).path("currentPlannedMinutes").asInt()).isZero();
      assertThat(texts(api.read("departments/" + ICU + "/shifts" + WEEK), "id")).doesNotContain(midnight, overlap);
    } finally {
      for (String shift : List.of(overlap, tooSoon, rested, midnight)) {
        TestSql.deleteAssignmentsOfShift(owner, shift);
        owner.update("DELETE FROM shift WHERE id = ?::uuid", shift);
      }
    }
  }

  private static List<String> reasons(JsonNode response, String employee) {
    List<String> reasons = new ArrayList<>();
    candidate(response, employee).path("reasonCodes").forEach(code -> reasons.add(code.asString()));
    return reasons;
  }

  @Test
  void anotherDepartmentLooksExactlyLikeAnUnknownId() throws Exception {
    Api outsider = Api.signedIn(port, "lena");
    List<String> existing = reads(ICU, MONDAY_EARLY);
    List<String> unknown = reads(RANDOM_ID, RANDOM_ID);
    for (int i = 0; i < existing.size(); i++) {
      SqlProbe.reset();
      HttpResponse<String> concealed = outsider.get(existing.get(i));
      assertThat(SqlProbe.SEEN).noneMatch(seen -> seen.sql().contains("employee") || seen.sql().contains("assignment"));
      HttpResponse<String> missing = outsider.get(unknown.get(i));
      assertThat(problem(concealed, 404, "RESOURCE_NOT_FOUND")).isEqualTo(problem(missing, 404, "RESOURCE_NOT_FOUND"));
      assertThat(concealed.headers().map().keySet()).isEqualTo(missing.headers().map().keySet());
      assertThat(concealed.headers().allValues("Set-Cookie")).isEmpty();
    }
  }

  private static ObjectNode problem(HttpResponse<String> response, int status, String code) {
    assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
    ObjectNode body = (ObjectNode) Api.JSON.readTree(response.body());
    assertThat(body.path("code").asString()).isEqualTo(code);
    assertThat(body.path("traceId").asString()).matches("[0-9a-f]{32}");
    body.remove("traceId");
    assertNoStoreAndNoValidators(response);
    return body;
  }

  @Test
  void aMissingSessionOrADisabledUserGetsNoData() throws Exception {
    for (String path : allReads()) problem(Api.anonymous(port).get(path), 401, "AUTHENTICATION_REQUIRED");
    Api api = Api.signedIn(port, "mara");
    JdbcTemplate owner = Databases.owner(postgres, url);
    owner.update("UPDATE app_user SET enabled = false WHERE username = 'mara'");
    try {
      problem(api.get("departments"), 401, "AUTHENTICATION_REQUIRED");
    } finally {
      owner.update("UPDATE app_user SET enabled = true WHERE username = 'mara'");
    }
  }

  @Test
  void invalidRequestFieldsAreNamedAndNeverEchoed() throws Exception {
    Api api = Api.signedIn(port, "mara");
    for (String operation : List.of("shifts", "workload")) {
      String base = "departments/" + ICU + "/" + operation;
      for (String query : List.of("", "?weekStart=", "?weekStart=2026-12-01", "?weekStart=2026-13-30",
          "?weekStart=20261130", "?weekStart=abc987", "?weekStart=2026-11-30&weekStart=2026-12-07")) {
        ObjectNode body = problem(api.get(base + query), 400, "VALIDATION_FAILED");
        assertThat(body.path("detail").asString()).isEqualTo("The query parameter 'weekStart' is invalid.");
      }
    }
    for (String path : List.of("departments/1-1-1-1-1/shifts" + WEEK, "departments/zz987/workload" + WEEK,
        "departments/zz987/employees")) {
      assertThat(problem(api.get(path), 400, "VALIDATION_FAILED").path("detail").asString())
          .isEqualTo("The path parameter 'departmentId' is invalid.");
    }
    assertThat(problem(api.get("shifts/zz987/candidates"), 400, "VALIDATION_FAILED").toString())
        .contains("'shiftId'").doesNotContain("zz987");
    // Syntax is judged before the lookup, so the answer is the same inside and outside the scope.
    Api outsider = Api.signedIn(port, "lena");
    assertThat(problem(outsider.get("departments/" + ICU + "/shifts?weekStart=2026-12-01"), 400, "VALIDATION_FAILED"))
        .isEqualTo(problem(outsider.get("departments/" + RANDOM_ID + "/shifts?weekStart=2026-12-01"), 400,
            "VALIDATION_FAILED"));
  }

  @Test
  void everyReadRunsReadOnlyAndTheCoverageReadsInOneRepeatableSnapshot() throws Exception {
    Api api = Api.signedIn(port, "mara");
    for (String path : allReads()) {
      SqlProbe.reset();
      api.read(path);
      assertThat(SqlProbe.SEEN).as(path).hasSizeGreaterThan(2).allMatch(SqlProbe.Seen::readOnly);
      boolean coverage = path.contains("shifts") || path.contains("workload");
      // The first two statements are the caller snapshot of the security layer, in its own transaction.
      assertThat(SqlProbe.SEEN.subList(2, SqlProbe.SEEN.size())).as(path)
          .allMatch(seen -> seen.isolation().equals(coverage ? "repeatable read" : "read committed"));
    }
  }

  @Test
  void anAssignmentCommittedDuringAShiftsReadIsNotSeenInPart() throws Exception {
    Api api = Api.signedIn(port, "mara");
    JdbcTemplate owner = Databases.owner(postgres, url);
    AtomicBoolean committed = new AtomicBoolean();
    SqlProbe.beforeStatement(sql -> {
      if (sql.startsWith("SELECT id, shift_id, employee_id FROM active_assignment") && committed.compareAndSet(false, true)) {
        new Fixtures(owner).assign(MONDAY_EARLY, SAME_LOW);
        owner.update("UPDATE shift SET version = 5 WHERE id = ?::uuid", MONDAY_EARLY);
      }
    });
    try {
      JsonNode during = api.read("departments/" + ICU + "/shifts" + WEEK).get(0);
      assertThat(committed).isTrue();
      assertThat(List.of(during.path("version").asString(), during.path("assignedHeadcount").asString(),
          during.path("staffingGap").asString(), String.valueOf(during.path("assignedEmployees").size())))
          .containsExactly("4", "0", "3", "0");
      JsonNode after = api.read("departments/" + ICU + "/shifts" + WEEK).get(0);
      assertThat(after.path("version").asString()).isEqualTo("5");
      assertThat(after.path("assignedHeadcount").asInt()).isEqualTo(1);
    } finally {
      TestSql.deleteAssignmentsOfShift(owner, MONDAY_EARLY);
      owner.update("UPDATE shift SET version = 4 WHERE id = ?::uuid", MONDAY_EARLY);
    }
  }

  @Test
  void databaseAndUnexpectedFailuresAnswerStaticProblemsAndLogOnce(CapturedOutput output) throws Exception {
    Api api = Api.signedIn(port, "mara");
    String shifts = "departments/" + ICU + "/shifts" + WEEK;
    record Probe(String name, Runnable arm, String path, int status, String cause) {}
    List<Probe> probes = new ArrayList<>();
    for (String path : allReads()) {
      String fragment = path.equals("departments") ? "FROM department" : path.startsWith("shifts/") ? "FROM shift" : "FROM employee";
      probes.add(new Probe("temporary in the read", () -> statement(fragment, "57P03"), path, 503, "57P03"));
      probes.add(new Probe("permanent in the read", () -> statement(fragment, "42P01"), path, 500, "42P01"));
    }
    probes.add(new Probe("late failure after shifts were read", () -> statement("FROM active_assignment", "08006"), shifts, 503, "08006"));
    probes.add(new Probe("no connection for the read", () -> connection(2), shifts, 503, "08001"));
    probes.add(new Probe("no connection for the caller snapshot", () -> connection(1), shifts, 503, "08001"));
    probes.add(new Probe("temporary in the caller snapshot", () -> statement("FROM app_user", "57P01"), shifts, 503, "57P01"));
    probes.add(new Probe("unexpected in the read", () -> unexpected("FROM shift"), shifts, 500, "ProbeFailure"));
    probes.add(new Probe("unexpected in the security layer", () -> unexpected("FROM app_user"), shifts, 500, "ProbeFailure"));
    for (Probe probe : probes) {
      SqlProbe.reset();
      int before = output.getAll().length();
      probe.arm().run();
      HttpResponse<String> response = api.get(probe.path());
      SqlProbe.reset();
      String code = probe.status() == 503 ? "SERVICE_TEMPORARILY_UNAVAILABLE" : "INTERNAL_ERROR";
      ObjectNode body = problem(response, probe.status(), code);
      assertThat(response.headers().firstValue("Retry-After")).isEmpty();
      assertThat(response.body()).doesNotContain("sensitive-marker", "SELECT");
      assertThat(body.size()).isEqualTo(5);
      String log = output.getAll().substring(before);
      String traceId = Api.JSON.readTree(response.body()).path("traceId").asString();
      assertThat(log.split("request_failure", -1)).as(probe.name() + " " + probe.path()).hasSize(2);
      assertThat(log).contains("traceId=" + traceId, "cause=" + probe.cause())
          .doesNotContain("sensitive-marker", "\tat ");
    }
  }

  @Test
  void aTemporaryCallerSnapshotFailureOnAPostWithAValidTokenIsTheStatic503() throws Exception {
    Api api = Api.signedIn(port, "mara");
    String path = "shifts/" + RANDOM_ID + "/assignments";
    assertThat(api.post(path).statusCode()).isNotIn(401, 403, 503);
    List<Runnable> faults = List.of(() -> connection(1), () -> statement("FROM app_user", "57P01"));
    for (Runnable fault : faults) {
      // post() reads /auth/csrf first, which uses no database, so the fault meets the POST's caller snapshot.
      fault.run();
      HttpResponse<String> response = api.post(path);
      SqlProbe.reset();
      ObjectNode body = problem(response, 503, "SERVICE_TEMPORARILY_UNAVAILABLE");
      assertThat(body.size()).isEqualTo(5);
      assertThat(response.headers().firstValue("Retry-After")).isEmpty();
      assertThat(response.body()).doesNotContain("sensitive-marker");
    }
  }

  private static void statement(String fragment, String state) {
    SqlProbe.beforeStatement(sql -> fail(sql, fragment, state));
  }

  /** An unchecked exception that no database layer translates (the escaping class name is what gets logged). */
  private static final class ProbeFailure extends RuntimeException {
    ProbeFailure() {
      super("sensitive-marker");
    }
  }

  private static void unexpected(String fragment) {
    SqlProbe.beforeStatement(sql -> {
      if (sql.contains(fragment)) throw new ProbeFailure();
    });
  }

  private static void connection(int number) {
    AtomicInteger acquired = new AtomicInteger();
    SqlProbe.beforeConnection(sql -> {
      if (acquired.incrementAndGet() == number) throw new SQLException("sensitive-marker", "08001");
    });
  }
}
