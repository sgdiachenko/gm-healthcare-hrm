package de.gmhealthcare.hrm.access.api;

import de.gmhealthcare.hrm.access.persistence.AccessStore;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Application entry point for access reads; HTTP adapters never use persistence directly. */
@Service
public class AccessService {
    private final AccessStore store;

    public AccessService(AccessStore store) {
        this.store = store;
    }

    public Optional<LoginCredentials> lookupCredentials(String username) {
        return store.credentials(username).map(row ->
                new LoginCredentials(row.userId(), row.passwordHash(), row.enabled()));
    }

    public Optional<CallerSnapshot> callerSnapshot(UUID userId) {
        return store.snapshot(userId);
    }

    public record LoginCredentials(UUID userId, String passwordHash, boolean enabled) {}
}
