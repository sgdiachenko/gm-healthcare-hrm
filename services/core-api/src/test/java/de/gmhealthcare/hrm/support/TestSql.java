package de.gmhealthcare.hrm.support;

import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Owner-role fixture surgery that the assignment guards of ADR-0012 refuse by design (no `DELETE`, no change except a removal).
 * Test code only: it switches one trigger off around a fixture statement and always switches it back on.
 */
public final class TestSql {
    private TestSql() {}

    /** Runs {@code body} with the named trigger of {@code assignment} disabled, then enables it again. */
    public static void withAssignmentTriggerOff(JdbcTemplate owner, String trigger, Runnable body) {
        owner.execute("ALTER TABLE assignment DISABLE TRIGGER " + trigger);
        try {
            body.run();
        } finally {
            owner.execute("ALTER TABLE assignment ENABLE TRIGGER " + trigger);
        }
    }

    /** Deletes every assignment of a shift as the owner, bypassing the delete guard, to restore a shared fixture. */
    public static void deleteAssignmentsOfShift(JdbcTemplate owner, String shiftId) {
        withAssignmentTriggerOff(owner, "assignment_refuse_delete",
            () -> owner.update("DELETE FROM assignment WHERE shift_id = ?::uuid", shiftId));
    }
}
