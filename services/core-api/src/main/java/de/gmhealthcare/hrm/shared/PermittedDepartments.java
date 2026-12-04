package de.gmhealthcare.hrm.shared;

import java.util.Set;
import java.util.UUID;

/**
 * The departments a caller may read. Only Access constructs it (architecture test), and every scoped query takes it,
 * so a raw collection of department IDs cannot reach a read.
 */
public record PermittedDepartments(Set<UUID> ids) {
    public PermittedDepartments {
        ids = Set.copyOf(ids);
    }

    public boolean contains(UUID departmentId) {
        return ids.contains(departmentId);
    }
}
