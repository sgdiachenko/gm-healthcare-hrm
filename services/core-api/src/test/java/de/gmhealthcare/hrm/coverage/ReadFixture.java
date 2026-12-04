package de.gmhealthcare.hrm.coverage;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static de.gmhealthcare.hrm.support.Fixtures.OTHER;
import static de.gmhealthcare.hrm.support.Fixtures.berlin;

import de.gmhealthcare.hrm.support.Fixtures;
import org.springframework.jdbc.core.JdbcTemplate;

/** The behaviour fixture of the coverage reads: list-order pairs, week edges, clock changes and adjacent weeks. */
final class ReadFixture {
  static final String ZOE = "a1000000-0000-4000-8000-000000000011";
  static final String OEZLEM = "a1000000-0000-4000-8000-000000000000";
  static final String SAME_LOW = "7f000000-0000-4000-8000-000000000001";
  static final String SAME_HIGH = "80000000-0000-4000-8000-000000000001";
  static final String SUNDAY = "a1000000-0000-4000-8000-000000000012";
  static final String OVERLAPPING = "a1000000-0000-4000-8000-000000000013";
  static final String TIRED = "a1000000-0000-4000-8000-000000000014";
  static final String OCTOBER = "a1000000-0000-4000-8000-000000000015";
  static final String MARCH = "a1000000-0000-4000-8000-000000000016";
  static final String INACTIVE = "a1000000-0000-4000-8000-000000000017";
  static final String OUTSIDER = "a1000000-0000-4000-8000-000000000018";

  static final String MONDAY_EARLY = "5e000000-0000-4000-8000-000000000021";
  static final String EQUAL_LOW = "7f000000-0000-4000-8000-000000000021";
  static final String EQUAL_HIGH = "80000000-0000-4000-8000-000000000021";
  static final String LATER_LOW_ID = "1e000000-0000-4000-8000-000000000021";
  static final String SUNDAY_NIGHT = "5e000000-0000-4000-8000-000000000022";
  static final String BEFORE_WEEK = "5e000000-0000-4000-8000-000000000023";
  static final String OTHER_SHIFT = "5e000000-0000-4000-8000-000000000024";

  static final String ZOE_DEPARTMENT = "3c000000-0000-4000-8000-000000000001";
  static final String OEZLEM_DEPARTMENT = "3c000000-0000-4000-8000-000000000002";
  static final String SAME_DEPARTMENT_LOW = "7f000000-0000-4000-8000-000000000031";
  static final String SAME_DEPARTMENT_HIGH = "80000000-0000-4000-8000-000000000031";

  private ReadFixture() {}

  static void insert(JdbcTemplate jdbc) {
    Fixtures f = new Fixtures(jdbc);
    f.base();
    f.department(OEZLEM_DEPARTMENT, "OZ", "Özlem ward");
    f.department(ZOE_DEPARTMENT, "ZO", "Zoe ward");
    f.department(SAME_DEPARTMENT_HIGH, "S2", "Same ward");
    f.department(SAME_DEPARTMENT_LOW, "S1", "Same ward");
    f.user(7, "orla", "STAFFING_MANAGER", true, OEZLEM_DEPARTMENT, ZOE_DEPARTMENT, SAME_DEPARTMENT_HIGH,
        SAME_DEPARTMENT_LOW);

    f.fit(ZOE, ICU, "Zoe Adler");
    f.fit(OEZLEM, ICU, "Özlem Kaya");
    f.fit(SAME_HIGH, ICU, "Same Name");
    f.fit(SAME_LOW, ICU, "Same Name");
    f.fit(SUNDAY, ICU, "Sunday Only");
    f.fit(OVERLAPPING, ICU, "Over Lap");
    f.fit(TIRED, ICU, "Rest Short");
    f.fit(OCTOBER, ICU, "October Night");
    f.fit(MARCH, ICU, "March Night");
    f.employee(INACTIVE, ICU, "In Active", false);
    f.fit(OUTSIDER, OTHER, "Other Department");

    f.shift(BEFORE_WEEK, ICU, berlin("2026-11-29T22:00"), berlin("2026-11-30T06:30"), "NIGHT", 3, 1);
    f.shift("5e000000-0000-4000-8000-000000000025", ICU, berlin("2026-11-29T12:00"), berlin("2026-11-29T20:00"), "LATE", 3, 1);
    f.shift(MONDAY_EARLY, ICU, berlin("2026-11-30T06:00"), berlin("2026-11-30T14:00"), "EARLY", 3, 4);
    f.shift(EQUAL_HIGH, ICU, berlin("2026-12-02T06:00"), berlin("2026-12-02T14:00"), "EARLY", 1, 1);
    f.shift(EQUAL_LOW, ICU, berlin("2026-12-02T06:00"), berlin("2026-12-02T14:00"), "EARLY", 2, 1);
    f.shift(LATER_LOW_ID, ICU, berlin("2026-12-03T06:00"), berlin("2026-12-03T14:00"), "EARLY", 2, 1);
    f.shift(SUNDAY_NIGHT, ICU, berlin("2026-12-06T22:00"), berlin("2026-12-07T06:00"), "NIGHT", 2, 1);
    f.shift("5e000000-0000-4000-8000-000000000026", ICU, berlin("2026-10-24T22:00"), berlin("2026-10-25T06:00"), "NIGHT", 2, 1);
    f.shift("5e000000-0000-4000-8000-000000000027", ICU, berlin("2027-03-27T22:00"), berlin("2027-03-28T06:00"), "NIGHT", 2, 1);
    f.shift(OTHER_SHIFT, OTHER, berlin("2026-12-02T06:00"), berlin("2026-12-02T14:00"), "EARLY", 2, 1);

    f.assign(BEFORE_WEEK, OVERLAPPING);
    f.assign("5e000000-0000-4000-8000-000000000025", TIRED);
    f.assign(EQUAL_LOW, ZOE);
    f.assign(EQUAL_LOW, SAME_HIGH);
    f.assign(LATER_LOW_ID, OEZLEM);
    f.assign(SUNDAY_NIGHT, SUNDAY);
    f.assign("5e000000-0000-4000-8000-000000000026", OCTOBER);
    f.assign("5e000000-0000-4000-8000-000000000027", MARCH);
  }
}
