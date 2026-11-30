package de.gmhealthcare.hrm.shared.persistence;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;
import org.springframework.jdbc.core.JdbcTemplate;

/** One validated lock wait setting for every future write transaction owner. */
@Validated
@ConfigurationProperties(prefix = "hrm.lock")
public record LockWaitProperties(@NotNull Duration timeout) {
  @AssertTrue(message = "hrm.lock.timeout must be at least one millisecond")
  public boolean isPositiveTimeout() {
    return timeout != null && timeout.toMillis() > 0;
  }

  /** Call on the transaction's connection before its first lock or insert. */
  public void apply(JdbcTemplate jdbc) {
    jdbc.execute("SET LOCAL lock_timeout = '" + timeout.toMillis() + "ms'");
  }
}
