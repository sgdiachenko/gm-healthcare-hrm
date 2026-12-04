package de.gmhealthcare.hrm.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import de.gmhealthcare.hrm.support.Databases;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** SPEC-01 "Seed validation method": Flyway steps through each seed version and rows are compared around each step. */
@Testcontainers
class SeedSteppingTest {
  private static final UUID ICU = UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  private static final UUID NIGHT = UUID.fromString("5e000000-0000-4000-8000-000000000001");
  private static final DepartmentWeek ICU_DEMO_WEEK = new DepartmentWeek(ICU, LocalDate.of(2026, 11, 30));
  private static final String V004_DIGEST = "b6eb3b215f450700d5ec02b0b4de001d561a892010d8a914230d3e9f67da17f8";

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();

  record DepartmentWeek(UUID department, LocalDate monday) {}

  record Row(String table, UUID id, UUID shiftId, DepartmentWeek week, Long version, String json) {}

  record Run(List<String> violations, Map<String, Row> beforeV005, Map<String, Row> afterV005) {}

  @Test
  void demoSeedChangesNoPopulatedWeekExceptV005InTheIcuDemoWeek() throws Exception {
    Run run = step("seed_valid", Databases.SCHEMA, Databases.SEED);
    assertThat(run.violations()).isEmpty();

    // AC-495: the fixture night and its two assignments are the same rows after V005 as after V004.
    Map<String, Row> night = ofShift(run.beforeV005(), NIGHT);
    assertThat(night).hasSize(3).isEqualTo(ofShift(run.afterV005(), NIGHT));
    assertThat(run.afterV005().get("shift " + NIGHT).version()).isEqualTo(3L);
    assertThat(night.keySet()).contains("assignment e6000000-0000-4000-8000-000000000001",
        "assignment e6000000-0000-4000-8000-000000000002");

    // AC-496: every shift present before and after whose row or assignment set differs has a greater version.
    int changed = 0;
    for (Row before : run.beforeV005().values()) {
      Row after = run.afterV005().get("shift " + before.id());
      if (!before.table().equals("shift") || after == null) continue;
      if (!ofShift(run.beforeV005(), before.id()).equals(ofShift(run.afterV005(), before.id()))) {
        changed++;
        assertThat(after.version()).as("version of shift %s", before.id()).isGreaterThan(before.version());
      }
    }
    assertThat(changed).isEqualTo(6);
  }

  @Test
  void aSeedMigrationBeforeV005ThatWritesAPopulatedWeekFails() throws Exception {
    Run run = step("seed_early", Databases.SCHEMA, Databases.SEED, "classpath:db/seed-violation-early");
    assertThat(run.violations()).anyMatch(v -> v.startsWith("V004.1 ") && v.contains("e7000000-0000-4000-8000-000000000001"));
  }

  @Test
  void theV005ExceptionHoldsForNoLaterMigration() throws Exception {
    Run run = step("seed_late", Databases.SCHEMA, Databases.SEED, "classpath:db/seed-violation-late");
    assertThat(run.violations()).containsExactly("V006 changed assignment e7000000-0000-4000-8000-000000000002");
  }

  @Test
  void demoSeedHoldsTheDeclaredContent() throws Exception {
    String url = Databases.create(postgres, "seed_content");
    var flyway = Databases.flyway(postgres, url, Databases.SCHEMA, Databases.SEED).load();
    flyway.migrate();
    flyway.validate();
    JdbcTemplate jdbc = Databases.owner(postgres, url);

    assertThat(jdbc.queryForList("SELECT version FROM flyway_schema_history ORDER BY installed_rank", String.class))
        .containsExactly("001", "002", "003", "004", "005");
    assertThat(count(jdbc, "SELECT count(*) FROM department")).isEqualTo(3);
    assertThat(count(jdbc, "SELECT count(*) FROM employee")).isEqualTo(108);
    assertThat(count(jdbc, "SELECT count(*) FROM employee WHERE department_id = '" + ICU + "'")).isEqualTo(96);
    assertThat(jdbc.queryForList("SELECT display_name FROM employee WHERE id::text < 'a1000000-0000-4000-8000-000000000008' "
        + "AND department_id = '" + ICU + "' ORDER BY id", String.class))
        .containsExactly("Özlem Kaya", "Anna Becker", "Ben Hoffmann", "Clara Schulz", "David Wagner", "Eva Fischer",
            "Felix Weber", "Greta Neumann");
    assertThat(jdbc.queryForList("SELECT count(*) || ' ' || count(*) FILTER (WHERE display_name LIKE 'Synthetic Nurse %' "
        + "AND active AND job_role_code = 'NURSE') FROM employee WHERE department_id <> '" + ICU
        + "' GROUP BY department_id", String.class)).containsExactly("6 6", "6 6");
    assertThat(count(jdbc, "SELECT count(*) FROM shift WHERE department_id <> '" + ICU + "'")).isZero();

    List<OffsetDateTime> starts = jdbc.queryForList("SELECT starts_at FROM shift", OffsetDateTime.class);
    BerlinWeek demo = new BerlinWeek(ICU_DEMO_WEEK.monday());
    assertThat(starts).hasSize(10).allMatch(start -> demo.holdsStart(start.toInstant()));
    assertThat(starts.stream().map(s -> LocalDate.ofInstant(s.toInstant(), BerlinWeek.ZONE)).distinct()).hasSize(7);
    assertThat(count(jdbc, "SELECT count(*) FROM shift WHERE id <> '" + NIGHT + "' AND required_headcount NOT BETWEEN 24 AND 36"))
        .isZero();
    assertThat(count(jdbc, "SELECT count(*) FROM shift s WHERE id <> '" + NIGHT + "' AND required_headcount = "
        + "(SELECT count(*) FROM assignment a WHERE a.shift_id = s.id)")).isPositive();

    assertThat(jdbc.queryForList("SELECT u.username || ' ' || u.role || ' ' || u.enabled || ' ' || "
        + "string_agg(d.code, ',' ORDER BY d.code) FROM app_user u JOIN user_department_scope s ON s.user_id = u.id "
        + "JOIN department d ON d.id = s.department_id GROUP BY u.id ORDER BY u.id", String.class))
        .containsExactly("mara STAFFING_MANAGER true ICU", "sara STAFFING_MANAGER true ICU",
            "timo DEPARTMENT_MANAGER true ICU", "lena STAFFING_MANAGER true CARD",
            "noah STAFFING_MANAGER true CARD,ICU", "ida STAFFING_MANAGER false ICU");
    try (var script = getClass().getResourceAsStream("/sql/check_seed_uuids.sql")) {
      jdbc.execute(new String(script.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8));
    }
  }

  @Test
  void schemaOnlyDatabaseValidates() throws Exception {
    var flyway = Databases.flyway(postgres, Databases.create(postgres, "seed_none"), Databases.SCHEMA).load();
    flyway.migrate();
    flyway.validate();
  }

  @Test
  void v004IsByteIdenticalToItsApprovedContent() throws Exception {
    try (var file = getClass().getResourceAsStream("/db/seed/V004__synthetic_demo_week.sql")) {
      assertThat(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(file.readAllBytes())))
          .isEqualTo(V004_DIGEST);
    }
  }

  /** Migrates a fresh database one seed version at a time and returns every write into a populated department-week. */
  private Run step(String database, String... locations) throws Exception {
    String url = Databases.create(postgres, database);
    TreeSet<MigrationVersion> seeds = new TreeSet<>();
    Pattern name = Pattern.compile("V([0-9_]+?)__.*");
    for (String location : locations) {
      if (location.equals(Databases.SCHEMA)) continue;
      for (var file : new PathMatchingResourcePatternResolver().getResources(location + "/*.sql")) {
        Matcher match = name.matcher(Objects.requireNonNull(file.getFilename()));
        assertThat(match.matches()).isTrue();
        seeds.add(MigrationVersion.fromVersion(match.group(1)));
      }
    }
    Databases.flyway(postgres, url, locations).target("3").load().migrate();
    JdbcTemplate jdbc = Databases.owner(postgres, url);
    List<String> violations = new ArrayList<>();
    Map<String, Row> beforeV005 = Map.of();
    Map<String, Row> afterV005 = Map.of();
    for (MigrationVersion version : seeds) {
      Map<String, Row> before = rows(jdbc);
      Set<DepartmentWeek> populated = new HashSet<>();
      before.values().stream().filter(row -> row.table().equals("shift")).forEach(row -> populated.add(row.week()));
      Databases.flyway(postgres, url, locations).target(version).load().migrate();
      Map<String, Row> after = rows(jdbc);
      boolean exception = version.equals(MigrationVersion.fromVersion("5"));
      if (exception) {
        beforeV005 = before;
        afterV005 = after;
      }
      Set<String> keys = new TreeSet<>(before.keySet());
      keys.addAll(after.keySet());
      for (String key : keys) {
        Row old = before.get(key);
        Row now = after.get(key);
        if (Objects.equals(old, now)) continue;
        List<DepartmentWeek> sides = new ArrayList<>();
        if (old != null) sides.add(old.week());
        if (now != null) sides.add(now.week());
        if (sides.stream().noneMatch(populated::contains)) continue;
        if (exception && sides.stream().allMatch(ICU_DEMO_WEEK::equals)) continue;
        violations.add("V" + version + " changed " + key);
      }
    }
    return new Run(violations, beforeV005, afterV005);
  }

  private static Map<String, Row> rows(JdbcTemplate jdbc) {
    Map<String, Row> rows = new HashMap<>();
    jdbc.query("SELECT id, department_id, starts_at, version, to_jsonb(s)::text AS json FROM shift s", rs -> {
      UUID id = rs.getObject("id", UUID.class);
      rows.put("shift " + id, new Row("shift", id, id,
          week(rs.getObject("department_id", UUID.class), rs.getObject("starts_at", OffsetDateTime.class)),
          rs.getLong("version"), rs.getString("json")));
    });
    jdbc.query("SELECT id, shift_id, department_id, shift_starts_at, to_jsonb(a)::text AS json FROM assignment a", rs -> {
      UUID id = rs.getObject("id", UUID.class);
      rows.put("assignment " + id, new Row("assignment", id, rs.getObject("shift_id", UUID.class),
          week(rs.getObject("department_id", UUID.class), rs.getObject("shift_starts_at", OffsetDateTime.class)),
          null, rs.getString("json")));
    });
    return rows;
  }

  private static DepartmentWeek week(UUID department, OffsetDateTime start) {
    return new DepartmentWeek(department, BerlinWeek.containing(start.toInstant()).monday());
  }

  private static Map<String, Row> ofShift(Map<String, Row> rows, UUID shift) {
    Map<String, Row> own = new HashMap<>();
    rows.forEach((key, row) -> {
      if (row.shiftId().equals(shift)) own.put(key, row);
    });
    return own;
  }

  private static int count(JdbcTemplate jdbc, String sql) {
    return Objects.requireNonNull(jdbc.queryForObject(sql, Integer.class));
  }
}
