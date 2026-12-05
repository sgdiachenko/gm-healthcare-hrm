package de.gmhealthcare.hrm.coverage;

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

/** SPEC-04-AC-34: the approved night shift over a test fixture of the pre-confirmation state, without the seed. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
class PreConfirmationFixtureTest {
  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "pre_confirmation");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    ExampleFixture.insert(Databases.owner(postgres, url));
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  @Value("${local.server.port}") int port;

  @Test
  void theNightShiftCandidatesEqualTheExample() throws Exception {
    assertThat(Api.signedIn(port, "mara").read("shifts/5e000000-0000-4000-8000-000000000001/candidates"))
        .isEqualTo(Examples.value("CandidatesIcuNight"));
  }
}
