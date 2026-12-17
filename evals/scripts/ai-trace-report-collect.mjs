#!/usr/bin/env node
/**
 * AI-TRACE-01 report slice: entry of the `verify` job of ai-trace-report.yml. Trusted code from the
 * default branch only. It reads the Reader token (Notion, read only) and the job's read-only
 * GITHUB_TOKEN, collects one report from the pull request as data (ai-trace-github.mjs) and hands
 * it to the next job through GITHUB_OUTPUT as one line of JSON. It sends nothing to Notion and
 * prints only fixed words, ids and a validated number.
 */
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { collectReport } from "./ai-trace-github.mjs";
import { REPO_URL, WRITABLE_CRS, validateReport } from "./ai-trace-report.mjs";

const EXPECTED_SKIPS = new Set(["draft", "fork", "closed-unmerged", "base-not-main", "cr-none", "cr-ambiguous", "cr-not-enabled", "event-stale"]);

async function main() {
  try {
    const runId = /^\d{1,15}$/.test(process.env.GITHUB_RUN_ID ?? "") ? process.env.GITHUB_RUN_ID : undefined;
    const out = await collectReport({
      fetchImpl: fetch,
      githubToken: process.env.GITHUB_TOKEN,
      notionFetch: fetch,
      notionToken: process.env.NOTION_API_TOKEN,
      prNumber: process.env.PR_NUMBER,
      eventHeadSha: process.env.HEAD_SHA,
      eventHeadBranch: process.env.HEAD_BRANCH,
      root: process.cwd(),
      runUrl: runId ? `${REPO_URL}/actions/runs/${runId}` : undefined,
    });
    const report = out.publish ? validateReport(out.report) : undefined; // the same check the next job applies
    const publish = out.publish && report !== undefined;
    const retire = out.retire && Object.hasOwn(WRITABLE_CRS, out.retire.key) && Number.isInteger(out.retire.pr) ? { key: out.retire.key, pr: out.retire.pr } : undefined;
    if (!process.env.GITHUB_OUTPUT) {
      console.log("ai-trace-report: result=failed reason=output-unavailable");
      return 1;
    }
    appendFileSync(process.env.GITHUB_OUTPUT, `publish=${publish}\n${publish ? `report=${JSON.stringify(report)}\n` : ""}${retire ? `retire=${JSON.stringify(retire)}\n` : ""}`); // one line: JSON.stringify never emits a raw newline
    console.log(publish ? `ai-trace-report: collected cr=${report.key} pr=${report.pr.number} state=${report.pr.state} verification=${report.verification} freshness=${report.freshness.value}` : `ai-trace-report: not-published reason=${out.publish ? "report-invalid" : out.reason}${retire ? " retire=requested" : ""}`);
    return publish || EXPECTED_SKIPS.has(out.reason) ? 0 : 1; // a failure to collect is a red run, so a stale report is not silently trusted
  } catch {
    console.log("ai-trace-report: result=failed reason=unexpected");
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
