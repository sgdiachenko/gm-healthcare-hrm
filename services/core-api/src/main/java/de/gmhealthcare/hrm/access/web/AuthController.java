package de.gmhealthcare.hrm.access.web;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.AccessService;
import de.gmhealthcare.hrm.shared.web.ProblemWriter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;
import java.sql.SQLException;
import org.springframework.http.ResponseEntity;
import org.springframework.dao.DataAccessException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private static final String DUMMY_HASH = "{bcrypt}$2y$10$WO3IhY.bxPV.rZnLmzQHnusIE4H2cxrqd..0.dxReop4aKXGjiLdq";
    private final AccessService access;
    private final PasswordEncoder encoder;
    private final CookieCsrfTokenRepository csrfRepository;
    private final ProblemWriter problems;

    public AuthController(AccessService access, PasswordEncoder encoder,
                          CookieCsrfTokenRepository csrfRepository, ProblemWriter problems) {
        this.access = access;
        this.encoder = encoder;
        this.csrfRepository = csrfRepository;
        this.problems = problems;
    }

    @GetMapping("/csrf")
    public ResponseEntity<Void> csrf(HttpServletRequest request) {
        CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        if (token != null) token.getToken();
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    public void login(HttpServletRequest request, HttpServletResponse response) throws IOException {
        FormCredentials form = readFormBody(request);
        String username = form == null ? null : form.username();
        String password = form == null ? null : form.password();
        if (!valid(username, 100) || !valid(password, 200)) {
            compare(password == null ? "" : password, DUMMY_HASH);
            problems.authenticationFailed(request, response);
            return;
        }
        Optional<AccessService.LoginCredentials> found;
        try {
            found = access.lookupCredentials(username);
        } catch (Exception failure) {
            if (databaseFailure(failure, Collections.newSetFromMap(new IdentityHashMap<>()))) {
                problems.failure(request, response, failure);
            } else {
                problems.authenticationFailed(request, response);
            }
            return;
        }
        AccessService.LoginCredentials credentials = found.orElse(null);
        boolean matches = compare(password, credentials == null ? DUMMY_HASH : credentials.passwordHash());
        if (!matches || credentials == null || !credentials.enabled()) {
            problems.authenticationFailed(request, response);
            return;
        }
        HttpSession oldSession = request.getSession(false);
        if (oldSession != null) oldSession.invalidate();
        HttpSession session = request.getSession(true);
        session.setAttribute(AccessFilter.USER_ID, credentials.userId());
        csrfRepository.saveToken(null, request, response);
        response.setStatus(204);
    }

    @GetMapping("/session")
    public Map<String, Object> session(HttpServletRequest request) {
        CallerSnapshot caller = (CallerSnapshot) request.getAttribute(AccessFilter.CALLER);
        return Map.of("userId", caller.userId(), "displayName", caller.displayName(), "roles", List.of(caller.role()));
    }

    @PostMapping("/logout")
    public void logout(HttpServletRequest request, HttpServletResponse response) {
        HttpSession session = request.getSession(false);
        if (session != null) session.invalidate();
        csrfRepository.saveToken(null, request, response);
        response.setStatus(204);
    }

    private boolean compare(String password, String hash) {
        try { return encoder.matches(password, hash); }
        catch (Exception ignored) { return false; }
    }

    private boolean valid(String value, int limit) {
        return value != null && !value.isEmpty() && value.length() <= limit && value.indexOf('\0') < 0;
    }

    private FormCredentials readFormBody(HttpServletRequest request) {
        String contentType = request.getContentType();
        if (contentType == null || !contentType.split(";", 2)[0].trim()
                .equalsIgnoreCase("application/x-www-form-urlencoded")) return null;
        try {
            byte[] bytes = request.getInputStream().readNBytes(65_537);
            if (bytes.length > 65_536) return null;
            String username = null;
            String password = null;
            for (String pair : new String(bytes, StandardCharsets.UTF_8).split("&", -1)) {
                String[] parts = pair.split("=", 2);
                String key = URLDecoder.decode(parts[0], StandardCharsets.UTF_8);
                String value = URLDecoder.decode(parts.length == 2 ? parts[1] : "", StandardCharsets.UTF_8);
                if (key.equals("username")) {
                    if (username != null) return null;
                    username = value;
                } else if (key.equals("password")) {
                    if (password != null) return null;
                    password = value;
                }
            }
            return new FormCredentials(username, password);
        } catch (IOException | IllegalArgumentException ignored) {
            return null;
        }
    }

    private record FormCredentials(String username, String password) {}

    private boolean databaseFailure(Throwable error, Set<Throwable> seen) {
        if (error == null || !seen.add(error)) return false;
        if (error instanceof SQLException || error instanceof DataAccessException
                || error instanceof CannotCreateTransactionException) return true;
        if (error instanceof TransactionSystemException transaction
                && databaseFailure(transaction.getApplicationException(), seen)) return true;
        return databaseFailure(error.getCause(), seen);
    }
}
