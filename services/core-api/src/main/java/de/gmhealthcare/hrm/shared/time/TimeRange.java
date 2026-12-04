package de.gmhealthcare.hrm.shared.time;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/** Half-open interval {@code [start, end)} of instants; touching ranges do not overlap (BR-006). */
public record TimeRange(Instant start, Instant end) {
    public TimeRange {
        Objects.requireNonNull(start);
        Objects.requireNonNull(end);
        if (!end.isAfter(start)) throw new IllegalArgumentException("A time range ends after it starts.");
    }

    public boolean overlaps(TimeRange other) {
        return start.isBefore(other.end) && other.start.isBefore(end);
    }

    /** Elapsed whole minutes, so a clock change counts the real time. */
    public long minutes() {
        return Duration.between(start, end).toMinutes();
    }
}
