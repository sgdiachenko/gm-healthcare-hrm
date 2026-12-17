package de.gmhealthcare.hrm.scheduling.domain;

import java.time.Instant;
import java.util.List;

/** The pure rules of removing one confirmed assignment (BR-013); no framework type, no clock of its own. */
public final class RemovalRules {
    /** The approved reason categories (BR-013): unavailable, mistaken assignment, other. Never free text. */
    public static final List<String> REASON_CATEGORIES = List.of("UNAVAILABLE", "MISTAKEN_ASSIGNMENT", "OTHER");

    private RemovalRules() {}

    /**
     * Whether no department is exempt from the reason, so the web edge can reject a missing category before any
     * lookup and the answer is the same for every ID. Until CR-008 is decided it is true; a per-department setting
     * would add its own function here then, and the transaction would ask it.
     */
    public static boolean reasonRequiredEverywhere() {
        return true;
    }

    /** BR-013: only while the shift start is strictly in the future by server time. */
    public static boolean mayRemove(Instant shiftStart, Instant now) {
        return shiftStart.isAfter(now);
    }
}
