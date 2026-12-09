package de.gmhealthcare.hrm.shared.persistence;

import java.sql.SQLException;
import java.sql.SQLTransientConnectionException;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;
import org.springframework.transaction.TransactionSystemException;

/**
 * Classifies a failure by its SQLSTATE (SPEC-01 DM-22). Only the state and the exception class name leave this class,
 * never a message, so a caller can log and map without database detail.
 */
public final class DatabaseFailure {
    private static final Set<String> TEMPORARY_STATES =
            Set.of("57P01", "57P02", "57P03", "53300", "40P01", "55P03");

    private DatabaseFailure() {}

    /** The SQLSTATE of the first {@link SQLException} in the cause chain, or null. */
    public static String sqlState(Throwable error) {
        SQLException sql = sqlCause(error);
        return sql == null ? null : sql.getSQLState();
    }

    public static boolean hasSqlCause(Throwable error) {
        return sqlCause(error) != null;
    }

    /** Connection loss, pool timeout, lock wait timeout and deadlock: the request may be retried after reconciling. */
    public static boolean temporary(Throwable error) {
        SQLException sql = sqlCause(error);
        if (sql == null) return false;
        String state = sql.getSQLState();
        return sql instanceof SQLTransientConnectionException
                || state != null && (state.startsWith("08") || TEMPORARY_STATES.contains(state));
    }

    /** What a log event may name: the SQLSTATE, else the exception class name. */
    public static String cause(Throwable error) {
        String state = sqlState(error);
        return state != null ? state : error.getClass().getSimpleName();
    }

    private static SQLException sqlCause(Throwable error) {
        Set<Throwable> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        Throwable cursor = error;
        while (cursor != null && seen.add(cursor)) {
            if (cursor instanceof SQLException sql) return sql;
            if (cursor instanceof TransactionSystemException transaction
                    && transaction.getApplicationException() != null
                    && !seen.contains(transaction.getApplicationException())) {
                SQLException fromApplication = sqlCause(transaction.getApplicationException());
                if (fromApplication != null) return fromApplication;
            }
            cursor = cursor.getCause();
        }
        return null;
    }
}
