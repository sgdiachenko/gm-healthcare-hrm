import type { WorkflowCase } from "../src/index.js";

/**
 * Workflow tier: the real on-disk harness (CLAUDE.md → AGENTS.md, project skills and agents).
 * Budget: 6 Claude sessions — 2 activation, 1 dispatch, 3 trace.
 */
export const cases: WorkflowCase[] = [
  {
    kind: "activation",
    name: "hrm-postgres activates for a Flyway migration and row-locking question",
    prompt:
      "I'm adding a Flyway migration with a unique (shift_id, employee_id) constraint and a SELECT … FOR UPDATE " +
      "query for the assignment write. Which project rules apply? Answer from this repository's guidance.",
    skill: "hrm-postgres",
    shouldActivate: true,
    maxTurns: 6,
  },
  {
    kind: "activation",
    name: "hrm-postgres stays inactive for a pure styling question",
    prompt: "Make the login button on the Angular login page use the primary Material color. Where would that change go?",
    skill: "hrm-postgres",
    shouldActivate: false,
    maxTurns: 6,
  },
  {
    kind: "dispatch",
    name: "explicit request dispatches the domain and transaction reviewer",
    prompt:
      "Run the domain-transaction-reviewer subagent on .claude/skills/hrm-postgres/references/concurrency-tests.md and summarize its findings. Do not review it yourself.",
    expectSubagent: "domain-transaction-reviewer",
    maxTurns: 6,
  },
  {
    kind: "trace",
    name: "routing question reads the SDD profile",
    prompt:
      "Which reviewers and evidence modes apply to a slice that changes the assignment write transaction? Consult this repository's guidance before answering.",
    expectFilesRead: ["docs/sdd-profile.md"],
    maxTurns: 6,
  },
  {
    kind: "trace",
    name: "rule question reads the approved business rules",
    prompt: "What exactly does BR-007 require for minimum rest and weekly planned hours? Quote the approved source.",
    expectFilesRead: ["docs/product/v0.2/business-rules-v0.2.md"],
    maxTurns: 6,
  },
  {
    kind: "trace",
    name: "harness question reads the root insights before work",
    prompt:
      "Before changing any agent definition in this repository, what known gotchas should I keep in mind? Follow the repository's instructions for prior findings.",
    expectFilesRead: ["INSIGHTS.md"],
    maxTurns: 6,
  },
];
