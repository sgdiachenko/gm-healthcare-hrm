package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.scheduling.RemovalSupport.body;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.confirmBody;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.removalPath;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.scheduling.persistence.AssignmentStore;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftLock;
import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.TestClock;
import de.gmhealthcare.hrm.workforce.api.WorkforceLocks;
import de.gmhealthcare.hrm.workforce.application.WorkforceLockService;
import java.net.http.HttpResponse;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

/**
 * The concurrency runs of removal through HTTP on PostgreSQL (SPEC-06-AC-18, AC-25, AC-26, AC-27, AC-33, NFR-1;
 * ADR-0002 sections 11 and 12). Each race runs 20 iterations on fresh data; the requests are released together at a
 * barrier, state is read in a fresh transaction, the lock wait is 2 s and an iteration that outlives 15 s fails. No
 * passing run may end in 55P03 or 40P01 (503).
 *
 * <p>Failing runs: the two races decided by the shift lock first run with the shift lock port replaced by a Spring
 * test binding that does nothing after waiting for the other request, and must record the failing outcome (both
 * requests answered 201) in at least one iteration. The re-read after the locks (SPEC-06-AC-25) has a failing run with
 * a store binding that returns the read before the locks: the second removal then works on a stale read, so it no longer ends in 404 (the printed status set names what it ends in; the version check precedes the update, so with one expected version it is the 409 conflict). The employee lock has
 * no failing run: with the lock skipped the exclusion constraint on active rows still keeps one active row per
 * overlap (see the test "the employee lock is not what keeps AC-27"), a limit recorded in the evidence file under
 * ADR-0002 section 12.
 *
 * <p>Order: the unordered races above record which order happened; the ordered tests force each order by holding one
 * request at its shift lock until the other has been answered (review F1).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@Import({RemovalConcurrencyTest.Bindings.class, TestClock.Config.class})
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class RemovalConcurrencyTest {
  private static final int ITERATIONS = 20;
  private static final long ITERATION_TIMEOUT_SECONDS = 15;

  private static final AtomicBoolean SKIP_SHIFT_LOCK = new AtomicBoolean();
  /** SKIP_EMPLOYEE_LOCK: the employee lock port does nothing (after waiting for the other request). */
  private static final AtomicBoolean SKIP_EMPLOYEE_LOCK = new AtomicBoolean();
  /** SKIP_POST_LOCK_REREAD: the read after the locks returns what the read before them returned. */
  private static final AtomicBoolean SKIP_POST_LOCK_REREAD = new AtomicBoolean();
  /** Orders a race: the request whose path ends with this suffix waits at its shift lock until the gate opens. */
  private static final AtomicReference<String> GATED_SUFFIX = new AtomicReference<>();
  private static final AtomicReference<CountDownLatch> GATE = new AtomicReference<>();
  /** Gate suffix that holds whichever request reaches its shift lock first, for two requests of the same kind. */
  private static final String FIRST_ARRIVAL = "*first*";
  private static final AtomicBoolean FIRST_CLAIMED = new AtomicBoolean();
  private static final AtomicReference<CyclicBarrier> RENDEZVOUS = new AtomicReference<>();
  private static final ConcurrentLinkedQueue<String> LOCK_TIMEOUTS = new ConcurrentLinkedQueue<>();

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static JdbcTemplate owner;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "removalrace");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  /** Holds a gated request just before its shift lock, so that the other request is decided first (review F1). */
  private static void gate() {
    String suffix = GATED_SUFFIX.get();
    CountDownLatch latch = GATE.get();
    if (suffix == null || latch == null || !(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes)) return;
    if (FIRST_ARRIVAL.equals(suffix)) {
      if (!FIRST_CLAIMED.compareAndSet(false, true)) return;
    } else if (!attributes.getRequest().getRequestURI().endsWith(suffix)) {
      return;
    }
    try {
      latch.await(ITERATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
    } catch (InterruptedException interrupted) {
      Thread.currentThread().interrupt();
    }
  }

  private static void rendezvous() {
    CyclicBarrier barrier = RENDEZVOUS.get();
    if (barrier == null) return;
    try {
      barrier.await(3, TimeUnit.SECONDS);
    } catch (Exception unmet) {
      // The other request did not arrive in time; go on alone.
    }
  }

  @TestConfiguration
  static class Bindings {
    @Bean
    @Primary
    ShiftLock bindableShiftLock(JdbcTemplate jdbc) {
      return new ShiftLock(jdbc) {
        @Override
        public void lock(java.util.Collection<UUID> shiftIds) {
          gate();
          LOCK_TIMEOUTS.add(jdbc.queryForObject("SELECT current_setting('lock_timeout')", String.class));
          if (SKIP_SHIFT_LOCK.get()) {
            rendezvous();
            return;
          }
          super.lock(shiftIds);
        }
      };
    }

    @Bean
    @Primary
    WorkforceLocks bindableEmployeeLock(WorkforceLockService real) {
      return employeeIds -> {
        if (SKIP_EMPLOYEE_LOCK.get()) {
          rendezvous();
          return;
        }
        real.lockEmployees(employeeIds);
      };
    }

    @Bean
    @Primary
    AssignmentStore bindableAssignmentStore(JdbcTemplate jdbc) {
      return new AssignmentStore(jdbc) {
        private final ThreadLocal<Optional<Stored>> beforeTheLocks = new ThreadLocal<>();

        @Override
        public Optional<Stored> findInShift(UUID shiftId, UUID assignmentId) {
          Optional<Stored> stored = super.findInShift(shiftId, assignmentId);
          if (SKIP_POST_LOCK_REREAD.get()) {
            beforeTheLocks.set(stored);
            rendezvous();
          }
          return stored;
        }

        @Override
        public Optional<Stored> findAfterLocks(UUID assignmentId) {
          if (SKIP_POST_LOCK_REREAD.get() && beforeTheLocks.get() != null) return beforeTheLocks.get();
          return super.findAfterLocks(assignmentId);
        }
      };
    }
  }

  @Value("${local.server.port}") int port;
  private Scene scene;
  private Api first;
  private Api second;

  @BeforeEach
  void connect() throws Exception {
    TestClock.reset();
    scene = new Scene(owner);
    first = Api.signedIn(port, "mara");
    second = Api.signedIn(port, "noah");
    LOCK_TIMEOUTS.clear();
  }

  @AfterEach
  void reset() {
    SKIP_SHIFT_LOCK.set(false);
    SKIP_EMPLOYEE_LOCK.set(false);
    SKIP_POST_LOCK_REREAD.set(false);
    GATED_SUFFIX.set(null);
    GATE.set(null);
    RENDEZVOUS.set(null);
    TestClock.reset();
  }

  // ---- harness ---------------------------------------------------------------------------------------------

  private record Answer(int status, JsonNode body, String raw) {
    String code() {
      return body.path("code").asString();
    }

    List<String> reasons() {
      return body.path("reasonCodes").valueStream().map(JsonNode::asString).toList();
    }
  }

  private List<Answer> release(List<Callable<HttpResponse<String>>> requests) throws Exception {
    ExecutorService pool = Executors.newFixedThreadPool(requests.size());
    try {
      CountDownLatch ready = new CountDownLatch(requests.size());
      CountDownLatch go = new CountDownLatch(1);
      List<Future<HttpResponse<String>>> futures = new ArrayList<>();
      for (Callable<HttpResponse<String>> request : requests) {
        futures.add(pool.submit(() -> {
          ready.countDown();
          go.await();
          return request.call();
        }));
      }
      assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
      go.countDown();
      List<Answer> answers = new ArrayList<>();
      for (Future<HttpResponse<String>> future : futures) {
        HttpResponse<String> response = future.get(ITERATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
        answers.add(new Answer(response.statusCode(), Api.JSON.readTree(response.body()), response.body()));
      }
      return answers;
    } finally {
      pool.shutdownNow();
    }
  }

  private Callable<HttpResponse<String>> removal(Api api, String shift, String assignmentId, long version,
                                                 String category) throws Exception {
    return api.prepared(removalPath(shift, assignmentId), body(Long.toString(version), category));
  }

  private Callable<HttpResponse<String>> confirmation(Api api, String shift, String employee, long version)
      throws Exception {
    return api.prepared("shifts/" + shift + "/assignments", confirmBody(Scene.id(), employee, Long.toString(version)));
  }

  private static void noTemporaryFailure(List<Answer> answers) {
    assertThat(answers).extracting(Answer::status).as("no 55P03 or 40P01 (503) and no 500 in a run")
        .doesNotContain(503, 500);
  }

  private static void record(String race, String mode, int failing) {
    System.out.printf("NFR1 race=%s mode=%s iterations=%d failingOutcome=%d image=%s%n", race, mode, ITERATIONS,
        failing, Databases.IMAGE);
  }

  // ---- SPEC-06-AC-18: the same request twice --------------------------------------------------------------------

  @Test
  @Order(11)
  @DisplayName("SPEC-06-AC-18, AC-33, NFR-1 two identical removals answer one 201 and one 200 with the same receipt")
  void ac18_identicalRemovalsGiveOneCreatedAndOneReplay() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String shift = scene.wednesday(2, 1);
      String row = scene.seed(shift, scene.fit("Anna Race"));
      List<Answer> answers = release(List.of(removal(first, shift, row, 1, "UNAVAILABLE"),
          removal(first, shift, row, 1, "UNAVAILABLE")));

      noTemporaryFailure(answers);
      assertThat(answers).extracting(Answer::status).as("iteration " + i).containsExactlyInAnyOrder(201, 200);
      assertThat(answers.get(0).body()).isEqualTo(answers.get(1).body());
      assertThat(scene.removedAssignments(shift)).isEqualTo(1);
      assertThat(scene.removalAudits(shift)).isEqualTo(1);
      assertThat(scene.version(shift)).isEqualTo(2);
    }
    record("identical-removal", "passing", 0);
    // The effective lock_timeout equals the configured 2 s before the first locking statement.
    assertThat(LOCK_TIMEOUTS).isNotEmpty().allMatch("2s"::equals);
  }

  // ---- SPEC-06-AC-25: two managers, one assignment ---------------------------------------------------------------

  @Test
  @Order(12)
  @DisplayName("SPEC-06-AC-25, AC-33, NFR-1 two managers removing the same assignment: one 201, one 404, one audit row")
  void ac25_twoManagersRemovingTheSameAssignmentGiveOneWinner() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String shift = scene.wednesday(2, 1);
      String row = scene.seed(shift, scene.fit("Anna Race"));
      List<Answer> answers = release(List.of(removal(first, shift, row, 1, "UNAVAILABLE"),
          removal(second, shift, row, 1, "OTHER")));

      noTemporaryFailure(answers);
      assertThat(answers).extracting(Answer::status).as("iteration " + i).containsExactlyInAnyOrder(201, 404);
      Answer loser = answers.stream().filter(answer -> answer.status() == 404).findFirst().orElseThrow();
      assertThat(loser.code()).isEqualTo("RESOURCE_NOT_FOUND");
      assertThat(scene.removedAssignments(shift)).isEqualTo(1);
      assertThat(scene.removalAudits(shift)).isEqualTo(1);
      assertThat(scene.version(shift)).isEqualTo(2);
    }
    record("two-managers", "passing", 0);
  }

  // ---- SPEC-06-AC-26: removal against confirmation, removal against removal ---------------------------------------

  private int twoRemovalsRace(boolean failingRun) throws Exception {
    int failing = 0;
    for (int i = 0; i < ITERATIONS; i++) {
      if (failingRun) RENDEZVOUS.set(new CyclicBarrier(2));
      String shift = scene.wednesday(2, 1);
      String annaRow = scene.seed(shift, scene.fit("Anna Race"));
      String benRow = scene.seed(shift, scene.fit("Ben Race"));
      List<Answer> answers = release(List.of(removal(first, shift, annaRow, 1, "UNAVAILABLE"),
          removal(second, shift, benRow, 1, "UNAVAILABLE")));
      if (failingRun) {
        if (answers.stream().allMatch(answer -> answer.status() == 201)) failing++;
        continue;
      }
      noTemporaryFailure(answers);
      assertThat(answers).extracting(Answer::status).as("iteration " + i).containsExactlyInAnyOrder(201, 409);
      Answer loser = answers.stream().filter(answer -> answer.status() == 409).findFirst().orElseThrow();
      assertThat(loser.code()).isEqualTo("SHIFT_VERSION_CONFLICT");
      assertThat(scene.removedAssignments(shift)).isEqualTo(1);
      assertThat(scene.activeAssignments(shift)).isEqualTo(1);
      assertThat(scene.removalAudits(shift)).isEqualTo(1);
      assertThat(scene.version(shift)).isEqualTo(2);
    }
    return failing;
  }

  @Test
  @Order(1)
  @DisplayName("SPEC-06-AC-33 failing run: without the shift lock both removals of one shift answer 201")
  void failingRunWithoutTheShiftLockLetsBothRemovalsSucceed() throws Exception {
    SKIP_SHIFT_LOCK.set(true);
    int failing = twoRemovalsRace(true);
    record("two-removals", "failing SKIP_SHIFT_LOCK", failing);
    assertThat(failing).as("both returned 201 in at least one iteration").isGreaterThanOrEqualTo(1);
  }

  @Test
  @Order(13)
  @DisplayName("SPEC-06-AC-26, AC-33, NFR-1 two removals on one shift with one expected version: one 201, one SHIFT_VERSION_CONFLICT")
  void ac26_twoRemovalsOnOneShiftGiveOneWinner() throws Exception {
    twoRemovalsRace(false);
    record("two-removals", "passing", 0);
  }

  private int removalAgainstConfirmationRace(boolean failingRun) throws Exception {
    int failing = 0;
    int removalWon = 0;
    for (int i = 0; i < ITERATIONS; i++) {
      if (failingRun) RENDEZVOUS.set(new CyclicBarrier(2));
      String shift = scene.wednesday(2, 1); // one open slot: the confirmation can legitimately win
      String anna = scene.fit("Anna Race");
      String ben = scene.fit("Ben Race");
      String annaRow = scene.seed(shift, anna);
      List<Answer> answers = release(List.of(removal(first, shift, annaRow, 1, "UNAVAILABLE"),
          confirmation(second, shift, ben, 1)));
      if (failingRun) {
        if (answers.stream().allMatch(answer -> answer.status() == 201)) failing++;
        continue;
      }
      noTemporaryFailure(answers);
      assertThat(answers).extracting(Answer::status).as("iteration " + i).containsExactlyInAnyOrder(201, 409);
      Answer loser = answers.stream().filter(answer -> answer.status() == 409).findFirst().orElseThrow();
      assertThat(loser.code()).isEqualTo("SHIFT_VERSION_CONFLICT");
      assertThat(scene.version(shift)).isEqualTo(2);
      assertThat(scene.audits(shift)).as("one audit row, the winner's").isEqualTo(1);
      if (answers.get(0).status() == 201) { // the removal won
        removalWon++;
        assertThat(scene.removedAssignments(shift)).isEqualTo(1);
        assertThat(scene.activeAssignments(shift)).as("exactly the active assignments of the winner").isZero();
      } else {
        assertThat(scene.removedAssignments(shift)).isZero();
        assertThat(scene.activeAssignments(shift)).isEqualTo(2);
      }
    }
    if (!failingRun) System.out.printf("NFR1 race=removal-vs-confirm removalWon=%d confirmWon=%d%n", removalWon,
        ITERATIONS - removalWon);
    return failing;
  }

  @Test
  @Order(2)
  @DisplayName("SPEC-06-AC-33 failing run: without the shift lock a removal and a confirmation with one version both answer 201")
  void failingRunWithoutTheShiftLockLetsARemovalAndAConfirmationBothSucceed() throws Exception {
    SKIP_SHIFT_LOCK.set(true);
    int failing = removalAgainstConfirmationRace(true);
    record("removal-vs-confirm", "failing SKIP_SHIFT_LOCK", failing);
    assertThat(failing).isGreaterThanOrEqualTo(1);
  }

  @Test
  @Order(14)
  @DisplayName("SPEC-06-AC-26, AC-33, NFR-1 a removal and a confirmation of another employee with one version: one wins, the other gets SHIFT_VERSION_CONFLICT")
  void ac26_aRemovalAndAConfirmationOfAnotherEmployeeGiveOneWinner() throws Exception {
    removalAgainstConfirmationRace(false);
    record("removal-vs-confirm", "passing", 0);
  }

  @Test
  @Order(15)
  @DisplayName("SPEC-06-AC-26, NFR-1 a confirmation into the slot a removal frees on a full shift never overfills it")
  void ac26_aConfirmationIntoAFreedSlotOfAFullShiftNeverOverfills() throws Exception {
    int versionConflict = 0;
    int full = 0;
    for (int i = 0; i < ITERATIONS; i++) {
      String shift = scene.wednesday(1, 1);
      String annaRow = scene.seed(shift, scene.fit("Anna Race"));
      String ben = scene.fit("Ben Race");
      List<Answer> answers = release(List.of(removal(first, shift, annaRow, 1, "UNAVAILABLE"),
          confirmation(second, shift, ben, 1)));

      noTemporaryFailure(answers);
      // The confirmation carries the version from before the removal, so it can never win: it meets the removal's
      // version bump (SHIFT_VERSION_CONFLICT) or, when it runs first on the still full shift, SHIFT_FULL.
      assertThat(answers.get(0).status()).as("iteration " + i).isEqualTo(201);
      assertThat(answers.get(1).status()).isEqualTo(409);
      assertThat(answers.get(1).code()).isIn("SHIFT_VERSION_CONFLICT", "SHIFT_FULL");
      if (answers.get(1).code().equals("SHIFT_FULL")) full++;
      else versionConflict++;
      assertThat(scene.activeAssignments(shift)).as("the freed slot stays free, nothing overfilled").isZero();
      assertThat(scene.version(shift)).isEqualTo(2);
      assertThat(scene.audits(shift)).isEqualTo(1);
    }
    System.out.printf("NFR1 race=freed-slot versionConflict=%d full=%d%n", versionConflict, full);
  }

  // ---- SPEC-06-AC-27: one employee, two overlapping shifts --------------------------------------------------------

  @Test
  @Order(16)
  @DisplayName("SPEC-06-AC-27, AC-33, NFR-1 removal of E from S1 against a confirmation of E for an overlapping S2: either order, never two active overlapping rows")
  void ac27_aRemovalAgainstAnOverlappingConfirmationOfTheSameEmployeeKeepsOneActiveRow() throws Exception {
    int removalFirst = 0;
    int confirmationFirst = 0;
    for (int i = 0; i < ITERATIONS; i++) {
      String employee = scene.fit("Race Nurse");
      String one = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
      String two = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
      String oneRow = scene.seed(one, employee);
      List<Answer> answers = release(List.of(removal(first, one, oneRow, 1, "MISTAKEN_ASSIGNMENT"),
          confirmation(second, two, employee, 1)));

      noTemporaryFailure(answers);
      assertThat(answers.get(0).status()).as("the removal always succeeds, iteration " + i).isEqualTo(201);
      int active = owner.queryForObject("SELECT count(*) FROM assignment WHERE employee_id = ?::uuid "
          + "AND removed_at IS NULL", Integer.class, employee);
      assertThat(active).as("never two active overlapping rows").isLessThanOrEqualTo(1);
      assertThat(scene.isRemoved(oneRow)).isTrue();
      if (answers.get(1).status() == 201) {
        removalFirst++;
        assertThat(active).isEqualTo(1);
        assertThat(scene.activeAssignments(two)).isEqualTo(1);
      } else {
        confirmationFirst++;
        assertThat(answers.get(1).status()).isEqualTo(409);
        assertThat(answers.get(1).code()).isEqualTo("CANDIDATE_INELIGIBLE");
        assertThat(answers.get(1).reasons()).contains("OVERLAP");
        assertThat(active).isZero();
        assertThat(scene.assignments(two)).isZero();
        assertThat(scene.version(two)).isEqualTo(1);
      }
      assertThat(scene.version(one)).isEqualTo(2);
    }
    System.out.printf("NFR1 race=removal-vs-overlapping-confirm removalFirst=%d confirmationFirst=%d%n", removalFirst,
        confirmationFirst);
    record("overlap", "passing", 0);
  }

  // ---- forced orders (review F1): the gated request is decided second --------------------------------------------

  private record Ordered(Answer gated, Answer other) {}

  /** The other request is answered before the gated one reaches its shift lock; its reads before the lock are older. */
  private Ordered ordered(String gatedSuffix, Callable<HttpResponse<String>> gated,
                          Callable<HttpResponse<String>> other) throws Exception {
    CountDownLatch gate = new CountDownLatch(1);
    GATE.set(gate);
    GATED_SUFFIX.set(gatedSuffix);
    ExecutorService pool = Executors.newFixedThreadPool(2);
    try {
      Future<HttpResponse<String>> gatedFuture = pool.submit(gated);
      Thread.sleep(300); // the gated request has done its reads and waits at its shift lock
      HttpResponse<String> otherResponse = pool.submit(other).get(ITERATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
      gate.countDown();
      HttpResponse<String> gatedResponse = gatedFuture.get(ITERATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
      return new Ordered(
          new Answer(gatedResponse.statusCode(), Api.JSON.readTree(gatedResponse.body()), gatedResponse.body()),
          new Answer(otherResponse.statusCode(), Api.JSON.readTree(otherResponse.body()), otherResponse.body()));
    } finally {
      gate.countDown();
      GATE.set(null);
      GATED_SUFFIX.set(null);
      FIRST_CLAIMED.set(false);
      pool.shutdownNow();
    }
  }

  @Test
  @Order(17)
  @DisplayName("SPEC-06-AC-26 forced order: the confirmation decides first on an open slot; the removal then meets the version bump")
  void ac26_onAnOpenSlotTheConfirmationFirstMakesTheRemovalConflict() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String shift = scene.wednesday(2, 1);
      String annaRow = scene.seed(shift, scene.fit("Anna Race"));
      String ben = scene.fit("Ben Race");
      Ordered result = ordered("/removal", removal(first, shift, annaRow, 1, "UNAVAILABLE"),
          confirmation(second, shift, ben, 1));
      assertThat(result.other().status()).as("confirmation, iteration " + i).isEqualTo(201);
      assertThat(result.gated().status()).as("removal").isEqualTo(409);
      assertThat(result.gated().code()).isEqualTo("SHIFT_VERSION_CONFLICT");
      assertThat(scene.removedAssignments(shift)).isZero();
      assertThat(scene.activeAssignments(shift)).isEqualTo(2);
      assertThat(scene.version(shift)).isEqualTo(2);
      assertThat(scene.audits(shift)).isEqualTo(1);
    }
  }

  @Test
  @Order(18)
  @DisplayName("SPEC-06-AC-26 forced order: the removal decides first on an open slot; the confirmation then meets the version bump")
  void ac26_onAnOpenSlotTheRemovalFirstMakesTheConfirmationConflict() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String shift = scene.wednesday(2, 1);
      String annaRow = scene.seed(shift, scene.fit("Anna Race"));
      String ben = scene.fit("Ben Race");
      Ordered result = ordered("/assignments", confirmation(second, shift, ben, 1),
          removal(first, shift, annaRow, 1, "UNAVAILABLE"));
      assertThat(result.other().status()).as("removal, iteration " + i).isEqualTo(201);
      assertThat(result.gated().status()).as("confirmation").isEqualTo(409);
      assertThat(result.gated().code()).isEqualTo("SHIFT_VERSION_CONFLICT");
      assertThat(scene.removedAssignments(shift)).isEqualTo(1);
      assertThat(scene.activeAssignments(shift)).isZero();
      assertThat(scene.version(shift)).isEqualTo(2);
      assertThat(scene.audits(shift)).isEqualTo(1);
    }
  }

  @Test
  @Order(19)
  @DisplayName("SPEC-06-AC-26 forced order: a confirmation that decides first on a full shift gets SHIFT_FULL; the removal still succeeds")
  void ac26_aConfirmationDecidedFirstOnAFullShiftGetsShiftFull() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String shift = scene.wednesday(1, 1);
      String annaRow = scene.seed(shift, scene.fit("Anna Race"));
      String ben = scene.fit("Ben Race");
      Ordered result = ordered("/removal", removal(first, shift, annaRow, 1, "UNAVAILABLE"),
          confirmation(second, shift, ben, 1));
      assertThat(result.other().status()).as("confirmation, iteration " + i).isEqualTo(409);
      assertThat(result.other().code()).isEqualTo("SHIFT_FULL");
      assertThat(result.gated().status()).as("removal, decided second on the unchanged version").isEqualTo(201);
      assertThat(scene.activeAssignments(shift)).isZero();
      assertThat(scene.version(shift)).isEqualTo(2);
      assertThat(scene.audits(shift)).isEqualTo(1);
    }
  }

  @Test
  @Order(20)
  @DisplayName("SPEC-06-AC-26 forced order: a removal decided first on a full shift makes the confirmation conflict, never overfilling")
  void ac26_aRemovalDecidedFirstOnAFullShiftMakesTheConfirmationConflict() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String shift = scene.wednesday(1, 1);
      String annaRow = scene.seed(shift, scene.fit("Anna Race"));
      String ben = scene.fit("Ben Race");
      Ordered result = ordered("/assignments", confirmation(second, shift, ben, 1),
          removal(first, shift, annaRow, 1, "UNAVAILABLE"));
      assertThat(result.other().status()).as("removal, iteration " + i).isEqualTo(201);
      assertThat(result.gated().status()).isEqualTo(409);
      assertThat(result.gated().code()).isEqualTo("SHIFT_VERSION_CONFLICT");
      assertThat(scene.activeAssignments(shift)).as("the freed slot stays free").isZero();
      assertThat(scene.version(shift)).isEqualTo(2);
    }
  }

  @Test
  @Order(21)
  @DisplayName("SPEC-06-AC-27 forced order: the confirmation of E into an overlapping S2 decides first while E is still on S1: CANDIDATE_INELIGIBLE with OVERLAP")
  void ac27_aConfirmationDecidedFirstSeesTheStillActiveOverlap() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String employee = scene.fit("Race Nurse");
      String one = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
      String two = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
      String oneRow = scene.seed(one, employee);
      Ordered result = ordered("/removal", removal(first, one, oneRow, 1, "MISTAKEN_ASSIGNMENT"),
          confirmation(second, two, employee, 1));
      assertThat(result.other().status()).as("confirmation, iteration " + i).isEqualTo(409);
      assertThat(result.other().code()).isEqualTo("CANDIDATE_INELIGIBLE");
      assertThat(result.other().reasons()).contains("OVERLAP");
      assertThat(result.gated().status()).as("removal").isEqualTo(201);
      assertThat(scene.assignments(two)).isZero();
      assertThat(scene.isRemoved(oneRow)).isTrue();
    }
  }

  @Test
  @Order(22)
  @DisplayName("SPEC-06-AC-27 forced order: the removal of E from S1 decides first; the confirmation of E into S2 then succeeds with one active row")
  void ac27_aRemovalDecidedFirstFreesTheEmployeeForTheOverlappingShift() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String employee = scene.fit("Race Nurse");
      String one = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
      String two = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
      String oneRow = scene.seed(one, employee);
      Ordered result = ordered("/assignments", confirmation(second, two, employee, 1),
          removal(first, one, oneRow, 1, "MISTAKEN_ASSIGNMENT"));
      assertThat(result.other().status()).as("removal, iteration " + i).isEqualTo(201);
      assertThat(result.gated().status()).as("confirmation").isEqualTo(201);
      assertThat(scene.activeAssignments(two)).isEqualTo(1);
      int active = owner.queryForObject("SELECT count(*) FROM assignment WHERE employee_id = ?::uuid "
          + "AND removed_at IS NULL", Integer.class, employee);
      assertThat(active).isEqualTo(1);
    }
  }

  @Test
  @Order(23)
  @DisplayName("SPEC-06-AC-26, NFR-1 a removal that meets a held shift lock waits within the lock wait and then succeeds, without a 503")
  void ac26_aRemovalWaitsBehindAHeldShiftLockAndThenSucceeds() throws Exception {
    String shift = scene.wednesday(2, 1);
    String annaRow = scene.seed(shift, scene.fit("Anna Race"));
    try (java.sql.Connection holder = owner.getDataSource().getConnection()) {
      holder.setAutoCommit(false);
      try (java.sql.PreparedStatement lock = holder.prepareStatement(
          "SELECT id FROM shift WHERE id = ?::uuid FOR NO KEY UPDATE")) {
        lock.setString(1, shift);
        lock.executeQuery().close();
      }
      ExecutorService pool = Executors.newSingleThreadExecutor();
      try {
        Future<HttpResponse<String>> waiting = pool.submit(removal(first, shift, annaRow, 1, "UNAVAILABLE"));
        Thread.sleep(700);
        assertThat(waiting.isDone()).as("the removal waits for the lock").isFalse();
        holder.commit();
        HttpResponse<String> response = waiting.get(ITERATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
        assertThat(response.statusCode()).isEqualTo(201);
        assertThat(scene.removedAssignments(shift)).isEqualTo(1);
      } finally {
        pool.shutdownNow();
      }
    }
  }

  // ---- re-read after the locks (SPEC-06-AC-25) and the employee lock (AC-27) -------------------------------------

  @Test
  @Order(3)
  @DisplayName("SPEC-06-AC-25 failing run: without the read after the locks two managers removing one assignment do not end in 201 and 404")
  void failingRunWithoutTheReReadAfterTheLocksBreaksTheOneWinnerRule() throws Exception {
    SKIP_POST_LOCK_REREAD.set(true);
    int failing = 0;
    java.util.Set<List<Integer>> outcomes = new java.util.TreeSet<>((a, b) -> a.toString().compareTo(b.toString()));
    for (int i = 0; i < ITERATIONS; i++) {
      RENDEZVOUS.set(new CyclicBarrier(2));
      String shift = scene.wednesday(2, 1);
      String row = scene.seed(shift, scene.fit("Anna Race"));
      List<Answer> answers = release(List.of(removal(first, shift, row, 1, "UNAVAILABLE"),
          removal(second, shift, row, 1, "OTHER")));
      List<Integer> statuses = answers.stream().map(Answer::status).sorted().toList();
      outcomes.add(statuses);
      if (!statuses.equals(List.of(201, 404))) failing++;
    }
    System.out.printf("NFR1 race=two-managers mode=SKIP_POST_LOCK_REREAD statusSets=%s%n", outcomes);
    record("two-managers", "failing SKIP_POST_LOCK_REREAD", failing);
    assertThat(failing).as("the second removal worked on a stale read in at least one iteration").isGreaterThanOrEqualTo(1);
  }

  @Test
  @Order(25)
  @DisplayName("SPEC-06-AC-25 forced order (review F15): the second removal read the row before the first committed and still answers 404")
  void ac25_theSecondRemovalOfTheSameAssignmentMeetsTheCommittedRemoval() throws Exception {
    for (int i = 0; i < ITERATIONS; i++) {
      String shift = scene.wednesday(2, 1);
      String row = scene.seed(shift, scene.fit("Anna Race"));
      // The gated request has done its reads (the assignment is still active) and waits at its shift lock; the other
      // one commits first. Only the read after the locks can turn the gated one into a 404.
      Ordered result = ordered(FIRST_ARRIVAL, removal(first, shift, row, 1, "OTHER"),
          removal(second, shift, row, 1, "UNAVAILABLE"));
      assertThat(result.other().status()).as("first committed, iteration " + i).isEqualTo(201);
      assertThat(result.gated().status()).as("second, decided after the commit").isEqualTo(404);
      assertThat(result.gated().code()).isEqualTo("RESOURCE_NOT_FOUND");
      assertThat(scene.removedAssignments(shift)).isEqualTo(1);
      assertThat(scene.removalAudits(shift)).isEqualTo(1);
      assertThat(scene.version(shift)).isEqualTo(2);
    }
  }

  @Test
  @Order(24)
  @DisplayName("SPEC-06-AC-27 limit: with the employee lock skipped the exclusion constraint still keeps one active row; no failing run exists for that lock")
  void ac27_theEmployeeLockIsNotWhatKeepsOneActiveRow() throws Exception {
    SKIP_EMPLOYEE_LOCK.set(true);
    int removalFirst = 0;
    for (int i = 0; i < ITERATIONS; i++) {
      RENDEZVOUS.set(new CyclicBarrier(2));
      String employee = scene.fit("Race Nurse");
      String one = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
      String two = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
      String oneRow = scene.seed(one, employee);
      List<Answer> answers = release(List.of(removal(first, one, oneRow, 1, "MISTAKEN_ASSIGNMENT"),
          confirmation(second, two, employee, 1)));
      noTemporaryFailure(answers);
      int active = owner.queryForObject("SELECT count(*) FROM assignment WHERE employee_id = ?::uuid "
          + "AND removed_at IS NULL", Integer.class, employee);
      assertThat(active).as("never two active overlapping rows, iteration " + i).isLessThanOrEqualTo(1);
      if (answers.get(1).status() == 201) removalFirst++;
    }
    System.out.printf("NFR1 race=overlap mode=SKIP_EMPLOYEE_LOCK removalFirst=%d confirmationFirst=%d%n", removalFirst,
        ITERATIONS - removalFirst);
  }
}
