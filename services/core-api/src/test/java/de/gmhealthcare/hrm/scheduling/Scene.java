package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static de.gmhealthcare.hrm.support.Fixtures.berlin;
import static de.gmhealthcare.hrm.support.Fixtures.utc;

import de.gmhealthcare.hrm.support.Fixtures;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/** Fresh synthetic rows for one test: random IDs, so tests in one database never meet each other's data. */
public final class Scene {
    public static final String MARA = "d5000000-0000-4000-8000-000000000001";
    public static final String TIMO = "d5000000-0000-4000-8000-000000000003";
    public static final String LENA = "d5000000-0000-4000-8000-000000000004";
    /** A Wednesday morning in the week of Monday 2026-12-07. */
    public static final String WEDNESDAY_START = "2026-12-09T06:00";
    public static final String WEDNESDAY_END = "2026-12-09T14:00";

    public final JdbcTemplate owner;
    public final Fixtures fixtures;

    public Scene(JdbcTemplate owner) {
        this.owner = owner;
        this.fixtures = new Fixtures(owner);
    }

    public static String id() {
        return UUID.randomUUID().toString();
    }

    /** An ICU shift of the given Berlin local times. */
    public String shift(String start, String end, int headcount, long version) {
        String id = id();
        fixtures.shift(id, ICU, berlin(start), berlin(end), "EARLY", headcount, version);
        return id;
    }

    public String wednesday(int headcount, long version) {
        return shift(WEDNESDAY_START, WEDNESDAY_END, headcount, version);
    }

    /** An active ICU nurse with the qualification and availability for all of 2026 to 2027. */
    public String fit(String name) {
        return fixtures.fit(id(), ICU, name);
    }

    public void assign(String shift, String employee) {
        fixtures.assign(shift, employee);
    }

    public int assignments(String shift) {
        return owner.queryForObject("SELECT count(*) FROM assignment WHERE shift_id = ?::uuid", Integer.class, shift);
    }

    public int assignmentsWithId(String assignmentId) {
        return owner.queryForObject("SELECT count(*) FROM assignment WHERE id = ?::uuid", Integer.class,
                assignmentId);
    }

    public int audits(String shift) {
        return owner.queryForObject("SELECT count(*) FROM audit_record WHERE assignment_id IN "
                + "(SELECT id FROM assignment WHERE shift_id = ?::uuid)", Integer.class, shift);
    }

    public long version(String shift) {
        return owner.queryForObject("SELECT version FROM shift WHERE id = ?::uuid", Long.class, shift);
    }

    public void deactivate(String employee) {
        owner.update("UPDATE employee SET active = false WHERE id = ?::uuid", employee);
    }

    public void changeRole(String employee, String role) {
        owner.update("UPDATE employee SET job_role_code = ? WHERE id = ?::uuid", role, employee);
    }

    public void expireQualification(String employee, String until) {
        owner.update("UPDATE employee_qualification SET valid_until = ? WHERE employee_id = ?::uuid", utc(until),
                employee);
    }

    public void dropQualifications(String employee) {
        owner.update("DELETE FROM employee_qualification WHERE employee_id = ?::uuid", employee);
    }

    public void dropAvailability(String employee) {
        owner.update("DELETE FROM employee_availability WHERE employee_id = ?::uuid", employee);
    }

    // ---- removal helpers (SPEC-06): rows keep their identity, so these read by assignment ID -------------------

    /** Inserts one SEED assignment and returns its ID (a row the removal path must treat like any other). */
    public String seed(String shift, String employee) {
        String id = id();
        owner.update("INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, "
                + "source, confirmed_at) SELECT ?::uuid, id, department_id, starts_at, ends_at, ?::uuid, 'SEED', "
                + "starts_at FROM shift WHERE id = ?::uuid", id, employee, shift);
        return id;
    }

    /** Inserts one assignment of the given source; MANUAL and OPTIMIZATION rows name the manager Mara as actor. */
    public String assignWithSource(String shift, String employee, String source) {
        String id = id();
        String actor = source.equals("SEED") ? null : MARA;
        Long version = source.equals("MANUAL") ? 1L : null;
        owner.update("INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, "
                + "employee_id, source, confirmed_at, confirmed_by_user_id, expected_shift_version) "
                + "SELECT ?::uuid, id, department_id, starts_at, ends_at, ?::uuid, ?, starts_at, ?::uuid, ? "
                + "FROM shift WHERE id = ?::uuid", id, employee, source, actor, version, shift);
        return id;
    }

    /** Assignments of the shift that are still active (not removed). */
    public int activeAssignments(String shift) {
        return owner.queryForObject("SELECT count(*) FROM assignment WHERE shift_id = ?::uuid AND removed_at IS NULL",
                Integer.class, shift);
    }

    public int removedAssignments(String shift) {
        return owner.queryForObject(
                "SELECT count(*) FROM assignment WHERE shift_id = ?::uuid AND removed_at IS NOT NULL", Integer.class,
                shift);
    }

    /** True when the assignment row has a removal time, false while it is active. */
    public boolean isRemoved(String assignmentId) {
        return owner.queryForObject("SELECT removed_at IS NOT NULL FROM assignment WHERE id = ?::uuid", Boolean.class,
                assignmentId);
    }

    public int auditsOf(String assignmentId, String action) {
        return owner.queryForObject("SELECT count(*) FROM audit_record WHERE assignment_id = ?::uuid AND action = ?",
                Integer.class, assignmentId, action);
    }

    public int allAudits() {
        return owner.queryForObject("SELECT count(*) FROM audit_record", Integer.class);
    }

    public int removalAudits(String shift) {
        return owner.queryForObject("SELECT count(*) FROM audit_record WHERE action = 'ASSIGNMENT_REMOVED' "
                + "AND assignment_id IN (SELECT id FROM assignment WHERE shift_id = ?::uuid)", Integer.class, shift);
    }
}
