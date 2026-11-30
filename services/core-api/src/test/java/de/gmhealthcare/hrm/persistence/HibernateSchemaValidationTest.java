package de.gmhealthcare.hrm.persistence;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.gmhealthcare.hrm.HrmApplication;
import java.sql.DriverManager;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.testcontainers.containers.PostgreSQLContainer;

class HibernateSchemaValidationTest {
  @Test
  void missingMappedColumnFailsStartupValidation() throws Exception {
    try (var postgres = new PostgreSQLContainer<>("postgres:19.0-alpine3.23")
        .withDatabaseName("hrm_validation")
        .withUsername("hrm_owner")
        .withPassword("synthetic-owner-local-only")) {
      postgres.start();
      try (var connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
           var statement = connection.createStatement()) {
        statement.execute("CREATE ROLE hrm_runtime LOGIN PASSWORD 'synthetic-local-only'");
      }
      Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
          .locations("classpath:db/migration").load().migrate();
      try (var context = validationApplication(postgres).run()) {
        assertTrue(context.isActive());
      }
      try (var connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
           var statement = connection.createStatement()) {
        statement.execute("ALTER TABLE department DROP COLUMN name");
      }
      var failure = assertThrows(Exception.class, () -> validationApplication(postgres).run());
      assertTrue(deepMessage(failure).contains("name"), deepMessage(failure));
    }
  }

  private static SpringApplicationBuilder validationApplication(PostgreSQLContainer<?> postgres) {
    return new SpringApplicationBuilder(HrmApplication.class)
        .properties("HRM_JDBC_URL=" + postgres.getJdbcUrl(),
            "HRM_DB_PASSWORD=synthetic-local-only",
            "HRM_FLYWAY_USER=hrm_owner",
            "HRM_FLYWAY_PASSWORD=synthetic-owner-local-only",
            "spring.flyway.enabled=false",
            "server.port=0");
  }

  private static String deepMessage(Throwable failure) {
    var messages = new StringBuilder();
    for (Throwable cause = failure; cause != null; cause = cause.getCause()) {
      messages.append(cause.getMessage()).append('\n');
    }
    return messages.toString();
  }
}
