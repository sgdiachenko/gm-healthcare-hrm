package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.ScopeGuard;
import de.gmhealthcare.hrm.scheduling.api.ReasonCode;
import de.gmhealthcare.hrm.shared.persistence.DatabaseFailure;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.TransactionException;

/**
 * The non-transactional boundary of manual confirmation (ADR-0002 section 8). It re-checks the role on the caller
 * snapshot, calls the transactional service through its proxy, and only after a failed transaction has rolled back maps
 * the SQLSTATE and runs any re-read in a new transaction. It never opens a transaction itself.
 */
@Service
public class AssignmentConfirmation {
    private static final Logger LOG = LoggerFactory.getLogger(AssignmentConfirmation.class);
    /** Unique pair, exclusion constraint, composite key: the locks were meant to make these impossible. */
    private static final Set<String> CONSTRAINT_STATES = Set.of("23505", "23P01", "23503");
    /** A deadlock and a lock wait that ran out: the lock order was meant to prevent them (SPEC-01-AC-110). */
    private static final Set<String> LOCK_STATES = Set.of("40P01", "55P03");

    private final AssignmentConfirmationTransaction transaction;
    private final AssignmentReadService reads;

    public AssignmentConfirmation(AssignmentConfirmationTransaction transaction, AssignmentReadService reads) {
        this.transaction = transaction;
        this.reads = reads;
    }

    public ConfirmOutcome confirm(CallerSnapshot caller, ConfirmCommand command) {
        if (!"STAFFING_MANAGER".equals(caller.role())) throw new ScopeGuard.RoleDeniedException();
        try {
            return transaction.confirm(caller, command);
        } catch (RuntimeException failure) {
            return afterRollback(failure, caller, command);
        }
    }

    private ConfirmOutcome afterRollback(RuntimeException failure, CallerSnapshot caller, ConfirmCommand command) {
        boolean database = DatabaseFailure.hasSqlCause(failure) || failure instanceof DataAccessException
                || failure instanceof TransactionException;
        if (!database) throw failure;
        String state = DatabaseFailure.sqlState(failure);
        if (state != null && CONSTRAINT_STATES.contains(state)) return reread(state, caller, command);
        if (state != null && LOCK_STATES.contains(state)) lockingDefect(state, command);
        return failed(failure);
    }

    /** A constraint answered where a lock should have: log a locking defect, then answer from a fresh read. */
    private ConfirmOutcome reread(String state, CallerSnapshot caller, ConfirmCommand command) {
        lockingDefect(state, command);
        Optional<de.gmhealthcare.hrm.scheduling.persistence.AssignmentStore.Stored> stored;
        try {
            stored = reads.stored(command.assignmentId());
        } catch (RuntimeException failure) {
            return failed(failure);
        }
        if (stored.isPresent()) return AssignmentConfirmationTransaction.replayOrReused(caller, command, stored.get());
        return "23503".equals(state) ? new ConfirmOutcome.NotFound()
                : new ConfirmOutcome.Ineligible(List.of(ReasonCode.OVERLAP));
    }

    private static void lockingDefect(String state, ConfirmCommand command) {
        LOG.error("locking_defect sqlstate={} traceId={}", state, command.traceId());
    }

    private static ConfirmOutcome failed(RuntimeException failure) {
        String cause = DatabaseFailure.cause(failure);
        return DatabaseFailure.temporary(failure) ? new ConfirmOutcome.TemporarilyUnavailable(cause)
                : new ConfirmOutcome.InternalFailure(cause);
    }
}
