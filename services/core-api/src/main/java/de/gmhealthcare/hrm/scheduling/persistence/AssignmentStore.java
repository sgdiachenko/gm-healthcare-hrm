package de.gmhealthcare.hrm.scheduling.persistence;

import de.gmhealthcare.hrm.shared.persistence.SqlValues;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Assignment rows by identity, the manual insert and the one-way removal. The by-ID lookups, the insert and the removal
 * update are the only direct uses of the {@code assignment} table: every count and rule input reads the view
 * {@code active_assignment} (ADR-0012 addendum, SPEC-06-AC-45). The lookups see removed rows on purpose: replay and the
 * assignment-ID namespace cover them (ADR-0012 section 7).
 */
@Repository
public class AssignmentStore {
    private final JdbcTemplate jdbc;

    public AssignmentStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** The replay lookup before the locks. */
    public Optional<Stored> find(UUID assignmentId) {
        return read(assignmentId);
    }

    /**
     * The same read again after the locks, as a fresh statement: a replay that waited on the shift lock finds the
     * winner's row here (ADR-0002 section 6). Its own method, because a test binding replaces exactly this call.
     */
    public Optional<Stored> findAfterLocks(UUID assignmentId) {
        return read(assignmentId);
    }

    /** The assignment of that shift with that ID, for the reconciliation read. */
    public Optional<Stored> findInShift(UUID shiftId, UUID assignmentId) {
        return read(assignmentId).filter(stored -> stored.shiftId().equals(shiftId));
    }

    /**
     * Inserts one MANUAL row. The department and the interval are copied from the locked shift row, so the composite
     * keys keep them equal to the shift (ADR-0002 sections 3 and 5).
     */
    public void insertManual(UUID assignmentId, UUID shiftId, UUID employeeId, Instant confirmedAt, UUID confirmedBy,
                             long expectedShiftVersion) {
        jdbc.update("""
                INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id,
                                        source, confirmed_at, confirmed_by_user_id, expected_shift_version)
                SELECT ?, id, department_id, starts_at, ends_at, ?, 'MANUAL', ?, ?, ? FROM shift WHERE id = ?
                """, assignmentId, employeeId, SqlValues.parameter(confirmedAt), confirmedBy, expectedShiftVersion,
                shiftId);
    }

    /**
     * Marks one active assignment removed. The guard {@code removed_at IS NULL} and the database trigger make the change
     * one-way; the row, its ID and its confirmation fields are never touched. Returns the rows changed (1 or 0).
     */
    public int markRemoved(UUID assignmentId, Instant removedAt, UUID removedBy, String reason) {
        return jdbc.update("""
                UPDATE assignment SET removed_at = ?, removed_by_user_id = ?, removal_reason = ?
                WHERE id = ? AND removed_at IS NULL
                """, SqlValues.parameter(removedAt), removedBy, reason, assignmentId);
    }

    /** The one mechanism that changes {@code shift.version}: exactly +1 in a transaction that adds assignments. */
    public void raiseShiftVersion(UUID shiftId) {
        jdbc.update("UPDATE shift SET version = version + 1 WHERE id = ?", shiftId);
    }

    private Optional<Stored> read(UUID assignmentId) {
        return jdbc.query("""
                SELECT id, shift_id, employee_id, source, confirmed_by_user_id, expected_shift_version, confirmed_at,
                       removed_at, removed_by_user_id, removal_reason
                FROM assignment WHERE id = ?
                """, (rs, row) -> new Stored(rs.getObject("id", UUID.class), rs.getObject("shift_id", UUID.class),
                rs.getObject("employee_id", UUID.class), rs.getString("source"),
                rs.getObject("confirmed_by_user_id", UUID.class),
                rs.getObject("expected_shift_version") == null ? null : rs.getLong("expected_shift_version"),
                SqlValues.instant(rs, "confirmed_at"),
                rs.getObject("removed_at") == null ? null : SqlValues.instant(rs, "removed_at"),
                rs.getObject("removed_by_user_id", UUID.class), rs.getString("removal_reason")), assignmentId)
                .stream().findFirst();
    }

    public record Stored(UUID id, UUID shiftId, UUID employeeId, String source, UUID confirmedByUserId,
                         Long expectedShiftVersion, Instant confirmedAt, Instant removedAt, UUID removedByUserId,
                         String removalReason) {
        public boolean removed() {
            return removedAt != null;
        }
    }
}
