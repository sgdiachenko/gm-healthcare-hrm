package de.gmhealthcare.hrm.coverage;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import java.sql.SQLException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;

/** SPEC-04-AC-298: a limit lowered below confirmed minutes returns them uncapped with the lower limit. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "hrm.scheduling.weekly-planned-limit-minutes=2100")
@Testcontainers
class LoweredLimitTest {
  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "lowered_limit");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    ExampleFixture.insert(Databases.owner(postgres, url));
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  @Value("${local.server.port}") int port;

  @Test
  void minutesAboveTheLimitAreNotCapped() throws Exception {
    Api api = Api.signedIn(port, "mara");
    JsonNode workload = api.read("departments/" + ICU + "/workload?weekStart=2026-11-30");
    assertThat(workload.path("employees").valueStream()).anyMatch(entry ->
        entry.path("plannedMinutes").asInt() > entry.path("weeklyPlannedLimitMinutes").asInt());
    assertThat(workload).isEqualTo(Examples.value("WorkloadIcuWeekOverLimit"));
    assertThat(api.read("shifts/5e000000-0000-4000-8000-000000000001/candidates"))
        .isEqualTo(Examples.value("CandidatesOverLimitNight"));
    assertThat(api.read("shifts/5e000000-0000-4000-8000-000000000005/candidates"))
        .isEqualTo(Examples.value("CandidatesOverLimitFridayEarly"));
    assertThat(api.read("shifts/5e000000-0000-4000-8000-000000000003/candidates"))
        .isEqualTo(Examples.value("CandidatesOverLimitWednesdayLate"));
  }
}
