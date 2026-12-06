package de.gmhealthcare.hrm.support;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.springframework.test.context.DynamicPropertyRegistry;

/** Synthetic rows for behaviour tests, which do not depend on the demo seed. */
public final class Fixtures {
    public static final String ICU = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
    public static final String OTHER = "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e";
    private static final String HASH = "{bcrypt}$2y$10$WO3IhY.bxPV.rZnLmzQHnusIE4H2cxrqd..0.dxReop4aKXGjiLdq";

    private final JdbcTemplate jdbc;

    public Fixtures(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Points the application at a database: the runtime role for requests, the owner for Flyway. */
    public static void application(DynamicPropertyRegistry properties, PostgreSQLContainer<?> postgres, String url,
                                   String... locations) {
        properties.add("spring.datasource.url", () -> url);
        properties.add("spring.datasource.username", () -> "hrm_runtime");
        properties.add("spring.datasource.password", () -> "synthetic-local-only");
        properties.add("spring.flyway.url", () -> url);
        properties.add("spring.flyway.user", postgres::getUsername);
        properties.add("spring.flyway.password", postgres::getPassword);
        properties.add("spring.flyway.locations", () -> String.join(",", locations));
    }

    /** ICU and one other department, reference codes, and users that mirror the seed users. */
    public void base() {
        department(ICU, "ICU", "Intensive Care Unit");
        department(OTHER, "CARD", "Cardiology");
        jdbc.update("INSERT INTO job_role (code, name) VALUES ('NURSE', 'Nurse'), ('CARE_ASSISTANT', 'Care assistant')");
        jdbc.update("INSERT INTO qualification (code, name) VALUES ('ICU', 'Intensive care')");
        user(1, "mara", "STAFFING_MANAGER", true, ICU);
        user(3, "timo", "DEPARTMENT_MANAGER", true, ICU);
        user(4, "lena", "STAFFING_MANAGER", true, OTHER);
        user(5, "noah", "STAFFING_MANAGER", true, ICU, OTHER);
    }

    public void department(String id, String code, String name) {
        jdbc.update("INSERT INTO department (id, code, name) VALUES (?::uuid, ?, ?)", id, code, name);
    }

    public void user(int number, String username, String role, boolean enabled, String... departments) {
        String id = "d5000000-0000-4000-8000-00000000000" + number;
        jdbc.update("INSERT INTO app_user (id, username, display_name, password_hash, role, enabled) "
                + "VALUES (?::uuid, ?, ?, ?, ?, ?)", id, username, username, HASH, role, enabled);
        for (String department : departments) grant(id, department);
    }

    public void grant(String userId, String department) {
        jdbc.update("INSERT INTO user_department_scope (user_id, department_id) VALUES (?::uuid, ?::uuid)",
                userId, department);
    }

    public String employee(String id, String department, String name, boolean active) {
        jdbc.update("INSERT INTO employee (id, department_id, display_name, job_role_code, active) "
                + "VALUES (?::uuid, ?::uuid, ?, 'NURSE', ?)", id, department, name, active);
        return id;
    }

    /** ICU-qualified and available for the whole of 2026 to 2027. */
    public String fit(String id, String department, String name) {
        employee(id, department, name, true);
        qualification(id, "ICU", utc("2024-01-01T00:00:00Z"), null);
        availability(id, utc("2026-01-01T00:00:00Z"), utc("2028-01-01T00:00:00Z"));
        return id;
    }

    public void qualification(String employee, String code, OffsetDateTime from, OffsetDateTime until) {
        jdbc.update("INSERT INTO employee_qualification (id, employee_id, qualification_code, valid_from, valid_until) "
                + "VALUES (?, ?::uuid, ?, ?, ?)", UUID.randomUUID(), employee, code, from, until);
    }

    public void availability(String employee, OffsetDateTime from, OffsetDateTime until) {
        jdbc.update("INSERT INTO employee_availability (id, employee_id, starts_at, ends_at) VALUES (?, ?::uuid, ?, ?)",
                UUID.randomUUID(), employee, from, until);
    }

    public void absence(String employee, OffsetDateTime from, OffsetDateTime until) {
        jdbc.update("INSERT INTO employee_absence (id, employee_id, starts_at, ends_at) VALUES (?, ?::uuid, ?, ?)",
                UUID.randomUUID(), employee, from, until);
    }

    public void shift(String id, String department, OffsetDateTime start, OffsetDateTime end, String type,
                      int headcount, long version) {
        jdbc.update("INSERT INTO shift (id, department_id, starts_at, ends_at, shift_type, required_role_code, "
                + "required_qualification_code, required_headcount, version) "
                + "VALUES (?::uuid, ?::uuid, ?, ?, ?, 'NURSE', 'ICU', ?, ?)",
                id, department, start, end, type, headcount, version);
    }

    public void assign(String shift, String employee) {
        jdbc.update("INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, "
                + "source, confirmed_at) SELECT ?, id, department_id, starts_at, ends_at, ?::uuid, 'SEED', starts_at "
                + "FROM shift WHERE id = ?::uuid", UUID.randomUUID(), employee, shift);
    }

    public static OffsetDateTime utc(String instant) {
        return OffsetDateTime.parse(instant);
    }

    public static OffsetDateTime berlin(String local) {
        return LocalDateTime.parse(local).atZone(ZoneId.of("Europe/Berlin")).toOffsetDateTime()
                .withOffsetSameInstant(ZoneOffset.UTC);
    }
}
