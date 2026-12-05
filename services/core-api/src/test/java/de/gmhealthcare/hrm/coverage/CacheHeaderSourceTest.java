package de.gmhealthcare.hrm.coverage;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** SPEC-01-AC-362: only the security layer's header configuration decides caching. */
class CacheHeaderSourceTest {
  private static final Pattern CACHING = Pattern.compile(
      "(?i)cache-control|cache_control|cachecontrol|\\bexpires\\b|pragma|etag|last-modified");

  @Test
  void noOtherSourceOrConfigurationTouchesCachingHeaders() throws IOException {
    try (Stream<Path> files = Files.walk(Path.of("src/main"))) {
      List<String> offenders = files.filter(Files::isRegularFile)
          .filter(file -> !file.endsWith("SecurityConfig.java"))
          .filter(file -> CACHING.matcher(read(file)).find())
          .map(Path::toString).toList();
      assertThat(offenders).isEmpty();
    }
    String security = read(Path.of("src/main/java/de/gmhealthcare/hrm/access/web/SecurityConfig.java"));
    assertThat(security).doesNotContain("cacheControl(");
    assertThat(CACHING.matcher("response.setHeader(\"Cache-Control\", \"no-store\")").find()).isTrue();
  }

  private static String read(Path file) {
    try {
      return Files.readString(file);
    } catch (IOException failure) {
      throw new AssertionError(failure);
    }
  }
}
