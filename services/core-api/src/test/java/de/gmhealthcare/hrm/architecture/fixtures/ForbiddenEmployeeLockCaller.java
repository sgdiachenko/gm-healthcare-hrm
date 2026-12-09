package de.gmhealthcare.hrm.architecture.fixtures;

import de.gmhealthcare.hrm.workforce.api.WorkforceLocks;
import java.util.List;
import java.util.UUID;

/** Negative control: a class outside Scheduling and Workforce that locks employee rows. Test code only. */
public final class ForbiddenEmployeeLockCaller {
    public void lock(WorkforceLocks locks, UUID employeeId) {
        locks.lockEmployees(List.of(employeeId));
    }
}
