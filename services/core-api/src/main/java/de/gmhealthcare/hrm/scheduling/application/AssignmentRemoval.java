package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.ScopeGuard;
import de.gmhealthcare.hrm.shared.persistence.DatabaseFailure;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.TransactionException;

/**
 * The non-transactional boundary of removal (ADR-0002 section 8). It re-checks the role on the caller snapshot, calls the
 * transactional service through its proxy and only after a failed transaction has rolled back maps the SQLSTATE. It
 * never opens a transaction itself.
 */
@Service
public class AssignmentRemoval {
    private static final Logger LOG = LoggerFactory.getLogger(AssignmentRemoval.class);
    /** A deadlock and a lock wait that ran out: the lock order was meant to prevent them (SPEC-01-AC-110). */
    private static final Set<String> LOCK_STATES = Set.of("40P01", "55P03");

    private final AssignmentRemovalTransaction transaction;

    public AssignmentRemoval(AssignmentRemovalTransaction transaction) {
        this.transaction = transaction;
    }

    public RemoveOutcome remove(CallerSnapshot caller, RemoveCommand command) {
        if (!"STAFFING_MANAGER".equals(caller.role())) throw new ScopeGuard.RoleDeniedException();
        try {
            return transaction.remove(caller, command);
        } catch (RuntimeException failure) {
            boolean database = DatabaseFailure.hasSqlCause(failure) || failure instanceof DataAccessException
                    || failure instanceof TransactionException;
            if (!database) throw failure;
            String state = DatabaseFailure.sqlState(failure);
            if (state != null && LOCK_STATES.contains(state)) {
                LOG.error("locking_defect sqlstate={} traceId={}", state, command.traceId());
            }
            String cause = DatabaseFailure.cause(failure);
            return DatabaseFailure.temporary(failure) ? new RemoveOutcome.TemporarilyUnavailable(cause)
                    : new RemoveOutcome.InternalFailure(cause);
        }
    }
}
