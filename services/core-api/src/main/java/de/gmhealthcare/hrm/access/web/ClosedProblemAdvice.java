package de.gmhealthcare.hrm.access.web;

import de.gmhealthcare.hrm.access.api.ScopeGuard.RoleDeniedException;
import de.gmhealthcare.hrm.access.api.ScopeGuard.ScopeNotFoundException;
import de.gmhealthcare.hrm.shared.web.InvalidFieldException;
import de.gmhealthcare.hrm.shared.web.ProblemWriter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Last web-edge boundary for MVC failures after the security filters. */
@RestControllerAdvice
public class ClosedProblemAdvice {
    private final ProblemWriter problems;

    public ClosedProblemAdvice(ProblemWriter problems) {
        this.problems = problems;
    }

    @ExceptionHandler(ScopeNotFoundException.class)
    public void missingScope(HttpServletRequest request, HttpServletResponse response) throws IOException {
        problems.resourceNotFound(request, response);
    }

    @ExceptionHandler(RoleDeniedException.class)
    public void deniedRole(HttpServletRequest request, HttpServletResponse response) throws IOException {
        problems.accessDenied(request, response);
    }

    @ExceptionHandler(InvalidFieldException.class)
    public void invalidField(InvalidFieldException invalid, HttpServletRequest request,
                             HttpServletResponse response) throws IOException {
        problems.write(request, response, 400, "VALIDATION_FAILED", invalid.getMessage());
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public void unknownPath(HttpServletRequest request, HttpServletResponse response) throws IOException {
        problems.resourceNotFound(request, response);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public void methodNotAllowed(HttpServletRequest request, HttpServletResponse response) throws IOException {
        problems.write(request, response, 405, "VALIDATION_FAILED", "The request method is not supported.");
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public void unsupportedBodyType(HttpServletRequest request, HttpServletResponse response) throws IOException {
        problems.write(request, response, 400, "VALIDATION_FAILED", "The request body is invalid.");
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public void malformedBody(HttpServletRequest request, HttpServletResponse response) throws IOException {
        problems.write(request, response, 400, "VALIDATION_FAILED", "The request body is invalid.");
    }

    @ExceptionHandler(Exception.class)
    public void unexpected(Exception failure, HttpServletRequest request, HttpServletResponse response) throws IOException {
        problems.failure(request, response, failure);
    }
}
