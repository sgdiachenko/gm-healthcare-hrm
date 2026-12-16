package de.gmhealthcare.hrm.scheduling;

import de.gmhealthcare.hrm.support.TestSql;
import static de.gmhealthcare.hrm.scheduling.Scene.LENA;
import static de.gmhealthcare.hrm.scheduling.Scene.MARA;
import static de.gmhealthcare.hrm.scheduling.Scene.TIMO;
import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static de.gmhealthcare.hrm.support.Fixtures.OTHER;
import static de.gmhealthcare.hrm.support.Fixtures.berlin;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.ScopeGuard;
import de.gmhealthcare.hrm.audit.persistence.AuditStore;
import de.gmhealthcare.hrm.scheduling.application.AssignmentConfirmation;
import de.gmhealthcare.hrm.scheduling.application.ConfirmCommand;
import de.gmhealthcare.hrm.scheduling.application.ConfirmOutcome;
import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.SqlProbe;
import java.net.http.HttpResponse;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Manual confirmation over real HTTP on PostgreSQL, the application on the runtime role (SPEC-05-AC-1 to AC-23,
 * AC-27, AC-28 and the SPEC-01 criteria of the manual path). Rows are fresh per test.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
@Import({SqlProbe.Config.class, ConfirmationTest.Bindings.class})
class ConfirmationTest {
  private static final String RANDOM_ID = "88888888-8888-4888-8888-888888888888";
  private static final String WEEK = "?weekStart=2026-12-07";
  static final Api.Captures CAPTURES = new Api.Captures();
  private static final AtomicBoolean FAIL_AUDIT = new AtomicBoolean();

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static JdbcTemplate owner;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "confirm");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  /** A test binding of the audit port that issues a statement the database refuses (SPEC-05-AC-28). */
  @TestConfiguration
  static class Bindings {
    @Bean
    @Primary
    AuditStore refusingAuditStore(JdbcTemplate jdbc) {
      return new AuditStore(jdbc) {
        @Override
        public void insert(Instant occurredAt, java.util.UUID actor, String action, java.util.UUID assignmentId,
                           java.util.UUID optimizationId, String traceId, String reasonCategory) {
          super.insert(occurredAt, actor, FAIL_AUDIT.get() ? "NOT_AN_ACTION" : action, assignmentId, optimizationId,
              traceId, reasonCategory);
        }
      };
    }
  }

  @Value("${local.server.port}") int port;
  @Autowired AssignmentConfirmation boundary;
  private Scene scene;
  private Api mara;

  @BeforeEach
  void signIn() throws Exception {
    SqlProbe.reset();
    FAIL_AUDIT.set(false);
    scene = new Scene(owner);
    mara = Api.signedIn(port, "mara");
  }

  @AfterEach
  void reset() {
    SqlProbe.reset();
    FAIL_AUDIT.set(false);
  }

  @AfterAll
  static void writeCaptures() throws Exception {
    CAPTURES.write("confirm-write-responses.json");
  }

  private static String command(String assignmentId, String employeeId, String version) {
    return "{\"assignmentId\":\"" + assignmentId + "\",\"employeeId\":\"" + employeeId
        + "\",\"expectedShiftVersion\":\"" + version + "\"}";
  }

  private HttpResponse<String> confirm(Api api, String shift, String assignmentId, String employee, String version)
      throws Exception {
    return CAPTURES.add("confirmAssignment", api.post("shifts/" + shift + "/assignments",
        command(assignmentId, employee, version)));
  }

  private static JsonNode json(HttpResponse<String> response) throws Exception {
    return Api.JSON.readTree(response.body());
  }

  /** The problem body without its per-request trace ID, for comparing static bodies. */
  private static JsonNode withoutTrace(HttpResponse<String> response) throws Exception {
    ObjectNode body = (ObjectNode) json(response);
    assertThat(body.path("traceId").asString()).matches("[0-9a-f]{32}");
    body.remove("traceId");
    return body;
  }

  private static void problem(HttpResponse<String> response, int status, String code) throws Exception {
    assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
    assertThat(response.headers().firstValue("Content-Type").orElse("")).startsWith("application/problem+json");
    assertThat(json(response).path("code").asString()).isEqualTo(code);
    assertThat(response.headers().firstValue("Location")).isEmpty();
  }

  private JsonNode candidate(String shift, String employee) throws Exception {
    for (JsonNode candidate : mara.read("shifts/" + shift + "/candidates").path("candidates")) {
      if (candidate.path("employee").path("id").asString().equals(employee)) return candidate;
    }
    throw new AssertionError("employee not in candidates");
  }

  private JsonNode shiftSummary(String shift) throws Exception {
    for (JsonNode summary : mara.read("departments/" + ICU + "/shifts" + WEEK)) {
      if (summary.path("id").asString().equals(shift)) return summary;
    }
    throw new AssertionError("shift not in week");
  }

  private long plannedMinutes(String employee, String weekStart) throws Exception {
    for (JsonNode entry : mara.read("departments/" + ICU + "/workload?weekStart=" + weekStart).path("employees")) {
      if (entry.path("employeeId").asString().equals(employee)) return entry.path("plannedMinutes").asLong();
    }
    throw new AssertionError("employee not in workload");
  }

  // ---- SPEC-05-AC-1, AC-2, AC-22, AC-27 --------------------------------------------------------------------

  @Test
  void aValidCommandCreatesOneManualAssignmentWithAuditAndRaisesTheVersion() throws Exception {
    String shift = scene.wednesday(2, 3);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();

    HttpResponse<String> created = confirm(mara, shift, assignmentId, anna, "3");

    assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
    assertThat(created.headers().firstValue("Location"))
        .contains("/api/v1/shifts/" + shift + "/assignments/" + assignmentId);
    assertThat(created.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
    assertThat(created.headers().firstValue("X-HRM-Data-Source")).isEmpty();
    JsonNode receipt = json(created);
    assertThat(receipt.propertyNames()).containsExactlyInAnyOrder("assignmentId", "shiftId", "employeeId",
        "confirmedAt");
    assertThat(receipt.path("assignmentId").asString()).isEqualTo(assignmentId);
    assertThat(receipt.path("shiftId").asString()).isEqualTo(shift);
    assertThat(receipt.path("employeeId").asString()).isEqualTo(anna);
    Instant confirmedAt = Instant.parse(receipt.path("confirmedAt").asString());

    Map<String, Object> row = owner.queryForMap("SELECT source, confirmed_by_user_id::text AS actor, "
        + "expected_shift_version, confirmed_at FROM assignment WHERE id = ?::uuid", assignmentId);
    assertThat(row.get("source")).isEqualTo("MANUAL");
    assertThat(row.get("actor")).isEqualTo(MARA);
    assertThat(row.get("expected_shift_version")).isEqualTo(3L);
    assertThat(scene.assignments(shift)).isEqualTo(1);
    assertThat(scene.version(shift)).isEqualTo(4);

    Map<String, Object> audit = owner.queryForMap("SELECT actor_user_id::text AS actor, action, outcome, trace_id, "
        + "occurred_at = (SELECT confirmed_at FROM assignment WHERE id = ?::uuid) AS same_instant "
        + "FROM audit_record WHERE assignment_id = ?::uuid", assignmentId, assignmentId);
    assertThat(audit.get("actor")).isEqualTo(MARA);
    assertThat(audit.get("action")).isEqualTo("ASSIGNMENT_CONFIRMED");
    assertThat(audit.get("outcome")).isEqualTo("SUCCEEDED");
    assertThat(audit.get("trace_id").toString()).matches("[0-9a-f]{32}");
    assertThat(audit.get("same_instant")).isEqualTo(true);
    assertThat(confirmedAt).isBefore(Instant.now().plusSeconds(5));

    // SPEC-05-AC-22: the three week reads show one committed state.
    JsonNode summary = shiftSummary(shift);
    assertThat(summary.path("assignedHeadcount").asInt()).isEqualTo(1);
    assertThat(summary.path("staffingGap").asInt()).isEqualTo(1);
    assertThat(summary.path("version").asString()).isEqualTo("4");
    assertThat(summary.path("assignedEmployees").get(0).path("id").asString()).isEqualTo(anna);
    assertThat(plannedMinutes(anna, "2026-12-07")).isEqualTo(480);
    JsonNode afterwards = mara.read("shifts/" + shift + "/candidates");
    assertThat(afterwards.path("shiftVersion").asString()).isEqualTo("4");
    assertThat(candidate(shift, anna).path("eligible").asBoolean()).as("no longer offered").isFalse();

    // The lock statements: shift first, then employee, one statement each, FOR NO KEY UPDATE, READ COMMITTED.
    List<String> statements = SqlProbe.SEEN.stream().map(SqlProbe.Seen::sql).toList();
    int shiftLock = indexOf(statements, "FROM shift WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE");
    int employeeLock = indexOf(statements, "FROM employee WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE");
    int timeout = indexOf(statements, "SET LOCAL lock_timeout");
    assertThat(timeout).isGreaterThanOrEqualTo(0).isLessThan(shiftLock);
    assertThat(shiftLock).isGreaterThanOrEqualTo(0).isLessThan(employeeLock);
    assertThat(statements).noneMatch(sql -> sql.contains("FOR UPDATE") || sql.contains("optimization_job"));
    // One statement per locked set, and no other locking statement (SPEC-01-AC-121, AC-128, AC-228).
    assertThat(statements.stream().filter(sql -> sql.contains("FOR NO KEY UPDATE")).count()).isEqualTo(2);
    SqlProbe.Seen locked = SqlProbe.SEEN.get(shiftLock);
    assertThat(locked.readOnly()).isFalse();
    assertThat(locked.isolation()).isEqualTo("read committed");
  }

  private static int indexOf(List<String> statements, String fragment) {
    for (int i = 0; i < statements.size(); i++) if (statements.get(i).contains(fragment)) return i;
    return -1;
  }

  // ---- SPEC-05-AC-5: nine reason codes -------------------------------------------------------------------

  @Test
  void eachReasonCodeAnswersCandidateIneligibleWithTheCodesOfTheCandidateRead() throws Exception {
    String shift = scene.wednesday(5, 1);
    Map<String, String> byCode = new java.util.LinkedHashMap<>();

    String inactive = scene.fit("Inactive Test");
    scene.deactivate(inactive);
    byCode.put("INACTIVE", inactive);

    String role = scene.fit("Role Test");
    scene.changeRole(role, "CARE_ASSISTANT");
    byCode.put("ROLE_MISMATCH", role);

    String missing = scene.fit("Qualification Missing");
    scene.dropQualifications(missing);
    byCode.put("QUALIFICATION_MISSING", missing);

    String expired = scene.fit("Qualification Expired");
    scene.expireQualification(expired, "2026-12-09T08:00:00Z");
    byCode.put("QUALIFICATION_EXPIRED", expired);

    String unavailable = scene.fit("Availability Test");
    scene.dropAvailability(unavailable);
    byCode.put("AVAILABILITY_MISSING_OR_PARTIAL", unavailable);

    String absent = scene.fit("Absence Test");
    scene.fixtures.absence(absent, berlin("2026-12-09T00:00"), berlin("2026-12-10T00:00"));
    byCode.put("ABSENCE", absent);

    String overlap = scene.fit("Overlap Test");
    scene.assign(scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1), overlap);
    byCode.put("OVERLAP", overlap);

    String tired = scene.fit("Rest Test");
    scene.assign(scene.shift("2026-12-08T22:00", "2026-12-09T04:00", 1, 1), tired);
    byCode.put("REST_VIOLATION", tired);

    String busy = scene.fit("Workload Test");
    for (String day : List.of("07", "08", "10", "11", "12")) {
      scene.assign(scene.shift("2026-12-" + day + "T06:00", "2026-12-" + day + "T14:00", 1, 1), busy);
    }
    byCode.put("WORKLOAD_LIMIT", busy);

    for (Map.Entry<String, String> entry : byCode.entrySet()) {
      JsonNode expected = candidate(shift, entry.getValue()).path("reasonCodes");
      HttpResponse<String> rejected = confirm(mara, shift, Scene.id(), entry.getValue(), "1");
      problem(rejected, 409, "CANDIDATE_INELIGIBLE");
      assertThat(json(rejected).path("reasonCodes")).as(entry.getKey()).isEqualTo(expected);
      assertThat(json(rejected).path("reasonCodes").valueStream().map(JsonNode::asString))
          .as(entry.getKey()).contains(entry.getKey());
    }
    assertThat(scene.assignments(shift)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);

    String combined = scene.fit("Combination Test");
    scene.dropQualifications(combined);
    scene.dropAvailability(combined);
    scene.deactivate(combined);
    JsonNode expected = candidate(shift, combined).path("reasonCodes");
    assertThat(expected.size()).isGreaterThan(2);
    HttpResponse<String> rejected = confirm(mara, shift, Scene.id(), combined, "1");
    problem(rejected, 409, "CANDIDATE_INELIGIBLE");
    assertThat(json(rejected).path("reasonCodes")).isEqualTo(expected);
    assertThat(scene.audits(shift)).isZero();
  }

  // ---- SPEC-05-AC-6, AC-20: concealment ------------------------------------------------------------------

  @Test
  void unknownAndForeignIdsAnswerTheSameNotFoundAsARandomShift() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String foreign = scene.fixtures.fit(Scene.id(), OTHER, "Foreign Test");
    String foreignShift = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
    owner.update("UPDATE shift SET department_id = ?::uuid WHERE id = ?::uuid", OTHER, foreignShift);

    JsonNode reference = withoutTrace(confirm(mara, RANDOM_ID, Scene.id(), anna, "1"));
    problem(confirm(mara, RANDOM_ID, Scene.id(), anna, "1"), 404, "RESOURCE_NOT_FOUND");
    assertThat(withoutTrace(confirm(mara, shift, Scene.id(), RANDOM_ID, "1"))).isEqualTo(reference);
    assertThat(withoutTrace(confirm(mara, shift, Scene.id(), foreign, "1"))).isEqualTo(reference);
    assertThat(withoutTrace(confirm(mara, foreignShift, Scene.id(), anna, "1"))).isEqualTo(reference);
    assertThat(reference.has("reasonCodes")).isFalse();
    // SPEC-01-AC-252: a caller scoped to both departments gets the same answer for the other department's employee.
    Api noah = Api.signedIn(port, "noah");
    assertThat(withoutTrace(confirm(noah, shift, Scene.id(), foreign, "1"))).isEqualTo(reference);
    // SPEC-01-AC-118: neither an unknown nor a foreign employee leaves an audit row or a version change.
    assertThat(scene.audits(shift)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.assignments(shift)).isZero();
    assertThat(scene.assignments(foreignShift)).isZero();
  }

  // ---- SPEC-05-AC-7, AC-8, AC-9: version before capacity -------------------------------------------------

  @Test
  void versionIsCheckedBeforeCapacity() throws Exception {
    String shift = scene.wednesday(1, 5);
    String anna = scene.fit("Anna Test");
    String ben = scene.fit("Ben Test");

    problem(confirm(mara, shift, Scene.id(), anna, "4"), 409, "SHIFT_VERSION_CONFLICT");
    problem(confirm(mara, shift, Scene.id(), anna, "9999999999999999999"), 409, "SHIFT_VERSION_CONFLICT");
    assertThat(scene.assignments(shift)).isZero();
    assertThat(scene.version(shift)).isEqualTo(5);
    assertThat(scene.audits(shift)).isZero();

    assertThat(confirm(mara, shift, Scene.id(), anna, "5").statusCode()).isEqualTo(201);
    problem(confirm(mara, shift, Scene.id(), ben, "6"), 409, "SHIFT_FULL");
    problem(confirm(mara, shift, Scene.id(), ben, "5"), 409, "SHIFT_VERSION_CONFLICT");
    assertThat(scene.assignments(shift)).isEqualTo(1);
    assertThat(scene.version(shift)).isEqualTo(6);
    assertThat(scene.audits(shift)).isEqualTo(1);
  }

  // ---- SPEC-05-AC-13, AC-14, AC-16 -----------------------------------------------------------------------

  @Test
  void anExactReplayReturnsTheStoredReceiptEvenAfterTheShiftChanged() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String ben = scene.fit("Ben Test");
    String assignmentId = Scene.id();

    HttpResponse<String> created = confirm(mara, shift, assignmentId, anna, "1");
    HttpResponse<String> replay = confirm(mara, shift, assignmentId, anna, "1");
    assertThat(replay.statusCode()).as(replay.body()).isEqualTo(200);
    assertThat(replay.body()).isEqualTo(created.body());
    assertThat(replay.headers().firstValue("Location")).isEqualTo(created.headers().firstValue("Location"));

    assertThat(confirm(mara, shift, Scene.id(), ben, "2").statusCode()).isEqualTo(201);
    assertThat(scene.version(shift)).isEqualTo(3);
    HttpResponse<String> afterChangeAndFull = confirm(mara, shift, assignmentId, anna, "1");
    assertThat(afterChangeAndFull.statusCode()).isEqualTo(200);
    assertThat(afterChangeAndFull.body()).isEqualTo(created.body());

    assertThat(scene.assignments(shift)).isEqualTo(2);
    assertThat(scene.audits(shift)).isEqualTo(2);
    assertThat(scene.version(shift)).isEqualTo(3);
  }

  @Test
  void aReusedAssignmentIdAnswersOneStaticConflictForEveryCause() throws Exception {
    String shift = scene.wednesday(3, 1);
    String otherShift = scene.shift("2026-12-10T06:00", "2026-12-10T14:00", 2, 1);
    String anna = scene.fit("Anna Test");
    String ben = scene.fit("Ben Test");
    String assignmentId = Scene.id();
    assertThat(confirm(mara, shift, assignmentId, anna, "1").statusCode()).isEqualTo(201);

    String seedId = Scene.id();
    scene.fixtures.assign(otherShift, ben);
    TestSql.withAssignmentTriggerOff(owner, "assignment_guard_update", () -> owner.update(
        "UPDATE assignment SET id = ?::uuid WHERE employee_id = ?::uuid AND shift_id = ?::uuid", seedId, ben, otherShift));
    String carl = scene.fit("Carl Test");

    Api noah = Api.signedIn(port, "noah");
    List<HttpResponse<String>> reused = List.of(
        confirm(mara, shift, assignmentId, ben, "1"),          // other employee
        confirm(mara, shift, assignmentId, anna, "2"),         // other version
        confirm(mara, shift, assignmentId, anna, "9999999999999999999"), // over-long version (SPEC-01-AC-445)
        confirm(mara, otherShift, assignmentId, anna, "1"),    // other shift
        confirm(noah, shift, assignmentId, anna, "1"),         // other actor
        confirm(mara, otherShift, seedId, carl, "1"));         // a non-manual assignment's ID
    JsonNode reference = withoutTrace(reused.get(0));
    for (HttpResponse<String> response : reused) {
      problem(response, 409, "ASSIGNMENT_ID_REUSED");
      assertThat(withoutTrace(response)).isEqualTo(reference);
    }
    // SPEC-01-AC-433: a manager of another department only, reusing the ID on a shift of that department.
    String elsewhere = scene.shift("2026-12-11T06:00", "2026-12-11T14:00", 1, 1);
    owner.update("UPDATE shift SET department_id = ?::uuid WHERE id = ?::uuid", OTHER, elsewhere);
    String foreign = scene.fixtures.fit(Scene.id(), OTHER, "Foreign Test");
    HttpResponse<String> otherDepartment = confirm(Api.signedIn(port, "lena"), elsewhere, assignmentId, foreign, "1");
    problem(otherDepartment, 409, "ASSIGNMENT_ID_REUSED");
    assertThat(withoutTrace(otherDepartment)).isEqualTo(reference);
    assertThat(scene.assignments(elsewhere)).isZero();
    assertThat(reference.propertyNames()).containsExactlyInAnyOrder("type", "title", "status", "detail", "code");
    assertThat(scene.assignments(shift)).isEqualTo(1);
    assertThat(scene.assignments(otherShift)).isEqualTo(1);
  }

  // ---- SPEC-05-AC-17 to AC-19, AC-21: access and syntax ---------------------------------------------------

  @Test
  void authenticationCsrfRoleAndScopeAreCheckedInOrder() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String path = "shifts/" + shift + "/assignments";
    String body = command(Scene.id(), anna, "1");

    problem(CAPTURES.add("confirmAssignment", Api.anonymous(port).post(path, body)), 401, "AUTHENTICATION_REQUIRED");
    problem(CAPTURES.add("confirmAssignment", mara.postWithoutCsrf(path, body)), 403, "CSRF_INVALID");
    problem(mara.postWithWrongCsrf(path, body), 403, "CSRF_INVALID");

    Api timo = Api.signedIn(port, "timo");
    problem(CAPTURES.add("confirmAssignment", timo.post(path, body)), 403, "ACCESS_DENIED");
    problem(timo.postWithoutCsrf(path, body), 403, "CSRF_INVALID");
    problem(timo.post(path, "not json"), 403, "ACCESS_DENIED");
    // SPEC-01-AC-245: one and the same 403, whatever the ID or the body.
    String foreignShift = scene.shift("2026-12-11T06:00", "2026-12-11T14:00", 1, 1);
    owner.update("UPDATE shift SET department_id = ?::uuid WHERE id = ?::uuid", OTHER, foreignShift);
    JsonNode refused = withoutTrace(timo.post(path, body));
    for (String id : List.of(foreignShift, RANDOM_ID, "not-a-uuid")) {
      assertThat(withoutTrace(timo.post("shifts/" + id + "/assignments", body))).as(id).isEqualTo(refused);
    }
    assertThat(withoutTrace(timo.post(path, "not json"))).isEqualTo(refused);
    // SPEC-01-AC-247: a malformed body answers the same 400 for an in-scope, an out-of-scope and a random ID.
    JsonNode malformed = withoutTrace(mara.post(path, "{not json"));
    for (String id : List.of(foreignShift, RANDOM_ID)) {
      assertThat(withoutTrace(mara.post("shifts/" + id + "/assignments", "{not json"))).as(id).isEqualTo(malformed);
    }
    for (String variant : List.of("/api/v1/shifts/" + shift + "/%61ssignments", "/%61pi/v1/shifts/" + shift + "/assignments",
        "/api/v1/%73hifts/" + shift + "/assignments")) {
      HttpResponse<String> denied = timo.postRaw(variant, body);
      assertThat(denied.statusCode()).as(variant + " " + denied.body()).isEqualTo(403);
      assertThat(json(denied).path("code").asString()).as(variant).isEqualTo("ACCESS_DENIED");
    }
    // A literal dot segment never reaches the access filter: the servlet container's normalisation check refuses it
    // with 400 before routing, and nothing is written (SPEC-05-AC-19 as reworded 2026-12-09).
    for (String variant : List.of("/api/v1/shifts/x/../" + shift + "/assignments",
        "/api/v1/shifts/./" + shift + "/assignments")) {
      assertThat(timo.postRaw(variant, body).statusCode()).as(variant).isEqualTo(400);
      assertThat(mara.postRaw(variant, body).statusCode()).as(variant).isEqualTo(400);
    }

    Api lena = Api.signedIn(port, "lena");
    problem(lena.post(path, body), 404, "RESOURCE_NOT_FOUND");
    assertThat(scene.assignments(shift)).isZero();
    assertThat(scene.audits(shift)).isZero();
  }

  @Test
  void malformedRequestsAnswerValidationFailedNamingTheFieldNotTheValue() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String good = Scene.id();
    String path = "shifts/" + shift + "/assignments";

    Map<String, String> bodies = new java.util.LinkedHashMap<>();
    bodies.put("assignmentId", command("not-a-uuid-SECRET", anna, "1"));
    bodies.put("employeeId", command(good, "not-a-uuid-SECRET", "1"));
    bodies.put("expectedShiftVersion", command(good, anna, "0"));
    for (String bad : List.of("01", "-1", "1.5", "abc-SECRET", "12345678901234567890", "")) {
      bodies.put("expectedShiftVersion/" + bad, command(good, anna, bad));
    }
    bodies.put("expectedShiftVersion/number", "{\"assignmentId\":\"" + good + "\",\"employeeId\":\"" + anna
        + "\",\"expectedShiftVersion\":3}");
    bodies.put("assignmentId/missing", "{\"employeeId\":\"" + anna + "\",\"expectedShiftVersion\":\"1\"}");
    for (Map.Entry<String, String> entry : bodies.entrySet()) {
      HttpResponse<String> rejected = CAPTURES.add("confirmAssignment", mara.post(path, entry.getValue()));
      problem(rejected, 400, "VALIDATION_FAILED");
      String field = entry.getKey().split("/")[0];
      assertThat(json(rejected).path("detail").asString()).isEqualTo("The body field '" + field + "' is invalid.");
      assertThat(rejected.body()).doesNotContain("SECRET");
    }

    HttpResponse<String> unknown = CAPTURES.add("confirmAssignment",
        mara.post(path, "{\"assignmentId\":\"" + good + "\",\"employeeId\":\"" + anna
            + "\",\"expectedShiftVersion\":\"1\",\"manager\\\"Id\":\"SECRET\"}"));
    problem(unknown, 400, "VALIDATION_FAILED");
    assertThat(json(unknown).path("detail").asString()).isEqualTo("The body field 'manager\"Id' is not allowed.");
    assertThat(unknown.body()).doesNotContain("SECRET");

    problem(mara.post(path, "[]"), 400, "VALIDATION_FAILED");
    problem(mara.post(path, "{not json"), 400, "VALIDATION_FAILED");
    HttpResponse<String> badShift = mara.post("shifts/not-a-uuid-SECRET/assignments",
        command(good, anna, "1"));
    problem(CAPTURES.add("confirmAssignment", badShift), 400, "VALIDATION_FAILED");
    assertThat(json(badShift).path("detail").asString()).isEqualTo("The path parameter 'shiftId' is invalid.");
    assertThat(badShift.body()).doesNotContain("SECRET");
    assertThat(scene.assignments(shift)).isZero();
  }

  /** A command whose answer could never be sent must not be carried out. */
  @Test
  void aRequestThatAcceptsNoJsonWritesNothing() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();

    HttpResponse<String> refused = mara.postWithHeader("shifts/" + shift + "/assignments",
        command(assignmentId, anna, "1"), "Accept", "text/html");

    assertThat(refused.statusCode()).isGreaterThanOrEqualTo(400);
    assertThat(scene.assignmentsWithId(assignmentId)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.audits(shift)).isZero();
  }

  // ---- SPEC-05-AC-28: atomic audit -----------------------------------------------------------------------

  @Test
  void aFailingAuditInsertRollsBackTheAssignmentAndTheVersion() throws Exception {
    String shift = scene.wednesday(2, 7);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    FAIL_AUDIT.set(true);

    HttpResponse<String> failed = confirm(mara, shift, assignmentId, anna, "7");

    problem(failed, 500, "INTERNAL_ERROR");
    assertThat(scene.assignmentsWithId(assignmentId)).isZero();
    assertThat(scene.version(shift)).isEqualTo(7);
    assertThat(scene.audits(shift)).isZero();

    FAIL_AUDIT.set(false);
    assertThat(confirm(mara, shift, assignmentId, anna, "7").statusCode()).isEqualTo(201);
  }

  // ---- SPEC-05-AC-23, SPEC-01-AC-288: planned minutes in the week the shift starts ------------------------

  @Test
  void plannedMinutesRiseInTheBerlinWeekInWhichTheShiftStarts() throws Exception {
    String dst = scene.shift("2026-10-24T22:00", "2026-10-25T06:00", 1, 1); // 9 h elapsed over the clock change
    String sunday = scene.shift("2026-11-29T22:00", "2026-11-30T06:00", 1, 1);
    String nurse = scene.fit("Clock Test");
    String other = scene.fit("Sunday Test");

    assertThat(confirm(mara, dst, Scene.id(), nurse, "1").statusCode()).isEqualTo(201);
    assertThat(confirm(mara, sunday, Scene.id(), other, "1").statusCode()).isEqualTo(201);

    assertThat(plannedMinutes(nurse, "2026-10-19")).isEqualTo(540);
    assertThat(plannedMinutes(nurse, "2026-10-26")).isZero();
    assertThat(plannedMinutes(other, "2026-11-23")).isEqualTo(480);
    assertThat(plannedMinutes(other, "2026-11-30")).isZero();
  }

  // ---- SPEC-05-AC-29: no names in logs --------------------------------------------------------------------

  @Test
  void logsOfASuccessAndOfEveryRejectionHoldNoNameBodyOrDetail(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(1, 1);
    String anna = scene.fit("Unmistakable Marker Name");
    String ben = scene.fit("Second Marker Name");
    String assignmentId = Scene.id();
    confirm(mara, shift, assignmentId, anna, "1");
    HttpResponse<String> full = confirm(mara, shift, Scene.id(), ben, "2");
    HttpResponse<String> stale = confirm(mara, shift, Scene.id(), ben, "1");
    String open = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
    String path = "shifts/" + shift + "/assignments";
    List<HttpResponse<String>> rejections = List.of(full, stale,
        confirm(mara, open, Scene.id(), anna, "1"),                      // CANDIDATE_INELIGIBLE
        confirm(mara, shift, assignmentId, ben, "1"),                    // ASSIGNMENT_ID_REUSED
        mara.post(path, command(Scene.id(), "Second Marker Name", "1")), // 400
        Api.anonymous(port).post(path, command(Scene.id(), ben, "2")),   // 401
        Api.signedIn(port, "timo").post(path, command(Scene.id(), ben, "2")), // 403
        confirm(mara, RANDOM_ID, Scene.id(), ben, "1"));                 // 404
    assertThat(rejections).extracting(HttpResponse::statusCode)
        .containsExactly(409, 409, 409, 409, 400, 401, 403, 404);

    assertThat(output.getAll()).doesNotContain("Marker Name").doesNotContain("expectedShiftVersion");
    for (HttpResponse<String> rejected : rejections) {
      assertThat(output.getAll()).doesNotContain(json(rejected).path("detail").asString());
    }
    assertThat(owner.queryForList("SELECT trace_id FROM audit_record WHERE assignment_id IN "
        + "(SELECT id FROM assignment WHERE shift_id = ?::uuid)", String.class, shift)).hasSize(1);
    assertThat(withoutTrace(full)).isNotEqualTo(json(full));
    assertThat(json(full).path("traceId").asString()).isNotEqualTo(json(stale).path("traceId").asString());
  }

  // ---- the receipt read ----------------------------------------------------------------------------------

  @Test
  void theReconciliationReadReturnsTheReceiptAndOneNotFoundForEveryOtherCase() throws Exception {
    String shift = scene.wednesday(2, 1);
    String otherShift = scene.shift("2026-12-10T06:00", "2026-12-10T14:00", 2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    HttpResponse<String> created = confirm(mara, shift, assignmentId, anna, "1");

    HttpResponse<String> read = CAPTURES.add("getAssignment",
        mara.get("shifts/" + shift + "/assignments/" + assignmentId));
    assertThat(read.statusCode()).isEqualTo(200);
    assertThat(read.body()).isEqualTo(created.body());
    assertThat(read.headers().firstValue("Cache-Control").orElse("")).contains("no-store");

    HttpResponse<String> unknownShift = CAPTURES.add("getAssignment",
        mara.get("shifts/" + RANDOM_ID + "/assignments/" + assignmentId));
    JsonNode reference = withoutTrace(unknownShift);
    problem(unknownShift, 404, "RESOURCE_NOT_FOUND");
    assertThat(withoutTrace(mara.get("shifts/" + shift + "/assignments/" + RANDOM_ID))).isEqualTo(reference);
    assertThat(withoutTrace(mara.get("shifts/" + otherShift + "/assignments/" + assignmentId))).isEqualTo(reference);
    assertThat(withoutTrace(Api.signedIn(port, "lena").get("shifts/" + shift + "/assignments/" + assignmentId)))
        .isEqualTo(reference);
    problem(CAPTURES.add("getAssignment", Api.anonymous(port).get("shifts/" + shift + "/assignments/" + assignmentId)),
        401, "AUTHENTICATION_REQUIRED");
    problem(CAPTURES.add("getAssignment", mara.get("shifts/" + shift + "/assignments/not-a-uuid")), 400,
        "VALIDATION_FAILED");

    // SPEC-01-AC-250: an existing assignment of another department under an in-scope shift.
    String elsewhere = scene.shift("2026-12-11T06:00", "2026-12-11T14:00", 1, 1);
    owner.update("UPDATE shift SET department_id = ?::uuid WHERE id = ?::uuid", OTHER, elsewhere);
    String foreign = scene.fixtures.fit(Scene.id(), OTHER, "Foreign Test");
    String foreignAssignment = Scene.id();
    assertThat(confirm(Api.signedIn(port, "lena"), elsewhere, foreignAssignment, foreign, "1").statusCode())
        .isEqualTo(201);
    assertThat(withoutTrace(mara.get("shifts/" + shift + "/assignments/" + foreignAssignment))).isEqualTo(reference);

    // A department manager may read, not write.
    assertThat(Api.signedIn(port, "timo").get("shifts/" + shift + "/assignments/" + assignmentId).statusCode())
        .isEqualTo(200);
  }

  // ---- a user disabled after sign-in ----------------------------------------------------------------------

  @Test
  void aWriteAfterTheUserWasDisabledIsRefused() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    owner.update("INSERT INTO app_user (id, username, display_name, password_hash, role, enabled) "
        + "SELECT 'd5000000-0000-4000-8000-000000000009', 'gone', 'gone', password_hash, 'STAFFING_MANAGER', true "
        + "FROM app_user WHERE username = 'mara' ON CONFLICT DO NOTHING");
    owner.update("INSERT INTO user_department_scope (user_id, department_id) VALUES "
        + "('d5000000-0000-4000-8000-000000000009', ?::uuid) ON CONFLICT DO NOTHING", ICU);
    Api gone = Api.signedIn(port, "gone");
    owner.update("UPDATE app_user SET enabled = false WHERE username = 'gone'");

    problem(gone.post("shifts/" + shift + "/assignments", command(Scene.id(), anna, "1")), 401,
        "AUTHENTICATION_REQUIRED");
    assertThat(scene.assignments(shift)).isZero();
  }

  // ---- SPEC-01-AC-83, AC-245, AC-246: the use case decides role and scope without HTTP ------------------------

  @Test
  void theUseCaseRefusesAndConcealsWithoutHttp() {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    ConfirmCommand command = new ConfirmCommand(java.util.UUID.fromString(shift), java.util.UUID.randomUUID(),
        java.util.UUID.fromString(anna), "1", "0".repeat(32));
    CallerSnapshot manager = new CallerSnapshot(java.util.UUID.fromString(TIMO), "timo", "DEPARTMENT_MANAGER", true,
        java.util.Set.of(java.util.UUID.fromString(ICU)));
    CallerSnapshot elsewhere = new CallerSnapshot(java.util.UUID.fromString(LENA), "lena", "STAFFING_MANAGER", true,
        java.util.Set.of(java.util.UUID.fromString(OTHER)));

    SqlProbe.reset();
    assertThatThrownBy(() -> boundary.confirm(manager, command)).isInstanceOf(ScopeGuard.RoleDeniedException.class);
    assertThat(SqlProbe.SEEN).as("refused before any statement").isEmpty();
    assertThat(boundary.confirm(elsewhere, command)).isInstanceOf(ConfirmOutcome.NotFound.class);
    assertThat(scene.assignments(shift)).isZero();
  }

  // ---- SPEC-01-AC-24: the MANUAL row check ----------------------------------------------------------------

  @Test
  void aManualRowWithoutActorOrExpectedVersionIsRefusedByTheDatabase() {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String insert = "INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, "
        + "source, confirmed_at, confirmed_by_user_id, expected_shift_version) SELECT ?::uuid, id, department_id, "
        + "starts_at, ends_at, ?::uuid, 'MANUAL', now(), ?::uuid, ? FROM shift WHERE id = ?::uuid";
    assertThatThrownBy(() -> owner.update(insert, Scene.id(), anna, null, 1L, shift))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(() -> owner.update(insert, Scene.id(), anna, MARA, null, shift))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(() -> owner.update(insert, Scene.id(), anna, MARA, 0L, shift))
        .isInstanceOf(DataIntegrityViolationException.class);
    // SPEC-01-AC-24: the missing actor is a check violation, for a manual and for an optimization row.
    for (String source : List.of("MANUAL", "OPTIMIZATION")) {
      Long version = source.equals("MANUAL") ? 1L : null; // an optimization row may not carry one
      assertThatThrownBy(() -> owner.update(insert.replace("'MANUAL'", "'" + source + "'"), Scene.id(), anna, null,
          version, shift)).as(source).rootCause().isInstanceOfSatisfying(SQLException.class,
              cause -> assertThat(cause.getSQLState()).isEqualTo("23514"));
    }
    assertThat(scene.assignments(shift)).isZero();
  }

  // ---- SPEC-01-AC-422: a write after sign-out is refused even with a refreshed CSRF token --------------------

  @Test
  void aWriteAfterSignOutIsRefusedWithAFreshCsrfToken() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    assertThat(mara.post("auth/logout").statusCode()).isEqualTo(204);

    problem(mara.post("shifts/" + shift + "/assignments", command(Scene.id(), anna, "1")), 401,
        "AUTHENTICATION_REQUIRED");
    assertThat(scene.assignments(shift)).isZero();
  }
}
