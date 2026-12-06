package de.gmhealthcare.hrm.scheduling.domain;

import de.gmhealthcare.hrm.shared.time.TimeRange;
import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;

/** Whether a union of intervals contains a shift; touching and overlapping intervals are merged. */
public final class CoverageRules {
    private CoverageRules() {}

    /** An interval of a union; a null end means it never ends. */
    public record Span(Instant start, Instant end) {}

    public static boolean covers(Collection<Span> spans, TimeRange target) {
        Instant reached = target.start();
        for (Span span : spans.stream().sorted(Comparator.comparing(Span::start)).toList()) {
            if (span.start().isAfter(reached)) break;
            if (span.end() == null) return true;
            if (span.end().isAfter(reached)) reached = span.end();
        }
        return !reached.isBefore(target.end());
    }
}
