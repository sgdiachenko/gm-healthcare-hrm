package de.gmhealthcare.hrm.scheduling.persistence;

import de.gmhealthcare.hrm.shared.persistence.SqlValues;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * The shift row lock of a write: one statement per set, {@code ORDER BY id FOR NO KEY UPDATE}, so PostgreSQL's uuid
 * order fixes the lock order (ADR-0002 section 2). It returns IDs only, so no entity can be refreshed by accident.
 */
@Repository
public class ShiftLock {
    private final JdbcTemplate jdbc;

    public ShiftLock(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Fails when a requested shift does not exist; the caller's transaction then rolls back. */
    public void lock(Collection<UUID> shiftIds) {
        Set<UUID> requested = new LinkedHashSet<>(shiftIds);
        Set<UUID> locked = new LinkedHashSet<>(jdbc.queryForList(
                "SELECT id FROM shift WHERE id = ANY(?) ORDER BY id FOR NO KEY UPDATE", UUID.class,
                SqlValues.uuids(requested)));
        if (!locked.equals(requested)) throw new IllegalStateException("A requested shift row does not exist.");
    }
}
