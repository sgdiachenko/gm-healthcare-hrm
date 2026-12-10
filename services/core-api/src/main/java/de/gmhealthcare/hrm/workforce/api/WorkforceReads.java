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

    /** One employee of a department in scope; empty when the ID is unknown or belongs to another department. */
    Optional<Employee> employee(PermittedDepartments scope, UUID departmentId, UUID employeeId);

    /**
     * The employee's current facts, for a write that has locked the row after a scoped lookup found it. Joins the
     * caller's transaction and fails outside one; no web class may call this.
     */
    Optional<Employee> employeeUnscoped(UUID employeeId);

    /**
     * Availability and absences by employee ID. Callers pass only IDs that a scoped read returned, inside their own
     * transaction; no web class may call this.
     */
    Map<UUID, Period> periodsUnscoped(Collection<UUID> employeeIds);
}
