package de.gmhealthcare.hrm.coverage;

import de.gmhealthcare.hrm.support.Api;
import java.nio.file.Path;
import tools.jackson.databind.JsonNode;

/** The generated contract examples, read from the contract module. */
final class Examples {
  private Examples() {}

  static JsonNode value(String name) {
    return Api.JSON.readTree(Path.of("../../contracts/examples/icu", name + ".json").toFile()).path("value");
  }
}
