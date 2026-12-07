package de.gmhealthcare.hrm.access.web;

import static org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.pathPattern;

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
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

/** Re-reads role, enablement and department scope for every protected request. */
public final class AccessFilter extends OncePerRequestFilter {
    public static final String USER_ID = "hrm.userId";
    public static final String CALLER = CallerSnapshot.ATTRIBUTE;
    // Path patterns match decoded segments, as Spring MVC routing does; the raw request URI
    // would let "/%61pi/v1/..." reach a controller without this filter (shift coverage ledger F11).
    private static final RequestMatcher API = pathPattern("/api/v1/**");
    private static final RequestMatcher PUBLIC = new OrRequestMatcher(
            pathPattern("/api/v1/auth/csrf"), pathPattern("/api/v1/auth/login"), pathPattern("/api/v1/auth/logout"));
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
        if (!API.matches(request) || PUBLIC.matches(request)) {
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
