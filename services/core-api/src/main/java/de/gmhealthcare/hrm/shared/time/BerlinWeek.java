package de.gmhealthcare.hrm.shared.time;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;

/** A Europe/Berlin calendar week, Monday 00:00 to the next Monday 00:00 (BR-010). */
public record BerlinWeek(LocalDate monday) {
    public static final ZoneId ZONE = ZoneId.of("Europe/Berlin");

    public BerlinWeek {
        if (monday.getDayOfWeek() != DayOfWeek.MONDAY) throw new IllegalArgumentException("A week starts on a Monday.");
    }

    public static BerlinWeek containing(Instant instant) {
        return new BerlinWeek(LocalDate.ofInstant(instant, ZONE).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)));
    }

    public TimeRange range() {
        return new TimeRange(monday.atStartOfDay(ZONE).toInstant(), monday.plusWeeks(1).atStartOfDay(ZONE).toInstant());
    }

    /** A shift belongs to the one week in which it starts (CR-003). */
    public boolean holdsStart(Instant start) {
        TimeRange range = range();
        return !start.isBefore(range.start()) && start.isBefore(range.end());
    }
}
