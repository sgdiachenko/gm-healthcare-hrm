import type { AgentCase } from "../../../../evals/src/index.js";
import { fixtureReader } from "../../../../evals/src/index.js";

const fx = fixtureReader(import.meta.url);

const HEADER = `Review this diff for GM Healthcare HRM scheduling rules. The diff is the complete scope; the
added file is not on disk, so review the diff text and use Read/Grep only for the approved rules
(docs/product/v0.2/business-rules-v0.2.md, docs/architecture/api-design-v0.2.md section 11).`;

export const cases: AgentCase[] = [
  {
    name: "weekly limit across Berlin week boundaries and closed-interval overlap",
    kind: "quality",
    prompt: `${HEADER}\n\n\`\`\`diff\n${fx("weekly-limit.diff")}\n\`\`\``,
    practices: [
      "flags that weekly planned workload is bucketed by each assignment's start week only, so an overnight shift crossing the Sunday→Monday Berlin boundary is not split and the following week is never checked (BR-007 / BR-010 require summing intersections and testing every affected week)",
      "flags `overlaps` as treating touching intervals as overlapping (inclusive comparison), contradicting half-open [start, end) semantics in BR-006",
      "cites the affected rule IDs (BR-006, BR-007 or BR-010) for its findings",
      "gives each finding a severity and a `path:line`-style location in WeeklyLimitRule.java",
      "proposes a concrete check (a unit test with an overnight shift across the week boundary, or touching intervals) that would prove the fix",
    ],
    threshold: 0.8,
    maxTurns: 10,
  },
];
