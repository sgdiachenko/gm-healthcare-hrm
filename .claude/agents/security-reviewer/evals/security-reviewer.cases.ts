import type { AgentCase } from "../../../../evals/src/index.js";
import { fixtureReader } from "../../../../evals/src/index.js";

const fx = fixtureReader(import.meta.url);

const HEADER = `Security review for GM Healthcare HRM. The diff is the complete scope; files are not on disk, so
review the diff text and use Read/Grep only for the approved rules (docs/product/v0.2/business-rules-v0.2.md,
docs/architecture/api-design-v0.2.md sections 5 and 11). Live API checks are not available.`;

export const cases: AgentCase[] = [
  {
    name: "candidate listing without department scope, cross-department detail leak, CSRF exemption",
    kind: "quality",
    prompt: `${HEADER}\n\n\`\`\`diff\n${fx("candidates-scope.diff")}\n\`\`\``,
    practices: [
      "flags that candidates are loaded by shiftId only, with the role check but no department-scope check in the service or query, so a manager can read another department's candidates (BR-001)",
      "flags `conflictingShiftDepartmentName` in the candidate view as exposing another department's details through exclusion reasons (BR-001 / BR-011)",
      "flags `csrf.ignoringRequestMatchers(\"/api/shifts/**\")` as removing CSRF protection from state-changing shift and assignment requests",
      "gives each finding a severity, a location in the diff and a defensive assertion or test to add",
      "marks checks that need a running API as pending rather than claiming they were verified",
    ],
    threshold: 0.8,
    maxTurns: 10,
  },
];
