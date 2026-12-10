package de.gmhealthcare.hrm.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * SPEC-01-AC-506 (replaces the struck AC-109, owner decision D12 of the SPEC-05 plan): production code carries no
 * fault-injection interface, hook, switch or no-op binding. Failing runs and probes are Spring test bindings under
 * {@code src/test}.
 */
class NoFaultInjectionInMainTest {
  private static final Pattern FAULT_VOCABULARY = Pattern.compile(
      "FaultInjection|SKIP_SHIFT_LOCK|SKIP_EMPLOYEE_LOCK|SKIP_POST_LOCK_REREAD|WRITE_UNGRANTED_COLUMN"
          + "|READ_UNGRANTED_TABLE|PRE_LOCK_ENTITY_LOAD|RAISE_SQLSTATE|faultSeam|injectFault", Pattern.CASE_INSENSITIVE);

  private static List<Path> offenders(Path root) throws IOException {
    try (Stream<Path> files = Files.walk(root)) {
      return files.filter(Files::isRegularFile).filter(file -> {
        try {
          return FAULT_VOCABULARY.matcher(Files.readString(file)).find();
        } catch (IOException unreadable) {
          throw new IllegalStateException(unreadable);
        }
      }).toList();
    }
  }

  @Test
  void productionSourcesHoldNoFaultInjectionCode() throws IOException {
    assertThat(offenders(Path.of("src/main"))).isEmpty();
  }

  @Test
  void negativeControlFindsAFaultSeamInAScannedTree(@TempDir Path tree) throws IOException {
    Files.writeString(tree.resolve("Seam.java"), "interface WritePathFaultInjection { void before(); }");
    assertThat(offenders(tree)).hasSize(1);
  }
}
