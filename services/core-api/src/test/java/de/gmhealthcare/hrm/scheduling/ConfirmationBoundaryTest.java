package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.support.Fixtures.OTHER;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mockingDetails;

import de.gmhealthcare.hrm.audit.api.AuditLog;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftLock;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftQueries;
import de.gmhealthcare.hrm.shared.web.ProblemWriter;
import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.SqlProbe;
import de.gmhealthcare.hrm.workforce.api.WorkforceLocks;
import de.gmhealthcare.hrm.workforce.api.WorkforceReads;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.SQLException;
import java.sql.SQLTransientConnectionException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Boundaries around the manual write on real PostgreSQL: transaction propagation, the lock operations, the server's own
 * trace ID, concealment before unscoped reads, no CORS grant and an exhausted pool (SPEC-01-AC-123, 124, 126, 190,
 * 229 to 231, 258, 431, 436, 456).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
@Import(SqlProbe.Config.class)
class ConfirmationBoundaryTest {
  private static final String CLIENT_TRACE = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  private static final String TRACEPARENT = "00-" + CLIENT_TRACE + "-bbbbbbbbbbbbbbbb-01";
  private static final int ITERATIONS = 20;

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static JdbcTemplate owner;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "confirmboundary");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  @Value("${local.server.port}") int port;
  @Autowired AuditLog audit;
  @Autowired WorkforceLocks employeeLocks;
  @Autowired ShiftLock shiftLock;
  @Autowired JdbcTemplate application;
  @Autowired PlatformTransactionManager transactions;
  @MockitoSpyBean ProblemWriter problems;
  @MockitoSpyBean WorkforceReads workforce;
  @MockitoSpyBean ShiftQueries shiftQueries;
  private Scene scene;

  @BeforeEach
  void fresh() {
    SqlProbe.reset();
    scene = new Scene(owner);
  }

  @AfterEach
  void reset() {
    SqlProbe.reset();
  }

  private static String command(String assignmentId, String employeeId, String version) {
    return "{\"assignmentId\":\"" + assignmentId + "\",\"employeeId\":\"" + employeeId
        + "\",\"expectedShiftVersion\":\"" + version + "\"}";
  }

  private TransactionTemplate inTransaction() {
    return new TransactionTemplate(transactions);
  }

  // ---- SPEC-01-AC-123 --------------------------------------------------------------------------------------

  @Test
  void everyMandatoryOperationRefusesToRunWithoutATransactionBeforeAnyStatement() {
    UUID id = UUID.randomUUID();
    SqlProbe.reset();
    List<Runnable> operations = List.of(
        () -> audit.append(Instant.now(), id, AuditLog.Action.ASSIGNMENT_CONFIRMED, id, null, "0".repeat(32)),
        () -> employeeLocks.lockEmployees(List.of(id)),
        () -> workforce.employeeUnscoped(id),
        () -> workforce.periodsUnscoped(List.of(id)));
    for (Runnable operation : operations) {
      assertThatThrownBy(operation::run).isInstanceOf(IllegalTransactionStateException.class);
    }
    assertThat(SqlProbe.SEEN).isEmpty();
  }

  // ---- SPEC-01-AC-124, AC-229 ------------------------------------------------------------------------------

  @Test
  void theEmployeeLockRollsBackItsCallerForAnUnknownIdAndAcceptsARepeatedOne() {
    String anna = scene.fit("Anna Boundary");
    String shift = scene.wednesday(2, 1);

    assertThatThrownBy(() -> inTransaction().executeWithoutResult(status -> {
      application.update("UPDATE shift SET version = version + 1 WHERE id = ?::uuid", shift);
      employeeLocks.lockEmployees(List.of(UUID.fromString(anna), UUID.randomUUID()));
    })).isInstanceOf(RuntimeException.class);
    assertThat(scene.version(shift)).as("rolled back").isEqualTo(1);

    assertThatCode(() -> inTransaction().executeWithoutResult(status ->
        employeeLocks.lockEmployees(List.of(UUID.fromString(anna), UUID.fromString(anna))))).doesNotThrowAnyException();
  }

  // ---- SPEC-01-AC-126, AC-230, AC-231: one lock order whatever the input order ------------------------------

  /** Two transactions lock at once, one with the larger set reversed and without an index scan. */
  private void lockInOppositeOrders(List<UUID> all, Consumer<List<UUID>> lock) throws Exception {
    List<UUID> some = new ArrayList<>(all.subList(0, all.size() - 1));
    List<UUID> reversed = new ArrayList<>(all);
    java.util.Collections.reverse(reversed);
    ExecutorService pool = Executors.newFixedThreadPool(2);
    try {
      for (int i = 0; i < ITERATIONS; i++) {
        CountDownLatch go = new CountDownLatch(1);
        Future<?> first = pool.submit(() -> {
          go.await();
          inTransaction().executeWithoutResult(status -> lock.accept(some));
          return null;
        });
        Future<?> second = pool.submit(() -> {
          go.await();
          inTransaction().executeWithoutResult(status -> {
            application.execute("SET LOCAL enable_indexscan = off");
            lock.accept(reversed);
          });
          return null;
        });
        go.countDown();
        // A deadlock (40P01) surfaces as the exception of one of the two.
        first.get(15, TimeUnit.SECONDS);
        second.get(15, TimeUnit.SECONDS);
      }
    } finally {
      pool.shutdownNow();
    }
  }

  @Test
  void employeeLocksInOppositeOrdersNeverDeadlock() throws Exception {
    List<UUID> employees = new ArrayList<>();
    for (int i = 0; i < 12; i++) employees.add(UUID.fromString(scene.fit("Lock " + i)));
    lockInOppositeOrders(employees, employeeLocks::lockEmployees);
  }

  @Test
  void shiftLocksInOppositeOrdersNeverDeadlock() throws Exception {
    List<UUID> shifts = new ArrayList<>();
    for (int i = 0; i < 12; i++) shifts.add(UUID.fromString(scene.wednesday(1, 1)));
    lockInOppositeOrders(shifts, shiftLock::lock);
  }

  // ---- SPEC-01-AC-190, AC-431: the server's trace ID, never the client's -----------------------------------

  @Test
  void theAuditRowCarriesTheServersTraceIdAndTheClientsAppearsNowhere(CapturedOutput output) throws Exception {
    List<String> generated = new CopyOnWriteArrayList<>();
    doAnswer(call -> {
      String id = (String) call.callRealMethod();
      generated.add(id);
      return id;
    }).when(problems).traceId(any());
    String shift = scene.wednesday(1, 1);
    String anna = scene.fit("Anna Boundary");
    String assignmentId = Scene.id();
    Api mara = Api.signedIn(port, "mara");
    generated.clear();

    HttpResponse<String> created = mara.postWithHeader("shifts/" + shift + "/assignments",
        command(assignmentId, anna, "1"), "traceparent", TRACEPARENT);
    assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
    String stored = owner.queryForObject("SELECT trace_id FROM audit_record WHERE assignment_id = ?::uuid",
        String.class, assignmentId);
    assertThat(generated).contains(stored);
    assertThat(stored).isNotEqualTo(CLIENT_TRACE);

    HttpResponse<String> rejected = mara.postWithHeader("shifts/" + shift + "/assignments",
        command(Scene.id(), anna, "1"), "traceparent", TRACEPARENT);
    assertThat(rejected.statusCode()).isEqualTo(409);
    SqlProbe.beforeStatement(sql -> {
      if (sql.contains("FOR NO KEY UPDATE")) throw new IllegalStateException("probe");
    });
    HttpResponse<String> failed = mara.postWithHeader("shifts/" + shift + "/assignments",
        command(Scene.id(), anna, "2"), "traceparent", TRACEPARENT);
    assertThat(failed.statusCode()).isEqualTo(500);

    for (HttpResponse<String> response : List.of(created, rejected, failed)) {
      assertThat(response.body()).doesNotContain(CLIENT_TRACE);
      assertThat(response.headers().map().toString()).doesNotContain(CLIENT_TRACE);
    }
    assertThat(output.getAll()).doesNotContain(CLIENT_TRACE);
  }

  // ---- SPEC-01-AC-258: a missed scoped lookup reaches no unscoped read ---------------------------------------

  @Test
  void aMissedScopedLookupInvokesNoUnscopedRead() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Boundary");
    String foreign = scene.fixtures.fit(Scene.id(), OTHER, "Foreign Boundary");
    Api mara = Api.signedIn(port, "mara");
    Api lena = Api.signedIn(port, "lena");
    org.mockito.Mockito.clearInvocations(workforce, shiftQueries);

    assertThat(lena.post("shifts/" + shift + "/assignments", command(Scene.id(), anna, "1")).statusCode())
        .isEqualTo(404);
    assertThat(mara.post("shifts/" + shift + "/assignments", command(Scene.id(), foreign, "1")).statusCode())
        .isEqualTo(404);
    assertThat(lena.get("shifts/" + shift + "/assignments/" + Scene.id()).statusCode()).isEqualTo(404);

    List<String> unscoped = java.util.stream.Stream.of(workforce, shiftQueries)
        .flatMap(spy -> mockingDetails(spy).getInvocations().stream())
        .map(call -> call.getMethod().getName()).filter(name -> name.endsWith("Unscoped")).toList();
    assertThat(unscoped).isEmpty();
  }

  // ---- SPEC-01-AC-436: no cross-origin grant ----------------------------------------------------------------

  @Test
  void aPreflightFromAForeignOriginIsGrantedNothingOnAnyWritePath() throws Exception {
    String id = Scene.id();
    for (String path : List.of("shifts/" + id + "/assignments", "departments/" + id + "/schedule-optimizations",
        "schedule-optimizations/" + id + "/apply", "auth/login", "auth/logout")) {
      HttpResponse<String> preflight = HttpClient.newHttpClient().send(
          HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/" + path))
              .header("Origin", "https://foreign.example")
              .header("Access-Control-Request-Method", "POST")
              .header("Access-Control-Request-Headers", "x-xsrf-token")
              .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build(),
          HttpResponse.BodyHandlers.ofString());
      assertThat(preflight.headers().map().keySet()).as(path)
          .noneMatch(name -> name.toLowerCase(java.util.Locale.ROOT).startsWith("access-control-allow-"));
    }
  }

  // ---- SPEC-01-AC-456: the pool has no connection to give ---------------------------------------------------

  @Test
  void aWriteWhoseTransactionGetsNoConnectionAnswers503AndWritesNothing() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Boundary");
    Api mara = Api.signedIn(port, "mara");
    // EXHAUST_POOL: only the connection that the confirmation boundary asks for is refused.
    SqlProbe.beforeConnection(sql -> {
      if (Arrays.stream(Thread.currentThread().getStackTrace())
          .anyMatch(frame -> frame.getClassName().endsWith(".AssignmentConfirmation"))) {
        throw new SQLTransientConnectionException("pool exhausted");
      }
    });

    HttpResponse<String> unavailable = mara.post("shifts/" + shift + "/assignments", command(Scene.id(), anna, "1"));

    assertThat(unavailable.statusCode()).as(unavailable.body()).isEqualTo(503);
    assertThat(Api.JSON.readTree(unavailable.body()).path("code").asString())
        .isEqualTo("SERVICE_TEMPORARILY_UNAVAILABLE");
    assertThat(scene.assignments(shift)).isZero();
  }

  @Test
  void aSignInWhoseUserLookupGetsNoConnectionAnswers503() throws Exception {
    SqlProbe.beforeConnection(sql -> {
      throw new SQLTransientConnectionException("pool exhausted");
    });
    HttpResponse<String> unavailable = Api.attemptSignIn(port, "mara");
    assertThat(unavailable.statusCode()).as(unavailable.body()).isEqualTo(503);
    assertThat(Api.JSON.readTree(unavailable.body()).path("code").asString())
        .isEqualTo("SERVICE_TEMPORARILY_UNAVAILABLE");
  }
}
