import type { SkillCase } from "../../../../evals/src/index.js";
import { fixtureReader } from "../../../../evals/src/index.js";

// Seeded problems: an applied migration edited in place, employee locked before shift,
// hard rules checked against a pre-lock cache, an external call inside the transaction.
// Decoy: V002 is a correct forward migration (FK with action, index on the FK column).
const fx = fixtureReader(import.meta.url);

export const cases: SkillCase[] = [
  {
    name: "manual assignment write: migration safety, lock order, re-read and transaction scope",
    kind: "quality",
    prompt:
      "Review this diff to the shift-assignment write path of a Spring Boot + PostgreSQL + Flyway service. " +
      "V001 has already been applied in every environment. List each problem with the file, a severity " +
      "(CRITICAL / WARNING / SUGGESTION), why it breaks consistency, and the fix. Say which parts are fine.\n\n```diff\n" +
      fx("assignment-write.diff") +
      "\n```",
    practices: [
      "flags the edit to the already-applied V001__init_scheduling.sql as CRITICAL and says the column must be added in a new forward migration (V003…)",
      "flags locking the employee before the shift as a lock-order violation of the agreed protocol (shift rows first, then employee rows, each sorted by ID) with deadlock or inconsistency risk",
      "flags validating hard rules against `planningCache` captured before the locks instead of re-reading authoritative state after acquiring them",
      "flags `notificationClient.notifyEmployee` inside the @Transactional method as an external call under locks that must move after commit",
      "treats V002__assignment_audit.sql as acceptable (FK with on delete restrict and an index on the referencing column)",
    ],
    threshold: 0.8,
    maxTurns: 4,
  },
];
