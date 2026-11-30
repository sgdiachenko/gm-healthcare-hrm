package de.gmhealthcare.hrm.shared.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.security.SecureRandom;
import java.sql.SQLException;
import java.sql.SQLTransientConnectionException;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionSystemException;

@Component
public class ProblemWriter {
    private static final Logger LOG = LoggerFactory.getLogger(ProblemWriter.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    public static final String TRACE_ID = "hrm.traceId";

    public String traceId(HttpServletRequest request) {
        Object existing = request.getAttribute(TRACE_ID);
        if (existing instanceof String id) return id;
        byte[] bytes = new byte[16];
        RANDOM.nextBytes(bytes);
        StringBuilder id = new StringBuilder(32);
        for (byte value : bytes) id.append(String.format("%02x", value & 0xff));
        request.setAttribute(TRACE_ID, id.toString());
        return id.toString();
    }

    public void write(HttpServletRequest request, HttpServletResponse response, int status, String code,
                      String detail) throws IOException {
        String title = switch (status) {
            case 400 -> "Bad Request";
            case 401 -> "Unauthorized";
            case 403 -> "Forbidden";
            case 404 -> "Not Found";
            case 405 -> "Method Not Allowed";
            case 503 -> "Service Unavailable";
            default -> "Internal Server Error";
        };
        response.setStatus(status);
        response.setContentType("application/problem+json");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");
        response.getWriter().write("{\"type\":\"about:blank\",\"title\":\"" + title
                + "\",\"status\":" + status + ",\"detail\":\"" + detail + "\",\"code\":\""
                + code + "\",\"traceId\":\"" + traceId(request) + "\"}");
    }

    public void authenticationRequired(HttpServletRequest request, HttpServletResponse response) throws IOException {
        write(request, response, 401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
    }

    public void authenticationFailed(HttpServletRequest request, HttpServletResponse response) throws IOException {
        write(request, response, 401, "AUTHENTICATION_FAILED", "Authentication failed.");
    }

    public void csrfInvalid(HttpServletRequest request, HttpServletResponse response) throws IOException {
        write(request, response, 403, "CSRF_INVALID", "The CSRF token is missing or invalid.");
    }

    public void accessDenied(HttpServletRequest request, HttpServletResponse response) throws IOException {
        write(request, response, 403, "ACCESS_DENIED", "The operation is not permitted.");
    }

    public void resourceNotFound(HttpServletRequest request, HttpServletResponse response) throws IOException {
        write(request, response, 404, "RESOURCE_NOT_FOUND", "The requested resource is not available.");
    }

    public void failure(HttpServletRequest request, HttpServletResponse response, Throwable error) throws IOException {
        SQLException sql = sqlCause(error);
        String state = sql == null ? null : sql.getSQLState();
        boolean temporary = sql instanceof SQLTransientConnectionException
                || state != null && (state.startsWith("08") || Set.of("57P01", "57P02", "57P03", "53300", "40P01", "55P03").contains(state));
        int status = temporary ? 503 : 500;
        String code = temporary ? "SERVICE_TEMPORARILY_UNAVAILABLE" : "INTERNAL_ERROR";
        String detail = temporary ? "The service is temporarily unavailable." : "The request could not be completed.";
        LOG.error("request_failure code={} traceId={} cause={}", code, traceId(request),
                state != null ? state : error.getClass().getSimpleName());
        write(request, response, status, code, detail);
    }

    private SQLException sqlCause(Throwable error) {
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
