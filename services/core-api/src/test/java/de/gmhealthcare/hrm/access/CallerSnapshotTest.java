package de.gmhealthcare.hrm.access;

import static org.junit.jupiter.api.Assertions.*;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CallerSnapshotTest {
  private static final UUID USER = UUID.fromString("11111111-1111-4111-8111-111111111301");
  private static final UUID OWN = UUID.fromString("11111111-1111-4111-8111-111111111302");
  private static final UUID OTHER = UUID.fromString("11111111-1111-4111-8111-111111111303");

  @Test
  void managerCanWriteOnlyWithinOwnDepartment() {
    CallerSnapshot manager = new CallerSnapshot(USER, "Synthetic Manager", "STAFFING_MANAGER", true, Set.of(OWN));
    assertTrue(manager.mayRead(OWN));
    assertTrue(manager.mayWrite(OWN));
    assertFalse(manager.mayRead(OTHER));
    assertFalse(manager.mayWrite(OTHER));
  }

  @Test
  void readerAndDisabledUserCannotWrite() {
    CallerSnapshot reader = new CallerSnapshot(USER, "Synthetic Reader", "VIEWER", true, Set.of(OWN));
    CallerSnapshot disabled = new CallerSnapshot(USER, "Synthetic Manager", "STAFFING_MANAGER", false, Set.of(OWN));
    assertTrue(reader.mayRead(OWN));
    assertFalse(reader.mayWrite(OWN));
    assertFalse(disabled.mayRead(OWN));
    assertFalse(disabled.mayWrite(OWN));
  }
}
