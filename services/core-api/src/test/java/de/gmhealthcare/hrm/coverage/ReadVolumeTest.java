package de.gmhealthcare.hrm.coverage;

import static de.gmhealthcare.hrm.support.Fixtures.utc;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.SqlProbe;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * SPEC-04-AC-317 and NFR-7: statement counts do not grow with the department. AC-321 is a non-blocking target: the
 * 95th percentile of 20 warm requests on generated data is written to {@code target/coverage-read-timing.txt}.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@Import(SqlProbe.Config.class)
class ReadVolumeTest {
  private static final String SMALL = "3c000000-0000-4000-8000-000000000020";
  private static final String LARGE = "3c000000-0000-4000-8000-000000000200";

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "volume");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    JdbcTemplate owner = Databases.owner(postgres, url);
    Fixtures fixtures = new Fixtures(owner);
    fixtures.base();
    fixtures.user(7, "orla", "STAFFING_MANAGER", true);
    department(fixtures, SMALL, "V20", 20, 1);
    department(fixtures, LARGE, "V200", 200, 2);
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  /** {@code size} employees and 21 week shifts of up to 40 places, three a day. */
  private static void department(Fixtures f, String id, String code, int size, int block) {
    f.department(id, code, "Volume " + size);
    f.grant("d5000000-0000-4000-8000-000000000007", id);
    List<String> employees = new ArrayList<>();
    for (int i = 0; i < size; i++) {
      employees.add(f.fit("ee00000%d-0000-4000-8000-%012x".formatted(block, i), id, "Volume Person " + i));
    }
    OffsetDateTime monday = utc("2026-11-30T05:00:00Z");
    int places = Math.min(40, size / 5);
    for (int s = 0; s < 21; s++) {
      String shift = "5f00000%d-0000-4000-8000-%012x".formatted(block, s);
      OffsetDateTime start = monday.plusDays(s / 3).plusHours(8L * (s % 3));
      f.shift(shift, id, start, start.plusHours(8), "EARLY", 40, 1);
      // Each person works one shift a day: the three shifts of a day draw from three disjoint blocks.
      for (int p = 0; p < places; p++) f.assign(shift, employees.get((s % 3) * (size / 3) + p));
    }
  }

  private static Map<String, String> reads(String department, int block) {
    Map<String, String> reads = new LinkedHashMap<>();
    reads.put("departments", "departments");
    reads.put("shifts", "departments/" + department + "/shifts?weekStart=2026-11-30");
    reads.put("workload", "departments/" + department + "/workload?weekStart=2026-11-30");
    reads.put("employees", "departments/" + department + "/employees");
    reads.put("candidates", "shifts/5f00000%d-0000-4000-8000-00000000000a/candidates".formatted(block));
    return reads;
  }

  @Value("${local.server.port}") int port;

  @Test
  void statementCountsDoNotGrowAndTimingsAreRecorded() throws Exception {
    Api api = Api.signedIn(port, "orla");
    Map<String, Integer> small = counts(api, reads(SMALL, 1));
    assertThat(counts(api, reads(LARGE, 2))).isEqualTo(small);

    StringBuilder report = new StringBuilder("SPEC-04-AC-321: 200 employees, 21 shifts, up to 40 places; "
        + "p95 of 20 sequential warm requests, milliseconds\n" + System.getProperty("os.name") + " "
        + System.getProperty("os.arch") + ", " + Runtime.getRuntime().availableProcessors() + " processors, Java "
        + System.getProperty("java.version") + ", " + Databases.IMAGE + " (Testcontainers)\n");
    for (var read : reads(LARGE, 2).entrySet()) {
      for (int i = 0; i < 5; i++) api.read(read.getValue());
      long[] nanos = new long[20];
      for (int i = 0; i < nanos.length; i++) {
        long start = System.nanoTime();
        assertThat(api.get(read.getValue()).statusCode()).isEqualTo(200);
        nanos[i] = System.nanoTime() - start;
      }
      Arrays.sort(nanos);
      report.append(read.getKey()).append(' ').append(nanos[18] / 1_000_000).append('\n');
    }
    Files.writeString(Path.of("target/coverage-read-timing.txt"), report);
  }

  private static Map<String, Integer> counts(Api api, Map<String, String> reads) throws Exception {
    Map<String, Integer> counts = new LinkedHashMap<>();
    for (var read : reads.entrySet()) {
      SqlProbe.reset();
      api.read(read.getValue());
      counts.put(read.getKey(), SqlProbe.SEEN.size());
    }
    return counts;
  }
}
