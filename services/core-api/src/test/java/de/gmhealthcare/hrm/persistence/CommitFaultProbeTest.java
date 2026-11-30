package de.gmhealthcare.hrm.persistence;

import static org.junit.jupiter.api.Assertions.*;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Test-only seam for SPEC-01 AC-459–476; no production fault switch. */
@Testcontainers
class CommitFaultProbeTest {
  @Container
  static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:19.0-alpine3.23")
      .withDatabaseName("hrm")
      .withUsername("hrm_owner")
      .withPassword("synthetic-owner-local-only");

  @BeforeAll
  static void migrate() throws SQLException {
    try (Connection connection = postgres.createConnection(""); var statement = connection.createStatement()) {
      statement.execute("CREATE ROLE hrm_runtime LOGIN PASSWORD 'synthetic-local-only'");
    }
    Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
        .locations("classpath:db/migration").load().migrate();
  }

  @Test
  void negativeControlCommitsNormally() {
    FaultDataSource source = source(FaultMode.NONE, false);
    execute(source, "11111111-1111-4111-8111-111111111201");
    assertEquals(1, count("11111111-1111-4111-8111-111111111201"));
    assertEquals(1, source.commits.get());
  }

  @Test
  void afterCommitThrowsEvenThoughRowPersisted() {
    FaultDataSource source = source(FaultMode.AFTER_COMMIT, false);
    RuntimeException error = assertThrows(RuntimeException.class,
        () -> execute(source, "11111111-1111-4111-8111-111111111202"));
    assertEquals(1, count("11111111-1111-4111-8111-111111111202"));
    assertEquals(1, source.commits.get());
    assertTrue(containsSqlState(error, "08006"));
  }

  @Test
  void insteadOfCommitWithFailedRollbackPreservesAmbiguousCause() {
    FaultDataSource source = source(FaultMode.INSTEAD_OF_COMMIT, true);
    SQLException error = assertThrows(SQLException.class, () -> {
      try (Connection connection = source.getConnection()) {
        connection.setAutoCommit(false);
        try (var statement = connection.prepareStatement(
            "INSERT INTO department(id, code, name) VALUES (?::uuid, ?, ?)")) {
          String id = "11111111-1111-4111-8111-111111111203";
          statement.setString(1, id);
          statement.setString(2, id);
          statement.setString(3, "Fault probe");
          statement.executeUpdate();
        }
        try {
          connection.commit();
        } catch (SQLException commitFailure) {
          try {
            connection.rollback();
          } catch (SQLException rollbackFailure) {
            rollbackFailure.addSuppressed(commitFailure);
            throw rollbackFailure;
          }
          throw commitFailure;
        }
      }
    });
    assertEquals(1, source.commits.get());
    assertEquals(1, source.rollbacks.get());
    assertTrue(containsSqlState(error, "08006"));
    assertTrue(containsSqlState(error, "57P01"));
  }

  @Test
  void springTransactionTemplateDoesNotAttemptRollbackAfterCommitFailure() {
    FaultDataSource source = source(FaultMode.INSTEAD_OF_COMMIT, true);
    assertThrows(RuntimeException.class,
        () -> execute(source, "11111111-1111-4111-8111-111111111204"));
    assertEquals(0, source.rollbacks.get());
    // The failed commit can still become durable when cleanup resets auto-commit.
    assertEquals(1, count("11111111-1111-4111-8111-111111111204"));
  }

  private static FaultDataSource source(FaultMode mode, boolean failRollback) {
    DriverManagerDataSource real = new DriverManagerDataSource(postgres.getJdbcUrl(),
        postgres.getUsername(), postgres.getPassword());
    return new FaultDataSource(real, mode, failRollback);
  }

  private static void execute(DataSource source, String id) {
    JdbcTemplate jdbc = new JdbcTemplate(source);
    new TransactionTemplate(new DataSourceTransactionManager(source)).executeWithoutResult(status ->
        jdbc.update("INSERT INTO department(id, code, name) VALUES (?::uuid, ?, ?)",
            id, id, "Fault probe"));
  }

  private static int count(String id) {
    JdbcTemplate jdbc = new JdbcTemplate(new DriverManagerDataSource(postgres.getJdbcUrl(),
        postgres.getUsername(), postgres.getPassword()));
    return jdbc.queryForObject("SELECT count(*) FROM department WHERE id = ?::uuid", Integer.class, id);
  }

  private static boolean containsSqlState(Throwable error, String state) {
    if (error == null) return false;
    if (error instanceof SQLException sql && state.equals(sql.getSQLState())) return true;
    if (containsSqlState(error.getCause(), state)) return true;
    for (Throwable suppressed : error.getSuppressed()) if (containsSqlState(suppressed, state)) return true;
    return false;
  }

  private enum FaultMode { NONE, AFTER_COMMIT, INSTEAD_OF_COMMIT }

  private static final class FaultDataSource extends DelegatingDataSource {
    private final FaultMode mode;
    private final boolean failRollback;
    private final AtomicInteger commits = new AtomicInteger();
    private final AtomicInteger rollbacks = new AtomicInteger();

    FaultDataSource(DataSource target, FaultMode mode, boolean failRollback) {
      super(target);
      this.mode = mode;
      this.failRollback = failRollback;
    }

    @Override
    public Connection getConnection() throws SQLException {
      Connection real = super.getConnection();
      return (Connection) Proxy.newProxyInstance(Connection.class.getClassLoader(),
          new Class<?>[] {Connection.class}, (proxy, method, args) -> {
            if (method.getName().equals("commit")) {
              commits.incrementAndGet();
              if (mode == FaultMode.INSTEAD_OF_COMMIT) throw new SQLException("probe commit", "08006");
              real.commit();
              if (mode == FaultMode.AFTER_COMMIT) throw new SQLException("probe commit", "08006");
              return null;
            }
            if (method.getName().equals("rollback")) {
              rollbacks.incrementAndGet();
              if (failRollback) throw new SQLException("probe rollback", "57P01");
            }
            try {
              return method.invoke(real, args);
            } catch (InvocationTargetException error) {
              throw error.getCause();
            }
          });
    }
  }
}
