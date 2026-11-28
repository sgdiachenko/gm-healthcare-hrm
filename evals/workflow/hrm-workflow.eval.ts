import { describeWorkflow, runWorkflowCases } from "../src/index.js";
import { cases } from "./hrm-workflow.cases.js";

describeWorkflow("hrm-harness", () => runWorkflowCases(cases));
