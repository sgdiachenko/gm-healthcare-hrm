package de.gmhealthcare.hrm.architecture.fixtures;

import de.gmhealthcare.hrm.shared.time.TimeRange;

/**
 * Negative control for SPEC-05-AC-4: a write-path class (its name starts like the real ones) that implements an overlap
 * rule of its own instead of calling the shared evaluator. Test code only; the architecture test must reject it.
 */
public final class AssignmentConfirmationSecondRule {
    public boolean overlaps(TimeRange shift, TimeRange held) {
        return shift.overlaps(held);
    }
}
