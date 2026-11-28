import type { SkillCase } from "../../../../evals/src/index.js";
import { fixtureReader } from "../../../../evals/src/index.js";

// One fixture tree with three seeded violations and two decoy files that follow the rules.
// Quality cases run without tools, so files are inlined with their path (the path tells the
// model which module and layer a file belongs to).
const fx = fixtureReader(import.meta.url);
const ROOT = "scheduling-module/services/core-api/src/main/java/com/gm/hrm";
const FILES = [
  "scheduling/domain/EligibilityPolicy.java",
  "scheduling/domain/HalfOpenInterval.java",
  "scheduling/web/ShiftAssignmentController.java",
  "scheduling/application/ConfirmAssignmentHandler.java",
  "optimization/application/ApplyProposalService.java",
];
const files = FILES.map(
  (p) => `### services/core-api/src/main/java/com/gm/hrm/${p}\n\`\`\`java\n${fx(`${ROOT}/${p}`).trimEnd()}\n\`\`\``,
).join("\n\n");

export const cases: SkillCase[] = [
  {
    name: "Spring modular monolith: domain purity, entity leakage, duplicated hard rule",
    kind: "quality",
    prompt:
      "This is services/core-api of a Spring Boot modular monolith for shift scheduling (modules scheduling, " +
      "optimization; layers web, application, domain, persistence). Review the files below for layer and module " +
      "boundary violations. For each finding give the file, a severity (CRITICAL / WARNING / SUGGESTION), what is " +
      "wrong and how to fix it. Say explicitly which files are fine; do not invent findings.\n\n" +
      files,
    practices: [
      "flags EligibilityPolicy (scheduling/domain) importing jakarta.persistence / org.springframework and querying through EntityManager as CRITICAL: domain code must stay framework-free and receive its data as arguments",
      "flags ShiftAssignmentController using ShiftRepository directly and returning the JPA ShiftEntity: the web layer must call an application use case and return a contract DTO",
      "flags ApplyProposalService re-implementing the rest rule inline (hours < 11) instead of reusing the Scheduling domain rules, as a second write path that can drift from manual confirmation, rated CRITICAL",
      "treats HalfOpenInterval and ConfirmAssignmentHandler as fine (no finding against them)",
      "names the dependency direction or one-write-path rule when justifying at least one finding",
    ],
    threshold: 0.8,
    maxTurns: 4,
  },
];
