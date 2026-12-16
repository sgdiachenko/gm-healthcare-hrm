package de.gmhealthcare.hrm.persistence;

import static org.junit.jupiter.api.Assertions.*;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
class SchemaIntegrationTest {
  @Container
  static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:19.0-alpine3.23")
      .withDatabaseName("hrm_demo")
      .withUsername("hrm_owner")
      .withPassword("synthetic-owner-local-only");

  @BeforeAll
  static void migrate() throws SQLException {
    try (Connection connection = owner(); Statement sql = connection.createStatement()) {
      sql.execute("CREATE ROLE hrm_runtime LOGIN PASSWORD 'synthetic-local-only'");
    }
    Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
        .locations("classpath:db/migration", "classpath:db/seed")
        .load().migrate();
    try (Connection connection = owner(); Statement sql = connection.createStatement()) {
      sql.execute("CREATE DATABASE hrm_normal");
    }
    Flyway.configure().dataSource(normalUrl(), postgres.getUsername(), postgres.getPassword())
        .locations("classpath:db/migration")
        .load().migrate();
  }

  private static String normalUrl() {
    return postgres.getJdbcUrl().replace("/hrm_demo?", "/hrm_normal?");
  }

  private static Connection owner() throws SQLException {
    return DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
  }

  private static Connection runtime() throws SQLException {
    return DriverManager.getConnection(postgres.getJdbcUrl(), "hrm_runtime", "synthetic-local-only");
  }

  @Test
  void demoMigrationsAndSeedAreIsolatedAndValid() throws SQLException {
    try (Connection connection = owner(); Statement sql = connection.createStatement()) {
      try (ResultSet versions = sql.executeQuery("SELECT count(*) FROM flyway_schema_history WHERE success")) {
        assertTrue(versions.next());
        assertEquals(7, versions.getInt(1));
      }
      try (ResultSet users = sql.executeQuery("SELECT count(*) FROM app_user")) {
        assertTrue(users.next());
        assertTrue(users.getInt(1) >= 2);
      }
      try (ResultSet bad = sql.executeQuery("SELECT count(*) FROM app_user WHERE id::text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'")) {
        assertTrue(bad.next());
        assertEquals(0, bad.getInt(1));
      }
      try {
        var resource = getClass().getResourceAsStream("/sql/check_seed_uuids.sql");
        assertNotNull(resource);
        sql.execute(new String(resource.readAllBytes(), StandardCharsets.UTF_8));
      } catch (java.io.IOException exception) {
        throw new AssertionError(exception);
      }
    }
    try (Connection connection = DriverManager.getConnection(normalUrl(), postgres.getUsername(), postgres.getPassword());
         Statement sql = connection.createStatement()) {
      try (ResultSet versions = sql.executeQuery("SELECT count(*) FROM flyway_schema_history WHERE success")) {
        assertTrue(versions.next());
        assertEquals(4, versions.getInt(1));
      }
      try (ResultSet users = sql.executeQuery("SELECT count(*) FROM app_user")) {
        assertTrue(users.next());
        assertEquals(0, users.getInt(1));
      }
    }
  }

  @Test
  void runtimeGrantsAreNarrow() throws SQLException {
    try (Connection connection = runtime()) {
      assertExactRuntimeGrants(connection);
    }
  }

  @Test
  void publicGrantNegativeControlIsDetected() throws SQLException {
    try (Connection owner = DriverManager.getConnection(normalUrl(), postgres.getUsername(), postgres.getPassword());
         Statement sql = owner.createStatement()) {
      sql.execute("GRANT SELECT ON flyway_schema_history TO PUBLIC");
      try (Connection runtime = DriverManager.getConnection(normalUrl(), "hrm_runtime", "synthetic-local-only")) {
        AssertionError failure = assertThrows(AssertionError.class, () -> assertExactRuntimeGrants(runtime));
        assertTrue(failure.getMessage().contains("flyway_schema_history"), failure.getMessage());
      } finally {
        sql.execute("REVOKE SELECT ON flyway_schema_history FROM PUBLIC");
      }
    }
  }

  private static void assertExactRuntimeGrants(Connection connection) throws SQLException {
    Set<String> selectable = Set.of("department", "job_role", "qualification", "employee",
        "employee_qualification", "employee_availability", "employee_absence", "app_user",
        "user_department_scope", "shift", "assignment", "optimization_job",
        "optimization_proposal", "proposal_target_shift", "proposal_employee_context",
        "proposal_change", "proposal_remaining_gap", "proposal_workload_change",
        "optimization_apply_receipt", "apply_receipt_assignment");
    Set<String> insertable = Set.of("assignment", "optimization_job", "optimization_proposal",
        "proposal_target_shift", "proposal_employee_context", "proposal_change",
        "proposal_remaining_gap", "proposal_workload_change", "optimization_apply_receipt",
        "apply_receipt_assignment", "audit_record");
    Set<String> deletable = Set.of("proposal_target_shift", "proposal_employee_context",
        "proposal_change", "proposal_remaining_gap", "proposal_workload_change");
    Set<String> allTables = new HashSet<>(selectable);
    allTables.add("audit_record");
    allTables.add("flyway_schema_history");

    Set<Grant> expectedTables = new HashSet<>();
    for (String table : selectable) expectedTables.add(new Grant(table, "SELECT"));
    for (String table : insertable) expectedTables.add(new Grant(table, "INSERT"));
    for (String table : deletable) expectedTables.add(new Grant(table, "DELETE"));
    Set<Grant> actualTables = new HashSet<>();
    Set<String> seenTables = new HashSet<>();
    try (Statement sql = connection.createStatement(); ResultSet rs = sql.executeQuery("""
        SELECT c.relname, p.privilege, has_table_privilege(c.oid, p.privilege)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
                           ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS p(privilege)
        WHERE n.nspname = 'public' AND c.relkind IN ('r','p')
        """)) {
      while (rs.next()) {
        seenTables.add(rs.getString(1));
        if (rs.getBoolean(3)) actualTables.add(new Grant(rs.getString(1), rs.getString(2)));
      }
    }
    assertEquals(allTables, seenTables, "application and Flyway table inventory");
    assertEquals(expectedTables, actualTables, "effective table privileges, including PUBLIC and memberships");

    Set<ColumnGrant> expectedColumns = new HashSet<>();
    Set<ColumnGrant> actualColumns = new HashSet<>();
    try (Statement sql = connection.createStatement(); ResultSet rs = sql.executeQuery("""
        SELECT c.relname, a.attname, p.privilege,
               has_column_privilege(c.oid, a.attnum, p.privilege)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
        CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES')) AS p(privilege)
        WHERE n.nspname = 'public' AND c.relkind IN ('r','p')
        """)) {
      while (rs.next()) {
        String table = rs.getString(1), column = rs.getString(2), privilege = rs.getString(3);
        if (rs.getBoolean(4)) actualColumns.add(new ColumnGrant(table, column, privilege));
        if ("SELECT".equals(privilege) && (selectable.contains(table) ||
            ("audit_record".equals(table) && "id".equals(column))))
          expectedColumns.add(new ColumnGrant(table, column, privilege));
        if ("INSERT".equals(privilege) && insertable.contains(table))
          expectedColumns.add(new ColumnGrant(table, column, privilege));
        if ("UPDATE".equals(privilege) && allowedUpdateColumn(table, column))
          expectedColumns.add(new ColumnGrant(table, column, privilege));
      }
    }
    assertEquals(expectedColumns, actualColumns, "effective column privileges, table grants expanded");

    try (Statement sql = connection.createStatement(); ResultSet rs = sql.executeQuery("""
        SELECT rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls
        FROM pg_roles WHERE rolname = current_user
        """)) {
      assertTrue(rs.next());
      for (int index = 1; index <= 5; index++) assertFalse(rs.getBoolean(index), "privileged role attribute " + index);
    }
    try (Statement sql = connection.createStatement(); ResultSet rs = sql.executeQuery("""
        SELECT count(*) FROM pg_auth_members WHERE member = (SELECT oid FROM pg_roles WHERE rolname = current_user)
        """)) {
      assertTrue(rs.next());
      assertEquals(0, rs.getInt(1), "runtime role must have no memberships");
    }
    try (Statement sql = connection.createStatement(); ResultSet rs = sql.executeQuery("""
        SELECT count(*) FROM pg_class WHERE relowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)
        """)) {
      assertTrue(rs.next());
      assertEquals(0, rs.getInt(1), "runtime role must own no relation");
    }
    try (Statement sql = connection.createStatement(); ResultSet rs = sql.executeQuery("""
        SELECT nspname, has_schema_privilege(oid, 'CREATE')
        FROM pg_namespace WHERE nspname !~ '^pg_temp_' AND nspname !~ '^pg_toast_temp_'
        """)) {
      while (rs.next()) assertFalse(rs.getBoolean(2), "CREATE on schema " + rs.getString(1));
    }
    try (Statement sql = connection.createStatement(); ResultSet rs = sql.executeQuery("""
        SELECT n.nspname, c.relname, p.privilege, has_sequence_privilege(c.oid, p.privilege)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        CROSS JOIN (VALUES ('USAGE'), ('SELECT'), ('UPDATE')) AS p(privilege)
        WHERE c.relkind = 'S'
        """)) {
      while (rs.next()) assertFalse(rs.getBoolean(4), "sequence " + rs.getString(1) + "." + rs.getString(2) + " " + rs.getString(3));
    }
  }

  private static boolean allowedUpdateColumn(String table, String column) {
    return switch (table) {
      case "employee" -> column.equals("lock_anchor");
      case "shift" -> column.equals("version");
      case "optimization_job" -> Set.of("status", "started_at", "finished_at", "failure_code").contains(column);
      case "optimization_proposal" -> column.equals("body_purged_at");
      // SPEC-06-AC-39, ADR-0012 section 3: the one column-scoped exception to insert-only.
      case "assignment" -> Set.of("removed_at", "removed_by_user_id", "removal_reason").contains(column);
      default -> false;
    };
  }

  private record Grant(String table, String privilege) { }
  private record ColumnGrant(String table, String column, String privilege) { }

  @Test
  void runtimeForbiddenWritesFailWithInsufficientPrivilege() throws SQLException {
    // One autocommit connection per probe: a 42501 aborts only its own statement/transaction.
    for (String table : List.of("audit_record", "assignment")) {
      String column = table.equals("audit_record") ? "outcome" : "id";
      assertRuntimeSqlState("UPDATE " + table + " SET " + column + " = " + column + " WHERE false", "42501");
      assertRuntimeSqlState("DELETE FROM " + table + " WHERE false", "42501");
      assertRuntimeSqlState("TRUNCATE " + table, "42501");
    }
    for (String statement : List.of(
        "UPDATE shift SET required_headcount = required_headcount WHERE false",
        "UPDATE optimization_job SET week_start = week_start WHERE false",
        "UPDATE optimization_proposal SET feasibility = feasibility WHERE false",
        "UPDATE proposal_change SET ordinal = ordinal WHERE false",
        "UPDATE department SET name = name WHERE false",
        "UPDATE job_role SET name = name WHERE false",
        "UPDATE qualification SET name = name WHERE false",
        "UPDATE employee SET display_name = display_name WHERE false",
        "UPDATE employee_qualification SET qualification_code = qualification_code WHERE false",
        "UPDATE employee_availability SET starts_at = starts_at WHERE false",
        "UPDATE employee_absence SET starts_at = starts_at WHERE false",
        "UPDATE app_user SET display_name = display_name WHERE false",
        "UPDATE user_department_scope SET department_id = department_id WHERE false")) {
      assertRuntimeSqlState(statement, "42501");
    }
  }

  @Test
  void employeeLockAnchorAllowsLockingButCannotChangeItsValue() throws SQLException {
    List<UUID> ids = new ArrayList<>();
    try (Connection connection = runtime(); Statement sql = connection.createStatement();
         ResultSet rows = sql.executeQuery("SELECT id FROM employee ORDER BY id LIMIT 2")) {
      while (rows.next()) ids.add(rows.getObject(1, UUID.class));
    }
    assertEquals(2, ids.size(), "demo fixture has two employees for the lock probe");

    try (Connection connection = runtime()) {
      connection.setAutoCommit(false);
      try (PreparedStatement update = connection.prepareStatement("UPDATE employee SET lock_anchor = 0 WHERE id = ?")) {
        update.setObject(1, ids.get(0));
        assertEquals(1, update.executeUpdate(), "the dedicated lock column is updateable");
      } finally {
        connection.rollback();
      }
    }
    assertRuntimeSqlState("UPDATE employee SET lock_anchor = 1 WHERE id = '" + ids.get(0) + "'", "23514");

    try (Connection holder = runtime(); Connection contender = runtime()) {
      holder.setAutoCommit(false);
      try (PreparedStatement lock = holder.prepareStatement("""
          SELECT id FROM employee WHERE id IN (?, ?) ORDER BY id FOR NO KEY UPDATE
          """)) {
        lock.setObject(1, ids.get(0));
        lock.setObject(2, ids.get(1));
        List<UUID> locked = new ArrayList<>();
        try (ResultSet rows = lock.executeQuery()) {
          while (rows.next()) locked.add(rows.getObject(1, UUID.class));
        }
        assertEquals(ids, locked, "ordered lock statement returned the requested IDs");
        try (PreparedStatement nowait = contender.prepareStatement(
            "SELECT id FROM employee WHERE id = ? FOR NO KEY UPDATE NOWAIT")) {
          nowait.setObject(1, ids.get(0));
          SQLException failure = assertThrows(SQLException.class, nowait::executeQuery);
          assertEquals("55P03", failure.getSQLState(), "competing row lock must fail immediately");
        }
      } finally {
        holder.rollback();
      }
    }
  }

  private static void assertRuntimeSqlState(String statement, String expectedState) throws SQLException {
    try (Connection connection = runtime(); Statement sql = connection.createStatement()) {
      SQLException failure = assertThrows(SQLException.class, () -> sql.execute(statement), statement);
      assertEquals(expectedState, failure.getSQLState(), statement);
    }
  }

  @Test
  void constraintsRejectDuplicateAndInvalidRows() throws SQLException {
    try (Connection connection = owner(); Statement sql = connection.createStatement()) {
      assertThrows(SQLException.class, () -> sql.execute("INSERT INTO department(id,code,name) VALUES ('11111111-1111-4111-8111-111111111101','ICU','duplicate')"));
      assertThrows(SQLException.class, () -> sql.execute("INSERT INTO department(id,code,name) VALUES ('11111111-1111-4111-8111-111111111102','BAD',NULL)"));
    }
  }
}
