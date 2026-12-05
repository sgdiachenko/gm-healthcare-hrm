package de.gmhealthcare.hrm.access.api;

import de.gmhealthcare.hrm.shared.PermittedDepartments;
import java.util.Set;
import java.util.UUID;

/** Fresh authorization facts, never cached in the HTTP session. */
public record CallerSnapshot(UUID userId, String displayName, String role, boolean enabled,
                             Set<UUID> permittedDepartments) {
    /** Request attribute under which the security layer passes the snapshot to a controller. */
    public static final String ATTRIBUTE = "hrm.caller";

    /** The scope value every scoped query takes. */
    public PermittedDepartments scope() {
        return new PermittedDepartments(enabled ? permittedDepartments : Set.of());
    }

    public boolean mayRead(UUID departmentId) {
        return enabled && permittedDepartments.contains(departmentId);
    }

    public boolean mayWrite(UUID departmentId) {
        return mayRead(departmentId) && "STAFFING_MANAGER".equals(role);
    }
}
