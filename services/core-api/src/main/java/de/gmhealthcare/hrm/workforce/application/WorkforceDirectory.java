package de.gmhealthcare.hrm.workforce.application;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.ScopeGuard;
import de.gmhealthcare.hrm.workforce.api.Department;
import de.gmhealthcare.hrm.workforce.api.Employee;
import de.gmhealthcare.hrm.workforce.api.WorkforceReads;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The department list and directory reads of a caller, scoped in the use case and in the query. */
@Service
@Transactional(readOnly = true)
public class WorkforceDirectory {
    private final WorkforceReads workforce;

    public WorkforceDirectory(WorkforceReads workforce) {
        this.workforce = workforce;
    }

    public List<Department> departments(CallerSnapshot caller) {
        return workforce.departments(caller.scope());
    }

    public List<Employee> employees(CallerSnapshot caller, UUID departmentId) {
        ScopeGuard.requireRead(caller, departmentId);
        if (!workforce.departmentVisible(caller.scope(), departmentId)) throw new ScopeGuard.ScopeNotFoundException();
        return workforce.employees(caller.scope(), departmentId);
    }
}
