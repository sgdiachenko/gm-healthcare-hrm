package de.gmhealthcare.hrm.coverage;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import java.sql.SQLException;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * SPEC-01-AC-505, SPEC-04-AC-118: the live demo seed answers exactly what the pre-confirmation examples show. Week
 * 2026-12-07 is left out: the demo seed plans it (SPEC-01 revision 3.10), the examples keep it empty.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
class SeedExampleEquivalenceTest {
  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "demo");
    Fixtures.application(properties, postgres, url, Databases.SCHEMA, Databases.SEED);
  }

  @Value("${local.server.port}") int port;

  @Test
  void everyReadOfTheTableEqualsItsExample() throws Exception {
    String shifts = "departments/" + ICU + "/shifts?weekStart=";
    String workload = "departments/" + ICU + "/workload?weekStart=";
    Map<String, String> reads = Map.of(
        shifts + "2026-11-30", "ShiftsIcuWeekBeforeConfirmation",
        workload + "2026-11-30", "WorkloadIcuWeekBeforeConfirmation",
        "departments/" + ICU + "/employees", "EmployeesIcu",
        "shifts/5e000000-0000-4000-8000-000000000001/candidates", "CandidatesIcuNight",
        "shifts/5e000000-0000-4000-8000-000000000005/candidates", "CandidatesIcuFridayEarly",
        "shifts/5e000000-0000-4000-8000-000000000007/candidates", "CandidatesWeekBoundary");
    Api api = Api.signedIn(port, "mara");
    for (var read : reads.entrySet()) {
      assertThat(api.read(read.getKey())).as(read.getValue()).isEqualTo(Examples.value(read.getValue()));
    }
  }
}
