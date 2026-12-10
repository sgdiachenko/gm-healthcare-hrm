package de.gmhealthcare.hrm.shared.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.security.SecureRandom;
import de.gmhealthcare.hrm.shared.persistence.DatabaseFailure;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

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
        write(request, response, status, code, detail, List.of());
    }

    /** {@code reasonCodes} is written only when it is not empty; the names are enum constants, never input. */
    public void write(HttpServletRequest request, HttpServletResponse response, int status, String code,
                      String detail, List<String> reasonCodes) throws IOException {
        String title = switch (status) {
            case 400 -> "Bad Request";
            case 401 -> "Unauthorized";
            case 403 -> "Forbidden";
            case 404 -> "Not Found";
            case 405 -> "Method Not Allowed";
            case 409 -> "Conflict";
            case 503 -> "Service Unavailable";
            default -> "Internal Server Error";
        };
        String reasons = reasonCodes.isEmpty() ? "" : ",\"reasonCodes\":[\""
                + String.join("\",\"", reasonCodes) + "\"]";
        response.setStatus(status);
        response.setContentType("application/problem+json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"type\":\"about:blank\",\"title\":\"" + title
                + "\",\"status\":" + status + ",\"detail\":\"" + escape(detail) + "\",\"code\":\""
                + code + "\",\"traceId\":\"" + traceId(request) + "\"" + reasons + "}");
    }

    /** A detail may name a request member, which is client text: quote it as JSON. */
    private static String escape(String text) {
        StringBuilder out = new StringBuilder(text.length());
        for (char c : text.toCharArray()) {
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                default -> {
                    if (c < 0x20 || c == 0x7f) out.append(String.format("\\u%04x", (int) c));
                    else out.append(c);
                }
            }
        }
        return out.toString();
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
        failure(request, response, DatabaseFailure.temporary(error), DatabaseFailure.cause(error));
    }

    /** One log event with the SQLSTATE or class name and the trace ID, never a message or a throwable. */
    public void failure(HttpServletRequest request, HttpServletResponse response, boolean temporary,
                        String cause) throws IOException {
        int status = temporary ? 503 : 500;
        String code = temporary ? "SERVICE_TEMPORARILY_UNAVAILABLE" : "INTERNAL_ERROR";
        String detail = temporary ? "The service is temporarily unavailable." : "The request could not be completed.";
        LOG.error("request_failure code={} traceId={} cause={}", code, traceId(request), cause);
        write(request, response, status, code, detail);
    }
}
