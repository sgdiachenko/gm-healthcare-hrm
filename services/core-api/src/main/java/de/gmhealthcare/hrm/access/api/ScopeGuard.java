package de.gmhealthcare.hrm.access.api;

import java.util.UUID;

/** Application boundary guard; callers also constrain their database queries by scope. */
public final class ScopeGuard {
    private ScopeGuard() {}

    public static void requireRead(CallerSnapshot caller, UUID departmentId) {
        if (!caller.mayRead(departmentId)) throw new ScopeNotFoundException();
    }

    public static void requireWrite(CallerSnapshot caller, UUID departmentId) {
        if (!"STAFFING_MANAGER".equals(caller.role())) throw new RoleDeniedException();
        requireRead(caller, departmentId);
    }

    public static final class ScopeNotFoundException extends RuntimeException {}
    public static final class RoleDeniedException extends RuntimeException {}
}
