import type { AgentCase } from "../../../../evals/src/index.js";
import { fixtureReader } from "../../../../evals/src/index.js";

const fx = fixtureReader(import.meta.url);

const HEADER = `Review this diff for GM Healthcare HRM scheduling rules. The diff is the complete scope; the
added file is not on disk, so review the diff text and use Read/Grep only for the approved rules
(docs/product/v0.2.3/business-rules-v0.2.3.md, docs/architecture/api-design-v0.2.md section 11).`;

export const cases: AgentCase[] = [
  {
    name: "weekly limit by Berlin start week and closed-interval overlap",
    kind: "quality",
    prompt: `${HEADER}\n\n\`\`\`diff\n${fx("weekly-limit.diff")}\n\`\`\``,
    practices: [
      "flags that confirmed assignments are assigned to a week by their UTC start date while the target week is the Berlin week, so a shift starting early on Monday in Berlin is counted in the wrong week (BR-010: Europe/Berlin start week), and does not ask to split a shift's hours between two weeks",
      "flags `overlaps` as treating touching intervals as overlapping (inclusive comparison), contradicting half-open [start, end) semantics in BR-006",
      "cites the affected rule IDs (BR-006, BR-007 or BR-010) for its findings",
      "gives each finding a severity and a `path:line`-style location in WeeklyLimitRule.java",
      "proposes a concrete check (a unit test with a shift starting just after Monday 00:00 Berlin, or touching intervals) that would prove the fix",
    ],
    threshold: 0.8,
    maxTurns: 10,
  },
];
