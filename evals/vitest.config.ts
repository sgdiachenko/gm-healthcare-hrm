import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import TrendReporter from "./src/trend-reporter.js";

// Suites live beside the artifact they measure (.claude/skills/<name>/evals,
// .claude/agents/<name>/evals); the shared engine, workflow tier and static tests live here.
const REPO_ROOT = resolve(__dirname, "..");

export default defineConfig({
  server: { fs: { allow: [REPO_ROOT] } },
  test: {
    dir: REPO_ROOT,
    include: [
      ".claude/skills/*/evals/**/*.eval.ts",
      ".claude/agents/*/evals/**/*.eval.ts",
      "evals/workflow/**/*.eval.ts",
      "evals/src/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/fixtures/**"],
    // Real Claude sessions (and a subagent dispatch) are slow — give them room.
    testTimeout: Number(process.env.EVAL_TEST_TIMEOUT_MS) || 240_000,
    hookTimeout: Number(process.env.EVAL_TEST_TIMEOUT_MS) || 240_000,
    fileParallelism: true,
    reporters: ["default", new TrendReporter()],
  },
});
