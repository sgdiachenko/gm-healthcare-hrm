package de.gmhealthcare.hrm.coverage;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import java.sql.SQLException;
import java.util.List;
import java.util.TimeZone;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

/** SPEC-01-AC-482: planned minutes do not depend on the JVM zone or the database session zone. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "spring.datasource.hikari.connection-init-sql=SET TIME ZONE 'Asia/Kathmandu'")
@Testcontainers
@DirtiesContext
class TimeZoneIndependenceTest {
  private static final TimeZone ORIGINAL = TimeZone.getDefault();

  static {
    TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"));
  }

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "zones");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    ReadFixture.insert(Databases.owner(postgres, url));
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  @AfterAll
  static void restore() {
    TimeZone.setDefault(ORIGINAL);
  }

  @Autowired JdbcTemplate application;
  @Value("${local.server.port}") int port;

  @Test
  void plannedMinutesAreTheSameInAnyZone() throws Exception {
    TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"));
    assertThat(application.queryForObject("SHOW TIME ZONE", String.class)).isEqualTo("Asia/Kathmandu");
    assertThat(TimeZone.getDefault().getID()).isEqualTo("America/New_York");
    Api api = Api.signedIn(port, "mara");
    record Case(String week, String employee, int minutes) {}
    for (Case expected : List.of(new Case("2026-10-19", ReadFixture.OCTOBER, 540),
        new Case("2027-03-22", ReadFixture.MARCH, 420), new Case("2026-11-30", ReadFixture.SUNDAY, 480),
        new Case("2026-12-07", ReadFixture.SUNDAY, 0))) {
      JsonNode entry = api.read("departments/" + ICU + "/workload?weekStart=" + expected.week()).path("employees")
          .valueStream().filter(node -> node.path("employeeId").asString().equals(expected.employee()))
          .findFirst().orElseThrow();
      assertThat(entry.path("plannedMinutes").asInt()).as(expected.week()).isEqualTo(expected.minutes());
    }
  }
}
