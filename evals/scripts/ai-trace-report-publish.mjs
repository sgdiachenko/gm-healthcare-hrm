#!/usr/bin/env node
/**
 * AI-TRACE-01 report slice: entry of the `publish` job of ai-trace-report.yml. Trusted code from
 * the default branch only. It holds the Writer token and nothing else secret; the report arrives as
 * data (REPORT_JSON), is validated again, and is written by ai-trace-notion-write.mjs. Before any
 * write the pull request is read once more: a report about an older head or state is not written.
 */
import { pathToFileURL } from "node:url";
import { readPull } from "./ai-trace-github.mjs";
import { createWriteContext, publishReport, retirePending } from "./ai-trace-notion-write.mjs";
import { WRITABLE_CRS, validateReport } from "./ai-trace-report.mjs";

async function main() {
  try {
    const parse = (text) => {
      try {
        return JSON.parse(text ?? "");
      } catch {
        return undefined;
      }
    };
    const gh = { fetchImpl: fetch, token: process.env.GITHUB_TOKEN };
    if (!process.env.REPORT_JSON && process.env.RETIRE_JSON) {
      // A pull request closed without a merge: retire its pending report.
      const r = parse(process.env.RETIRE_JSON);
      if (!r || !Object.hasOwn(WRITABLE_CRS, r.key) || !Number.isInteger(r.pr) || r.pr < 1 || r.pr > 999_999) {
        console.log("ai-trace-report: result=failed reason=retire-invalid");
        return 1;
      }
      const ctx = createWriteContext({ fetchImpl: fetch, token: process.env.NOTION_WRITER_TOKEN });
      const out = await retirePending(ctx, { key: r.key, pr: r.pr, confirmClosed: async () => {
        const pr = await readPull(gh, r.pr);
        return !pr.open && !pr.merged;
      } });
      console.log(`ai-trace-report: result=${out.result} reason=${out.reason} cr=${r.key} pr=${r.pr} requests=${out.requests}`);
      return 0;
    }
    const report = validateReport(parse(process.env.REPORT_JSON));
    if (!report) {
      console.log("ai-trace-report: result=failed reason=report-invalid");
      return 1;
    }
    const confirmCurrent = async (r) => {
      const pr = await readPull(gh, r.pr.number);
      return pr.headSha === r.pr.headSha && pr.merged === (r.pr.state === "MERGED") && (pr.merged || pr.open) && !pr.draft;
    };
    const ctx = createWriteContext({ fetchImpl: fetch, token: process.env.NOTION_WRITER_TOKEN });
    const out = await publishReport(ctx, { report, confirmCurrent });
    console.log(`ai-trace-report: result=${out.result} reason=${out.reason} cr=${report.key} pr=${report.pr.number} requests=${out.requests}`);
    return 0;
  } catch (error) {
    const kind = error && typeof error.kind === "string" && /^[a-z0-9-]{1,40}$/.test(error.kind) ? error.kind : "unexpected";
    console.log(`ai-trace-report: result=failed reason=${kind}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
