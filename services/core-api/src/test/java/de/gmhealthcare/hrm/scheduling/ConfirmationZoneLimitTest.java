package de.gmhealthcare.hrm.scheduling;

import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import java.net.http.HttpResponse;
import java.sql.SQLException;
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

/** SPEC-01-AC-288: the write counts elapsed minutes whatever the JVM zone and the database session zone are. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"spring.datasource.hikari.connection-init-sql=SET TIME ZONE 'Asia/Kathmandu'",
        "hrm.scheduling.weekly-planned-limit-minutes=500"})
@Testcontainers
@DirtiesContext
class ConfirmationZoneLimitTest {
  private static final TimeZone ORIGINAL = TimeZone.getDefault();

  static {
    TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"));
  }

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static JdbcTemplate owner;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "confirmzone");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  @AfterAll
  static void restore() {
    TimeZone.setDefault(ORIGINAL);
  }

  @Autowired JdbcTemplate application;
  @Value("${local.server.port}") int port;

  @Test
  void aNineHourNightAcrossTheClockChangeExceedsALimitOf500Minutes() throws Exception {
    TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"));
    assertThat(application.queryForObject("SHOW TIME ZONE", String.class)).isEqualTo("Asia/Kathmandu");
    Scene scene = new Scene(owner);
    String shift = scene.shift("2026-10-24T22:00", "2026-10-25T06:00", 1, 1); // 540 minutes elapsed, 480 on the clock
    String nurse = scene.fit("Clock Test");

    HttpResponse<String> rejected = Api.signedIn(port, "mara").post("shifts/" + shift + "/assignments",
        "{\"assignmentId\":\"" + Scene.id() + "\",\"employeeId\":\"" + nurse + "\",\"expectedShiftVersion\":\"1\"}");

    assertThat(rejected.statusCode()).as(rejected.body()).isEqualTo(409);
    JsonNode body = Api.JSON.readTree(rejected.body());
    assertThat(body.path("code").asString()).isEqualTo("CANDIDATE_INELIGIBLE");
    assertThat(body.path("reasonCodes").valueStream().map(JsonNode::asString)).contains("WORKLOAD_LIMIT");
    assertThat(scene.assignments(shift)).isZero();
  }
}
