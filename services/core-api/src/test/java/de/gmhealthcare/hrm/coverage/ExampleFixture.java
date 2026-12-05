package de.gmhealthcare.hrm.coverage;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static de.gmhealthcare.hrm.support.Fixtures.utc;

import de.gmhealthcare.hrm.support.Fixtures;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

/**
 * The pre-confirmation ICU state without the demo seed: people and shifts as the directory and shifts examples list
 * them, and the availability and absence facts that no read exposes written out here by hand.
 */
final class ExampleFixture {
  private static final List<String> UNTIL_WEDNESDAY = List.of("Lea Schäfer", "Moritz Stein", "Frieda Brandt");
  private static final List<String> AWAY_ALL_WEEK = List.of("Tim Heinrich", "Mia Krause", "Jan Möller");

  private ExampleFixture() {}

  static void insert(JdbcTemplate jdbc) {
    Fixtures f = new Fixtures(jdbc);
    f.base();
    for (JsonNode person : Examples.value("EmployeesIcu")) {
      String id = person.path("id").asString();
      String name = person.path("displayName").asString();
      jdbc.update("INSERT INTO employee (id, department_id, display_name, job_role_code, active) "
          + "VALUES (?::uuid, ?::uuid, ?, ?, ?)", id, ICU, name, person.path("role").asString(),
          person.path("active").asBoolean());
      for (JsonNode q : person.path("qualifications")) {
        f.qualification(id, q.path("code").asString(), utc(q.path("validFrom").asString()),
            q.has("validUntil") ? utc(q.path("validUntil").asString()) : null);
      }
      f.availability(id, utc("2026-11-30T00:00:00Z"),
          utc(UNTIL_WEDNESDAY.contains(name) ? "2026-12-02T23:00:00Z" : "2026-12-07T05:00:00Z"));
      if (AWAY_ALL_WEEK.contains(name)) f.absence(id, utc("2026-11-29T23:00:00Z"), utc("2026-12-07T05:00:00Z"));
      if (name.equals("Clara Schulz")) f.absence(id, utc("2026-11-30T23:00:00Z"), utc("2026-12-01T03:00:00Z"));
    }
    for (JsonNode shift : Examples.value("ShiftsIcuWeekBeforeConfirmation")) {
      String id = shift.path("id").asString();
      f.shift(id, ICU, utc(shift.path("startsAt").asString()), utc(shift.path("endsAt").asString()),
          shift.path("shiftType").asString(), shift.path("requiredHeadcount").asInt(),
          Long.parseLong(shift.path("version").asString()));
      shift.path("assignedEmployees").forEach(person -> f.assign(id, person.path("id").asString()));
    }
  }
}
