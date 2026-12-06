package de.gmhealthcare.hrm.workforce.api;

import de.gmhealthcare.hrm.shared.PermittedDepartments;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Workforce facts for the read side. A row outside the caller's scope is simply not found. */
public interface WorkforceReads {
    /** Departments in scope, by name (Unicode code points), then ID. */
    List<Department> departments(PermittedDepartments scope);

    boolean departmentVisible(PermittedDepartments scope, UUID departmentId);

    /** Employees of a department in scope, inactive ones included, by display name (code points), then ID. */
    List<Employee> employees(PermittedDepartments scope, UUID departmentId);

    /**
     * Availability and absences by employee ID. Callers pass only IDs that a scoped read returned, inside their own
     * transaction; no web class may call this.
     */
    Map<UUID, Period> periodsUnscoped(Collection<UUID> employeeIds);
}
