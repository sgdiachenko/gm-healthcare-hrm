package de.gmhealthcare.hrm.scheduling.persistence;

import de.gmhealthcare.hrm.scheduling.api.ConfirmedAssignment;
import de.gmhealthcare.hrm.shared.PermittedDepartments;
import de.gmhealthcare.hrm.shared.persistence.SqlValues;
import de.gmhealthcare.hrm.shared.time.TimeRange;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Shift and assignment reads. Week bounds arrive as instants; no statement converts to a time zone. */
@Repository
public class ShiftQueries {
    private static final String SHIFT_COLUMNS = """
            SELECT id, department_id, starts_at, ends_at, shift_type, required_role_code,
                   required_qualification_code, required_headcount, version
            FROM shift
            """;
    private static final RowMapper<ShiftRow> SHIFT = (rs, row) -> new ShiftRow(
            rs.getObject("id", UUID.class), rs.getObject("department_id", UUID.class), time(rs, "starts_at", "ends_at"),
            rs.getString("shift_type"), rs.getString("required_role_code"),
            rs.getString("required_qualification_code"), rs.getInt("required_headcount"), rs.getLong("version"));

    private final JdbcTemplate jdbc;

    public ShiftQueries(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<ShiftRow> startingIn(PermittedDepartments scope, UUID departmentId, TimeRange range) {
        return jdbc.query(SHIFT_COLUMNS + """
                WHERE department_id = ? AND department_id = ANY(?) AND starts_at >= ? AND starts_at < ?
                ORDER BY starts_at, id
                """, SHIFT, departmentId, SqlValues.uuids(scope.ids()),
                SqlValues.parameter(range.start()), SqlValues.parameter(range.end()));
    }

    public Optional<ShiftRow> find(PermittedDepartments scope, UUID shiftId) {
        return jdbc.query(SHIFT_COLUMNS + "WHERE id = ? AND department_id = ANY(?)", SHIFT,
                shiftId, SqlValues.uuids(scope.ids())).stream().findFirst();
    }

    /** The version, required headcount and assigned count of one shift, read fresh in the caller's transaction. */
    public Optional<Occupancy> occupancy(UUID shiftId) {
        return jdbc.query("""
                SELECT s.version, s.required_headcount,
                       (SELECT count(*) FROM active_assignment a WHERE a.shift_id = s.id) AS assigned
                FROM shift s WHERE s.id = ?
                """, (rs, row) -> new Occupancy(rs.getLong("version"), rs.getInt("required_headcount"),
                rs.getInt("assigned")), shiftId).stream().findFirst();
    }

    /**
     * The active assignment of each assigned employee (employee ID to assignment ID), by shift ID, for the
     * department's shifts that start in the range.
     */
    public Map<UUID, Map<UUID, UUID>> assigneesStartingIn(PermittedDepartments scope, UUID departmentId,
                                                          TimeRange range) {
        Map<UUID, Map<UUID, UUID>> assignees = new HashMap<>();
        jdbc.query("""
                SELECT id, shift_id, employee_id FROM active_assignment
                WHERE department_id = ? AND department_id = ANY(?) AND shift_starts_at >= ? AND shift_starts_at < ?
                """, rs -> {
            assignees.computeIfAbsent(rs.getObject("shift_id", UUID.class), id -> new HashMap<>())
                    .put(rs.getObject("employee_id", UUID.class), rs.getObject("id", UUID.class));
        }, departmentId, SqlValues.uuids(scope.ids()),
                SqlValues.parameter(range.start()), SqlValues.parameter(range.end()));
        return assignees;
    }

    /** Assignments, by employee ID, to the department's shifts that start in the range. */
    public Map<UUID, List<ConfirmedAssignment>> assignmentsStartingIn(PermittedDepartments scope, UUID departmentId,
                                                                      TimeRange range) {
        return assignments("""
                SELECT employee_id, shift_id, shift_starts_at, shift_ends_at FROM active_assignment
                WHERE department_id = ? AND department_id = ANY(?) AND shift_starts_at >= ? AND shift_starts_at < ?
                """, departmentId, SqlValues.uuids(scope.ids()),
                SqlValues.parameter(range.start()), SqlValues.parameter(range.end()));
    }

    /**
     * The assignments the rules read for a candidate list: those starting in the shift's week, and those on either
     * side of it that end less than the minimum rest before the shift starts or start less than that after it ends.
     * Called with employees of the shift that a scoped lookup found.
     */
    public Map<UUID, List<ConfirmedAssignment>> evaluationAssignmentsUnscoped(Collection<UUID> employeeIds,
                                                                              TimeRange week, TimeRange shift,
                                                                              Duration minimumRest) {
        return assignments("""
                SELECT employee_id, shift_id, shift_starts_at, shift_ends_at FROM active_assignment
                WHERE employee_id = ANY(?)
                  AND ((shift_starts_at >= ? AND shift_starts_at < ?) OR (shift_starts_at < ? AND shift_ends_at > ?))
                """, SqlValues.uuids(employeeIds),
                SqlValues.parameter(week.start()), SqlValues.parameter(week.end()),
                SqlValues.parameter(shift.end().plus(minimumRest)),
                SqlValues.parameter(shift.start().minus(minimumRest)));
    }

    private Map<UUID, List<ConfirmedAssignment>> assignments(String sql, Object... parameters) {
        Map<UUID, List<ConfirmedAssignment>> assignments = new HashMap<>();
        jdbc.query(sql, rs -> {
            assignments.computeIfAbsent(rs.getObject("employee_id", UUID.class), id -> new ArrayList<>())
                    .add(new ConfirmedAssignment(rs.getObject("shift_id", UUID.class),
                            time(rs, "shift_starts_at", "shift_ends_at")));
        }, parameters);
        return assignments;
    }

    private static TimeRange time(ResultSet rs, String start, String end) throws SQLException {
        return new TimeRange(SqlValues.instant(rs, start), SqlValues.instant(rs, end));
    }

    public record Occupancy(long version, int requiredHeadcount, int assigned) {}

    public record ShiftRow(UUID id, UUID departmentId, TimeRange time, String shiftType, String requiredRole,
                           String requiredQualification, int requiredHeadcount, long version) {}
}
