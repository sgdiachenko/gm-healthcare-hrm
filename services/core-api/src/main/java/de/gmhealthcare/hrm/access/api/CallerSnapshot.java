package de.gmhealthcare.hrm.access.api;

import java.util.Set;
import java.util.UUID;

/** Fresh authorization facts, never cached in the HTTP session. */
public record CallerSnapshot(UUID userId, String displayName, String role, boolean enabled,
                             Set<UUID> permittedDepartments) {
    public boolean mayRead(UUID departmentId) {
        return enabled && permittedDepartments.contains(departmentId);
    }

    public boolean mayWrite(UUID departmentId) {
        return mayRead(departmentId) && "STAFFING_MANAGER".equals(role);
    }
}
