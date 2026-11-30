package de.gmhealthcare.hrm.access.persistence;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class AccessStore {
    private final JdbcTemplate jdbc;

    public AccessStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public Optional<Credentials> credentials(String username) {
        return jdbc.query("SELECT id, password_hash, enabled FROM app_user WHERE username = ?", rs -> {
            if (!rs.next()) return Optional.empty();
            return Optional.of(new Credentials(rs.getObject("id", UUID.class),
                    rs.getString("password_hash"), rs.getBoolean("enabled")));
        }, username);
    }

    @Transactional(readOnly = true)
    public Optional<CallerSnapshot> snapshot(UUID userId) {
        return jdbc.query("SELECT id, display_name, role, enabled FROM app_user WHERE id = ?", rs -> {
            if (!rs.next()) return Optional.empty();
            Set<UUID> departments = new HashSet<>(jdbc.query(
                    "SELECT department_id FROM user_department_scope WHERE user_id = ?",
                    (scope, row) -> scope.getObject(1, UUID.class), userId));
            return Optional.of(new CallerSnapshot(rs.getObject("id", UUID.class),
                    rs.getString("display_name"), rs.getString("role"), rs.getBoolean("enabled"),
                    Set.copyOf(departments)));
        }, userId);
    }

    public record Credentials(UUID userId, String passwordHash, boolean enabled) {}
}
