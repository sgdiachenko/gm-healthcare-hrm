package de.gmhealthcare.hrm.shared.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.UUID;

/** JDBC conversions that do not depend on the JVM or session time zone. */
public final class SqlValues {
    private SqlValues() {}

    /**
     * A {@code uuid[]} parameter; the PostgreSQL driver binds a UUID array. Typed as {@code Object} so that a sole
     * array argument is not spread over a varargs parameter list.
     */
    public static Object uuids(Collection<UUID> ids) {
        return ids.toArray(UUID[]::new);
    }

    public static OffsetDateTime parameter(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    public static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }
}
