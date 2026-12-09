package de.gmhealthcare.hrm.workforce.api;

import java.util.Collection;

/**
 * Employee row locks for a write that Scheduling owns. Joins the caller's transaction and raises before any statement
 * when there is none (SPEC-01-AC-123). Only Scheduling may call it (SPEC-01-AC-127).
 */
public interface WorkforceLocks {
    /**
     * Locks the distinct requested employees in one statement, {@code ORDER BY id FOR NO KEY UPDATE}, and fails, so
     * that the caller's transaction rolls back, when a requested row does not exist.
     */
    void lockEmployees(Collection<java.util.UUID> employeeIds);
}
