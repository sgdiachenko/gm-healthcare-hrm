#!/usr/bin/env node
/**
 * Deterministic check for the AI-TRACE-01 smoke workflow (KAN-2): compares the structured
 * answer that Claude Code returned with the "Approved baseline" row of docs/sdd-profile.md and
 * with the file system. No model, no network. The model answer is data, never trusted.
 *
 * CLI:  STRUCTURED_OUTPUT='{"baseline_path":…}' node evals/scripts/ai-trace-smoke-check.mjs [repoRoot]
 * Exit: 0 when the answer matches the profile and the folder exists, 1 otherwise.
 */
import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const BASELINE_ROW_RE = /^\| Approved baseline \| `(docs\/product\/(v\d+\.\d+\.\d+)\/)`/m;
const ANSWER_KEYS = ["baseline_path", "directory_exists", "revision"];

/** The baseline the profile defines: `{ path: "docs/product/v0.2.4/", revision: "v0.2.4" }`. */
export function profileBaseline(repoRoot) {
  const profile = readFileSync(join(repoRoot, "docs", "sdd-profile.md"), "utf8");
  const row = profile.match(BASELINE_ROW_RE);
  if (!row) throw new Error("docs/sdd-profile.md has no 'Approved baseline' row naming docs/product/vN.N.N/");
  return { path: row[1], revision: row[2] };
}

/**
 * Quote a model-supplied value for a log line and the job summary: JSON-escaped (no raw
 * newlines), truncated, and stripped of the characters that start Markdown links, images, code
 * spans or HTML.
 */
const show = (value) => (JSON.stringify(value)?.slice(0, 120) ?? "undefined").replace(/[`<>\[\]()]/g, "?");

/**
 * @param {string | undefined} structuredOutput JSON text returned by the action
 * @param {string} repoRoot
 * @returns {{ ok: boolean, expected: { path: string, revision: string }, problems: string[] }}
 */
export function checkAnswer(structuredOutput, repoRoot) {
  const expected = profileBaseline(repoRoot);
  const problems = [];

  let answer;
  try {
    answer = JSON.parse(structuredOutput ?? "");
  } catch {
    return { ok: false, expected, problems: ["structured output is missing or is not JSON"] };
  }
  if (answer === null || typeof answer !== "object" || Array.isArray(answer)) {
    return { ok: false, expected, problems: ["structured output is not a JSON object"] };
  }

  const keys = Object.keys(answer).sort();
  if (keys.join() !== ANSWER_KEYS.join()) {
    problems.push(`keys are ${show(keys)}, expected ${show(ANSWER_KEYS)}`);
  }
  if (answer.baseline_path !== expected.path) {
    problems.push(`baseline_path is ${show(answer.baseline_path)}, the profile names ${show(expected.path)}`);
  }
  if (answer.revision !== expected.revision) {
    problems.push(`revision is ${show(answer.revision)}, the profile names ${show(expected.revision)}`);
  }
  if (answer.directory_exists !== true) {
    problems.push(`directory_exists is ${show(answer.directory_exists)}, expected true`);
  }

  const folder = join(repoRoot, expected.path);
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    problems.push(`${expected.path} does not exist in the checkout`);
  }
  return { ok: problems.length === 0, expected, problems };
}

function main() {
  const repoRoot = resolve(process.argv[2] ?? process.cwd());
  const result = checkAnswer(process.env.STRUCTURED_OUTPUT, repoRoot);
  const lines = result.ok
    ? [
        "### AI-TRACE smoke test: passed",
        "",
        `Claude Code returned the baseline named in \`docs/sdd-profile.md\`: \`${result.expected.path}\` (revision \`${result.expected.revision}\`), and the folder exists.`,
      ]
    : ["### AI-TRACE smoke test: failed", "", ...result.problems.map((p) => `- ${p}`)];
  console.log(lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
  process.exit(result.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
