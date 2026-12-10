package de.gmhealthcare.hrm.workforce.application;

import de.gmhealthcare.hrm.shared.PermittedDepartments;
import de.gmhealthcare.hrm.workforce.api.Department;
import de.gmhealthcare.hrm.workforce.api.Employee;
import de.gmhealthcare.hrm.workforce.api.Period;
import de.gmhealthcare.hrm.workforce.api.WorkforceReads;
import de.gmhealthcare.hrm.workforce.persistence.WorkforceQueries;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Joins the caller's transaction and its isolation, or opens a read-only one of its own. */
@Service
@Transactional(readOnly = true)
public class WorkforceReadService implements WorkforceReads {
    private final WorkforceQueries queries;

    public WorkforceReadService(WorkforceQueries queries) {
        this.queries = queries;
    }

    @Override
    public List<Department> departments(PermittedDepartments scope) {
        return queries.departments(scope);
    }

    @Override
    public boolean departmentVisible(PermittedDepartments scope, UUID departmentId) {
        return queries.departmentVisible(scope, departmentId);
    }

    @Override
    public List<Employee> employees(PermittedDepartments scope, UUID departmentId) {
        return queries.employees(scope, departmentId);
    }

    @Override
    public Optional<Employee> employee(PermittedDepartments scope, UUID departmentId, UUID employeeId) {
        return queries.employee(scope, departmentId, employeeId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<Employee> employeeUnscoped(UUID employeeId) {
        return queries.employeeById(employeeId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY, readOnly = true)
    public Map<UUID, Period> periodsUnscoped(Collection<UUID> employeeIds) {
        return queries.periods(employeeIds);
    }
}
