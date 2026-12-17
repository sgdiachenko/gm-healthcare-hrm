#!/usr/bin/env node
/**
 * AI-TRACE / KAN-3, step S4: the live entry of the requirements verification run, for the manual
 * workflow ai-trace-requirements.yml. It is the only S3/S4 module that touches the network and the
 * environment, and it only wires what already exists: the same `runRequirements` as the fixture
 * mode, the global `fetch`, and the two outputs of one validated result.
 *
 *  - reads exactly two environment variables: NOTION_API_TOKEN (the Reader integration, Read
 *    content only) and GITHUB_STEP_SUMMARY (the job summary file);
 *  - takes no command-line argument: the repository root is the working directory of the job and
 *    the control page id is the constant of the content reader, never an input;
 *  - the report in the job summary is the main result of the run: a missing or unwritable
 *    GITHUB_STEP_SUMMARY is an execution failure with a fixed code (`summary-unavailable`,
 *    `summary-unwritable`), reported in the log line without any verdict;
 *  - prints one log line (ids, fixed words, counts, a 16-hex fingerprint prefix, a validated
 *    timestamp) and writes the Markdown report to the job summary; no Notion text can reach
 *    either (see ai-trace-verify.mjs), and every failure, including an unexpected one, is a fixed
 *    word, never a stack trace or a message;
 *  - exits 0 when the run completed with two outputs that agree, whatever the verdicts (Observation
 *    Mode), and 1 when the run itself failed.
 *
 * Plan: docs/plans/2026-12-17-ai-trace-notion-read.md (S3 decision log, S4).
 */
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { NEGATIVE_CONTROL_PAGE_ID } from "./ai-trace-notion-content.mjs";
import { exitCodeFor, render, runRequirements } from "./ai-trace-requirements.mjs";
import { buildResult } from "./ai-trace-verify.mjs";

/** The run could not deliver its report: a failed result without verdicts, in the same shape as any other failure. */
function failedDelivery(result, failure) {
  const { requests, identity, control, archivedFields } = result.run;
  const failed = buildResult({ mode: "live", execution: "FAILED", failure, requests, identity, control, archivedFields, crs: result.crs });
  const out = render(failed);
  return { result: failed, out, code: 1 };
}

/**
 * One live run. `fetchImpl` is injected only so the tests never reach the network. The report is
 * written to `summaryPath` (the job summary); when it cannot be, the run is a failure and its
 * verdicts are not shown, so a log line never looks like a delivered verification. A run that had
 * already failed keeps its own failure class.
 */
export async function runLive({ token, fetchImpl, root = process.cwd(), summaryPath }) {
  const result = await runRequirements({ root, mode: "live", fetchImpl, token, controlPageId: NEGATIVE_CONTROL_PAGE_ID });
  const out = render(result);
  const wasCompleted = result.run.execution === "COMPLETED";
  if (typeof summaryPath !== "string" || summaryPath === "") return wasCompleted ? failedDelivery(result, "summary-unavailable") : { result, out, code: 1 };
  try {
    appendFileSync(summaryPath, out.summary + "\n");
  } catch {
    return wasCompleted ? failedDelivery(result, "summary-unwritable") : { result, out, code: 1 };
  }
  return { result, out, code: exitCodeFor(result, out.inconsistent) };
}

async function main() {
  try {
    const { out, code } = await runLive({ token: process.env.NOTION_API_TOKEN, fetchImpl: fetch, summaryPath: process.env.GITHUB_STEP_SUMMARY });
    console.log(out.line);
    if (out.inconsistent.length > 0) console.log("ai-trace-requirements: outputs-inconsistent");
    return code;
  } catch {
    console.log("ai-trace-requirements: result=failed reason=unexpected");
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
