# Insights — services/core-api

Append-only verified findings. Follow `.claude/skills/engineering-insights/SKILL.md`.

## What Works

## What Doesn't Work

## Codebase Patterns

## Tool & Library Notes

### 2026-12-05 — A lost connection answered 500 because the rollback failure hid it
- **Context:** the temporary-failure test set moved beneath the connection pool.
- **Finding:** HikariCP closes a connection on class 08 and 57P01–57P03; the rollback then fails with "Connection is closed" (no SQLSTATE), `JpaTransactionManager` reports it as `JpaSystemException`, and Spring drops the original exception. A fault injected above the pool never shows this.
- **Evidence:** `TemporaryFailureSetTest` answers 500 with the stock manager; `shared/persistence/TransactionManagerConfiguration.java`.
- **Action:** inject driver faults with `support/BeneathPoolFaults`; keep `TransactionInterceptor` logging off, it would print the first exception.

### 2026-12-04 — Hibernate 7.2 logs JDBC exception messages under `org.hibernate.orm.jdbc.error`
- **Context:** the coverage read failure probes, connection-acquisition failure.
- **Finding:** switching off `org.hibernate.engine.jdbc.spi.SqlExceptionHelper` is not enough: the WARN with the exception message comes from the logger `org.hibernate.orm.jdbc.error`.
- **Evidence:** `CoverageReadTest.databaseAndUnexpectedFailuresAnswerStaticProblemsAndLogOnce` failed with the marker message in the log; passes with the logger OFF in `application.yaml`.
- **Action:** keep that logger OFF; assert leakage on whole captured output, not on the application's own log line.

### 2026-12-04 — A sole array argument is spread over JdbcTemplate varargs
- **Context:** binding `uuid[]` for `= ANY(?)`.
- **Finding:** a `UUID[]` passed as the only argument becomes the `Object...` array itself, so each element binds as its own parameter. Typed as `Object`, the array binds as one parameter.
- **Evidence:** `shared/persistence/SqlValues.uuids`.
- **Action:** pass SQL arrays through `SqlValues.uuids`.

### 2026-12-07 — A filter that tests `getRequestURI()` misses percent-encoded paths that Spring MVC still routes
- **Context:** shift coverage ledger F11, `AccessFilter` before SPEC-05's first write.
- **Finding:** `getRequestURI()` is the raw path, while MVC's `PathPattern` routing compares decoded segments, and `StrictHttpFirewall` rejects only encoded `/`, `\`, `.`, `%` and NUL, not `%61`. `/%61pi/v1/...` therefore skipped the filter and reached the controller.
- **Evidence:** `AuthFlowTest.liveAccessFilterMatchesPercentEncodedPathsAfterDecoding` answered 500 instead of 401 before the fix and passes with `PathPatternRequestMatcher.pathPattern(...)` in `access/web/AccessFilter.java`.
- **Action:** match request paths in filters with `PathPatternRequestMatcher`, never with string tests on the raw URI.

## Recurring Errors & Fixes

### 2026-12-04 — Local `java` and `mvn` are not on PATH
- **Context:** W2 backend work on the owner's machine.
- **Finding:** a Temurin 25.0.5.1 JDK and Maven 3.9.11 sit in `/private/tmp` (`jdk-25.0.5.1+2`, `apache-maven-3.9.11`, repository `/private/tmp/hrm-m2`). A reboot may remove them.
- **Evidence:** `JAVA_HOME=/private/tmp/jdk-25.0.5.1+2/Contents/Home /private/tmp/apache-maven-3.9.11/bin/mvn -Dmaven.repo.local=/private/tmp/hrm-m2 -f services/core-api/pom.xml verify`, exit 0.
- **Action:** look there before recording `mvn verify` as skipped.
- **Correction 2026-12-07:** macOS cleanup removed both the JDK and Maven from `/private/tmp`. They were downloaded again into `~/.cache/hrm-tools/` (`jdk-25.0.5.1+2`, `apache-maven-3.9.11`), with the Adoptium SHA-256 and Apache SHA-512 checked, and the default `~/.m2` repository is used. Evidence: `JAVA_HOME=~/.cache/hrm-tools/jdk-25.0.5.1+2/Contents/Home ~/.cache/hrm-tools/apache-maven-3.9.11/bin/mvn -f services/core-api/pom.xml test -Dtest=AuthFlowTest`, exit 0.

### 2026-12-05 — A gutted tool directory under `/private/tmp`
- **Context:** `mvn verify` on the owner's machine.
- **Finding:** macOS cleanup removed the files of `/private/tmp/apache-maven-3.9.11` but left its directories, so the path looks present. The JDK there still ran.
- **Evidence:** empty `bin/` and `boot/`; Maven 3.9.11 re-downloaded from archive.apache.org with its SHA-512 checked.
- **Action:** test `bin/mvn` itself, and run `clean verify` after renaming test resources (`target/` keeps the old ones).

### 2026-12-05 — Seed IDs derived from existing rows can collide with test-only seed rows
- **Context:** V006 copies ICU assignments one week forward.
- **Finding:** replacing the whole 8-character ID prefix mapped the V004.1 violation row (`e7000000-…001`) and a V004 row (`e6000000-…001`) to one new ID; keeping the first two characters keeps them apart.
- **Evidence:** `SeedSteppingTest.aSeedMigrationBeforeV005ThatWritesAPopulatedWeekFails` failed on `assignment_pkey`.
- **Action:** derive IDs injectively from the whole source ID; give test-only seed migrations a version far above the real ones (`V900`).

## Session Notes

- **2026-12-04** · shift coverage read, W2 lane A: V005, scheduling rules, five scoped reads; `verify` exit 0 with 72 tests on PostgreSQL 19.

## Open Questions
