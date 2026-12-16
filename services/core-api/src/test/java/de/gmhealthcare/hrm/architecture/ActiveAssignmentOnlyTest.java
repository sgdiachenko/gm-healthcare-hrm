package de.gmhealthcare.hrm.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * SPEC-06-AC-45 (static, ADR-0012 addendum): every count and rule input reads the view {@code active_assignment}. The
 * only direct uses of the {@code assignment} table in production code are the by-ID lookup, the insert and the removal
 * update, all in {@code AssignmentStore} (the lookups must see removed rows: replay and the one assignment-ID namespace).
 * The pattern is recorded in the evidence file; the negative control proves that it matches a direct read.
 */
class ActiveAssignmentOnlyTest {
  private static final Pattern DIRECT_USE = Pattern.compile("(?i)(?:\\b(?:FROM|JOIN|INTO|UPDATE)\\s+(?:public\\.)?assignment\\b|\\bFROM\\s+[\\w.]+(?:\\s+\\w+)?\\s*,\\s*(?:public\\.)?assignment\\b)");
  private static final String ALLOWED = "AssignmentStore.java";
  private static final Path MAIN = Path.of("src/main");

  @Test
  void onlyTheAssignmentStoreUsesTheTableDirectly() throws IOException {
    List<String> offenders = new java.util.ArrayList<>();
    int allowedUses = 0;
    try (Stream<Path> files = Files.walk(MAIN)) {
      for (Path file : files.filter(Files::isRegularFile).toList()) {
        String name = file.getFileName().toString();
        if (!(name.endsWith(".java") || name.endsWith(".sql") && !file.toString().contains("db/")) ) continue;
        int uses = (int) DIRECT_USE.matcher(Files.readString(file)).results().count();
        if (uses == 0) continue;
        if (name.equals(ALLOWED)) allowedUses += uses;
        else offenders.add(file + " (" + uses + ")");
      }
    }
    assertThat(offenders).as("direct uses of the assignment table outside AssignmentStore").isEmpty();
    assertThat(allowedUses).as("select by ID, insert and removal update").isEqualTo(3);
  }

  @Test
  void negativeControlThePatternMatchesADirectReadAndNotTheView() {
    assertThat(DIRECT_USE.matcher("SELECT id FROM assignment WHERE x").find()).isTrue();
    assertThat(DIRECT_USE.matcher("INSERT INTO assignment (id) VALUES (?)").find()).isTrue();
    assertThat(DIRECT_USE.matcher("SELECT id FROM active_assignment WHERE x").find()).isFalse();
    assertThat(DIRECT_USE.matcher("SELECT 1 FROM shift s, assignment a WHERE a.shift_id = s.id").find()).as("comma join").isTrue();
    assertThat(DIRECT_USE.matcher("SELECT 1 FROM public.assignment").find()).as("schema-qualified").isTrue();
    assertThat(DIRECT_USE.matcher("SELECT 1 FROM shift s, active_assignment a").find()).as("comma join of the view").isFalse();
  }
}
