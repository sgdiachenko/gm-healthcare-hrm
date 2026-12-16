package de.gmhealthcare.hrm.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.scheduling.Scene;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * The schema side of assignment removal on the pinned PostgreSQL image (SPEC-06-AC-2, AC-34 to AC-40, AC-45 view, AC-47;
 * ADR-0012 sections 1 to 4 and its Verification rows 1, 2 and 6). Written before migration V007 exists (S2, red run):
 * columns, partial guards, the column-scoped grant, the two triggers, the audit table and the {@code active_assignment}
 * view. The effective-privilege catalog allow-list itself is in {@link SchemaIntegrationTest} (AC-39).
 */
@Testcontainers
class RemovalSchemaTest {
  private static final Set<String> REMOVAL_COLUMNS = Set.of("removed_at", "removed_by_user_id", "removal_reason");
  private static final String REMOVE = "UPDATE assignment SET removed_at = now(), "
      + "removed_by_user_id = 'd5000000-0000-4000-8000-000000000001', removal_reason = 'OTHER' WHERE id = ?::uuid";
  private static final String TRACE = "0123456789abcdef0123456789abcdef";

  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static String url;
  private static JdbcTemplate owner;
  private static Scene scene;

  @BeforeAll
  static void migrate() throws SQLException {
    url = Databases.create(postgres, "removalschema");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    scene = new Scene(owner);
  }

  private static Connection runtime() throws SQLException {
    return DriverManager.getConnection(url, "hrm_runtime", "synthetic-local-only");
  }

  /** The SQLSTATE of the statement run as the runtime role in its own connection; null when it succeeded. */
  private static String runtimeState(String sql, Object... parameters) {
    try (Connection connection = runtime(); PreparedStatement statement = connection.prepareStatement(sql)) {
      for (int i = 0; i < parameters.length; i++) statement.setObject(i + 1, parameters[i]);
      statement.execute();
      return null;
    } catch (SQLException failure) {
      return failure.getSQLState();
    }
  }

  /** The SQLSTATE of the failure of an owner statement; null when it succeeded. */
  private static String ownerState(Supplier<Integer> statement) {
    try {
      statement.get();
      return null;
    } catch (DataAccessException failure) {
      Throwable cause = failure;
      while (cause.getCause() != null) cause = cause.getCause();
      return cause instanceof SQLException sql ? sql.getSQLState() : "no-sqlstate";
    }
  }

  private String freshAssignment() {
    String shift = scene.wednesday(1, 1);
    return scene.seed(shift, scene.fit("Schema " + Scene.id()));
  }

  private int count(String sql, Object... parameters) {
    return owner.queryForObject(sql, Integer.class, parameters);
  }

  // ---- SPEC-06-AC-2, ADR-0012 section 1: the columns ------------------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-2, ADR-0012 section 1 assignment has the three nullable removal columns and an index on the actor")
  void ac2_theThreeRemovalColumnsExistAndAreNullable() {
    List<String> columns = owner.queryForList("SELECT column_name || ':' || data_type || ':' || is_nullable "
        + "FROM information_schema.columns WHERE table_name = 'assignment' AND column_name IN "
        + "('removed_at', 'removed_by_user_id', 'removal_reason') ORDER BY column_name", String.class);
    assertThat(columns).containsExactly("removal_reason:text:YES", "removed_at:timestamp with time zone:YES",
        "removed_by_user_id:uuid:YES");
    assertThat(count("SELECT count(*) FROM pg_indexes WHERE tablename = 'assignment' "
        + "AND indexdef LIKE '%(removed_by_user_id)%'")).as("index on removed_by_user_id").isEqualTo(1);
    assertThat(owner.queryForList("SELECT column_name FROM information_schema.columns "
        + "WHERE table_name = 'audit_record' AND column_name = 'reason_category' AND is_nullable = 'YES'",
        String.class)).as("audit_record.reason_category is nullable").hasSize(1);
  }

  // ---- SPEC-06-AC-40, AC-47, ADR-0012 section 2: the partial guards -------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-40, AC-47 the pair and the overlap guards apply to active rows only")
  void ac40_ac47_theGuardsArePartial() {
    assertThat(count("SELECT count(*) FROM pg_constraint WHERE conrelid = 'assignment'::regclass AND contype = 'x' "
        + "AND pg_get_constraintdef(oid) LIKE '%removed_at IS NULL%'")).as("partial exclusion constraint").isEqualTo(1);
    assertThat(count("SELECT count(*) FROM pg_constraint WHERE conrelid = 'assignment'::regclass AND contype = 'x'"))
        .as("the full one is gone").isEqualTo(1);
    assertThat(count("SELECT count(*) FROM pg_index i WHERE i.indrelid = 'assignment'::regclass AND i.indisunique "
        + "AND i.indpred IS NOT NULL AND pg_get_indexdef(i.indexrelid) LIKE '%(shift_id, employee_id)%'"))
        .as("partial unique index over the pair").isEqualTo(1);
    assertThat(count("SELECT count(*) FROM pg_constraint WHERE conrelid = 'assignment'::regclass AND contype = 'u' "
        + "AND pg_get_constraintdef(oid) LIKE '%(shift_id, employee_id)%'")).as("no full unique constraint left")
        .isZero();

    // Behaviour: a pair that was removed can be assigned again; a second active row for the pair cannot.
    String shift = scene.wednesday(1, 1);
    String employee = scene.fit("Guard Test");
    String first = scene.seed(shift, employee);
    assertThat(ownerState(() -> {
      scene.seed(shift, employee);
      return 1;
    })).as("a second active row for the pair").isIn("23505", "23P01");
    assertThat(ownerState(() -> owner.update(REMOVE, first))).isNull();
    String second = scene.seed(shift, employee);
    assertThat(ownerState(() -> owner.update(REMOVE, second))).isNull();
    scene.seed(shift, employee);
    assertThat(count("SELECT count(*) FROM assignment WHERE shift_id = ?::uuid AND employee_id = ?::uuid", shift,
        employee)).as("two removed rows and one active").isEqualTo(3);
    assertThat(count("SELECT count(*) FROM assignment WHERE shift_id = ?::uuid AND employee_id = ?::uuid "
        + "AND removed_at IS NULL", shift, employee)).isEqualTo(1);
  }

  @Test
  @DisplayName("SPEC-06-AC-40, AC-47 an overlapping assignment is refused over an active row and accepted over a removed one")
  void ac40_ac47_theOverlapGuardIsPartial() {
    String first = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
    String second = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
    String touching = scene.shift("2026-12-09T14:00", "2026-12-09T20:00", 1, 1);
    String employee = scene.fit("Overlap Guard");
    String row = scene.seed(first, employee);

    assertThat(ownerState(() -> {
      scene.seed(second, employee);
      return 1;
    })).as("overlap with an active row").isEqualTo("23P01");
    assertThat(ownerState(() -> {
      scene.seed(touching, employee);
      return 1;
    })).as("half-open touching intervals do not overlap").isNull();

    // A shift that overlaps only the first row (06:00 to 14:00), not the touching one (14:00 to 20:00).
    String third = scene.shift("2026-12-09T07:00", "2026-12-09T09:00", 1, 1);
    assertThat(ownerState(() -> {
      scene.seed(third, employee);
      return 1;
    })).as("overlap with the active first row").isEqualTo("23P01");
    assertThat(ownerState(() -> owner.update(REMOVE, row))).isNull();
    assertThat(ownerState(() -> {
      scene.seed(third, employee);
      return 1;
    })).as("overlap with a removed row").isNull();
  }

  // ---- SPEC-06-AC-38, ADR-0012 section 3: the column-scoped grant ----------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-38 the runtime role may update only the three removal columns and never delete: 42501")
  void ac38_theRuntimeRoleHasAColumnScopedUpdateAndNoDelete() {
    List<String> others = new ArrayList<>(owner.queryForList("SELECT column_name FROM information_schema.columns "
        + "WHERE table_name = 'assignment'", String.class));
    others.removeAll(REMOVAL_COLUMNS);
    assertThat(others).contains("id", "shift_id", "employee_id", "source", "confirmed_at", "expected_shift_version");
    for (String column : others) {
      assertThat(runtimeState("UPDATE assignment SET " + column + " = " + column + " WHERE false"))
          .as("UPDATE of " + column).isEqualTo("42501");
    }
    for (String column : REMOVAL_COLUMNS) {
      assertThat(runtimeState("UPDATE assignment SET " + column + " = " + column + " WHERE false"))
          .as("UPDATE of " + column + " is granted").isNull();
    }
    assertThat(runtimeState("UPDATE assignment SET removed_at = removed_at, source = source WHERE false"))
        .as("one forbidden column in a mixed statement").isEqualTo("42501");
    assertThat(runtimeState("DELETE FROM assignment WHERE false")).isEqualTo("42501");
    assertThat(runtimeState("TRUNCATE assignment")).isEqualTo("42501");
    assertThat(runtimeState("UPDATE department SET name = name WHERE false")).as("no UPDATE on department")
        .isEqualTo("42501");
    assertThat(runtimeState("UPDATE audit_record SET outcome = outcome WHERE false")).isEqualTo("42501");
  }

  @Test
  @DisplayName("SPEC-06-AC-38 the runtime role can remove an active row once, and cannot change the removed row")
  void ac38_theRuntimeRoleRemovesOnceAndCannotRewrite() {
    String row = freshAssignment();

    assertThat(runtimeState(REMOVE.replace("now()", "now()"), row)).as("the removal update").isNull();
    assertThat(scene.isRemoved(row)).isTrue();
    String reason = owner.queryForObject("SELECT removal_reason FROM assignment WHERE id = ?::uuid", String.class,
        row);
    assertThat(runtimeState("UPDATE assignment SET removal_reason = 'UNAVAILABLE' WHERE id = ?::uuid", row))
        .as("editing a removed row is refused by the trigger").isNotNull();
    assertThat(runtimeState("UPDATE assignment SET removed_at = NULL, removed_by_user_id = NULL, "
        + "removal_reason = NULL WHERE id = ?::uuid", row)).as("un-removal").isNotNull();
    assertThat(owner.queryForObject("SELECT removal_reason FROM assignment WHERE id = ?::uuid", String.class, row))
        .isEqualTo(reason);
    assertThat(scene.isRemoved(row)).isTrue();
  }

  // ---- SPEC-06-AC-38, ADR-0012 section 3: the triggers (any role, the owner included) -------------------------------

  @Test
  @DisplayName("SPEC-06-AC-38 the trigger refuses a partial set of the three columns and a category outside the three values")
  void ac38_aPartialSetOrAnInvalidCategoryIsRefused() {
    String row = freshAssignment();
    for (String statement : List.of(
        "UPDATE assignment SET removed_at = now() WHERE id = ?::uuid",
        "UPDATE assignment SET removed_by_user_id = 'd5000000-0000-4000-8000-000000000001' WHERE id = ?::uuid",
        "UPDATE assignment SET removal_reason = 'OTHER' WHERE id = ?::uuid",
        "UPDATE assignment SET removed_at = now(), removal_reason = 'OTHER' WHERE id = ?::uuid",
        "UPDATE assignment SET removed_by_user_id = 'd5000000-0000-4000-8000-000000000001', "
            + "removal_reason = 'OTHER' WHERE id = ?::uuid")) {
      assertThat(ownerState(() -> owner.update(statement, row))).as(statement).isNotNull();
      assertThat(scene.isRemoved(row)).as(statement).isFalse();
    }
    assertThat(ownerState(() -> owner.update("UPDATE assignment SET removed_at = now(), "
        + "removed_by_user_id = 'd5000000-0000-4000-8000-000000000001', removal_reason = 'SICK' WHERE id = ?::uuid",
        row))).as("a category outside the three values").isIn("23514", "P0001");
    assertThat(scene.isRemoved(row)).isFalse();
    for (String category : List.of("UNAVAILABLE", "MISTAKEN_ASSIGNMENT", "OTHER")) {
      String own = freshAssignment();
      assertThat(ownerState(() -> owner.update("UPDATE assignment SET removed_at = now(), "
          + "removed_by_user_id = 'd5000000-0000-4000-8000-000000000001', removal_reason = ? WHERE id = ?::uuid",
          category, own))).as(category).isNull();
    }
  }

  @Test
  @DisplayName("SPEC-06-AC-38 the trigger refuses un-removal, editing a removed row and editing any other column of an active row")
  void ac38_removalIsOneWayAndNothingElseChanges() {
    String removed = freshAssignment();
    assertThat(ownerState(() -> owner.update(REMOVE, removed))).isNull();
    for (String statement : List.of(
        "UPDATE assignment SET removed_at = NULL WHERE id = ?::uuid",
        "UPDATE assignment SET removed_at = NULL, removed_by_user_id = NULL, removal_reason = NULL WHERE id = ?::uuid",
        "UPDATE assignment SET removal_reason = 'UNAVAILABLE' WHERE id = ?::uuid",
        "UPDATE assignment SET removal_reason = NULL WHERE id = ?::uuid",
        "UPDATE assignment SET removed_at = removed_at + interval '1 minute' WHERE id = ?::uuid",
        "UPDATE assignment SET confirmed_at = confirmed_at + interval '1 minute' WHERE id = ?::uuid")) {
      assertThat(ownerState(() -> owner.update(statement, removed))).as("removed row: " + statement).isNotNull();
    }
    assertThat(scene.isRemoved(removed)).isTrue();
    assertThat(owner.queryForObject("SELECT removal_reason FROM assignment WHERE id = ?::uuid", String.class,
        removed)).isEqualTo("OTHER");

    String active = freshAssignment();
    assertThat(ownerState(() -> owner.update(
        "UPDATE assignment SET confirmed_at = confirmed_at + interval '1 minute' WHERE id = ?::uuid", active)))
        .as("a column other than the three on an active row").isNotNull();
    assertThat(ownerState(() -> owner.update("UPDATE assignment SET source = 'SEED' WHERE id = ?::uuid", active)))
        .isNotNull();
  }

  @Test
  @DisplayName("SPEC-06-AC-38 the owner role cannot delete an assignment row, active or removed")
  void ac38_theDeleteTriggerRefusesTheOwnerToo() {
    String active = freshAssignment();
    String removed = freshAssignment();
    assertThat(ownerState(() -> owner.update(REMOVE, removed))).isNull();

    assertThat(ownerState(() -> owner.update("DELETE FROM assignment WHERE id = ?::uuid", active)))
        .as("delete of an active row").isNotNull();
    assertThat(ownerState(() -> owner.update("DELETE FROM assignment WHERE id = ?::uuid", removed)))
        .as("delete of a removed row").isNotNull();
    assertThat(count("SELECT count(*) FROM assignment WHERE id IN (?::uuid, ?::uuid)", active, removed)).isEqualTo(2);
  }

  // ---- SPEC-06-AC-34, AC-36, ADR-0012 section 4: audit_record -----------------------------------------------------------

  private static String audit(String action, String assignmentId, String reason, String optimizationId) {
    return "INSERT INTO audit_record (occurred_at, actor_user_id, action, outcome, assignment_id, optimization_id, "
        + "trace_id, reason_category) VALUES (now(), 'd5000000-0000-4000-8000-000000000001', '" + action
        + "', 'SUCCEEDED', '" + assignmentId + "'::uuid, " + (optimizationId == null ? "NULL" : "'" + optimizationId
        + "'::uuid") + ", '" + TRACE + "', " + (reason == null ? "NULL" : "'" + reason + "'") + ")";
  }

  @Test
  @DisplayName("SPEC-06-AC-34, AC-36 audit_record accepts ASSIGNMENT_REMOVED, one row per assignment and action")
  void ac34_ac36_theAuditTableAcceptsOneRemovalRowAfterTheConfirmationRow() {
    String row = scene.assignWithSource(scene.wednesday(1, 1), scene.fit("Audit Test"), "MANUAL");

    assertThat(ownerState(() -> owner.update(audit("ASSIGNMENT_CONFIRMED", row, null, null)))).isNull();
    assertThat(ownerState(() -> owner.update(audit("ASSIGNMENT_REMOVED", row, "UNAVAILABLE", null))))
        .as("the removal row next to the confirmation row").isNull();
    assertThat(ownerState(() -> owner.update(audit("ASSIGNMENT_REMOVED", row, "UNAVAILABLE", null))))
        .as("UNIQUE (assignment_id, action): a second removal row").isEqualTo("23505");
    assertThat(ownerState(() -> owner.update(audit("ASSIGNMENT_CONFIRMED", row, null, null))))
        .as("a second confirmation row").isEqualTo("23505");
    assertThat(scene.auditsOf(row, "ASSIGNMENT_REMOVED")).isEqualTo(1);
    assertThat(scene.auditsOf(row, "ASSIGNMENT_CONFIRMED")).isEqualTo(1);
  }

  @Test
  @DisplayName("SPEC-06-AC-34, ADR-0012 section 4 a creation row of either kind is unique per assignment (review F3)")
  void ac34_aCreationRowOfEitherKindIsUniquePerAssignment() {
    assertThat(count("SELECT count(*) FROM pg_indexes WHERE tablename = 'audit_record' "
        + "AND indexname = 'audit_record_assignment_creation_key' AND indexdef LIKE '%UNIQUE%(assignment_id)%' "
        + "AND indexdef LIKE '%ASSIGNMENT_CONFIRMED%' AND indexdef LIKE '%PROPOSAL_ASSIGNMENT_APPLIED%'"))
        .as("partial unique index over the two creation actions").isEqualTo(1);
  }

  @Test
  @DisplayName("SPEC-06-AC-38 the runtime role holds no DELETE, no TRUNCATE and no table-wide UPDATE on assignment (review F13)")
  void ac38_theRuntimeRoleHasNoDeleteTruncateOrTableWideUpdate() {
    assertThat(owner.queryForObject("SELECT has_table_privilege('hrm_runtime', 'assignment', 'DELETE')", Boolean.class)).isFalse();
    assertThat(owner.queryForObject("SELECT has_table_privilege('hrm_runtime', 'assignment', 'TRUNCATE')", Boolean.class)).isFalse();
    assertThat(owner.queryForObject("SELECT has_table_privilege('hrm_runtime', 'assignment', 'UPDATE')", Boolean.class))
        .as("only the three columns, not the table").isFalse();
  }

  @Test
  @DisplayName("SPEC-06-AC-34 reason_category is nullable and holds one of the three values; the optimization_id check has a third branch")
  void ac34_theReasonCategoryAndTheActionChecksAreExhaustive() {
    String row = scene.assignWithSource(scene.wednesday(1, 1), scene.fit("Audit Check"), "MANUAL");
    String other = scene.assignWithSource(scene.wednesday(1, 1), scene.fit("Audit Check Two"), "MANUAL");

    assertThat(ownerState(() -> owner.update(audit("ASSIGNMENT_REMOVED", row, "FREE TEXT", null))))
        .as("a category outside the three values").isEqualTo("23514");
    assertThat(ownerState(() -> owner.update(audit("ASSIGNMENT_REMOVED", row, null, null))))
        .as("NULL when no category was given").isNull();
    assertThat(ownerState(() -> owner.update(audit("ASSIGNMENT_REMOVED", other, "OTHER",
        "99999999-9999-4999-8999-999999999999")))).as("a removal row carries no optimization_id").isEqualTo("23514");
    assertThat(ownerState(() -> owner.update(audit("NOT_AN_ACTION", other, null, null)))).isEqualTo("23514");
  }

  // ---- SPEC-06-AC-45, ADR-0012 section 6: the active view ------------------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-45 the active_assignment view lists active rows only and the runtime role may only select from it")
  void ac45_theActiveAssignmentViewHoldsOnlyActiveRows() {
    assertThat(count("SELECT count(*) FROM information_schema.views WHERE table_schema = 'public' "
        + "AND table_name = 'active_assignment'")).as("view active_assignment exists").isEqualTo(1);
    String shift = scene.wednesday(2, 1);
    String removed = scene.seed(shift, scene.fit("View Removed"));
    String active = scene.seed(shift, scene.fit("View Active"));
    assertThat(ownerState(() -> owner.update(REMOVE, removed))).isNull();

    assertThat(count("SELECT count(*) FROM active_assignment WHERE id = ?::uuid", active)).isEqualTo(1);
    assertThat(count("SELECT count(*) FROM active_assignment WHERE id = ?::uuid", removed)).isZero();
    assertThat(count("SELECT count(*) FROM active_assignment WHERE shift_id = ?::uuid", shift)).isEqualTo(1);
    List<String> columns = owner.queryForList("SELECT column_name FROM information_schema.columns "
        + "WHERE table_name = 'active_assignment'", String.class);
    assertThat(columns).contains("id", "shift_id", "department_id", "shift_starts_at", "shift_ends_at",
        "employee_id", "removed_at");

    assertThat(runtimeState("SELECT count(*) FROM active_assignment")).as("SELECT is granted").isNull();
    assertThat(runtimeState("DELETE FROM active_assignment WHERE false")).isEqualTo("42501");
    assertThat(runtimeState("UPDATE active_assignment SET removed_at = removed_at WHERE false")).isEqualTo("42501");
    assertThat(runtimeState("INSERT INTO active_assignment (id) VALUES (gen_random_uuid())")).isEqualTo("42501");
  }

  // ---- SPEC-06-AC-40, ADR-0012 Verification row 1: V007 on a database that already holds data ------------------------

  @Test
  @DisplayName("SPEC-06-AC-40 the removal migration applies on a database that holds V001 to V003 data and keeps every row active")
  void ac40_theMigrationAppliesOnAnExistingDatabase() throws SQLException {
    String migrationUrl = Databases.create(postgres, "removalmigration");
    Databases.flyway(postgres, migrationUrl, Databases.SCHEMA).target("3").load().migrate();
    JdbcTemplate before = Databases.owner(postgres, migrationUrl);
    new Fixtures(before).base();
    Scene local = new Scene(before);
    String shift = local.wednesday(2, 1);
    String anna = local.fit("Existing One");
    String ben = local.fit("Existing Two");
    local.seed(shift, anna);
    local.seed(shift, ben);
    assertThat(before.queryForObject("SELECT count(*) FROM information_schema.columns "
        + "WHERE table_name = 'assignment' AND column_name = 'removed_at'", Integer.class)).isZero();

    Databases.flyway(postgres, migrationUrl, Databases.SCHEMA).load().migrate();

    assertThat(before.queryForObject("SELECT count(*) FROM flyway_schema_history WHERE success AND version = '007'",
        Integer.class)).as("V007 applied").isEqualTo(1);
    assertThat(before.queryForObject("SELECT count(*) FROM assignment WHERE removed_at IS NULL "
        + "AND removed_by_user_id IS NULL AND removal_reason IS NULL", Integer.class)).isEqualTo(2);
    assertThat(before.queryForObject("SELECT count(*) FROM active_assignment", Integer.class)).isEqualTo(2);
    assertThat(ownerState(() -> {
      local.seed(shift, anna);
      return 1;
    })).as("the new guards hold on the migrated rows").isIn("23505", "23P01");
  }

  @Test
  @DisplayName("SPEC-06-AC-40 the removal migration applies on a demo database that already holds the seed V004 to V006")
  void ac40_theMigrationAppliesOnADemoDatabaseThatHoldsTheSeed() throws SQLException {
    String demoUrl = Databases.create(postgres, "removaldemo");
    Databases.flyway(postgres, demoUrl, Databases.SCHEMA, Databases.SEED).target("6").load().migrate();
    JdbcTemplate demo = Databases.owner(postgres, demoUrl);
    int rows = demo.queryForObject("SELECT count(*) FROM assignment", Integer.class);
    assertThat(rows).as("the seed holds assignments").isGreaterThan(0);

    Databases.flyway(postgres, demoUrl, Databases.SCHEMA, Databases.SEED).target("7").load().migrate();

    assertThat(demo.queryForObject("SELECT count(*) FROM flyway_schema_history WHERE success AND version = '007'",
        Integer.class)).isEqualTo(1);
    assertThat(demo.queryForObject("SELECT count(*) FROM assignment", Integer.class)).isEqualTo(rows);
    assertThat(demo.queryForObject("SELECT count(*) FROM active_assignment", Integer.class)).isEqualTo(rows);
    assertThat(demo.queryForObject("SELECT count(*) FROM assignment WHERE removed_at IS NOT NULL", Integer.class))
        .isZero();
  }
}
