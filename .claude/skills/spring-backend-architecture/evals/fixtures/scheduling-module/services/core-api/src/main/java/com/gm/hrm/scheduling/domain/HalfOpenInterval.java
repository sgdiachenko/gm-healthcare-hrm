package com.gm.hrm.scheduling.domain;

import java.time.Duration;
import java.time.Instant;

public record HalfOpenInterval(Instant start, Instant end) {

    public HalfOpenInterval {
        if (!end.isAfter(start)) {
            throw new IllegalArgumentException("end must be after start");
        }
    }

    public boolean overlaps(HalfOpenInterval other) {
        return start.isBefore(other.end) && other.start.isBefore(end);
    }

    public Duration gapTo(HalfOpenInterval other) {
        if (overlaps(other)) {
            return Duration.ZERO;
        }
        return end.isAfter(other.start) ? Duration.between(other.end, start) : Duration.between(end, other.start);
    }
}
