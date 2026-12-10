package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.scheduling.persistence.AssignmentStore;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftLock;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftQueries;
import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.shared.PermittedDepartments;
import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.workforce.api.WorkforceLocks;
import de.gmhealthcare.hrm.workforce.application.WorkforceLockService;
import java.net.http.HttpResponse;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.ConcurrentLinkedQueue;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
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
 * The concurrency runs of manual confirmation through HTTP on PostgreSQL (SPEC-05-AC-10 to AC-12, AC-15, NFR-1;
 * SPEC-01-AC-130, 132, 134, 135, 178, 286, 313, 374). Each race runs 20 iterations on fresh data; the requests are
 * released together at a barrier, state is read in a fresh transaction, the lock wait is 2 s and an iteration that
 * outlives 15 s fails (ADR-0002 section 11). No passing run may end in 55P03 or 40P01 (SPEC-01-AC-378), which would
 * answer 503.
 *
 * <p>Failing runs (ADR-0002 section 12, owner decision D12): each race first runs with the port that carries its
 * protecting mechanism replaced by a Spring test binding below, and must record its failing outcome in at least one
 * iteration; only then do the passing runs count. Where a barrier does not force the interleaving, the replacement port
 * waits for the other request at a rendezvous. {@code src/main} holds no switch.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@Import(ConfirmationConcurrencyTest.Bindings.class)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ConfirmationConcurrencyTest {
  private static final int ITERATIONS = 20;
  private static final long ITERATION_TIMEOUT_SECONDS = 15;

  /** SKIP_SHIFT_LOCK: the shift lock port does nothing (after waiting for the other request). */
  private static final AtomicBoolean SKIP_SHIFT_LOCK = new AtomicBoolean();
  /** SKIP_EMPLOYEE_LOCK: the employee lock port does nothing (after waiting for the other request). */
  private static final AtomicBoolean SKIP_EMPLOYEE_LOCK = new AtomicBoolean();
  /** SKIP_POST_LOCK_REREAD: the replay lookup after the locks finds nothing; both requests first meet after the first. */
  private static final AtomicBoolean SKIP_POST_LOCK_REREAD = new AtomicBoolean();
  private static final AtomicReference<CyclicBarrier> RENDEZVOUS = new AtomicReference<>();
  private static final AtomicReference<Pause> PAUSE = new AtomicReference<>();
  /** PRE_LOCK_ENTITY_LOAD: version and occupancy are those read with the scoped lookup, before the locks. */
  private static final AtomicBoolean PRE_LOCK_ENTITY_LOAD = new AtomicBoolean();
  /** Both requests pass the re-read after their locks before either inserts (they share no lock). */
  private static final AtomicBoolean MEET_AFTER_REREAD = new AtomicBoolean();
  private static final ConcurrentLinkedQueue<String> LOCK_TIMEOUTS = new ConcurrentLinkedQueue<>();

  record Pause(CountDownLatch reached, CountDownLatch release) {}

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static JdbcTemplate owner;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "confirmrace");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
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
        @Override
        public Optional<Stored> find(UUID assignmentId) {
          Optional<Stored> stored = super.find(assignmentId);
          if (SKIP_POST_LOCK_REREAD.get()) rendezvous();
          return stored;
        }

        @Override
        public Optional<Stored> findAfterLocks(UUID assignmentId) {
          if (SKIP_POST_LOCK_REREAD.get()) return Optional.empty();
          Optional<Stored> stored = super.findAfterLocks(assignmentId);
          if (MEET_AFTER_REREAD.get()) rendezvous();
          return stored;
        }
      };
    }

    @Bean
    @Primary
    ShiftQueries pausableShiftQueries(JdbcTemplate jdbc) {
      return new ShiftQueries(jdbc) {
        private final ThreadLocal<Occupancy> loaded = new ThreadLocal<>();

        @Override
        public Optional<Occupancy> occupancy(UUID shiftId) {
          Occupancy early = loaded.get();
          loaded.remove();
          return early != null ? Optional.of(early) : super.occupancy(shiftId);
        }

        @Override
        public Optional<ShiftRow> find(PermittedDepartments scope, UUID shiftId) {
          Optional<ShiftRow> row = super.find(scope, shiftId);
          if (PRE_LOCK_ENTITY_LOAD.get()) loaded.set(super.occupancy(shiftId).orElse(null));
          Pause pause = PAUSE.getAndSet(null);
          if (pause != null) {
            pause.reached().countDown();
            try {
              pause.release().await(20, TimeUnit.SECONDS);
            } catch (InterruptedException interrupted) {
              Thread.currentThread().interrupt();
            }
          }
          return row;
        }
      };
    }
  }

  @Value("${local.server.port}") int port;
  @Autowired JdbcTemplate application;
  private Scene scene;
  private Api first;
  private Api second;

  @BeforeEach
  void connect() throws Exception {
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
    RENDEZVOUS.set(null);
    PAUSE.set(null);
    PRE_LOCK_ENTITY_LOAD.set(false);
    MEET_AFTER_REREAD.set(false);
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

  private static String command(String assignmentId, String employeeId, long version) {
    return "{\"assignmentId\":\"" + assignmentId + "\",\"employeeId\":\"" + employeeId
        + "\",\"expectedShiftVersion\":\"" + version + "\"}";
  }

  private Callable<HttpResponse<String>> request(Api api, String shift, String body) throws Exception {
    return api.prepared("shifts/" + shift + "/assignments", body);
  }

  private static void noTemporaryFailure(List<Answer> answers) {
    assertThat(answers).extracting(Answer::status).as("no 55P03 or 40P01 (503) in a run").doesNotContain(503, 500);
  }

  private static void record(String race, String mode, int failing) {
    System.out.printf("NFR1 race=%s mode=%s iterations=%d failingOutcome=%d image=%s%n", race, mode, ITERATIONS,
        failing, Databases.IMAGE);
  }

  // ---- last slot and open slots: version before capacity (SPEC-01-AC-130, AC-132, SPEC-05-AC-10) -------------

  /** Returns the iterations in which both requests answered 201 (the failing outcome). */
  private int differentEmployeesRace(int headcount, boolean failingRun) throws Exception {
    int failing = 0;
    for (int i = 0; i < ITERATIONS; i++) {
      if (failingRun) RENDEZVOUS.set(new CyclicBarrier(2));
      String shift = scene.wednesday(headcount, 1);
      String anna = scene.fit("Anna Race");
      String ben = scene.fit("Ben Race");
      List<Answer> answers = release(List.of(
          request(first, shift, command(Scene.id(), anna, 1)), request(second, shift, command(Scene.id(), ben, 1))));
      if (failingRun) {
        if (answers.stream().allMatch(answer -> answer.status() == 201)) failing++;
        continue;
      }
      noTemporaryFailure(answers);
      assertThat(answers).extracting(Answer::status).as("iteration " + i).containsExactlyInAnyOrder(201, 409);
      Answer loser = answers.stream().filter(answer -> answer.status() == 409).findFirst().orElseThrow();
      assertThat(loser.code()).isEqualTo("SHIFT_VERSION_CONFLICT");
      assertThat(scene.assignments(shift)).isEqualTo(1);
      assertThat(scene.audits(shift)).isEqualTo(1);
      assertThat(scene.version(shift)).isEqualTo(2);
    }
    return failing;
  }

  @Test
  @Order(1)
  void failingRunWithoutTheShiftLockLetsBothClaimTheLastSlot() throws Exception {
    SKIP_SHIFT_LOCK.set(true);
    int failing = differentEmployeesRace(1, true);
    record("last-slot", "failing SKIP_SHIFT_LOCK", failing);
    assertThat(failing).as("both returned 201 in at least one iteration").isGreaterThanOrEqualTo(1);
  }

  @Test
  @Order(2)
  void failingRunWithoutTheShiftLockLetsBothConfirmOnOpenSlots() throws Exception {
    SKIP_SHIFT_LOCK.set(true);
    int failing = differentEmployeesRace(3, true);
    record("open-slots", "failing SKIP_SHIFT_LOCK", failing);
    assertThat(failing).isGreaterThanOrEqualTo(1);
  }

  // ---- one employee, two shifts (SPEC-01-AC-134, AC-135, SPEC-05-AC-11) ------------------------------------

  private enum Clash { REST_VIOLATION, WORKLOAD_LIMIT, OVERLAP }

  private int sameEmployeeRace(Clash clash, boolean failingRun) throws Exception {
    int failing = 0;
    for (int i = 0; i < ITERATIONS; i++) {
      if (failingRun) RENDEZVOUS.set(new CyclicBarrier(2));
      String employee = scene.fit("Race Nurse");
      String one;
      String two;
      switch (clash) {
        case REST_VIOLATION -> {
          one = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
          two = scene.shift("2026-12-09T18:00", "2026-12-09T23:00", 1, 1); // 4 h rest, below the 11 h minimum
        }
        case OVERLAP -> {
          one = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
          two = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
        }
        default -> {
          for (String day : List.of("07", "08", "09", "10")) { // 4 x 480 = 1920 of the 2400-minute limit
            scene.assign(scene.shift("2026-12-" + day + "T06:00", "2026-12-" + day + "T14:00", 1, 1), employee);
          }
          one = scene.shift("2026-12-11T06:00", "2026-12-11T14:00", 1, 1);
          two = scene.shift("2026-12-12T06:00", "2026-12-12T14:00", 1, 1);
        }
      }
      List<Answer> answers = release(List.of(
          request(first, one, command(Scene.id(), employee, 1)), request(second, two, command(Scene.id(), employee, 1))));
      int created = scene.assignments(one) + scene.assignments(two);
      if (failingRun) {
        if (answers.stream().allMatch(answer -> answer.status() == 201) && created == 2) failing++;
        continue;
      }
      noTemporaryFailure(answers);
      assertThat(answers).extracting(Answer::status).as("iteration " + i).containsExactlyInAnyOrder(201, 409);
      Answer loser = answers.stream().filter(answer -> answer.status() == 409).findFirst().orElseThrow();
      assertThat(loser.code()).isEqualTo("CANDIDATE_INELIGIBLE");
      assertThat(loser.reasons()).contains(clash.name());
      assertThat(created).isEqualTo(1);
      assertThat(scene.audits(one) + scene.audits(two)).isEqualTo(1);
      // The rejected request left no assignment, no audit row and no version change on its shift.
      String lostShift = scene.assignments(one) == 1 ? two : one;
      assertThat(scene.assignments(lostShift)).isZero();
      assertThat(scene.version(lostShift)).isEqualTo(1);
    }
    return failing;
  }

  @Test
  @Order(3)
  void failingRunWithoutTheEmployeeLockPersistsTheRestViolation() throws Exception {
    SKIP_EMPLOYEE_LOCK.set(true);
    int failing = sameEmployeeRace(Clash.REST_VIOLATION, true);
    record("rest-violation", "failing SKIP_EMPLOYEE_LOCK", failing);
    assertThat(failing).isGreaterThanOrEqualTo(1);
  }

  @Test
  @Order(4)
  void failingRunWithoutTheEmployeeLockPersistsTheWorkloadViolation() throws Exception {
    SKIP_EMPLOYEE_LOCK.set(true);
    int failing = sameEmployeeRace(Clash.WORKLOAD_LIMIT, true);
    record("workload-limit", "failing SKIP_EMPLOYEE_LOCK", failing);
    assertThat(failing).isGreaterThanOrEqualTo(1);
  }

  // ---- identical commands (SPEC-01-AC-178, AC-179, SPEC-05-AC-15) -----------------------------------------

  private int identicalRace(boolean failingRun) throws Exception {
    int failing = 0;
    for (int i = 0; i < ITERATIONS; i++) {
      if (failingRun) RENDEZVOUS.set(new CyclicBarrier(2));
      String shift = scene.wednesday(2, 1);
      String anna = scene.fit("Anna Race");
      String body = command(Scene.id(), anna, 1);
      List<Answer> answers = release(List.of(request(first, shift, body), request(first, shift, body)));
      if (failingRun) {
        if (answers.stream().anyMatch(answer -> answer.status() == 409 && "SHIFT_VERSION_CONFLICT".equals(answer.code()))) {
          failing++;
        }
        continue;
      }
      noTemporaryFailure(answers);
      assertThat(answers).extracting(Answer::status).as("iteration " + i).containsExactlyInAnyOrder(201, 200);
      assertThat(answers.get(0).body()).isEqualTo(answers.get(1).body());
      assertThat(scene.assignments(shift)).isEqualTo(1);
      assertThat(scene.audits(shift)).isEqualTo(1);
      assertThat(scene.version(shift)).isEqualTo(2);
    }
    return failing;
  }

  @Test
  @Order(5)
  void failingRunWithoutThePostLockReReadAnswersTheLoserWithAVersionConflict() throws Exception {
    SKIP_POST_LOCK_REREAD.set(true);
    int failing = identicalRace(true);
    record("identical", "failing SKIP_POST_LOCK_REREAD", failing);
    assertThat(failing).as("the loser answered SHIFT_VERSION_CONFLICT instead of 200").isGreaterThanOrEqualTo(1);
  }

  // ---- the passing runs (these count only after the failing runs above recorded their outcome) -----------------

  /** First of all runs, the failing ones included (SPEC-01-AC-313). */
  @Test
  @Order(0)
  void deadlockTimeoutIsBelowTheLockWaitOnAPooledConnection() {
    String deadlock = application.queryForObject("SELECT current_setting('deadlock_timeout')", String.class);
    long deadlockMillis = application.queryForObject("SELECT extract(epoch FROM current_setting('deadlock_timeout')"
        + "::interval) * 1000", Long.class);
    assertThat(deadlockMillis).as("deadlock_timeout " + deadlock).isLessThan(2000);
  }

  @Test
  @Order(11)
  void lastSlotRaceLeavesExactlyOneWinner() throws Exception {
    differentEmployeesRace(1, false);
    record("last-slot", "passing", 0);
    // The effective lock_timeout equals the configured 2 s before the first locking statement (SPEC-01-AC-374).
    assertThat(LOCK_TIMEOUTS).isNotEmpty().allMatch("2s"::equals);
  }

  @Test
  @Order(12)
  void openSlotsRaceStillGivesTheLoserAVersionConflict() throws Exception {
    differentEmployeesRace(3, false);
    record("open-slots", "passing", 0);
  }

  @Test
  @Order(13)
  void restViolationRaceLeavesExactlyOneWinner() throws Exception {
    sameEmployeeRace(Clash.REST_VIOLATION, false);
    record("rest-violation", "passing", 0);
  }

  @Test
  @Order(14)
  void workloadLimitRaceLeavesExactlyOneWinner() throws Exception {
    sameEmployeeRace(Clash.WORKLOAD_LIMIT, false);
    record("workload-limit", "passing", 0);
  }

  @Test
  @Order(15)
  void overlapRaceLeavesExactlyOneWinner() throws Exception {
    sameEmployeeRace(Clash.OVERLAP, false);
    record("overlap", "passing", 0);
  }

  @Test
  @Order(16)
  void identicalCommandsGiveOneCreatedAndOneReplayWithTheSameReceipt() throws Exception {
    identicalRace(false);
    record("identical", "passing", 0);
  }

  // ---- a paused confirmation meets the commit of another (SPEC-01-AC-286) ----------------------------------

  private record Paused(String shift, HttpResponse<String> response) {}

  /** One confirmation pauses after its scoped lookup, another commits on the same shift, then the first goes on. */
  private Paused pausedWhileAnotherCommits() throws Exception {
    String shift = scene.wednesday(3, 1);
    String anna = scene.fit("Anna Race");
    String ben = scene.fit("Ben Race");
    Pause pause = new Pause(new CountDownLatch(1), new CountDownLatch(1));
    PAUSE.set(pause);
    ExecutorService pool = Executors.newSingleThreadExecutor();
    try {
      Callable<HttpResponse<String>> paused = request(first, shift, command(Scene.id(), anna, 1));
      Future<HttpResponse<String>> pausedAnswer = pool.submit(paused);
      assertThat(pause.reached().await(10, TimeUnit.SECONDS)).isTrue();

      HttpResponse<String> other = request(second, shift, command(Scene.id(), ben, 1)).call();
      assertThat(other.statusCode()).as(other.body()).isEqualTo(201);
      pause.release().countDown();
      return new Paused(shift, pausedAnswer.get(ITERATION_TIMEOUT_SECONDS, TimeUnit.SECONDS));
    } finally {
      pause.release().countDown();
      pool.shutdownNow();
    }
  }

  @Test
  @Order(6)
  void failingRunWithDataLoadedBeforeTheLockMissesTheOtherCommit() throws Exception {
    PRE_LOCK_ENTITY_LOAD.set(true);
    Paused resumed = pausedWhileAnotherCommits();
    assertThat(resumed.response().statusCode()).as("the stale version passes: " + resumed.response().body())
        .isEqualTo(201);
  }

  @Test
  @Order(17)
  void aConfirmationPausedAfterItsScopedLookupAnswersAVersionConflictAfterTheOtherCommits() throws Exception {
    Paused resumed = pausedWhileAnotherCommits();
    assertThat(resumed.response().statusCode()).as(resumed.response().body()).isEqualTo(409);
    assertThat(Api.JSON.readTree(resumed.response().body()).path("code").asString())
        .isEqualTo("SHIFT_VERSION_CONFLICT");
    assertThat(scene.assignments(resumed.shift())).isEqualTo(1);
    assertThat(scene.version(resumed.shift())).isEqualTo(2);
  }

  // ---- one ID sent at once for two shifts: the primary key decides (ADR-0002 section 6, 23505) ----------------

  @Test
  @Order(18)
  void oneIdentityForTwoShiftsAtOnceGivesOneAssignmentAndOneReusedConflict() throws Exception {
    MEET_AFTER_REREAD.set(true);
    for (int i = 0; i < ITERATIONS; i++) {
      RENDEZVOUS.set(new CyclicBarrier(2));
      String one = scene.wednesday(1, 1);
      String two = scene.wednesday(1, 1);
      String anna = scene.fit("Anna Race");
      String ben = scene.fit("Ben Race");
      String assignmentId = Scene.id();
      List<Answer> answers = release(List.of(
          request(first, one, command(assignmentId, anna, 1)), request(second, two, command(assignmentId, ben, 1))));

      noTemporaryFailure(answers);
      assertThat(answers).extracting(Answer::status).as("iteration " + i).containsExactlyInAnyOrder(201, 409);
      Answer loser = answers.stream().filter(answer -> answer.status() == 409).findFirst().orElseThrow();
      assertThat(loser.code()).isEqualTo("ASSIGNMENT_ID_REUSED");
      assertThat(scene.assignmentsWithId(assignmentId)).isEqualTo(1);
      assertThat(scene.audits(one) + scene.audits(two)).isEqualTo(1);
      assertThat(scene.version(one) + scene.version(two)).as("only the winner's shift moved").isEqualTo(3);
    }
  }

  @SuppressWarnings("unused")
  private static Class<?> unused() {
    return CallerSnapshot.class;
  }

  @SuppressWarnings("unused")
  private static String icu() {
    return ICU;
  }
}
