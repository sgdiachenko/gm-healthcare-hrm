package de.gmhealthcare.hrm.support;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * Test binding of the application's one {@link Clock} port: a clock a test can set to any instant (SPEC-06-AC-8,
 * ADR-0002 section 12). It lives in test code only; {@code src/main} holds no switch. Import {@link Config} into a
 * Spring test, and call {@link #reset()} before each test.
 */
public final class TestClock extends Clock {
    /** A moment before every synthetic shift of the removal tests (December 2026). */
    public static final Instant DEFAULT = Instant.parse("2026-12-01T08:00:00Z");
    public static final TestClock INSTANCE = new TestClock();

    private volatile Instant now = DEFAULT;

    private TestClock() {}

    public static void set(Instant instant) {
        INSTANCE.now = instant;
    }

    public static void reset() {
        INSTANCE.now = DEFAULT;
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return this;
    }

    @Override
    public Instant instant() {
        return now;
    }

    @TestConfiguration
    public static class Config {
        @Bean
        @Primary
        Clock controllableClock() {
            return INSTANCE;
        }
    }
}
