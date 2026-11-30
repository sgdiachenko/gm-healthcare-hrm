package de.gmhealthcare.hrm.access.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

/** The contract accepts the header, never the framework's fallback _csrf form parameter. */
public final class HeaderOnlyCsrfTokenHandler extends CsrfTokenRequestAttributeHandler {
    @Override
    public String resolveCsrfTokenValue(HttpServletRequest request, CsrfToken token) {
        return request.getHeader("X-XSRF-TOKEN");
    }
}
