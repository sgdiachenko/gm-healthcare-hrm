package de.gmhealthcare.hrm.support;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.Driver;
import java.sql.DriverManager;
import java.sql.DriverPropertyInfo;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Properties;
import java.util.concurrent.atomic.AtomicReference;
import java.util.logging.Logger;

/**
 * Test-only driver beneath the connection pool (SPEC-01 "RAISE_SQLSTATE"): the next statement that contains the armed
 * fragment throws, so the pool sees a driver error and discards the connection as after a real failure.
 */
public final class BeneathPoolFaults implements Driver {
    private static final String PREFIX = "jdbc:hrmfault:";

    private record Fault(String fragment, String state) {}

    private static final AtomicReference<Fault> ARMED = new AtomicReference<>();

    static {
        try {
            DriverManager.registerDriver(new BeneathPoolFaults());
        } catch (SQLException failure) {
            throw new ExceptionInInitializerError(failure);
        }
    }

    /** The application URL that goes through this driver. */
    public static String url(String postgresUrl) {
        return postgresUrl.replaceFirst("^jdbc:", PREFIX);
    }

    public static void arm(String fragment, String state) {
        ARMED.set(new Fault(fragment, state));
    }

    public static boolean armed() {
        return ARMED.get() != null;
    }

    public static void disarm() {
        ARMED.set(null);
    }

    @Override
    public Connection connect(String url, Properties info) throws SQLException {
        if (!acceptsURL(url)) return null;
        String real = "jdbc:" + url.substring(PREFIX.length());
        Connection target = DriverManager.getDriver(real).connect(real, info);
        return proxy(Connection.class, (proxy, method, args) -> {
            Object result = invoke(target, method, args);
            if (result instanceof PreparedStatement prepared) {
                return statement(PreparedStatement.class, prepared, (String) args[0]);
            }
            if (result instanceof Statement plain) return statement(Statement.class, plain, null);
            return result;
        });
    }

    private static <S extends Statement> S statement(Class<S> type, S target, String prepared) {
        return proxy(type, (proxy, method, args) -> {
            if (method.getName().startsWith("execute")) {
                String sql = prepared != null ? prepared : String.valueOf(args[0]);
                Fault fault = ARMED.get();
                if (fault != null && sql.contains(fault.fragment()) && ARMED.compareAndSet(fault, null)) {
                    throw new SQLException("sensitive-marker", fault.state());
                }
            }
            return invoke(target, method, args);
        });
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

    @Override
    public boolean acceptsURL(String url) {
        return url != null && url.startsWith(PREFIX);
    }

    @Override
    public DriverPropertyInfo[] getPropertyInfo(String url, Properties info) {
        return new DriverPropertyInfo[0];
    }

    @Override
    public int getMajorVersion() {
        return 1;
    }

    @Override
    public int getMinorVersion() {
        return 0;
    }

    @Override
    public boolean jdbcCompliant() {
        return false;
    }

    @Override
    public Logger getParentLogger() {
        return Logger.getGlobal();
    }
}
