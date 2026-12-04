package de.gmhealthcare.hrm.scheduling;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import de.gmhealthcare.hrm.HrmApplication;
import de.gmhealthcare.hrm.support.Databases;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** SPEC-01-AC-14: a missing or non-positive limit or rest stops the service at startup. */
@Testcontainers
class SchedulingPolicyStartupTest {
  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  @Test
  void missingOrNonPositivePolicyFailsStartup() throws Exception {
    String url = Databases.create(postgres, "policy");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    start(url, "").close();
    for (String broken : List.of("weekly-planned-limit-minutes=0", "weekly-planned-limit-minutes=",
        "minimum-rest-minutes=-1", "minimum-rest-minutes=")) {
      assertThatThrownBy(() -> start(url, broken).close()).as(broken).hasStackTraceContaining("hrm.scheduling");
    }
  }

  private static org.springframework.context.ConfigurableApplicationContext start(String url, String override) {
    List<String> arguments = new java.util.ArrayList<>(List.of("--server.port=0",
        "--spring.datasource.url=" + url, "--spring.datasource.username=hrm_owner",
        "--spring.datasource.password=synthetic-owner-local-only", "--spring.flyway.url=" + url,
        "--spring.flyway.password=synthetic-owner-local-only"));
    if (!override.isEmpty()) arguments.add("--hrm.scheduling." + override);
    return new SpringApplicationBuilder(HrmApplication.class).run(arguments.toArray(String[]::new));
  }
}
