package de.gmhealthcare.hrm.persistence;

import static org.junit.jupiter.api.Assertions.*;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import de.gmhealthcare.hrm.shared.persistence.LockWaitProperties;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
class LockWaitIntegrationTest {
  @Container
  static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:19.0-alpine3.23")
      .withDatabaseName("hrm_lock_probe")
      .withUsername("hrm_owner")
      .withPassword("synthetic-owner-local-only");
  private static HikariDataSource runtimePool;

  @BeforeAll
  static void migrate() throws SQLException {
    try (var owner = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
         var sql = owner.createStatement()) {
      sql.execute("CREATE ROLE hrm_runtime LOGIN PASSWORD 'synthetic-local-only'");
    }
    Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
        .locations("classpath:db/migration", "classpath:db/seed").load().migrate();
    var config = new HikariConfig();
    config.setJdbcUrl(postgres.getJdbcUrl());
    config.setUsername("hrm_runtime");
    config.setPassword("synthetic-local-only");
    config.setMaximumPoolSize(4);
    config.addDataSourceProperty("logServerErrorDetail", "false");
    runtimePool = new HikariDataSource(config);
  }

  @AfterAll
  static void closePool() {
    if (runtimePool != null) runtimePool.close();
  }

  private static Connection runtime() throws SQLException {
    return runtimePool.getConnection();
  }

  private static List<UUID> employees() throws SQLException {
    var ids = new ArrayList<UUID>();
    try (var connection = runtime(); var sql = connection.createStatement();
         var rows = sql.executeQuery("SELECT id FROM employee ORDER BY id LIMIT 2")) {
      while (rows.next()) ids.add(rows.getObject(1, UUID.class));
    }
    assertEquals(2, ids.size());
    return ids;
  }

  private static void beginBounded(Connection connection) throws SQLException {
    connection.setAutoCommit(false);
    new LockWaitProperties(Duration.ofSeconds(2))
        .apply(new JdbcTemplate(new SingleConnectionDataSource(connection, true)));
    try (var sql = connection.createStatement(); var row = sql.executeQuery("""
        SELECT current_setting('lock_timeout')::interval = interval '2 seconds',
               current_setting('deadlock_timeout')::interval < current_setting('lock_timeout')::interval
        """)) {
      assertTrue(row.next());
      assertTrue(row.getBoolean(1), "approved lock wait is active on the runtime connection");
      assertTrue(row.getBoolean(2), "deadlock check precedes the lock wait timeout");
    }
  }

  private static void lock(Connection connection, UUID id) throws SQLException {
    try (var statement = connection.prepareStatement("SELECT id FROM employee WHERE id = ? FOR NO KEY UPDATE")) {
      statement.setObject(1, id);
      try (var row = statement.executeQuery()) { assertTrue(row.next()); }
    }
  }

  @Test
  void lockWaitExpiresAs55P03OnRuntimeConnection() throws Exception {
    var id = employees().getFirst();
    try (var holder = runtime(); var waiter = runtime()) {
      beginBounded(holder);
      beginBounded(waiter);
      lock(holder, id);
      var failure = assertThrows(SQLException.class, () -> lock(waiter, id));
      assertEquals("55P03", failure.getSQLState());
      holder.rollback();
      waiter.rollback();
    }
  }

  @Test
  void opposingLockOrderProduces40P01BeforeTimeout() throws Exception {
    var ids = employees();
    try (var first = runtime(); var second = runtime(); var pool = Executors.newFixedThreadPool(2)) {
      beginBounded(first);
      beginBounded(second);
      lock(first, ids.get(0));
      lock(second, ids.get(1));
      var start = new CountDownLatch(1);
      var a = pool.submit(() -> secondLockResult(first, ids.get(1), start));
      var b = pool.submit(() -> secondLockResult(second, ids.get(0), start));
      start.countDown();
      var results = List.of(a.get(5, TimeUnit.SECONDS), b.get(5, TimeUnit.SECONDS));
      assertTrue(results.contains("40P01"), "deadlock must be detected before the 2s wait: " + results);
      assertTrue(results.contains("OK"), "one transaction must proceed after the deadlock victim rolls back: " + results);
    }
  }

  private static String secondLockResult(Connection connection, UUID id, CountDownLatch start) throws Exception {
    start.await();
    try {
      lock(connection, id);
      return "OK";
    } catch (SQLException failure) {
      return failure.getSQLState();
    } finally {
      connection.rollback();
    }
  }
}
