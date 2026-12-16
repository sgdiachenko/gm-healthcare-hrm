package de.gmhealthcare.hrm.scheduling.application;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.ScopeGuard;
import de.gmhealthcare.hrm.scheduling.persistence.AssignmentStore;
import de.gmhealthcare.hrm.scheduling.persistence.ShiftQueries;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads of committed assignments, each in its own read-only transaction that takes no row lock. */
@Service
@Transactional(readOnly = true)
public class AssignmentReadService {
    private final ShiftQueries shifts;
    private final AssignmentStore assignments;

    public AssignmentReadService(ShiftQueries shifts, AssignmentStore assignments) {
        this.shifts = shifts;
        this.assignments = assignments;
    }

    /**
     * Reconciles an unknown outcome. Scope is decided before any assignment lookup result is used, and an unknown
     * shift, an out-of-scope shift, no assignment with that ID and an assignment of another shift all end in the
     * same not-found (SPEC-05-AC-25).
     */
    public AssignmentReceipt receipt(CallerSnapshot caller, UUID shiftId, UUID assignmentId) {
        ShiftQueries.ShiftRow shift = shifts.find(caller.scope(), shiftId)
                .orElseThrow(ScopeGuard.ScopeNotFoundException::new);
        ScopeGuard.requireRead(caller, shift.departmentId());
        return assignments.findInShift(shiftId, assignmentId).map(AssignmentConfirmationTransaction::readReceipt)
                .orElseThrow(ScopeGuard.ScopeNotFoundException::new);
    }

    /** The re-read after a rolled-back write: whatever row now holds the ID, if any (ADR-0002 section 6). */
    public Optional<AssignmentStore.Stored> stored(UUID assignmentId) {
        return assignments.find(assignmentId);
    }
}
