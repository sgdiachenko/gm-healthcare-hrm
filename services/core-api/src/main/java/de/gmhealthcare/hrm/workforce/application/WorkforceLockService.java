package de.gmhealthcare.hrm.workforce.application;

import de.gmhealthcare.hrm.workforce.api.WorkforceLocks;
import de.gmhealthcare.hrm.workforce.persistence.WorkforceQueries;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkforceLockService implements WorkforceLocks {
    private final WorkforceQueries queries;

    public WorkforceLockService(WorkforceQueries queries) {
        this.queries = queries;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void lockEmployees(Collection<UUID> employeeIds) {
        Set<UUID> requested = new LinkedHashSet<>(employeeIds);
        if (!queries.lockEmployees(requested).equals(requested)) {
            throw new IllegalStateException("A requested employee row does not exist.");
        }
    }
}
