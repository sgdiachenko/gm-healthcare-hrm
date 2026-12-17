package de.gmhealthcare.hrm.audit.api;

import de.gmhealthcare.hrm.audit.persistence.AuditStore;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * The one operation that appends audit rows. It joins the write transaction of its caller and raises before any
 * statement when there is none, so an audit row never exists without the write it describes (SPEC-01-AC-123,
 * SPEC-01-AC-188). Rows hold IDs, an action and a trace ID; no name and no free text.
 */
@Service
public class AuditLog {
    public enum Action { ASSIGNMENT_CONFIRMED, PROPOSAL_ASSIGNMENT_APPLIED, ASSIGNMENT_REMOVED }

    private final AuditStore store;

    public AuditLog(AuditStore store) {
        this.store = store;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void append(Instant occurredAt, UUID actorUserId, Action action, UUID assignmentId, UUID optimizationId,
                       String traceId) {
        append(occurredAt, actorUserId, action, assignmentId, optimizationId, traceId, null);
    }

    /** The removal row also carries the reason category, a closed value and never free text (NULL where none). */
    @Transactional(propagation = Propagation.MANDATORY)
    public void append(Instant occurredAt, UUID actorUserId, Action action, UUID assignmentId, UUID optimizationId,
                       String traceId, String reasonCategory) {
        Objects.requireNonNull(occurredAt);
        Objects.requireNonNull(actorUserId);
        Objects.requireNonNull(action);
        Objects.requireNonNull(assignmentId);
        Objects.requireNonNull(traceId);
        store.insert(occurredAt, actorUserId, action.name(), assignmentId, optimizationId, traceId, reasonCategory);
    }
}
