package de.gmhealthcare.hrm.support;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;

/** Fresh databases inside one Testcontainers PostgreSQL, so each seed test starts from nothing. */
public final class Databases {
    public static final String IMAGE = "postgres:19.0-alpine3.23";
    public static final String SCHEMA = "classpath:db/migration";
    public static final String SEED = "classpath:db/seed";

    private Databases() {}

    public static PostgreSQLContainer<?> container() {
        return new PostgreSQLContainer<>(IMAGE).withDatabaseName("hrm").withUsername("hrm_owner")
                .withPassword("synthetic-owner-local-only");
    }

    /** Creates an empty database and the runtime role, and returns its JDBC URL. */
    public static String create(PostgreSQLContainer<?> postgres, String name) throws SQLException {
        try (Connection connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(),
                postgres.getPassword()); Statement sql = connection.createStatement()) {
            sql.execute("""
                    DO $$ BEGIN
                      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hrm_runtime') THEN
                        CREATE ROLE hrm_runtime LOGIN PASSWORD 'synthetic-local-only';
                      END IF;
                    END $$""");
            sql.execute("CREATE DATABASE " + name);
        }
        return postgres.getJdbcUrl().replace("/" + postgres.getDatabaseName() + "?", "/" + name + "?");
    }

    public static FluentConfiguration flyway(PostgreSQLContainer<?> postgres, String url, String... locations) {
        return Flyway.configure().dataSource(url, postgres.getUsername(), postgres.getPassword()).locations(locations);
    }

    public static JdbcTemplate owner(PostgreSQLContainer<?> postgres, String url) {
        return new JdbcTemplate(new DriverManagerDataSource(url, postgres.getUsername(), postgres.getPassword()));
    }
}
