package de.gmhealthcare.hrm.access.web;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.AccessService;
import de.gmhealthcare.hrm.shared.web.ProblemWriter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.util.Optional;
import java.util.UUID;
import org.springframework.web.filter.OncePerRequestFilter;

/** Re-reads role, enablement and department scope for every protected request. */
public final class AccessFilter extends OncePerRequestFilter {
    public static final String USER_ID = "hrm.userId";
    public static final String CALLER = CallerSnapshot.ATTRIBUTE;
    private final AccessService access;
    private final ProblemWriter problems;

    public AccessFilter(AccessService access, ProblemWriter problems) {
        this.access = access;
        this.problems = problems;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        problems.traceId(request);
        String path = request.getRequestURI();
        if (!path.startsWith("/api/v1/") || path.equals("/api/v1/auth/csrf")
                || path.equals("/api/v1/auth/login") || path.equals("/api/v1/auth/logout")) {
            chain.doFilter(request, response);
            return;
        }
        HttpSession session = request.getSession(false);
        Object stored = session == null ? null : session.getAttribute(USER_ID);
        if (!(stored instanceof UUID userId)) {
            problems.authenticationRequired(request, response);
            return;
        }
        try {
            Optional<CallerSnapshot> snapshot = access.callerSnapshot(userId);
            if (snapshot.isEmpty() || !snapshot.get().enabled()) {
                session.invalidate();
                problems.authenticationRequired(request, response);
                return;
            }
            if ("POST".equals(request.getMethod()) && !"STAFFING_MANAGER".equals(snapshot.get().role())) {
                problems.accessDenied(request, response);
                return;
            }
            request.setAttribute(CALLER, snapshot.get());
            chain.doFilter(request, response);
        } catch (Exception failure) {
            if (!response.isCommitted()) problems.failure(request, response, failure);
            else throw failure;
        }
    }
}
