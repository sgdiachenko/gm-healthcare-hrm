package de.gmhealthcare.hrm.workforce.persistence;

import de.gmhealthcare.hrm.shared.PermittedDepartments;
import de.gmhealthcare.hrm.shared.persistence.SqlValues;
import de.gmhealthcare.hrm.shared.time.TimeRange;
import de.gmhealthcare.hrm.workforce.api.Department;
import de.gmhealthcare.hrm.workforce.api.Employee;
import de.gmhealthcare.hrm.workforce.api.Period;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Workforce SQL. Names order by the "C" collation, which is code-point order on a UTF8 database. */
@Repository
public class WorkforceQueries {
    private final JdbcTemplate jdbc;

    public WorkforceQueries(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Department> departments(PermittedDepartments scope) {
        return jdbc.query("SELECT id, name FROM department WHERE id = ANY(?) ORDER BY name COLLATE \"C\", id",
                (rs, row) -> new Department(rs.getObject("id", UUID.class), rs.getString("name")),
                SqlValues.uuids(scope.ids()));
    }

    public boolean departmentVisible(PermittedDepartments scope, UUID departmentId) {
        return !jdbc.queryForList("SELECT 1 FROM department WHERE id = ? AND id = ANY(?)",
                departmentId, SqlValues.uuids(scope.ids())).isEmpty();
    }

    /** Two statements for any number of employees. */
    public List<Employee> employees(PermittedDepartments scope, UUID departmentId) {
        Map<UUID, List<Employee.Qualification>> qualifications = new HashMap<>();
        jdbc.query("""
                SELECT q.employee_id, q.qualification_code, q.valid_from, q.valid_until
                FROM employee_qualification q JOIN employee e ON e.id = q.employee_id
                WHERE e.department_id = ? AND e.department_id = ANY(?)
                ORDER BY q.qualification_code COLLATE "C", q.valid_from
                """, rs -> {
            qualifications.computeIfAbsent(rs.getObject("employee_id", UUID.class), id -> new ArrayList<>())
                    .add(new Employee.Qualification(rs.getString("qualification_code"),
                            SqlValues.instant(rs, "valid_from"), SqlValues.instant(rs, "valid_until")));
        }, departmentId, SqlValues.uuids(scope.ids()));
        return jdbc.query("""
                SELECT id, display_name, department_id, job_role_code, active FROM employee
                WHERE department_id = ? AND department_id = ANY(?)
                ORDER BY display_name COLLATE "C", id
                """, (rs, row) -> {
            UUID id = rs.getObject("id", UUID.class);
            return new Employee(id, rs.getString("display_name"), rs.getObject("department_id", UUID.class),
                    rs.getString("job_role_code"), List.copyOf(qualifications.getOrDefault(id, List.of())),
                    rs.getBoolean("active"));
        }, departmentId, SqlValues.uuids(scope.ids()));
    }

    public Map<UUID, Period> periods(Collection<UUID> employeeIds) {
        Map<UUID, List<TimeRange>> availability = ranges("employee_availability", employeeIds);
        Map<UUID, List<TimeRange>> absences = ranges("employee_absence", employeeIds);
        Map<UUID, Period> periods = new LinkedHashMap<>();
        for (UUID id : employeeIds) {
            periods.put(id, new Period(id, List.copyOf(availability.getOrDefault(id, List.of())),
                    List.copyOf(absences.getOrDefault(id, List.of()))));
        }
        return periods;
    }

    private Map<UUID, List<TimeRange>> ranges(String table, Collection<UUID> employeeIds) {
        Map<UUID, List<TimeRange>> ranges = new HashMap<>();
        jdbc.query("SELECT employee_id, starts_at, ends_at FROM " + table
                        + " WHERE employee_id = ANY(?) ORDER BY starts_at, ends_at",
                rs -> {
                    ranges.computeIfAbsent(rs.getObject("employee_id", UUID.class), id -> new ArrayList<>())
                            .add(new TimeRange(SqlValues.instant(rs, "starts_at"), SqlValues.instant(rs, "ends_at")));
                }, SqlValues.uuids(employeeIds));
        return ranges;
    }
}
