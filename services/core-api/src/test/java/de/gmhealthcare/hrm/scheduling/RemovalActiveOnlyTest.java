package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.scheduling.RemovalSupport.candidate;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.confirm;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.json;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.plannedMinutes;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.problem;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.remove;
import static de.gmhealthcare.hrm.scheduling.RemovalSupport.shiftSummary;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import de.gmhealthcare.hrm.support.Databases;
import de.gmhealthcare.hrm.support.Fixtures;
import de.gmhealthcare.hrm.support.TestClock;
import java.net.http.HttpResponse;
import java.sql.SQLException;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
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
import tools.jackson.databind.JsonNode;

/**
 * Only active assignments count after a removal (SPEC-06-AC-41 to AC-47, AC-160; BR-003, BR-006, BR-007, BR-010;
 * AC-027) and the same employee can be assigned again (AC-46). Every rule is read through the live endpoints, so a
 * removed row that any rule still read would show here (R2 of the plan). Written before the code exists (S2).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@Import(TestClock.Config.class)
class RemovalActiveOnlyTest {
  @Container
  static final PostgreSQLContainer<?> postgres = Databases.container();
  private static JdbcTemplate owner;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) throws SQLException {
    String url = Databases.create(postgres, "removalreads");
    Databases.flyway(postgres, url, Databases.SCHEMA).load().migrate();
    owner = Databases.owner(postgres, url);
    new Fixtures(owner).base();
    Fixtures.application(properties, postgres, url, Databases.SCHEMA);
  }

  @Value("${local.server.port}") int port;
  private Scene scene;
  private Api mara;

  @BeforeEach
  void signIn() throws Exception {
    TestClock.reset();
    scene = new Scene(owner);
    mara = Api.signedIn(port, "mara");
  }

  @AfterEach
  void reset() {
    TestClock.reset();
  }

  private static List<String> reasons(JsonNode candidate) {
    return candidate.path("reasonCodes").valueStream().map(JsonNode::asString).toList();
  }

  // ---- SPEC-06-AC-41, AC-160: the week read ---------------------------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-41, AC-160 the week read drops the person, counts one less, raises the version, and every entry carries its assignmentId")
  void ac41_ac160_theWeekReadShowsOnlyActiveAssignments() throws Exception {
    String shift = scene.wednesday(3, 1);
    String anna = scene.fit("Anna Active");
    String ben = scene.fit("Ben Active");
    String carl = scene.fit("Carl Active");
    String annaRow = scene.seed(shift, anna);
    String benRow = scene.seed(shift, ben);
    String carlRow = scene.seed(shift, carl);

    JsonNode before = shiftSummary(mara, shift);
    assertThat(before.path("assignedHeadcount").asInt()).isEqualTo(3);
    assertThat(before.path("staffingGap").asInt()).isZero();
    Map<String, String> byEmployee = new HashMap<>();
    for (JsonNode entry : before.path("assignedEmployees")) {
      assertThat(entry.propertyNames()).containsExactlyInAnyOrder("id", "assignmentId", "displayName");
      byEmployee.put(entry.path("id").asString(), entry.path("assignmentId").asString());
    }
    assertThat(byEmployee).containsEntry(anna, annaRow).containsEntry(ben, benRow).containsEntry(carl, carlRow);

    assertThat(remove(mara, shift, annaRow, "1", "UNAVAILABLE").statusCode()).isEqualTo(201);

    JsonNode after = shiftSummary(mara, shift);
    assertThat(after.path("assignedHeadcount").asInt()).isEqualTo(2);
    assertThat(after.path("staffingGap").asInt()).isEqualTo(1);
    assertThat(after.path("requiredHeadcount").asInt()).isEqualTo(3);
    assertThat(after.path("version").asString()).isEqualTo("2");
    Map<String, String> remaining = new HashMap<>();
    for (JsonNode entry : after.path("assignedEmployees")) {
      remaining.put(entry.path("id").asString(), entry.path("assignmentId").asString());
    }
    assertThat(remaining).as("the person is absent, the others keep their assignmentId")
        .containsOnlyKeys(ben, carl).containsEntry(ben, benRow).containsEntry(carl, carlRow);
    assertThat(mara.read("shifts/" + shift + "/candidates").path("shiftVersion").asString()).isEqualTo("2");

    // The last two: the gap never exceeds the required headcount.
    assertThat(remove(mara, shift, benRow, "2", "OTHER").statusCode()).isEqualTo(201);
    assertThat(remove(mara, shift, carlRow, "3", "OTHER").statusCode()).isEqualTo(201);
    JsonNode empty = shiftSummary(mara, shift);
    assertThat(empty.path("assignedHeadcount").asInt()).isZero();
    assertThat(empty.path("staffingGap").asInt()).isEqualTo(3);
    assertThat(empty.path("assignedEmployees")).isEmpty();
    assertThat(empty.path("version").asString()).isEqualTo("4");
  }

  // ---- BR-003, BR-006, BR-007, BR-010: a removed row is ignored by each rule ------------------------------------------

  @Test
  @DisplayName("BR-003, SPEC-06-AC-44 a removed row is ignored by the capacity count of a confirmation")
  void br003_aRemovedRowDoesNotCountForCapacity() throws Exception {
    String shift = scene.wednesday(1, 1);
    String anna = scene.fit("Anna Test");
    String ben = scene.fit("Ben Test");
    String annaRow = scene.seed(shift, anna);
    problem(confirm(mara, shift, Scene.id(), ben, "1"), 409, "SHIFT_FULL");

    assertThat(remove(mara, shift, annaRow, "1", "UNAVAILABLE").statusCode()).isEqualTo(201);

    HttpResponse<String> confirmed = confirm(mara, shift, Scene.id(), ben, "2");
    assertThat(confirmed.statusCode()).as(confirmed.body()).isEqualTo(201);
    JsonNode summary = shiftSummary(mara, shift);
    assertThat(summary.path("assignedHeadcount").asInt()).isEqualTo(1);
    assertThat(summary.path("staffingGap").asInt()).isZero();
    assertThat(scene.activeAssignments(shift)).isEqualTo(1);
    assertThat(scene.removedAssignments(shift)).isEqualTo(1);
  }

  @Test
  @DisplayName("BR-006, SPEC-06-AC-42, AC-44 a removed row does not overlap: the candidate list and a confirmation ignore it")
  void br006_aRemovedRowDoesNotOverlap() throws Exception {
    String first = scene.shift("2026-12-09T06:00", "2026-12-09T14:00", 1, 1);
    String second = scene.shift("2026-12-09T10:00", "2026-12-09T18:00", 1, 1);
    String anna = scene.fit("Anna Test");
    String firstRow = scene.seed(first, anna);
    assertThat(reasons(candidate(mara, second, anna))).contains("OVERLAP");
    assertThat(candidate(mara, first, anna).path("eligible").asBoolean()).isFalse();

    assertThat(remove(mara, first, firstRow, "1", "MISTAKEN_ASSIGNMENT").statusCode()).isEqualTo(201);

    // The removed employee is eligible for the shift they left, and the removed row overlaps nothing of another shift.
    assertThat(candidate(mara, first, anna).path("eligible").asBoolean()).isTrue();
    assertThat(reasons(candidate(mara, first, anna))).doesNotContain("OVERLAP");
    assertThat(candidate(mara, second, anna).path("eligible").asBoolean()).isTrue();
    assertThat(reasons(candidate(mara, second, anna))).doesNotContain("OVERLAP");
    HttpResponse<String> confirmed = confirm(mara, second, Scene.id(), anna, "1");
    assertThat(confirmed.statusCode()).as(confirmed.body()).isEqualTo(201);
    assertThat(scene.activeAssignments(second)).isEqualTo(1);
  }

  @Test
  @DisplayName("BR-007, SPEC-06-AC-44 a removed row is ignored by the rest rule")
  void br007_aRemovedRowDoesNotCountForRest() throws Exception {
    String earlier = scene.shift("2026-12-08T22:00", "2026-12-09T04:00", 1, 1);
    String target = scene.wednesday(1, 1); // starts 2 h after the earlier shift ends
    String anna = scene.fit("Anna Test");
    String earlierRow = scene.seed(earlier, anna);
    assertThat(reasons(candidate(mara, target, anna))).contains("REST_VIOLATION");
    problem(confirm(mara, target, Scene.id(), anna, "1"), 409, "CANDIDATE_INELIGIBLE");

    assertThat(remove(mara, earlier, earlierRow, "1", "OTHER").statusCode()).isEqualTo(201);

    assertThat(reasons(candidate(mara, target, anna))).doesNotContain("REST_VIOLATION");
    assertThat(candidate(mara, target, anna).path("eligible").asBoolean()).isTrue();
    assertThat(confirm(mara, target, Scene.id(), anna, "1").statusCode()).isEqualTo(201);
  }

  @Test
  @DisplayName("BR-010, SPEC-06-AC-43, AC-44 a removed row is ignored by the weekly hours; no other week changes")
  void br010_aRemovedRowDoesNotCountForPlannedHours() throws Exception {
    String anna = scene.fit("Anna Test");
    String target = scene.wednesday(1, 1); // Wednesday 2026-12-09
    Map<String, String> rows = new HashMap<>();
    for (String day : List.of("07", "08", "10", "11", "12")) {
      rows.put(day, scene.seed(scene.shift("2026-12-" + day + "T06:00", "2026-12-" + day + "T14:00", 1, 1), anna));
    }
    String nextWeek = scene.shift("2026-12-15T06:00", "2026-12-15T14:00", 1, 1);
    scene.seed(nextWeek, anna);
    String removedShift = owner.queryForObject("SELECT shift_id::text FROM assignment WHERE id = ?::uuid",
        String.class, rows.get("12"));
    assertThat(plannedMinutes(mara, anna, "2026-12-07")).isEqualTo(2400);
    assertThat(reasons(candidate(mara, target, anna))).contains("WORKLOAD_LIMIT");

    assertThat(remove(mara, removedShift, rows.get("12"), "1", "UNAVAILABLE").statusCode()).isEqualTo(201);

    assertThat(plannedMinutes(mara, anna, "2026-12-07")).as("the week of the removed shift falls by 8 h")
        .isEqualTo(1920);
    assertThat(plannedMinutes(mara, anna, "2026-12-14")).as("another week is unchanged").isEqualTo(480);
    assertThat(reasons(candidate(mara, target, anna))).doesNotContain("WORKLOAD_LIMIT");
    assertThat(confirm(mara, target, Scene.id(), anna, "1").statusCode()).isEqualTo(201);
    assertThat(plannedMinutes(mara, anna, "2026-12-07")).isEqualTo(2400);
  }

  @Test
  @DisplayName("BR-010, SPEC-06-AC-43 a Sunday 22:00 shift leaves the week in which it starts, and no other week changes")
  void br010_aSundayNightShiftLeavesTheShiftStartBerlinWeek() throws Exception {
    TestClock.set(Instant.parse("2026-11-01T08:00:00Z"));
    String anna = scene.fit("Sunday Test");
    String sunday = scene.shift("2026-11-29T22:00", "2026-11-30T06:00", 1, 1);
    String monday = scene.shift("2026-11-30T20:00", "2026-11-30T23:00", 1, 1);
    String sundayRow = scene.seed(sunday, anna);
    scene.seed(monday, anna);
    assertThat(plannedMinutes(mara, anna, "2026-11-23")).isEqualTo(480);
    assertThat(plannedMinutes(mara, anna, "2026-11-30")).isEqualTo(180);

    assertThat(remove(mara, sunday, sundayRow, "1", "UNAVAILABLE").statusCode()).isEqualTo(201);

    assertThat(plannedMinutes(mara, anna, "2026-11-23")).as("the week of the Sunday start").isZero();
    assertThat(plannedMinutes(mara, anna, "2026-11-30")).as("the week of the shift's end is untouched").isEqualTo(180);
  }

  @Test
  @DisplayName("BR-010, SPEC-06-AC-43 a shift across the Europe/Berlin clock change leaves the week of its start by its elapsed minutes")
  void br010_aShiftAcrossTheClockChangeLeavesItsStartWeekByItsElapsedMinutes() throws Exception {
    TestClock.set(Instant.parse("2026-10-01T08:00:00Z"));
    String anna = scene.fit("Clock Test");
    String change = scene.shift("2026-10-24T22:00", "2026-10-25T06:00", 1, 1); // 9 h elapsed
    String later = scene.shift("2026-10-26T10:00", "2026-10-26T14:00", 1, 1);
    String changeRow = scene.seed(change, anna);
    scene.seed(later, anna);
    assertThat(plannedMinutes(mara, anna, "2026-10-19")).isEqualTo(540);
    assertThat(plannedMinutes(mara, anna, "2026-10-26")).isEqualTo(240);

    assertThat(remove(mara, change, changeRow, "1", "OTHER").statusCode()).isEqualTo(201);

    assertThat(plannedMinutes(mara, anna, "2026-10-19")).isZero();
    assertThat(plannedMinutes(mara, anna, "2026-10-26")).isEqualTo(240);
  }

  // ---- SPEC-06-AC-46, AC-47: assigned again ---------------------------------------------------------------------

  @Test
  @DisplayName("SPEC-06-AC-46 the removed person is confirmed again with a new assignmentId: 201, two rows, one active, three audit rows")
  void ac46_aRemovedPersonCanBeAssignedAgainWithANewIdentity() throws Exception {
    String shift = scene.wednesday(2, 1);
    String anna = scene.fit("Anna Test");
    String oldId = Scene.id();
    String newId = Scene.id();
    assertThat(confirm(mara, shift, oldId, anna, "1").statusCode()).isEqualTo(201);
    assertThat(remove(mara, shift, oldId, "2", "UNAVAILABLE").statusCode()).isEqualTo(201);

    HttpResponse<String> again = confirm(mara, shift, newId, anna, "3");

    assertThat(again.statusCode()).as(again.body()).isEqualTo(201);
    JsonNode summary = shiftSummary(mara, shift);
    assertThat(summary.path("assignedEmployees")).hasSize(1);
    assertThat(summary.path("assignedEmployees").get(0).path("id").asString()).isEqualTo(anna);
    assertThat(summary.path("assignedEmployees").get(0).path("assignmentId").asString()).as("never the removed ID")
        .isEqualTo(newId);
    assertThat(summary.path("assignedHeadcount").asInt()).isEqualTo(1);
    assertThat(summary.path("version").asString()).as("raised by 1 again").isEqualTo("4");
    assertThat(owner.queryForObject("SELECT count(*) FROM assignment WHERE shift_id = ?::uuid AND employee_id = ?::uuid",
        Integer.class, shift, anna)).isEqualTo(2);
    assertThat(scene.activeAssignments(shift)).isEqualTo(1);
    assertThat(scene.isRemoved(oldId)).isTrue();
    assertThat(scene.isRemoved(newId)).isFalse();
    assertThat(scene.audits(shift)).as("two confirmation rows and one removal row").isEqualTo(3);
    assertThat(scene.auditsOf(oldId, "ASSIGNMENT_CONFIRMED")).isEqualTo(1);
    assertThat(scene.auditsOf(oldId, "ASSIGNMENT_REMOVED")).isEqualTo(1);
    assertThat(scene.auditsOf(newId, "ASSIGNMENT_CONFIRMED")).isEqualTo(1);
    // The old identity still reads as removed; the new one reads as active.
    assertThat(json(mara.get("shifts/" + shift + "/assignments/" + oldId)).has("removedAt")).isTrue();
    assertThat(json(mara.get("shifts/" + shift + "/assignments/" + newId)).has("removedAt")).isFalse();
  }

  @Test
  @DisplayName("SPEC-06-AC-47 a person who holds an active assignment is still refused (OVERLAP), after an earlier removal too")
  void ac47_anActiveAssignmentStillRefusesTheSecondOne() throws Exception {
    String shift = scene.wednesday(3, 1);
    String anna = scene.fit("Anna Test");
    String oldId = Scene.id();
    assertThat(confirm(mara, shift, oldId, anna, "1").statusCode()).isEqualTo(201);
    assertThat(remove(mara, shift, oldId, "2", "OTHER").statusCode()).isEqualTo(201);
    assertThat(confirm(mara, shift, Scene.id(), anna, "3").statusCode()).isEqualTo(201);

    HttpResponse<String> second = confirm(mara, shift, Scene.id(), anna, "4");

    problem(second, 409, "CANDIDATE_INELIGIBLE");
    assertThat(json(second).path("reasonCodes").valueStream().map(JsonNode::asString).toList()).contains("OVERLAP");
    assertThat(scene.activeAssignments(shift)).isEqualTo(1);
    assertThat(scene.version(shift)).isEqualTo(4);
  }
}
