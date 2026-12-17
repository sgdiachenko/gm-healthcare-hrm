package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.scheduling.RemovalSupport.RANDOM_ID;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.body;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.confirm;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.json;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.problem;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.remove;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.removalPath;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.removedAt;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.withoutTrace;
import static de.gmhealthcare.hrm.scheduling.Scene.MARA;
import static de.gmhealthcare.hrm.support.Fixtures.OTHER;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.SqlProbe;
import de.gmhealthcare.hrm.support.TestClock;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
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

/**
 * Removal of one assignment over real HTTP on PostgreSQL, the application on the runtime role (SPEC-06-AC-1 to AC-13,
 * AC-17 to AC-24, AC-29 to AC-37, AC-50; NFR-1, NFR-4, NFR-6; CR-006). The server time comes from a controllable
 * {@link TestClock} test binding. Written before the endpoint, migration V007 and the use case exist (S2, red run).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
@Import({SqlProbe.Config.class, TestClock.Config.class})
class RemovalApiTest {
  /** Wednesday 2026-12-09 06:00 Berlin, the start of {@link Scene#wednesday}. */
  private static final Instant START = Instant.parse("2026-12-09T05:00:00Z");
  private static final String MARKER = "MARKER-must-not-leak-5c2e";

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static JdbcTemplate owner;
  private static String url;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    url = Databases.create(postgres, "removal");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  @Value("${local.server.port}") int port;
  private Scene scene;
  private Api mara;

  @AfterAll
  static void writeCaptures() throws Exception {
    RemovalSupport.CAPTURES.write("removal-responses.json");
  }

  @BeforeEach
  void signIn() throws Exception {
    SqlProbe.reset();
    TestClock.reset();
    scene = new Scene(owner);
    mara = Api.signedIn(port, "mara");
  }

  @AfterEach
  void reset() {
    SqlProbe.reset();
    TestClock.reset();
  }

  private Map<String, Object> confirmationColumns(String assignmentId) {
    return owner.queryForMap("SELECT id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, "
        + "source, confirmed_at, confirmed_by_user_id, expected_shift_version FROM assignment WHERE id = ?::uuid",
        assignmentId);
  }

  private Instant removedAtOf(String assignmentId) {
    OffsetDateTime stored = owner.queryForObject("SELECT removed_at FROM assignment WHERE id = ?::uuid",
        OffsetDateTime.class, assignmentId);
    return stored == null ? null : stored.toInstant();
  }

  /** A shift of the other department with one assignment of its own employee, for scope and mode cases. */
  private record Foreign(String shift, String assignment, String employee) {}

  private Foreign foreign() {
    String shift = scene.shift("2026-12-11T06:00", "2026-12-11T14:00", 1, 1);
    owner.update("UPDATE shift SET department_id = ?::uuid WHERE id = ?::uuid", OTHER, shift);
    String employee = scene.fixtures.fit(Scene.id(), OTHER, "Foreign Test");
    return new Foreign(shift, scene.seed(shift, employee), employee);
  }

  // ---- SPEC-06-AC-1, AC-2, AC-11, AC-50: the removal and its receipt -------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-1, AC-2, AC-11, AC-50 a valid removal answers 201, sets three columns, raises the version by 1")
  void ac1_ac2_ac11_ac50_aValidRemovalSetsTheThreeColumnsAndRaisesTheVersion() throws Exception {
    String shift = scene.wednesday(2, 3);
    String anna = scene.fit("Anna Test");
    String ben = scene.fit("Ben Test");
    String annaRow = scene.seed(shift, anna);
    String benRow = scene.seed(shift, ben);
    Map<String, Object> annaBefore = confirmationColumns(annaRow);
    Map<String, Object> benBefore = confirmationColumns(benRow);

    HttpResponse<String> removed = remove(mara, shift, annaRow, "3", "UNAVAILABLE");

    assertThat(removed.statusCode()).as(removed.body()).isEqualTo(201);
    assertThat(removed.headers().firstValue("Content-Type").orElse("")).startsWith("application/json");
    assertThat(removed.headers().firstValue("Location"))
        .contains("/api/v1/shifts/" + shift + "/assignments/" + annaRow);
    assertThat(removed.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
    assertThat(removed.headers().firstValue("X-HRM-Data-Source")).isEmpty();
    JsonNode receipt = json(removed);
    assertThat(receipt.propertyNames()).containsExactlyInAnyOrder("assignmentId", "shiftId", "employeeId",
        "removedAt");
    assertThat(receipt.path("assignmentId").asString()).isEqualTo(annaRow);
    assertThat(receipt.path("shiftId").asString()).isEqualTo(shift);
    assertThat(receipt.path("employeeId").asString()).isEqualTo(anna);

    Map<String, Object> row = owner.queryForMap("SELECT removed_by_user_id::text AS actor, removal_reason "
        + "FROM assignment WHERE id = ?::uuid", annaRow);
    assertThat(removedAtOf(annaRow)).isEqualTo(removedAt(removed));
    assertThat(row.get("actor")).isEqualTo(MARA);
    assertThat(row.get("removal_reason")).isEqualTo("UNAVAILABLE");
    assertThat(confirmationColumns(annaRow)).as("every other column of the row is unchanged").isEqualTo(annaBefore);
    assertThat(confirmationColumns(benRow)).as("every other assignment row is unchanged").isEqualTo(benBefore);
    assertThat(scene.isRemoved(benRow)).isFalse();
    assertThat(scene.version(shift)).isEqualTo(4);
    // AC-11: no replacement and an unchanged required headcount.
    assertThat(owner.queryForObject("SELECT required_headcount FROM shift WHERE id = ?::uuid", Integer.class, shift))
        .isEqualTo(2);
    assertThat(scene.assignments(shift)).as("no row inserted, none deleted").isEqualTo(2);
    assertThat(scene.activeAssignments(shift)).isEqualTo(1);
  }

  @Test
  @DisplayName("SPEC-06-AC-1 each of the three reason categories is stored as submitted")
  void ac1_eachReasonCategoryIsStored() throws Exception {
    for (String category : List.of("UNAVAILABLE", "MISTAKEN_ASSIGNMENT", "OTHER")) {
      String shift = scene.wednesday(1, 1);
      String row = scene.seed(shift, scene.fit("Category " + category));
      assertThat(remove(mara, shift, row, "1", category).statusCode()).as(category).isEqualTo(201);
      assertThat(owner.queryForObject("SELECT removal_reason FROM assignment WHERE id = ?::uuid", String.class, row))
          .isEqualTo(category);
    }
  }

  @Test
  @DisplayName("SPEC-06-AC-12 a MANUAL, an OPTIMIZATION and a SEED assignment are removed by the same rules")
  void ac12_everySourceOfAssignmentCanBeRemoved() throws Exception {
    for (String source : List.of("MANUAL", "OPTIMIZATION", "SEED")) {
      String shift = scene.wednesday(1, 1);
      String row = scene.assignWithSource(shift, scene.fit("Source " + source), source);
      HttpResponse<String> removed = remove(mara, shift, row, "1", "OTHER");
      assertThat(removed.statusCode()).as(source + " " + removed.body()).isEqualTo(201);
      assertThat(scene.isRemoved(row)).as(source).isTrue();
      assertThat(scene.version(shift)).isEqualTo(2);
    }
  }

  // ---- SPEC-06-AC-3, AC-4: role, CSRF, authentication -------------------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-3 a DEPARTMENT_MANAGER gets 403 ACCESS_DENIED for every variant of the path and nothing changes")
  void ac3_aDepartmentManagerIsRefused() throws Exception {
    String shift = scene.wednesday(2, 1);
    String row = scene.seed(shift, scene.fit("Anna Test"));
    Api timo = Api.signedIn(port, "timo");
    String path = removalPath(shift, row);
    String valid = body("1", "UNAVAILABLE");

    problem(timo.post(path, valid), 403, "ACCESS_DENIED");
    // One and the same 403 whatever the IDs or the body (as the confirmation, SPEC-01-AC-245).
    JsonNode refused = withoutTrace(timo.post(path, valid));
    for (String variant : List.of(removalPath(RANDOM_ID, RANDOM_ID), removalPath("not-a-uuid", "not-a-uuid"),
        removalPath(shift, RANDOM_ID))) {
      assertThat(withoutTrace(timo.post(variant, valid))).as(variant).isEqualTo(refused);
    }
    assertThat(withoutTrace(timo.post(path, "not json"))).isEqualTo(refused);
    for (String variant : List.of(
        "/api/v1/shifts/" + shift + "/assignments/" + row + "/%72emoval",
        "/api/v1/shifts/" + shift + "/%61ssignments/" + row + "/removal",
        "/%61pi/v1/shifts/" + shift + "/assignments/" + row + "/removal",
        "/api/v1/%73hifts/" + shift + "/assignments/" + row + "/removal")) {
      HttpResponse<String> denied = timo.postRaw(variant, valid);
      assertThat(denied.statusCode()).as(variant + " " + denied.body()).isEqualTo(403);
      assertThat(json(denied).path("code").asString()).as(variant).isEqualTo("ACCESS_DENIED");
    }
    // A literal dot segment never reaches the access filter: the servlet container refuses it with 400.
    for (String variant : List.of("/api/v1/shifts/x/../" + shift + "/assignments/" + row + "/removal",
        "/api/v1/shifts/" + shift + "/assignments/./" + row + "/removal")) {
      assertThat(timo.postRaw(variant, valid).statusCode()).as(variant).isEqualTo(400);
      assertThat(mara.postRaw(variant, valid).statusCode()).as(variant).isEqualTo(400);
    }
    assertThat(scene.isRemoved(row)).isFalse();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.audits(shift)).isZero();
  }

  @Test
  @DisplayName("SPEC-06-AC-4 no session is 401, a missing or wrong CSRF token is 403 CSRF_INVALID before role and scope")
  void ac4_authenticationAndCsrfAreCheckedFirst() throws Exception {
    String shift = scene.wednesday(2, 1);
    String row = scene.seed(shift, scene.fit("Anna Test"));
    String path = removalPath(shift, row);
    String valid = body("1", "UNAVAILABLE");

    problem(Api.anonymous(port).post(path, valid), 401, "AUTHENTICATION_REQUIRED");
    problem(mara.postWithoutCsrf(path, valid), 403, "CSRF_INVALID");
    problem(mara.postWithWrongCsrf(path, valid), 403, "CSRF_INVALID");
    // CSRF before role and before scope: a department manager and a manager of another department see the same.
    problem(Api.signedIn(port, "timo").postWithoutCsrf(path, valid), 403, "CSRF_INVALID");
    problem(Api.signedIn(port, "lena").postWithoutCsrf(path, valid), 403, "CSRF_INVALID");
    problem(mara.postWithoutCsrf(removalPath(RANDOM_ID, RANDOM_ID), valid), 403, "CSRF_INVALID");

    owner.update("INSERT INTO app_user (id, username, display_name, password_hash, role, enabled) "
        + "SELECT 'd5000000-0000-4000-8000-000000000009', 'gone', 'gone', password_hash, 'STAFFING_MANAGER', true "
        + "FROM app_user WHERE username = 'mara' ON CONFLICT DO NOTHING");
    owner.update("INSERT INTO user_department_scope (user_id, department_id) VALUES "
        + "('d5000000-0000-4000-8000-000000000009', ?::uuid) ON CONFLICT DO NOTHING", Fixtures.ICU);
    Api gone = Api.signedIn(port, "gone");
    owner.update("UPDATE app_user SET enabled = false WHERE username = 'gone'");
    problem(gone.post(path, valid), 401, "AUTHENTICATION_REQUIRED");

    assertThat(scene.isRemoved(row)).isFalse();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.audits(shift)).isZero();
  }

  // ---- SPEC-06-AC-5, AC-6, AC-7, AC-19, NFR-4: one static 404 -----------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-5, AC-6, AC-7, AC-19 unknown, foreign and already removed assignments answer the same 404")
  void ac5_ac6_ac7_ac19_unknownForeignAndRemovedAnswerOneStaticNotFound() throws Exception {
    String shift = scene.wednesday(3, 1);
    String otherShift = scene.shift("2026-12-10T06:00", "2026-12-10T14:00", 1, 1);
    String anna = scene.fit("Anna Test");
    String ben = scene.fit("Ben Test");
    String annaRow = scene.seed(shift, anna);
    String benRow = scene.seed(shift, ben);
    String otherRow = scene.seed(otherShift, scene.fit("Carl Test"));
    Foreign foreign = foreign();
    String valid = body("1", "UNAVAILABLE");

    HttpResponse<String> unknownShift = mara.post(removalPath(RANDOM_ID, annaRow), valid);
    problem(unknownShift, 404, "RESOURCE_NOT_FOUND");
    JsonNode reference = withoutTrace(unknownShift);
    assertThat(reference.propertyNames()).containsExactlyInAnyOrder("type", "title", "status", "detail", "code");
    // AC-6: unknown ID, an assignment of another shift, and one of another department.
    assertThat(withoutTrace(mara.post(removalPath(shift, RANDOM_ID), valid))).isEqualTo(reference);
    assertThat(withoutTrace(mara.post(removalPath(shift, otherRow), valid))).isEqualTo(reference);
    assertThat(withoutTrace(mara.post(removalPath(shift, foreign.assignment()), valid))).isEqualTo(reference);
    // AC-5: a shift outside the scope, whatever the assignment ID, and a manager of another department.
    assertThat(withoutTrace(mara.post(removalPath(foreign.shift(), foreign.assignment()), valid))).isEqualTo(reference);
    assertThat(withoutTrace(Api.signedIn(port, "lena").post(removalPath(shift, annaRow), valid)))
        .isEqualTo(reference);
    Api noah = Api.signedIn(port, "noah");
    assertThat(withoutTrace(noah.post(removalPath(shift, foreign.assignment()), valid))).isEqualTo(reference);
    assertThat(scene.audits(shift) + scene.audits(otherShift) + scene.audits(foreign.shift())).isZero();

    // AC-7, AC-19: an already removed assignment, from the same user with another category or from another user.
    assertThat(remove(mara, shift, annaRow, "1", "UNAVAILABLE").statusCode()).isEqualTo(201);
    HttpResponse<String> otherCategory = remove(mara, shift, annaRow, "2", "OTHER");
    problem(otherCategory, 404, "RESOURCE_NOT_FOUND");
    assertThat(withoutTrace(otherCategory)).isEqualTo(reference);
    assertThat(withoutTrace(remove(noah, shift, annaRow, "2", "UNAVAILABLE"))).isEqualTo(reference);
    assertThat(withoutTrace(remove(noah, shift, annaRow, "2", "OTHER"))).isEqualTo(reference);

    // Nothing but the one removal changed.
    assertThat(scene.isRemoved(benRow)).isFalse();
    assertThat(scene.isRemoved(otherRow)).isFalse();
    assertThat(scene.isRemoved(foreign.assignment())).isFalse();
    assertThat(scene.version(shift)).isEqualTo(2);
    assertThat(scene.version(otherShift)).isEqualTo(1);
    assertThat(scene.removalAudits(shift)).isEqualTo(1);
    assertThat(scene.auditsOf(annaRow, "ASSIGNMENT_REMOVED")).isEqualTo(1);
  }

  @Test
  @DisplayName("NFR-4 every problem answer carries a 32 hex traceId and two identical rejections carry different ones")
  void nfr4_problemAnswersCarryADistinctTraceId() throws Exception {
    String shift = scene.wednesday(2, 5);
    String row = scene.seed(shift, scene.fit("Anna Test"));

    HttpResponse<String> first = remove(mara, shift, row, "4", "UNAVAILABLE");
    HttpResponse<String> second = remove(mara, shift, row, "4", "UNAVAILABLE");

    problem(first, 409, "SHIFT_VERSION_CONFLICT");
    problem(second, 409, "SHIFT_VERSION_CONFLICT");
    assertThat(json(first).path("traceId").asString()).matches("[0-9a-f]{32}");
    assertThat(json(second).path("traceId").asString()).matches("[0-9a-f]{32}")
        .isNotEqualTo(json(first).path("traceId").asString());
    HttpResponse<String> missing = mara.post(removalPath(RANDOM_ID, RANDOM_ID), body("1", "OTHER"));
    assertThat(json(missing).path("traceId").asString()).matches("[0-9a-f]{32}");
  }

  // ---- SPEC-06-AC-8, AC-9: the time boundary -----------------------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-8, AC-9 start minus 1 ms succeeds; at start and plus 1 ms answer 409 SHIFT_STARTED")
  void ac8_ac9_theBoundaryIsExclusiveAndTheOneClockReadingIsStored() throws Exception {
    String justBefore = scene.wednesday(1, 1);
    String atStart = scene.wednesday(1, 1);
    String justAfter = scene.wednesday(1, 1);
    String rowBefore = scene.seed(justBefore, scene.fit("Before Test"));
    String rowAt = scene.seed(atStart, scene.fit("At Test"));
    String rowAfter = scene.seed(justAfter, scene.fit("After Test"));

    TestClock.set(START.minusMillis(1));
    HttpResponse<String> removed = remove(mara, justBefore, rowBefore, "1", "UNAVAILABLE");
    assertThat(removed.statusCode()).as(removed.body()).isEqualTo(201);
    // AC-9: one reading serves the decision, removed_at and the audit occurred_at.
    assertThat(removedAt(removed)).isEqualTo(START.minusMillis(1));
    assertThat(removedAtOf(rowBefore)).isEqualTo(START.minusMillis(1));
    assertThat(owner.queryForObject("SELECT occurred_at FROM audit_record WHERE assignment_id = ?::uuid "
        + "AND action = 'ASSIGNMENT_REMOVED'", OffsetDateTime.class, rowBefore).toInstant())
        .isEqualTo(START.minusMillis(1));

    for (Map.Entry<Instant, String[]> refused : Map.of(START, new String[] {atStart, rowAt},
        START.plusMillis(1), new String[] {justAfter, rowAfter}).entrySet()) {
      TestClock.set(refused.getKey());
      String shift = refused.getValue()[0];
      HttpResponse<String> started = remove(mara, shift, refused.getValue()[1], "1", "UNAVAILABLE");
      problem(started, 409, "SHIFT_STARTED");
      assertThat(scene.isRemoved(refused.getValue()[1])).as(refused.getKey().toString()).isFalse();
      assertThat(scene.version(shift)).isEqualTo(1);
      assertThat(scene.removalAudits(shift)).isZero();
    }
  }

  // ---- SPEC-06-AC-10, AC-13: validation ---------------------------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-10 bad IDs, version, category or members answer 400 naming the field, never the value")
  void ac10_malformedRequestsAnswerValidationFailedNamingTheFieldNotTheValue() throws Exception {
    String shift = scene.wednesday(2, 1);
    String row = scene.seed(shift, scene.fit("Anna Test"));
    String path = removalPath(shift, row);

    Map<String, String> bodies = new LinkedHashMap<>();
    bodies.put("expectedShiftVersion/missing", "{\"reasonCategory\":\"UNAVAILABLE\"}");
    for (String bad : List.of("0", "01", "-1", "1.5", "abc-SECRET", "12345678901234567890", "")) {
      bodies.put("expectedShiftVersion/" + bad, body(bad, "UNAVAILABLE"));
    }
    bodies.put("expectedShiftVersion/number", "{\"expectedShiftVersion\":3,\"reasonCategory\":\"UNAVAILABLE\"}");
    bodies.put("expectedShiftVersion/null", "{\"expectedShiftVersion\":null,\"reasonCategory\":\"UNAVAILABLE\"}");
    for (String bad : List.of("\"SICK-SECRET\"", "\"\"", "null", "\"unavailable\"", "\"OTHER \"", "1", "true",
        "[\"OTHER\"]")) {
      bodies.put("reasonCategory/" + bad, "{\"expectedShiftVersion\":\"1\",\"reasonCategory\":" + bad + "}");
    }
    for (Map.Entry<String, String> entry : bodies.entrySet()) {
      HttpResponse<String> rejected = mara.post(path, entry.getValue());
      problem(rejected, 400, "VALIDATION_FAILED");
      String field = entry.getKey().split("/")[0];
      assertThat(json(rejected).path("detail").asString()).as(entry.getKey()).contains("'" + field + "'");
      assertThat(rejected.body()).as(entry.getKey()).doesNotContain("SECRET");
    }

    // An unknown member, among them a time member that would try to steer removed_at (AC-9), is refused.
    for (String member : List.of("removedAt", "removedByUserId", "manager\\\"Id", "reason")) {
      HttpResponse<String> unknown = mara.post(path, "{\"expectedShiftVersion\":\"1\",\"reasonCategory\":\"OTHER\","
          + "\"" + member + "\":\"2020-01-01T00:00:00Z-SECRET\"}");
      problem(unknown, 400, "VALIDATION_FAILED");
      assertThat(unknown.body()).doesNotContain("SECRET");
    }
    problem(mara.post(path, "[]"), 400, "VALIDATION_FAILED");
    problem(mara.post(path, "{not json"), 400, "VALIDATION_FAILED");

    HttpResponse<String> badShift = mara.post(removalPath("not-a-uuid-SECRET", row), body("1", "OTHER"));
    problem(badShift, 400, "VALIDATION_FAILED");
    assertThat(json(badShift).path("detail").asString()).contains("'shiftId'");
    assertThat(badShift.body()).doesNotContain("SECRET");
    HttpResponse<String> badAssignment = mara.post(removalPath(shift, "not-a-uuid-SECRET"), body("1", "OTHER"));
    problem(badAssignment, 400, "VALIDATION_FAILED");
    assertThat(json(badAssignment).path("detail").asString()).contains("'assignmentId'");
    assertThat(badAssignment.body()).doesNotContain("SECRET");

    assertThat(scene.isRemoved(row)).isFalse();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.audits(shift)).isZero();
  }

  @Test
  @DisplayName("SPEC-06-AC-13 a missing reasonCategory answers 400 naming reasonCategory for every department")
  void ac13_theReasonIsRequiredAtTheApplicationLevelForEveryDepartment() throws Exception {
    String shift = scene.wednesday(2, 1);
    String row = scene.seed(shift, scene.fit("Anna Test"));
    Foreign foreign = foreign();
    Api lena = Api.signedIn(port, "lena");

    HttpResponse<String> icu = mara.post(removalPath(shift, row), "{\"expectedShiftVersion\":\"1\"}");
    HttpResponse<String> cardiology = lena.post(removalPath(foreign.shift(), foreign.assignment()),
        "{\"expectedShiftVersion\":\"1\"}");

    problem(icu, 400, "VALIDATION_FAILED");
    problem(cardiology, 400, "VALIDATION_FAILED");
    assertThat(json(icu).path("detail").asString()).contains("reasonCategory");
    assertThat(json(cardiology).path("detail").asString()).contains("reasonCategory");
    assertThat(scene.isRemoved(row)).isFalse();
    assertThat(scene.isRemoved(foreign.assignment())).isFalse();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.version(foreign.shift())).isEqualTo(1);
    assertThat(scene.audits(shift) + scene.audits(foreign.shift())).isZero();

    // The same requests with a category are accepted in both departments.
    assertThat(remove(mara, shift, row, "1", "OTHER").statusCode()).isEqualTo(201);
    assertThat(remove(lena, foreign.shift(), foreign.assignment(), "1", "OTHER").statusCode()).isEqualTo(201);
  }

  // ---- SPEC-06-AC-17, AC-19, AC-24: replay before every other rule -----------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-17 an exact replay answers 200 with the stored receipt, after a version change and after the start")
  void ac17_anExactReplayReturnsTheStoredReceiptWhateverHappenedSince() throws Exception {
    String shift = scene.wednesday(3, 1);
    String annaRow = scene.seed(shift, scene.fit("Anna Test"));
    String benRow = scene.seed(shift, scene.fit("Ben Test"));

    HttpResponse<String> created = remove(mara, shift, annaRow, "1", "MISTAKEN_ASSIGNMENT");
    assertThat(created.statusCode()).as(created.body()).isEqualTo(201);

    HttpResponse<String> replay = remove(mara, shift, annaRow, "1", "MISTAKEN_ASSIGNMENT");
    assertThat(replay.statusCode()).as(replay.body()).isEqualTo(200);
    assertThat(replay.body()).isEqualTo(created.body());
    assertThat(replay.headers().firstValue("Location")).isEqualTo(created.headers().firstValue("Location"));
    assertThat(scene.version(shift)).as("a replay changes nothing").isEqualTo(2);
    assertThat(scene.removalAudits(shift)).isEqualTo(1);

    // The expected version is not part of the identity (OQ-6).
    HttpResponse<String> otherVersion = remove(mara, shift, annaRow, "999", "MISTAKEN_ASSIGNMENT");
    assertThat(otherVersion.statusCode()).isEqualTo(200);
    assertThat(otherVersion.body()).isEqualTo(created.body());

    // After the shift version changed.
    assertThat(remove(mara, shift, benRow, "2", "UNAVAILABLE").statusCode()).isEqualTo(201);
    assertThat(scene.version(shift)).isEqualTo(3);
    HttpResponse<String> afterChange = remove(mara, shift, annaRow, "1", "MISTAKEN_ASSIGNMENT");
    assertThat(afterChange.statusCode()).isEqualTo(200);
    assertThat(afterChange.body()).isEqualTo(created.body());

    // After the shift started, with a stale version: the replay is decided before SHIFT_STARTED and the version.
    TestClock.set(START.plusSeconds(60));
    HttpResponse<String> afterStart = remove(mara, shift, annaRow, "1", "MISTAKEN_ASSIGNMENT");
    assertThat(afterStart.statusCode()).as(afterStart.body()).isEqualTo(200);
    assertThat(afterStart.body()).isEqualTo(created.body());

    assertThat(scene.version(shift)).isEqualTo(3);
    assertThat(scene.removalAudits(shift)).isEqualTo(2);
  }

  @Test
  @DisplayName("SPEC-06-AC-17, AC-19 another category or another actor is not an exact replay")
  void ac17_ac19_anotherCategoryOrActorIsNoReplay() throws Exception {
    String shift = scene.wednesday(2, 1);
    String row = scene.seed(shift, scene.fit("Anna Test"));
    assertThat(remove(mara, shift, row, "1", "UNAVAILABLE").statusCode()).isEqualTo(201);
    Api noah = Api.signedIn(port, "noah");

    problem(remove(mara, shift, row, "1", "OTHER"), 404, "RESOURCE_NOT_FOUND");
    problem(remove(noah, shift, row, "1", "UNAVAILABLE"), 404, "RESOURCE_NOT_FOUND");
    problem(remove(noah, shift, row, "1", "OTHER"), 404, "RESOURCE_NOT_FOUND");

    assertThat(owner.queryForObject("SELECT removal_reason FROM assignment WHERE id = ?::uuid", String.class, row))
        .isEqualTo("UNAVAILABLE");
    assertThat(owner.queryForObject("SELECT removed_by_user_id::text FROM assignment WHERE id = ?::uuid",
        String.class, row)).isEqualTo(MARA);
    assertThat(scene.removalAudits(shift)).isEqualTo(1);
    assertThat(scene.version(shift)).isEqualTo(2);
  }

  @Test
  @DisplayName("SPEC-06-AC-24 after the locks the first failing check answers: active, then started, then version")
  void ac24_theChecksRunInTheStatedOrder() throws Exception {
    String removedShift = scene.wednesday(2, 1);
    String removedRow = scene.seed(removedShift, scene.fit("Removed Test"));
    assertThat(remove(mara, removedShift, removedRow, "1", "UNAVAILABLE").statusCode()).isEqualTo(201);
    String startedShift = scene.wednesday(2, 7);
    String startedRow = scene.seed(startedShift, scene.fit("Started Test"));
    String futureShift = scene.wednesday(2, 7);
    String futureRow = scene.seed(futureShift, scene.fit("Future Test"));

    // version fails alone
    problem(remove(mara, futureShift, futureRow, "6", "UNAVAILABLE"), 409, "SHIFT_VERSION_CONFLICT");

    TestClock.set(START.plusSeconds(1));
    // started beats version
    problem(remove(mara, startedShift, startedRow, "6", "UNAVAILABLE"), 409, "SHIFT_STARTED");
    // not active beats started and version (a request that is not the exact replay)
    problem(remove(mara, removedShift, removedRow, "99", "OTHER"), 404, "RESOURCE_NOT_FOUND");

    assertThat(scene.isRemoved(startedRow)).isFalse();
    assertThat(scene.isRemoved(futureRow)).isFalse();
    assertThat(scene.version(startedShift)).isEqualTo(7);
    assertThat(scene.version(futureShift)).isEqualTo(7);
  }

  // ---- SPEC-06-AC-23: stale version -------------------------------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-23 a stale expectedShiftVersion answers 409 SHIFT_VERSION_CONFLICT and changes nothing")
  void ac23_aStaleVersionChangesNothing() throws Exception {
    String shift = scene.wednesday(2, 5);
    String row = scene.seed(shift, scene.fit("Anna Test"));

    problem(remove(mara, shift, row, "4", "UNAVAILABLE"), 409, "SHIFT_VERSION_CONFLICT");
    problem(remove(mara, shift, row, "6", "UNAVAILABLE"), 409, "SHIFT_VERSION_CONFLICT");
    problem(remove(mara, shift, row, "9999999999999999999", "UNAVAILABLE"), 409, "SHIFT_VERSION_CONFLICT");

    assertThat(scene.isRemoved(row)).isFalse();
    assertThat(scene.version(shift)).isEqualTo(5);
    assertThat(scene.audits(shift)).isZero();
    assertThat(remove(mara, shift, row, "5", "UNAVAILABLE").statusCode()).as("the fresh version succeeds").isEqualTo(201);
    assertThat(scene.version(shift)).isEqualTo(6);
  }

  // ---- SPEC-06-AC-20, AC-21, AC-22, AC-31: the reads and the confirmation's view of a removed assignment ------------

  @Test
  @DisplayName("SPEC-06-AC-20, AC-31 getAssignment shows removedAt only after a removal, also when the response was never read")
  void ac20_ac31_getAssignmentReportsRemovedAtOnlyWhenRemoved() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    HttpResponse<String> created = confirm(mara, shift, assignmentId, anna, "1");
    assertThat(created.statusCode()).isEqualTo(201);
    String path = "shifts/" + shift + "/assignments/" + assignmentId;

    HttpResponse<String> active = mara.get(path);
    assertThat(active.statusCode()).isEqualTo(200);
    assertThat(active.body()).as("an active assignment reads exactly as its receipt").isEqualTo(created.body());
    assertThat(json(active).has("removedAt")).as("omitted, never null").isFalse();

    // The lost-response run: post, discard the answer, read, replay.
    HttpResponse<String> discarded = remove(mara, shift, assignmentId, "2", "UNAVAILABLE");
    assertThat(discarded.statusCode()).isEqualTo(201);
    HttpResponse<String> removed = mara.get(path);
    assertThat(removed.statusCode()).isEqualTo(200);
    JsonNode receipt = json(removed);
    assertThat(receipt.propertyNames()).containsExactlyInAnyOrder("assignmentId", "shiftId", "employeeId",
        "confirmedAt", "removedAt");
    assertThat(receipt.path("confirmedAt").asString()).isEqualTo(json(created).path("confirmedAt").asString());
    assertThat(Instant.parse(receipt.path("removedAt").asString())).isEqualTo(removedAt(discarded));
    assertThat(removed.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
    HttpResponse<String> replay = remove(mara, shift, assignmentId, "2", "UNAVAILABLE");
    assertThat(replay.statusCode()).isEqualTo(200);
    assertThat(replay.body()).isEqualTo(discarded.body());

    // The 404 rules of the read are unchanged for a removed assignment; a department manager may read it.
    JsonNode reference = withoutTrace(mara.get("shifts/" + RANDOM_ID + "/assignments/" + assignmentId));
    assertThat(withoutTrace(Api.signedIn(port, "lena").get(path))).isEqualTo(reference);
    assertThat(withoutTrace(mara.get("shifts/" + shift + "/assignments/" + RANDOM_ID))).isEqualTo(reference);
    problem(Api.anonymous(port).get(path), 401, "AUTHENTICATION_REQUIRED");
    assertThat(Api.signedIn(port, "timo").get(path).statusCode()).isEqualTo(200);
  }

  @Test
  @DisplayName("SPEC-06-AC-21 an exact confirmation replay of a removed assignment answers 200 with the original receipt")
  void ac21_aConfirmationReplayOfARemovedAssignmentReturnsTheOriginalReceipt() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    HttpResponse<String> created = confirm(mara, shift, assignmentId, anna, "1");
    assertThat(created.statusCode()).isEqualTo(201);
    assertThat(remove(mara, shift, assignmentId, "2", "UNAVAILABLE").statusCode()).isEqualTo(201);
    int auditsBefore = scene.allAudits();

    HttpResponse<String> replay = confirm(mara, shift, assignmentId, anna, "1");

    assertThat(replay.statusCode()).as(replay.body()).isEqualTo(200);
    assertThat(replay.body()).isEqualTo(created.body());
    assertThat(json(replay).propertyNames()).containsExactlyInAnyOrder("assignmentId", "shiftId", "employeeId",
        "confirmedAt");
    assertThat(scene.allAudits()).as("no audit row, no row").isEqualTo(auditsBefore);
    assertThat(scene.assignments(shift)).isEqualTo(1);
    assertThat(scene.version(shift)).isEqualTo(3);
  }

  @Test
  @DisplayName("SPEC-06-AC-22 the ID of a removed assignment is never reusable: ASSIGNMENT_ID_REUSED for every other intent")
  void ac22_theIdOfARemovedAssignmentIsNeverReusable() throws Exception {
    String shift = scene.wednesday(3, 1);
    String otherShift = scene.shift("2026-12-10T06:00", "2026-12-10T14:00", 2, 1);
    String anna = scene.fit("Anna Test");
    String ben = scene.fit("Ben Test");
    String assignmentId = Scene.id();
    assertThat(confirm(mara, shift, assignmentId, anna, "1").statusCode()).isEqualTo(201);
    assertThat(remove(mara, shift, assignmentId, "2", "UNAVAILABLE").statusCode()).isEqualTo(201);
    Api noah = Api.signedIn(port, "noah");
    int rows = owner.queryForObject("SELECT count(*) FROM assignment", Integer.class);
    int audits = scene.allAudits();

    List<HttpResponse<String>> reused = List.of(
        confirm(mara, shift, assignmentId, ben, "3"),        // another employee
        confirm(mara, shift, assignmentId, anna, "3"),       // another expected version, the fresh one
        confirm(mara, otherShift, assignmentId, anna, "1"),  // another shift
        confirm(noah, shift, assignmentId, anna, "1"));      // another actor
    JsonNode reference = withoutTrace(reused.get(0));
    for (HttpResponse<String> response : reused) {
      problem(response, 409, "ASSIGNMENT_ID_REUSED");
      assertThat(withoutTrace(response)).isEqualTo(reference);
    }
    assertThat(owner.queryForObject("SELECT count(*) FROM assignment", Integer.class)).isEqualTo(rows);
    assertThat(scene.allAudits()).isEqualTo(audits);
    assertThat(scene.version(shift)).isEqualTo(3);
  }

  // ---- SPEC-06-AC-34, AC-35, AC-36, AC-37: audit, atomicity, logs ---------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-34 one removal writes one ASSIGNMENT_REMOVED audit row and leaves the confirmation row unchanged")
  void ac34_oneRemovalWritesOneAuditRow() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    assertThat(confirm(mara, shift, assignmentId, anna, "1").statusCode()).isEqualTo(201);
    Map<String, Object> confirmationBefore = owner.queryForMap("SELECT * FROM audit_record WHERE assignment_id = ?::uuid "
        + "AND action = 'ASSIGNMENT_CONFIRMED'", assignmentId);

    HttpResponse<String> removed = remove(mara, shift, assignmentId, "2", "MISTAKEN_ASSIGNMENT");
    assertThat(removed.statusCode()).isEqualTo(201);
    remove(mara, shift, assignmentId, "2", "MISTAKEN_ASSIGNMENT"); // a replay adds nothing
    remove(mara, shift, assignmentId, "2", "OTHER");               // a rejection adds nothing

    List<Map<String, Object>> rows = owner.queryForList("SELECT actor_user_id::text AS actor, action, outcome, "
        + "trace_id, reason_category FROM audit_record WHERE assignment_id = ?::uuid "
        + "AND action = 'ASSIGNMENT_REMOVED'", assignmentId);
    assertThat(rows).hasSize(1);
    Map<String, Object> audit = rows.get(0);
    assertThat(audit.get("actor")).isEqualTo(MARA);
    assertThat(audit.get("outcome")).isEqualTo("SUCCEEDED");
    assertThat(audit.get("trace_id").toString()).matches("[0-9a-f]{32}");
    assertThat(audit.get("reason_category")).isEqualTo("MISTAKEN_ASSIGNMENT");
    assertThat(owner.queryForObject("SELECT occurred_at FROM audit_record WHERE assignment_id = ?::uuid "
        + "AND action = 'ASSIGNMENT_REMOVED'", OffsetDateTime.class, assignmentId).toInstant())
        .isEqualTo(removedAt(removed));
    assertThat(owner.queryForMap("SELECT * FROM audit_record WHERE assignment_id = ?::uuid "
        + "AND action = 'ASSIGNMENT_CONFIRMED'", assignmentId)).isEqualTo(confirmationBefore);
    assertThat(scene.audits(shift)).as("one confirmation row and one removal row").isEqualTo(2);
  }

  @Test
  @DisplayName("SPEC-06-AC-35 a failing audit insert leaves removed_at NULL, the version unchanged and no audit row")
  void ac35_aFailingAuditInsertRollsTheWholeRemovalBack(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 7);
    String row = scene.seed(shift, scene.fit("Anna Test"));
    AtomicBoolean fail = new AtomicBoolean(true);
    // A test binding beneath the audit port: the database "refuses" the audit statement (ADR-0002 section 12).
    SqlProbe.beforeStatement(sql -> {
      if (fail.get() && sql.contains("INSERT INTO audit_record")) throw new SQLException(MARKER, "23514");
    });

    HttpResponse<String> failed = remove(mara, shift, row, "7", "UNAVAILABLE");

    assertThat(failed.statusCode()).as(failed.body()).isEqualTo(500);
    assertThat(json(failed).path("code").asString()).isEqualTo("INTERNAL_ERROR");
    assertThat(json(failed).path("traceId").asString()).matches("[0-9a-f]{32}");
    assertThat(failed.body()).doesNotContain(MARKER);
    assertThat(output.getAll()).doesNotContain(MARKER);
    assertThat(scene.isRemoved(row)).isFalse();
    assertThat(owner.queryForObject("SELECT removed_by_user_id IS NULL AND removal_reason IS NULL FROM assignment "
        + "WHERE id = ?::uuid", Boolean.class, row)).isTrue();
    assertThat(scene.version(shift)).isEqualTo(7);
    assertThat(scene.audits(shift)).isZero();

    fail.set(false);
    assertThat(remove(mara, shift, row, "7", "UNAVAILABLE").statusCode()).as("the same request now succeeds")
        .isEqualTo(201);
    assertThat(scene.version(shift)).isEqualTo(8);
    assertThat(scene.removalAudits(shift)).isEqualTo(1);
  }

  @Test
  @DisplayName("SPEC-06-AC-30 any other database failure answers the static 500 and changes nothing")
  void ac30_anyOtherDatabaseFailureAnswersTheStatic500(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 3);
    String row = scene.seed(shift, scene.fit("Anna Test"));
    SqlProbe.beforeStatement(sql -> {
      if (sql.contains("UPDATE shift SET version")) throw new SQLException(MARKER, "23514");
    });

    HttpResponse<String> failed = remove(mara, shift, row, "3", "UNAVAILABLE");

    problem(failed, 500, "INTERNAL_ERROR");
    assertThat(json(failed).path("traceId").asString()).matches("[0-9a-f]{32}");
    assertThat(failed.body()).doesNotContain(MARKER);
    assertThat(output.getAll()).doesNotContain(MARKER);
    assertThat(scene.isRemoved(row)).isFalse();
    assertThat(scene.version(shift)).isEqualTo(3);
    assertThat(scene.audits(shift)).isZero();
  }

  @Test
  @DisplayName("SPEC-06-AC-29 a shift row held beyond the lock wait answers 503; the read shows it active; the repeat commits once")
  void ac29_aLockWaitTimeoutAnswers503AndAnIdenticalRequestThenCommits() throws Exception {
    String shift = scene.wednesday(2, 1);
    String row = scene.seed(shift, scene.fit("Anna Test"));

    HttpResponse<String> unavailable;
    try (Connection holder = DriverManager.getConnection(url, postgres.getUsername(), postgres.getPassword())) {
      holder.setAutoCommit(false);
      holder.createStatement().execute("SELECT id FROM shift WHERE id = '" + shift + "' FOR UPDATE");
      long start = System.nanoTime();
      unavailable = remove(mara, shift, row, "1", "UNAVAILABLE");
      assertThat(Duration.ofNanos(System.nanoTime() - start)).isBetween(Duration.ofMillis(1500),
          Duration.ofSeconds(10));
      holder.rollback();
    }

    problem(unavailable, 503, "SERVICE_TEMPORARILY_UNAVAILABLE");
    assertThat(json(unavailable).path("traceId").asString()).matches("[0-9a-f]{32}");
    assertThat(unavailable.body()).doesNotContain("55P03").doesNotContain("lock");
    assertThat(scene.isRemoved(row)).isFalse();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.audits(shift)).isZero();
    assertThat(remove(mara, shift, row, "1", "UNAVAILABLE").statusCode()).as("an identical request").isEqualTo(201);
  }

  @Test
  @DisplayName("SPEC-06-AC-32 a check read that finds the assignment active while the removal waits, then the repeat: one commit, one audit row")
  void ac32_checkThenRetryCommitsOnce() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    assertThat(confirm(mara, shift, assignmentId, anna, "1").statusCode()).isEqualTo(201);

    ExecutorService pool = Executors.newSingleThreadExecutor();
    try (Connection holder = DriverManager.getConnection(url, postgres.getUsername(), postgres.getPassword())) {
      holder.setAutoCommit(false);
      holder.createStatement().execute("SELECT id FROM shift WHERE id = '" + shift + "' FOR UPDATE");
      Future<HttpResponse<String>> waiting = pool.submit(() -> remove(mara, shift, assignmentId, "2", "UNAVAILABLE"));
      long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
      while (owner.queryForObject("SELECT count(*) FROM pg_locks WHERE NOT granted", Integer.class) == 0) {
        assertThat(System.nanoTime()).as("the removal reached its lock wait").isLessThan(deadline);
        Thread.onSpinWait();
      }
      HttpResponse<String> check = mara.get("shifts/" + shift + "/assignments/" + assignmentId);
      assertThat(check.statusCode()).isEqualTo(200);
      assertThat(json(check).has("removedAt")).as("the read proves nothing yet").isFalse();
      holder.rollback();

      HttpResponse<String> first = waiting.get(10, TimeUnit.SECONDS);
      assertThat(first.statusCode()).as(first.body()).isEqualTo(201);
      HttpResponse<String> repeat = remove(mara, shift, assignmentId, "2", "UNAVAILABLE");
      assertThat(repeat.statusCode()).isIn(200, 201);
      assertThat(repeat.body()).isEqualTo(first.body());
    } finally {
      pool.shutdownNow();
    }
    assertThat(scene.removalAudits(shift)).isEqualTo(1);
    assertThat(scene.version(shift)).isEqualTo(3);
  }

  @Test
  @DisplayName("SPEC-06-AC-37 the logs of a success and of each rejection hold no name, body, detail or reason category")
  void ac37_logsHoldNoNameBodyDetailOrCategory(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Unmistakable Marker Name");
    String ben = scene.fit("Second Marker Name");
    String annaRow = scene.seed(shift, anna);
    scene.seed(shift, ben);
    String path = removalPath(shift, annaRow);
    HttpResponse<String> success = remove(mara, shift, annaRow, "1", "MISTAKEN_ASSIGNMENT");
    TestClock.set(START.plusSeconds(1));
    String startedShift = scene.wednesday(1, 1);
    String startedRow = scene.seed(startedShift, scene.fit("Third Marker Name"));

    List<HttpResponse<String>> rejections = List.of(
        remove(mara, shift, annaRow, "1", "OTHER"),                                  // 404, removed
        remove(mara, shift, scene.seed(shift, scene.fit("Fourth Marker Name")), "1", "OTHER"), // 409 started
        remove(mara, startedShift, startedRow, "1", "MISTAKEN_ASSIGNMENT"),          // 409 started
        mara.post(path, "{\"expectedShiftVersion\":\"1\",\"reasonCategory\":\"Second Marker Name\"}"), // 400
        Api.anonymous(port).post(path, body("1", "MISTAKEN_ASSIGNMENT")),            // 401
        Api.signedIn(port, "timo").post(path, body("1", "MISTAKEN_ASSIGNMENT")),     // 403
        remove(mara, RANDOM_ID, RANDOM_ID, "1", "MISTAKEN_ASSIGNMENT"));             // 404
    assertThat(success.statusCode()).isEqualTo(201);
    assertThat(rejections).extracting(HttpResponse::statusCode).containsExactly(404, 409, 409, 400, 401, 403, 404);

    assertThat(output.getAll()).doesNotContain("Marker Name").doesNotContain("expectedShiftVersion")
        .doesNotContain("MISTAKEN_ASSIGNMENT").doesNotContain("reasonCategory");
    for (HttpResponse<String> rejected : rejections) {
      assertThat(output.getAll()).doesNotContain(json(rejected).path("detail").asString());
    }
    assertThat(owner.queryForObject("SELECT count(*) FROM audit_record WHERE reason_category IS NOT NULL "
        + "AND reason_category !~ '^[A-Z_]+$'", Integer.class)).as("the audit row holds no free text").isZero();
  }

  // ---- NFR-6: lock order and isolation ----------------------------------------------------------------------

  @Test
  @DisplayName("NFR-6 a removal locks the shift then the employee, FOR NO KEY UPDATE, READ COMMITTED, no job lock")
  void nfr6_theRemovalTakesTheShiftLockThenTheEmployeeLockAndNoJobLock() throws Exception {
    String shift = scene.wednesday(2, 1);
    String row = scene.seed(shift, scene.fit("Anna Test"));
    SqlProbe.reset();

    assertThat(remove(mara, shift, row, "1", "UNAVAILABLE").statusCode()).isEqualTo(201);

    List<String> statements = SqlProbe.SEEN.stream().map(SqlProbe.Seen::sql).toList();
    int shiftLock = indexOf(statements, "FROM shift WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE");
    int employeeLock = indexOf(statements, "FROM employee WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE");
    int timeout = indexOf(statements, "SET LOCAL lock_timeout");
    assertThat(timeout).isGreaterThanOrEqualTo(0).isLessThan(shiftLock);
    assertThat(shiftLock).isGreaterThanOrEqualTo(0).isLessThan(employeeLock);
    assertThat(statements).noneMatch(sql -> sql.contains("FOR UPDATE") || sql.contains("optimization_job"));
    assertThat(statements.stream().filter(sql -> sql.contains("FOR NO KEY UPDATE")).count()).isEqualTo(2);
    SqlProbe.Seen locked = SqlProbe.SEEN.get(shiftLock);
    assertThat(locked.readOnly()).isFalse();
    assertThat(locked.isolation()).isEqualTo("read committed");
  }

  private static int indexOf(List<String> statements, String fragment) {
    for (int i = 0; i < statements.size(); i++) if (statements.get(i).contains(fragment)) return i;
    return -1;
  }
}
