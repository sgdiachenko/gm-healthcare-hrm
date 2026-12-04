package de.gmhealthcare.hrm.support;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.sql.CallableStatement;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import javax.sql.DataSource;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.datasource.DelegatingDataSource;

/**
 * Test-only seam around the application's data source: records every statement with the state of its transaction, and
 * lets a test act or fail just before a statement runs or a connection is handed out. No production switch exists.
 */
public final class SqlProbe {
    public record Seen(String sql, boolean readOnly, String isolation) {}

    public interface Hook {
        void run(String sql) throws Exception;
    }

    public static final List<Seen> SEEN = new CopyOnWriteArrayList<>();
    private static volatile Hook beforeStatement;
    private static volatile Hook beforeConnection;

    private SqlProbe() {}

    public static void reset() {
        SEEN.clear();
        beforeStatement = null;
        beforeConnection = null;
    }

    public static void beforeStatement(Hook hook) {
        beforeStatement = hook;
    }

    public static void beforeConnection(Hook hook) {
        beforeConnection = hook;
    }

    @TestConfiguration
    public static class Config {
        @Bean
        static BeanPostProcessor probedDataSource() {
            return new BeanPostProcessor() {
                @Override
                public Object postProcessAfterInitialization(Object bean, String name) {
                    if (!name.equals("dataSource") || !(bean instanceof DataSource target)) return bean;
                    return new DelegatingDataSource(target) {
                        @Override
                        public Connection getConnection() throws SQLException {
                            run(beforeConnection, "");
                            return connection(super.getConnection());
                        }
                    };
                }
            };
        }
    }

    private static void run(Hook hook, String sql) throws SQLException {
        if (hook == null) return;
        try {
            hook.run(sql);
        } catch (SQLException | RuntimeException failure) {
            throw failure;
        } catch (Exception failure) {
            throw new IllegalStateException(failure);
        }
    }

    private static Connection connection(Connection target) {
        return proxy(Connection.class, (proxy, method, args) -> {
            Object result = invoke(target, method, args);
            if (result instanceof CallableStatement) return result;
            if (result instanceof PreparedStatement prepared) {
                return statement(PreparedStatement.class, prepared, target, (String) args[0]);
            }
            if (result instanceof Statement plain) return statement(Statement.class, plain, target, null);
            return result;
        });
    }

    private static <S extends Statement> S statement(Class<S> type, S target, Connection connection, String prepared) {
        return proxy(type, (proxy, method, args) -> {
            if (method.getName().startsWith("execute")) {
                String sql = prepared != null ? prepared : String.valueOf(args[0]);
                record(connection, sql);
                run(beforeStatement, sql);
            }
            return invoke(target, method, args);
        });
    }

    private static void record(Connection connection, String sql) throws SQLException {
        try (Statement state = connection.createStatement();
             ResultSet rs = state.executeQuery(
                     "SELECT current_setting('transaction_read_only'), current_setting('transaction_isolation')")) {
            rs.next();
            SEEN.add(new Seen(sql, rs.getString(1).equals("on"), rs.getString(2)));
        }
    }

    private static <T> T proxy(Class<T> type, InvocationHandler handler) {
        return type.cast(Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[] {type}, handler));
    }

    private static Object invoke(Object target, Method method, Object[] args) throws Throwable {
        try {
            return method.invoke(target, args);
        } catch (InvocationTargetException failure) {
            throw failure.getCause();
        }
    }
}
