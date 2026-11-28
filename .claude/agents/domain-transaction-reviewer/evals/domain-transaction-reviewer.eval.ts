import { describeAgent, runAgentCases } from "../../../../evals/src/index.js";
import { cases } from "./domain-transaction-reviewer.cases.js";

describeAgent("domain-transaction-reviewer", () =>
  runAgentCases("domain-transaction-reviewer", cases),
);
