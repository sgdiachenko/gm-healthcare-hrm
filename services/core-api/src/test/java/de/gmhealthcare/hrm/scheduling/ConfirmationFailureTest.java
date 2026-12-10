package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.scheduling.Scene.LENA;
import static de.gmhealthcare.hrm.support.Fixtures.OTHER;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.scheduling.persistence.AssignmentStore;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftQueries;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftLock;
import de.gmhealthcare.hrm.shared.time.TimeRange;
import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.BeneathPoolFaults;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.SqlProbe;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.datasource.DelegatingDataSource;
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

/**
 * Failure mapping of manual confirmation on real PostgreSQL (SPEC-05-AC-29 to AC-32, NFR-4; SPEC-01-AC-20, 185, 274,
 * 317, 383, 388, 389, 395 to 397, 455). Faults are Spring test bindings of ordinary ports and the existing statement
 * probe; {@code src/main} holds no switch (owner decision D12).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
@Import({SqlProbe.Config.class, ConfirmationFailureTest.Bindings.class})
class ConfirmationFailureTest {
  private static final String MARKER = "MARKER-must-not-leak-7f3a";
  private static final List<String> TEMPORARY_STATES = List.of("08000", "08001", "08003", "08004", "08006", "08007",
      "08P01", "57P01", "57P02", "57P03", "53300");
  private static final Api.Captures CAPTURES = new Api.Captures();

  /** WRITE_UNGRANTED_COLUMN: the version update also writes a column the runtime role may not update. */
  private static final AtomicBoolean UNGRANTED_COLUMN = new AtomicBoolean();
  /** Inserts the assignment for this employee instead of the requested one (a composite-key violation, 23503). */
  private static final AtomicReference<UUID> OTHER_DEPARTMENT_EMPLOYEE = new AtomicReference<>();
  /** The employee's assignments are read as none, so the shared evaluator cannot see an overlap (23P01 at insert). */
  private static final AtomicBoolean HIDE_HELD_ASSIGNMENTS = new AtomicBoolean();
  /** A non-database failure inside the write path whose message carries a marker. */
  private static final AtomicBoolean UNEXPECTED_FAILURE = new AtomicBoolean();

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static JdbcTemplate owner;
  private static String url;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    url = Databases.create(postgres, "confirmfail");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
    properties.add("spring.datasource.url", () -> BeneathPoolFaults.url(url));
    properties.add("spring.datasource.driver-class-name", BeneathPoolFaults.class::getName);
  }

  @TestConfiguration
  static class Bindings {
    @Bean
    @Primary
    AssignmentStore faultyAssignmentStore(JdbcTemplate jdbc) {
      return new AssignmentStore(jdbc) {
        @Override
        public void insertManual(UUID assignmentId, UUID shiftId, UUID employeeId, Instant confirmedAt,
                                 UUID confirmedBy, long expectedShiftVersion) {
          UUID other = OTHER_DEPARTMENT_EMPLOYEE.get();
          super.insertManual(assignmentId, shiftId, other != null ? other : employeeId, confirmedAt, confirmedBy,
              expectedShiftVersion);
        }

        @Override
        public void raiseShiftVersion(UUID shiftId) {
          if (UNGRANTED_COLUMN.get()) {
            jdbc.update("UPDATE shift SET version = version + 1, required_headcount = required_headcount "
                + "WHERE id = ?", shiftId);
          } else {
            super.raiseShiftVersion(shiftId);
          }
        }
      };
    }

    @Bean
    @Primary
    ShiftQueries blindShiftQueries(JdbcTemplate jdbc) {
      return new ShiftQueries(jdbc) {
        @Override
        public Map<UUID, List<de.gmhealthcare.hrm.scheduling.api.ConfirmedAssignment>> evaluationAssignmentsUnscoped(
            Collection<UUID> employeeIds, TimeRange week, TimeRange shift, Duration minimumRest) {
          return HIDE_HELD_ASSIGNMENTS.get() ? Map.of()
              : super.evaluationAssignmentsUnscoped(employeeIds, week, shift, minimumRest);
        }
      };
    }

    @Bean
    @Primary
    ShiftLock unexpectedlyFailingShiftLock(JdbcTemplate jdbc) {
      return new ShiftLock(jdbc) {
        @Override
        public void lock(Collection<UUID> shiftIds) {
          if (UNEXPECTED_FAILURE.get()) throw new IllegalStateException(MARKER);
          super.lock(shiftIds);
        }
      };
    }
  }

  @Value("${local.server.port}") int port;
  @Autowired DataSource dataSource;
  private Scene scene;
  private Api mara;

  @BeforeEach
  void signIn() throws Exception {
    reset();
    scene = new Scene(owner);
    mara = Api.signedIn(port, "mara");
  }

  @AfterEach
  void reset() {
    SqlProbe.reset();
    BeneathPoolFaults.disarm();
    UNGRANTED_COLUMN.set(false);
    OTHER_DEPARTMENT_EMPLOYEE.set(null);
    HIDE_HELD_ASSIGNMENTS.set(false);
    UNEXPECTED_FAILURE.set(false);
  }

  @AfterAll
  static void writeCaptures() throws Exception {
    CAPTURES.write("confirm-failure-responses.json");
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

  private static JsonNode withoutTrace(HttpResponse<String> response) throws Exception {
    var body = (tools.jackson.databind.node.ObjectNode) json(response);
    body.remove("traceId");
    return body;
  }

  private static void problem(HttpResponse<String> response, int status, String code) throws Exception {
    assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
    assertThat(json(response).path("code").asString()).isEqualTo(code);
    assertThat(json(response).path("traceId").asString()).matches("[0-9a-f]{32}");
    assertThat(response.headers().firstValue("Location")).isEmpty();
  }

  /** SPEC-01-AC-110: exactly one locking-defect event, carrying the request's trace ID. */
  private static void lockingDefect(CapturedOutput output, String state, HttpResponse<String> response)
      throws Exception {
    assertThat(occurrences(output.getAll(), "locking_defect")).isEqualTo(1);
    assertThat(output.getAll()).contains("locking_defect sqlstate=" + state + " traceId="
        + json(response).path("traceId").asString());
  }

  private static long occurrences(String text, String fragment) {
    return text.split(java.util.regex.Pattern.quote(fragment), -1).length - 1L;
  }

  // ---- SPEC-05-AC-30: lock wait timeout -----------------------------------------------------------------

  @Test
  void aShiftRowHeldBeyondTheLockWaitAnswers503ThenNothingIsStoredAndAReplayCreates(CapturedOutput output)
      throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();

    HttpResponse<String> unavailable;
    try (Connection holder = DriverManager.getConnection(url, postgres.getUsername(), postgres.getPassword())) {
      holder.setAutoCommit(false);
      holder.createStatement().execute("SELECT id FROM shift WHERE id = '" + shift + "' FOR UPDATE");
      long start = System.nanoTime();
      unavailable = confirm(mara, shift, assignmentId, anna, "1");
      assertThat(Duration.ofNanos(System.nanoTime() - start)).isBetween(Duration.ofMillis(1500),
          Duration.ofSeconds(10));
      holder.rollback();
    }

    problem(unavailable, 503, "SERVICE_TEMPORARILY_UNAVAILABLE");
    assertThat(unavailable.headers().firstValue("Retry-After")).isEmpty();
    assertThat(unavailable.body()).doesNotContain("55P03").doesNotContain("lock");
    assertThat(scene.assignmentsWithId(assignmentId)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.audits(shift)).isZero();
    assertThat(occurrences(output.getAll(), "request_failure code=SERVICE_TEMPORARILY_UNAVAILABLE")).isEqualTo(1);
    assertThat(output.getAll()).contains("cause=55P03").doesNotContain("canceling statement")
        .doesNotContain("Anna Test");
    assertThat(json(unavailable).propertyNames()).containsExactlyInAnyOrder("type", "title", "status", "detail", "code",
        "traceId");
    lockingDefect(output, "55P03", unavailable);

    problem(CAPTURES.add("getAssignment", mara.get("shifts/" + shift + "/assignments/" + assignmentId)), 404,
        "RESOURCE_NOT_FOUND");
    HttpResponse<String> replay = confirm(mara, shift, assignmentId, anna, "1");
    assertThat(replay.statusCode()).as(replay.body()).isEqualTo(201);
  }

  // ---- SPEC-05-AC-31, SPEC-01-AC-317, AC-383 --------------------------------------------------------------

  @Test
  void aWriteToAColumnTheRuntimeRoleMayNotUpdateAnswersTheStaticFiveHundred(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    UNGRANTED_COLUMN.set(true);

    HttpResponse<String> failed = confirm(mara, shift, assignmentId, anna, "1");

    problem(failed, 500, "INTERNAL_ERROR");
    assertThat(failed.body()).doesNotContain("42501").doesNotContain("required_headcount").doesNotContain("shift")
        .doesNotContain("permission");
    assertThat(json(failed).propertyNames()).containsExactlyInAnyOrder("type", "title", "status", "detail", "code",
        "traceId");
    assertThat(scene.assignmentsWithId(assignmentId)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(occurrences(output.getAll(), "request_failure code=INTERNAL_ERROR")).isEqualTo(1);
    assertThat(output.getAll()).contains("cause=42501").doesNotContain("permission denied")
        .doesNotContain("Anna Test");
  }

  @Test
  void aFailureInsideTheWritePathThatIsNotADatabaseFailureLeaksNoMarker(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    UNEXPECTED_FAILURE.set(true);

    HttpResponse<String> failed = confirm(mara, shift, Scene.id(), anna, "1");

    problem(failed, 500, "INTERNAL_ERROR");
    assertThat(failed.body()).doesNotContain(MARKER);
    // The repository translator may wrap the exception; either class name is allowed, the message never is.
    assertThat(output.getAll()).doesNotContain(MARKER)
        .containsPattern("cause=(IllegalStateException|InvalidDataAccessApiUsageException)");
    assertThat(occurrences(output.getAll(), "request_failure")).isEqualTo(1);
    assertThat(scene.assignments(shift)).isZero();
  }

  @Test
  void aDeadlockAnswers503PersistsNothingAndLogsALockingDefect(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    BeneathPoolFaults.arm("INSERT INTO assignment", "40P01");

    HttpResponse<String> unavailable = confirm(mara, shift, assignmentId, anna, "1");

    problem(unavailable, 503, "SERVICE_TEMPORARILY_UNAVAILABLE");
    assertThat(scene.assignmentsWithId(assignmentId)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(scene.audits(shift)).isZero();
    assertThat(json(unavailable).propertyNames()).containsExactlyInAnyOrder("type", "title", "status", "detail", "code",
        "traceId");
    lockingDefect(output, "40P01", unavailable);
  }

  /** SPEC-01-AC-383: a database error that is not temporary stays a 500. */
  @Test
  void aDatabaseErrorThatIsNotTemporaryAnswers500AndPersistsNothing(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    UNGRANTED_COLUMN.set(true);
    JsonNode reference = withoutTrace(confirm(mara, shift, Scene.id(), anna, "1")); // 42501
    UNGRANTED_COLUMN.set(false);
    for (String state : List.of("53200", "57014")) {
      BeneathPoolFaults.arm("INSERT INTO assignment", state);
      HttpResponse<String> failed = confirm(mara, shift, Scene.id(), anna, "1");
      problem(failed, 500, "INTERNAL_ERROR");
      assertThat(withoutTrace(failed)).as(state).isEqualTo(reference);
      assertThat(output.getAll()).contains("cause=" + state).doesNotContain("Anna Test");
      BeneathPoolFaults.disarm();
    }
    assertThat(scene.assignments(shift)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
  }

  // ---- SPEC-01-AC-388, 389, 455: temporary failures --------------------------------------------------------

  @Test
  void everyTemporaryDatabaseFailureAnswers503AndPersistsNothing(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    for (String state : TEMPORARY_STATES) {
      String assignmentId = Scene.id();
      BeneathPoolFaults.arm("INSERT INTO assignment", state);

      HttpResponse<String> unavailable = confirm(mara, shift, assignmentId, anna, "1");

      problem(unavailable, 503, "SERVICE_TEMPORARILY_UNAVAILABLE");
      assertThat(unavailable.body()).doesNotContain(state);
      assertThat(json(unavailable).propertyNames()).as(state)
          .containsExactlyInAnyOrder("type", "title", "status", "detail", "code", "traceId");
      assertThat(scene.assignmentsWithId(assignmentId)).as(state).isZero();
      assertThat(scene.version(shift)).as(state).isEqualTo(1);
      assertThat(scene.audits(shift)).as(state).isZero();
      assertThat(output.getAll()).contains("cause=" + state);
      BeneathPoolFaults.disarm();
    }
    assertThat(output.getAll()).doesNotContain("Anna Test").doesNotContain("sensitive-marker");
    assertThat(confirm(mara, shift, Scene.id(), anna, "1").statusCode()).isEqualTo(201);
  }

  @Test
  void aBackendTerminatedAfterTheScopedLookupAnswers503AndPersistsNothing() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    AtomicBoolean terminated = new AtomicBoolean();
    SqlProbe.beforeStatement(sql -> {
      if (sql.contains("FROM assignment WHERE id") && terminated.compareAndSet(false, true)) {
        owner.queryForList("SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
            + "WHERE usename = 'hrm_runtime' AND pid <> pg_backend_pid()");
      }
    });

    HttpResponse<String> unavailable = confirm(mara, shift, assignmentId, anna, "1");

    assertThat(terminated).isTrue();
    problem(unavailable, 503, "SERVICE_TEMPORARILY_UNAVAILABLE");
    assertThat(scene.assignmentsWithId(assignmentId)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
    SqlProbe.reset();
    // The pool still holds the terminated connections; evict them as the pool's own housekeeping would in time.
    ((HikariDataSource) ((DelegatingDataSource) dataSource).getTargetDataSource())
        .getHikariPoolMXBean().softEvictConnections();
    assertThat(confirm(Api.signedIn(port, "mara"), shift, assignmentId, anna, "1").statusCode()).isEqualTo(201);
  }

  // ---- ADR-0002 section 6: constraints answer after rollback -----------------------------------------------

  @Test
  void anExclusionViolationAfterTheReReadAnswersOverlapAndLogsALockingDefect(CapturedOutput output) throws Exception {
    String shift = scene.wednesday(2, 1);
    String busyShift = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
    String anna = scene.fit("Anna Test");
    scene.assign(busyShift, anna);
    HIDE_HELD_ASSIGNMENTS.set(true);
    // SPEC-01-AC-376: the 23P01 below is real only while the exclusion constraint exists.
    assertThat(owner.queryForObject("SELECT count(*) FROM pg_constraint WHERE contype = 'x' "
        + "AND conrelid = 'assignment'::regclass", Integer.class)).isEqualTo(1);

    // SPEC-01-AC-234, AC-235: the boundary starts the re-read with no transaction (it asks for a new connection), and
    // the re-read's statement then runs inside a new, read-only one.
    List<Boolean> activeAtStart = new java.util.concurrent.CopyOnWriteArrayList<>();
    List<Boolean> activeAtStatement = new java.util.concurrent.CopyOnWriteArrayList<>();
    AtomicBoolean inserted = new AtomicBoolean();
    SqlProbe.beforeConnection(ignored -> {
      if (inserted.get()) {
        activeAtStart.add(org.springframework.transaction.support.TransactionSynchronizationManager
            .isActualTransactionActive());
      }
    });
    SqlProbe.beforeStatement(sql -> {
      if (sql.contains("INSERT INTO assignment")) inserted.set(true);
      else if (inserted.get() && sql.contains("FROM assignment WHERE id")) {
        activeAtStatement.add(org.springframework.transaction.support.TransactionSynchronizationManager
            .isActualTransactionActive());
      }
    });

    HttpResponse<String> rejected = confirm(mara, shift, Scene.id(), anna, "1");

    assertThat(activeAtStart).containsExactly(false);
    assertThat(activeAtStatement).containsExactly(true);
    assertThat(SqlProbe.SEEN.getLast().readOnly()).as("a new transaction, not the failed write").isTrue();
    problem(rejected, 409, "CANDIDATE_INELIGIBLE");
    assertThat(json(rejected).path("reasonCodes").valueStream().map(JsonNode::asString)).containsExactly("OVERLAP");
    assertThat(scene.assignments(shift)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
    assertThat(occurrences(output.getAll(), "locking_defect")).isEqualTo(1);
    // SPEC-01-AC-244: the database's DETAIL text names the clashing row; none of it, and no name, reaches the log.
    assertThat(output.getAll()).doesNotContain("Anna Test").doesNotContain("Detail:").doesNotContain("Key (");
  }

  @Test
  void aCompositeKeyViolationAnswersLikeARandomEmployee() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String foreign = scene.fixtures.fit(Scene.id(), OTHER, "Foreign Test");
    HttpResponse<String> reference = confirm(mara, shift, Scene.id(), "88888888-8888-4888-8888-888888888888", "1");
    OTHER_DEPARTMENT_EMPLOYEE.set(UUID.fromString(foreign));

    HttpResponse<String> rejected = confirm(mara, shift, Scene.id(), anna, "1");

    problem(rejected, 404, "RESOURCE_NOT_FOUND");
    assertThat(json(rejected).propertyNames()).containsExactlyInAnyOrderElementsOf(
        json(reference).propertyNames().stream().toList());
    assertThat(json(rejected).path("detail")).isEqualTo(json(reference).path("detail"));
    assertThat(scene.assignments(shift)).isZero();
    assertThat(scene.version(shift)).isEqualTo(1);
  }

  // ---- SPEC-05-AC-32, SPEC-01-AC-185, NFR-4 ----------------------------------------------------------------

  @Test
  void aCommittedCommandWhoseResponseWasLostIsFoundAndReplayed() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();

    HttpResponse<String> lost = confirm(mara, shift, assignmentId, anna, "1"); // the client never reads this
    HttpResponse<String> read = CAPTURES.add("getAssignment",
        mara.get("shifts/" + shift + "/assignments/" + assignmentId));
    HttpResponse<String> replay = confirm(mara, shift, assignmentId, anna, "1");
    // A new session of the same user, as after a restart of the service.
    HttpResponse<String> afterRestart = confirm(Api.signedIn(port, "mara"), shift, assignmentId, anna, "1");

    assertThat(read.statusCode()).isEqualTo(200);
    assertThat(read.body()).isEqualTo(lost.body());
    assertThat(replay.statusCode()).isEqualTo(200);
    assertThat(replay.body()).isEqualTo(lost.body());
    assertThat(afterRestart.statusCode()).isEqualTo(200);
    assertThat(afterRestart.body()).isEqualTo(lost.body());
    assertThat(scene.assignments(shift)).isEqualTo(1);
    assertThat(scene.audits(shift)).isEqualTo(1);
  }

  @Test
  void twoIdenticalRejectedRequestsCarryDifferentTraceIds() throws Exception {
    String shift = scene.wednesday(1, 1);
    String anna = scene.fit("Anna Test");
    String assignmentId = Scene.id();
    HttpResponse<String> first = confirm(mara, shift, assignmentId, anna, "99");
    HttpResponse<String> second = confirm(mara, shift, assignmentId, anna, "99");
    problem(first, 409, "SHIFT_VERSION_CONFLICT");
    problem(second, 409, "SHIFT_VERSION_CONFLICT");
    assertThat(json(first).path("traceId").asString()).isNotEqualTo(json(second).path("traceId").asString());
    problem(Api.signedIn(port, "lena").get("shifts/" + shift + "/assignments/" + assignmentId), 404,
        "RESOURCE_NOT_FOUND");
  }

  @SuppressWarnings("unused")
  private static String unusedLena() {
    return LENA;
  }
}
