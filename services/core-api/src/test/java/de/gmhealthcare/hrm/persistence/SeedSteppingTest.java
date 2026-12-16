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
  private static final UUID CARDIOLOGY = UUID.fromString("1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e");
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
    assertThat(run.violations()).containsExactly("V900 changed assignment e7000000-0000-4000-8000-000000000002");
  }

  @Test
  void demoSeedHoldsTheDeclaredContent() throws Exception {
    String url = Databases.create(postgres, "seed_content");
    var flyway = Databases.flyway(postgres, url, Databases.SCHEMA, Databases.SEED).load();
    flyway.migrate();
    flyway.validate();
    JdbcTemplate jdbc = Databases.owner(postgres, url);

    assertThat(jdbc.queryForList("SELECT version FROM flyway_schema_history ORDER BY installed_rank", String.class))
        .containsExactly("001", "002", "003", "004", "005", "006", "007", "008");
    assertThat(count(jdbc, "SELECT count(*) FROM department")).isEqualTo(3);
    assertThat(count(jdbc, "SELECT count(*) FROM employee")).isEqualTo(108);
    assertThat(count(jdbc, "SELECT count(*) FROM employee WHERE department_id = '" + ICU + "'")).isEqualTo(96);
    assertThat(jdbc.queryForList("SELECT display_name FROM employee WHERE id::text < 'a1000000-0000-4000-8000-000000000008' "
        + "AND department_id = '" + ICU + "' ORDER BY id", String.class))
        .containsExactly("Özlem Kaya", "Anna Becker", "Ben Hoffmann", "Clara Schulz", "David Wagner", "Eva Fischer",
            "Felix Weber", "Greta Neumann");
    // SPEC-01-AC-501: Cardiology and Emergency keep their six V004 rows; only Cardiology names change.
    assertThat(jdbc.queryForList("SELECT display_name FROM employee WHERE department_id = '" + CARDIOLOGY
        + "' AND active AND job_role_code = 'NURSE' ORDER BY id", String.class))
        .containsExactly("Katharina Vogt", "Maximiliane Schulte-Bergmannshoff", "Yusuf Demir", "Johanna Brandl",
            "Piotr Wiśniewski", "Aylin Çelik");
    assertThat(count(jdbc, "SELECT count(*) FROM employee WHERE display_name LIKE 'Synthetic Nurse %'")).isEqualTo(6);

    // SPEC-01-AC-502: Cardiology week 2026-11-30 is a small week with every coverage state.
    assertThat(starting(jdbc, CARDIOLOGY, ICU_DEMO_WEEK.monday())).isEqualTo(9);
    assertThat(count(jdbc, "SELECT count(*) FROM shift WHERE department_id = '" + CARDIOLOGY
        + "' AND starts_at < '2026-12-07T00:00:00Z'")).isEqualTo(9);
    assertThat(count(jdbc, "SELECT count(*) FROM shift WHERE department_id = '" + CARDIOLOGY
        + "' AND starts_at < '2026-12-07T00:00:00Z' AND required_headcount NOT BETWEEN 1 AND 4")).isZero();
    assertThat(jdbc.queryForList("SELECT s.required_headcount - count(a.id) FROM shift s LEFT JOIN assignment a "
        + "ON a.shift_id = s.id WHERE s.department_id = '" + CARDIOLOGY + "' AND s.starts_at < '2026-12-07T00:00:00Z' "
        + "GROUP BY s.id ORDER BY s.id", Integer.class))
        .containsExactly(0, 1, 0, 0, 2, 2, 0, 0, 0);

    // SPEC-01-AC-503: ICU week 2026-12-07 is populated, with filled shifts and gaps; Emergency has no shift.
    LocalDate next = ICU_DEMO_WEEK.monday().plusWeeks(1);
    assertThat(starting(jdbc, ICU, next)).isEqualTo(9);
    String nextWeek = "SELECT count(*) FROM shift s WHERE department_id = '" + ICU + "' AND starts_at >= '2026-12-06T23:00:00Z' "
        + "AND required_headcount %s (SELECT count(*) FROM assignment a WHERE a.shift_id = s.id)";
    assertThat(count(jdbc, nextWeek.formatted("="))).isPositive();
    assertThat(count(jdbc, nextWeek.formatted(">"))).isPositive();
    assertThat(count(jdbc, "SELECT count(*) FROM assignment WHERE department_id = '" + ICU
        + "' AND shift_starts_at >= '2026-12-06T23:00:00Z'")).isGreaterThan(150);
    assertThat(count(jdbc, "SELECT count(*) FROM shift")).isEqualTo(64);

    // V008: ICU and Cardiology weeks 2026-12-14 and 2026-12-21 are new department-weeks, each with shifts to fill and
    // shifts to remove from; the ICU week 2026-12-14 has gaps, the week 2026-12-21 repeats the staffing of week 2026-12-07.
    for (UUID department : List.of(ICU, CARDIOLOGY)) {
      for (LocalDate monday : List.of(LocalDate.of(2026, 12, 14), LocalDate.of(2026, 12, 21))) {
        assertThat(starting(jdbc, department, monday)).as("shifts %s %s", department, monday).isEqualTo(9);
      }
    }
    String laterIcu = "SELECT count(*) FROM shift s WHERE department_id = '" + ICU + "' AND starts_at >= '%s' AND starts_at < '%s' "
        + "AND required_headcount %s (SELECT count(*) FROM assignment a WHERE a.shift_id = s.id)";
    assertThat(count(jdbc, laterIcu.formatted("2026-12-13T23:00:00Z", "2026-12-20T23:00:00Z", ">"))).isPositive();
    assertThat(count(jdbc, laterIcu.formatted("2026-12-20T23:00:00Z", "2026-12-27T23:00:00Z", "="))).isPositive();
    assertThat(count(jdbc, "SELECT count(*) FROM assignment WHERE source = 'SEED' AND confirmed_at = '2026-12-13T12:00:00Z'"))
        .isGreaterThan(300);

    List<OffsetDateTime> starts = jdbc.queryForList("SELECT starts_at FROM shift WHERE department_id = '" + ICU
        + "' AND starts_at < '2026-12-06T23:00:00Z'", OffsetDateTime.class);
    BerlinWeek demo = new BerlinWeek(ICU_DEMO_WEEK.monday());
    assertThat(starts).hasSize(10).allMatch(start -> demo.holdsStart(start.toInstant()));
    assertThat(starts.stream().map(s -> LocalDate.ofInstant(s.toInstant(), BerlinWeek.ZONE)).distinct()).hasSize(7);
    assertThat(count(jdbc, "SELECT count(*) FROM shift WHERE department_id = '" + ICU + "' AND starts_at < '2026-12-06T23:00:00Z' "
        + "AND id <> '" + NIGHT + "' AND required_headcount NOT BETWEEN 24 AND 36")).isZero();
    assertThat(count(jdbc, "SELECT count(*) FROM shift s WHERE department_id = '" + ICU + "' AND id <> '" + NIGHT
        + "' AND required_headcount = (SELECT count(*) FROM assignment a WHERE a.shift_id = s.id)")).isPositive();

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
    assertThat(digest("V004__synthetic_demo_week.sql")).isEqualTo(V004_DIGEST);
  }

  /** Applied seeds are immutable: a demo database that ran one refuses to start after any edit, generated or not. */
  @Test
  void laterSeedsAreByteIdenticalToTheirAppliedContent() throws Exception {
    assertThat(digest("V005__synthetic_icu_demo_state.sql")).isEqualTo("151ad8d929ab13805a88c6d4530f3ab8b45b26a25ec90de9b9f777167fa30393");
    assertThat(digest("V006__synthetic_cardiology_and_next_week.sql")).isEqualTo("208ee5db0fda1372a5cf448acab5c8241b8aa7a3042da4ad1014bc4f11b760d2");
  }

  private String digest(String seed) throws Exception {
    try (var file = getClass().getResourceAsStream("/db/seed/" + seed)) {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(file.readAllBytes()));
    }
  }

  private static int starting(JdbcTemplate jdbc, UUID department, LocalDate monday) {
    BerlinWeek week = new BerlinWeek(monday);
    return (int) jdbc.queryForList("SELECT starts_at FROM shift WHERE department_id = '" + department + "'",
        OffsetDateTime.class).stream().filter(start -> week.holdsStart(start.toInstant())).count();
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
    jdbc.query("SELECT id, shift_id, department_id, shift_starts_at, (to_jsonb(a) - 'removed_at' - 'removed_by_user_id' - 'removal_reason')::text AS json FROM assignment a", rs -> {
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
