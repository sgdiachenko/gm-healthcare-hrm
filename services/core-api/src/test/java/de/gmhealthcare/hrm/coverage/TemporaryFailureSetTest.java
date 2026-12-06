package de.gmhealthcare.hrm.coverage;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static org.assertj.core.api.Assertions.assertThat;

import com.zaxxer.hikari.HikariDataSource;
import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.BeneathPoolFaults;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.SqlProbe;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import org.apache.commons.logging.Log;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.containers.PostgreSQLContainer;

/**
 * The temporary-failure test set of SPEC-01 at the read probe points of AC-390: before and in the week shift read, and
 * before and in the caller-snapshot read, for a GET and for a POST with a valid CSRF token. The connection-acquisition
 * timeout is real (the pool is emptied). The SQLSTATEs are thrown beneath the pool, which therefore discards the
 * connection for class 08 and 57P01-57P03, so the boundary sees the failed rollback of a real connection loss.
 */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"spring.datasource.hikari.maximum-pool-size=2", "spring.datasource.hikari.connection-timeout=1000"})
@Import(SqlProbe.Config.class)
@ExtendWith(OutputCaptureExtension.class)
class TemporaryFailureSetTest {
  private static final List<String> STATES = List.of("08000", "08001", "08003", "08004", "08006", "08007", "08P01",
      "57P01", "57P02", "57P03", "53300");

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "temporary");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    ReadFixture.insert(Databases.owner(postgres, url));
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
    properties.add("spring.datasource.url", () -> BeneathPoolFaults.url(url));
    properties.add("spring.datasource.driver-class-name", BeneathPoolFaults.class::getName);
  }

  @Value("${local.server.port}") int port;
  @Autowired DataSource dataSource;
  @Autowired PlatformTransactionManager transactions;
  private final List<Connection> borrowed = new ArrayList<>();

  @AfterEach
  void release() throws SQLException {
    SqlProbe.reset();
    BeneathPoolFaults.disarm();
    for (Connection connection : borrowed) connection.close();
    borrowed.clear();
  }

  private record Request(String method, String path) {}

  private static final Request SHIFTS = new Request("GET", "departments/" + ICU + "/shifts?weekStart=2026-11-30");
  private static final Request POST =
      new Request("POST", "shifts/88888888-8888-4888-8888-888888888888/assignments");

  private static HttpResponse<String> send(Api api, Request request) throws Exception {
    return request.method().equals("GET") ? api.get(request.path()) : api.post(request.path());
  }

  @Test
  void anEmptiedPoolBeforeTheCallerSnapshotOrTheReadAnswers503() throws Exception {
    Api api = Api.signedIn(port, "mara");
    // The first acquisition of a request is the caller snapshot, the second the read.
    for (var probe : List.of(new Object[] {SHIFTS, 1}, new Object[] {SHIFTS, 2}, new Object[] {POST, 1})) {
      AtomicInteger acquired = new AtomicInteger();
      AtomicBoolean emptied = new AtomicBoolean();
      SqlProbe.beforeConnection(sql -> {
        if (acquired.incrementAndGet() == (int) probe[1] && emptied.compareAndSet(false, true)) empty();
      });
      assertTemporary(send(api, (Request) probe[0]));
      assertThat(emptied).isTrue();
      release();
    }
  }

  @Test
  void everyTemporaryStateInTheCallerSnapshotOrTheReadAnswers503(CapturedOutput output) throws Exception {
    Api api = Api.signedIn(port, "mara");
    for (String state : STATES) {
      for (var probe : List.of(new Object[] {SHIFTS, "FROM app_user"}, new Object[] {SHIFTS, "FROM shift"},
          new Object[] {POST, "FROM app_user"})) {
        BeneathPoolFaults.arm((String) probe[1], state);
        assertTemporary(send(api, (Request) probe[0]));
        assertThat(BeneathPoolFaults.armed()).as(state + " " + probe[1] + " was not reached").isFalse();
      }
    }
    assertThat(output.getAll()).doesNotContain("sensitive-marker");
  }

  /** The stock manager's logger is off in `application.yaml`; ours must be that logger (SPEC-01-AC-457, AC-397). */
  @Test
  void theTransactionManagerLogsNothingThatCarriesAnExceptionMessage() {
    Log log = (Log) ReflectionTestUtils.getField(transactions, "logger");
    assertThat(log.isErrorEnabled()).isFalse();
  }

  private void empty() throws SQLException {
    HikariDataSource pool = (HikariDataSource) ((DelegatingDataSource) dataSource).getTargetDataSource();
    while (borrowed.size() < pool.getMaximumPoolSize()) borrowed.add(pool.getConnection());
  }

  private static void assertTemporary(HttpResponse<String> response) {
    assertThat(response.statusCode()).as(response.body()).isEqualTo(503);
    assertThat(response.body()).contains("SERVICE_TEMPORARILY_UNAVAILABLE").doesNotContain("sensitive-marker", "instance");
    assertThat(response.headers().firstValue("Retry-After")).isEmpty();
  }
}
