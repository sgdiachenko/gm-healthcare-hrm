package de.gmhealthcare.hrm.scheduling.api;

import java.time.Duration;

/** Configured scheduling limits in whole minutes (BR-007). */
public record SchedulingPolicy(int weeklyPlannedLimitMinutes, int minimumRestMinutes) {
    public SchedulingPolicy {
        if (weeklyPlannedLimitMinutes <= 0 || minimumRestMinutes <= 0) {
            throw new IllegalArgumentException("Scheduling limits are positive.");
        }
    }

    public Duration minimumRest() {
        return Duration.ofMinutes(minimumRestMinutes);
    }
}
