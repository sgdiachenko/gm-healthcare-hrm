package de.gmhealthcare.hrm.audit.persistence;

import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import de.gmhealthcare.hrm.shared.persistence.SqlValues;

/**
 * The only class that writes {@code audit_record}. The runtime role may insert and read only the generated key, so the
 * statement asks for no column back (ADR-0002 section 7).
 */
@Repository
public class AuditStore {
    private final JdbcTemplate jdbc;

    public AuditStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(Instant occurredAt, UUID actor, String action, UUID assignmentId, UUID optimizationId,
                       String traceId, String reasonCategory) {
        jdbc.update("""
                INSERT INTO audit_record (occurred_at, actor_user_id, action, outcome, assignment_id, optimization_id,
                                          trace_id, reason_category)
                VALUES (?, ?, ?, 'SUCCEEDED', ?, ?, ?, ?)
                """, SqlValues.parameter(occurredAt), actor, action, assignmentId, optimizationId, traceId,
                reasonCategory);
    }
}
