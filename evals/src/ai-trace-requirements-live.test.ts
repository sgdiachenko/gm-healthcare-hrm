/**
 * Static and unit gate for AI-TRACE-02 S4 (KAN-3): the manual workflow that runs the requirements
 * verifier against the real Notion pages, and its live entry. No network, no credential: the live
 * entry is exercised with a fake fetch and the workflow only as text.
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { beforeAll, describe, expect, test } from "vitest";
import { REPO_ROOT } from "./artifacts/paths.js";

/* eslint-disable @typescript-eslint/no-explicit-any */
const read = (p: string) => readFileSync(join(REPO_ROOT, p), "utf8");
const codeOf = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const WORKFLOW = ".github/workflows/ai-trace-requirements.yml";
const LIVE = "evals/scripts/ai-trace-requirements-live.mjs";

type Step = { name?: string; if?: string; uses?: string; run?: string; env?: Record<string, string>; with?: Record<string, unknown> };
const text = read(WORKFLOW);
const parseYaml = (matter as unknown as { engines: { yaml: { parse(s: string): unknown } } }).engines.yaml.parse;
const workflow = parseYaml(text) as {
  on: Record<string, { inputs?: unknown }>;
  permissions: Record<string, string>;
  env?: unknown;
  jobs: Record<string, { if?: string; environment?: string; env?: unknown; permissions?: Record<string, string>; "timeout-minutes"?: number; steps: Step[] }>;
};
const job = workflow.jobs.verify;
const code = text.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");

describe("ai-trace-requirements workflow: trigger, trust and secrets", () => {
  test("manual dispatch only, no inputs, a fixed environment, trusted main only, one job", () => {
    expect(Object.keys(workflow.on)).toEqual(["workflow_dispatch"]);
    expect(workflow.on.workflow_dispatch?.inputs).toBeUndefined();
    expect(Object.keys(workflow.jobs)).toEqual(["verify"]);
    expect(job.environment).toBe("ai-trace");
    expect(code).not.toMatch(/inputs\./);
    expect(job.if).toBe("github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'");
  });

  test("permissions are read-only, a bounded timeout, a serial concurrency group", () => {
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(job.permissions).toEqual({ contents: "read" });
    expect(job["timeout-minutes"]).toBeLessThanOrEqual(10);
    expect(code).not.toMatch(/id-token|:\s*write/);
    expect(code).toMatch(/cancel-in-progress: false/);
  });

  test("only checkout and setup-node are used, both pinned by full SHA; nothing is installed", () => {
    const uses = job.steps.filter((s) => s.uses).map((s) => s.uses!);
    expect(uses.map((u) => u.split("@")[0])).toEqual(["actions/checkout", "actions/setup-node"]);
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
    expect(code).not.toMatch(/\bnpm\b|\byarn\b|\bpnpm\b|\bpip\b|\bcurl\b|\bwget\b/);
  });

  test("checkout keeps no credentials and takes only the scripts and the Git inputs the verifier reads", () => {
    const checkout = job.steps.find((s) => s.uses?.startsWith("actions/checkout@"))!;
    expect(checkout.with?.["persist-credentials"]).toBe(false);
    expect(String(checkout.with?.["sparse-checkout"]).trim().split("\n")).toEqual(["/evals/scripts/", "/docs/sdd-profile.md", "/docs/plans/ac-map.md", "/docs/product/"]);
    expect(checkout.with?.["sparse-checkout-cone-mode"]).toBe(false);
  });

  test("the Notion token reaches exactly one step, through its environment; no other secret, no Claude token", () => {
    expect(code.match(/secrets\./g)).toHaveLength(1);
    const step = job.steps.find((s) => s.run?.includes("ai-trace-requirements-live.mjs"))!;
    expect(step.env).toEqual({ NOTION_API_TOKEN: "${{ secrets.NOTION_API_TOKEN }}" });
    expect(step.uses).toBeUndefined();
    expect(workflow.env).toBeUndefined();
    expect(job.env).toBeUndefined();
    expect(code).not.toMatch(/CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC|claude-code-action|claude_args|GITHUB_TOKEN/i);
  });

  test("no artifact, debug, transcript or failure-masking switch; the one script step has no workflow expression and no argument", () => {
    expect(code).not.toMatch(/upload-artifact|show_full_output|ACTIONS_STEP_DEBUG|ACTIONS_RUNNER_DEBUG|continue-on-error/);
    for (const s of job.steps) expect(s.run ?? "", s.name).not.toContain("${{");
    expect(job.steps.map((s) => s.run).filter(Boolean)).toEqual(["node evals/scripts/ai-trace-requirements-live.mjs"]);
  });

  test("harness-static runs when this workflow changes", () => {
    expect(read(".github/workflows/harness-static.yml")).toContain('".github/workflows/ai-trace-requirements.yml"');
  });

  test("the sparse checkout covers every Git input the verifier reads, and nothing else is needed", async () => {
    const req: any = await import(pathToFileURL(join(REPO_ROOT, "evals/scripts/ai-trace-requirements.mjs")).href);
    const src = codeOf(read("evals/scripts/ai-trace-requirements.mjs"));
    const reads = [...src.matchAll(/text\("([^"]+)"\)/g)].map((m) => m[1]).sort();
    expect(reads).toEqual(["docs/plans/ac-map.md", "docs/product/change-requests.md", "docs/sdd-profile.md"]);
    expect(typeof req.loadGitInputs).toBe("function");
    expect(src).toContain("folder + f"); // the baseline folder named by the profile row, under docs/product/
  });
});

const live: any = await import(pathToFileURL(join(REPO_ROOT, LIVE)).href);
const TOKEN = "ntn_0123456789abcdefghijklmnopqrstuvwxyz";
const CANARY = "canary-leak-live-77";

describe("live entry: capability surface", () => {
  const src = codeOf(read(LIVE));
  test("imports only what it wires; reads exactly two environment variables; takes no argument", () => {
    expect([...src.matchAll(/^import\s[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]).sort()).toEqual(["./ai-trace-notion-content.mjs", "./ai-trace-requirements.mjs", "./ai-trace-verify.mjs", "node:fs", "node:url"]);
    expect([...src.matchAll(/process\.env\.([A-Z_]+)/g)].map((m) => m[1]).sort()).toEqual(["GITHUB_STEP_SUMMARY", "NOTION_API_TOKEN"]);
    expect(src).not.toMatch(/process\.env\[|process\.env\)|\.\.\.process\.env|process\.argv\.slice|--/);
    expect(src).not.toMatch(/child_process|eval\(|new Function|import\(|writeFile|createWriteStream|node:http|node:net/);
  });
  test("one global fetch, passed to the verifier; the control id and the token never come from an argument", () => {
    expect(src.match(/fetchImpl: fetch/g)).toHaveLength(1);
    expect(src).toContain("controlPageId: NEGATIVE_CONTROL_PAGE_ID");
    expect(src.match(/appendFileSync\(/g)).toHaveLength(1);
    expect(src).toMatch(/appendFileSync\(summaryPath/);
    expect(src).toContain("summaryPath: process.env.GITHUB_STEP_SUMMARY");
  });
  test("an unexpected failure is a fixed word", () => {
    expect(src).toContain('console.log("ai-trace-requirements: result=failed reason=unexpected")');
    expect(src).not.toMatch(/console\.(error|warn)|\.stack|error\.message|String\(error\)/);
  });
});

describe("live entry: behavior with a fake fetch and no network", () => {
  const calls: string[] = [];
  const fakeFetch = (async (url: string) => (calls.push(url), new Response(CANARY, { status: 500 }))) as unknown as typeof fetch;
  const root = REPO_ROOT;

  test("a missing or malformed token is a failed run with no request at all", async () => {
    for (const token of [undefined, "", `"${TOKEN}"`]) {
      calls.length = 0;
      const { result, code } = await live.runLive({ token, fetchImpl: fakeFetch, root });
      expect(result.run).toMatchObject({ execution: "FAILED", failure: "token-malformed", mode: "live", requests: 0 });
      expect(code).toBe(1);
      expect(calls).toEqual([]);
    }
  });

  test("an answer the verifier cannot use is a failed run in live mode, with no verdict and no leak of the body", async () => {
    calls.length = 0;
    const { result, out, code } = await live.runLive({ token: TOKEN, fetchImpl: fakeFetch, root });
    expect(result.run.execution).toBe("FAILED");
    expect(result.crs.map((c: any) => c.verdict)).toEqual(["VERIFICATION_NOT_COMPLETED", "VERIFICATION_NOT_COMPLETED"]);
    expect(out.line).toContain("exec=FAILED mode=live");
    expect(out.summary).toContain("Execution: FAILED");
    expect(out.summary + out.line + JSON.stringify(result)).not.toContain(CANARY);
    expect(out.inconsistent).toEqual([]);
    expect(code).toBe(1);
    for (const url of calls) expect(url).toMatch(/^https:\/\/api\.notion\.com\/v1\//);
  });

  const JSONH = { "content-type": "application/json" };
  const CR6 = "431f4f9a-c80e-8100-bcaa-f32bb5318907";
  const CR7 = "439f4f9a-c80e-81b0-95bc-ee460ad130e7";
  const blk = (n: number, type: string, t: string) => ({ object: "block", id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, type, has_children: false, [type]: { rich_text: [{ plain_text: t }] } });
  /** A fake Notion for the live entry: identity, the control (404 or the given status), two CR pages and their blocks. */
  const notion = (control: number) => {
    const urls: string[] = [];
    const impl = (async (url: string) => {
      urls.push(url);
      const path = url.replace("https://api.notion.com", "");
      const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: JSONH });
      if (path === "/v1/users/me") return ok({ object: "user", type: "bot", id: probe.EXPECTED_BOT_USER_ID });
      if (path === `/v1/pages/${reader.NEGATIVE_CONTROL_PAGE_ID}`) return control === 200 ? ok({ object: "page" }) : new Response(null, { status: control });
      for (const [id, results] of [[CR6, [blk(1, "paragraph", "Status: Approved on 2026-12-14"), blk(2, "heading_2", "Approved behavior"), blk(3, "paragraph", "A manager may remove one person.")]], [CR7, [blk(4, "paragraph", "Status: Draft on 2026-12-17"), blk(5, "heading_2", "Open questions"), blk(6, "paragraph", "1. One?\n2. Two?")]]] as const) {
        if (path === `/v1/pages/${id}`) return ok({ object: "page", id, last_edited_time: "2026-12-15T10:33:00.000Z", archived: false, in_trash: false });
        if (path === `/v1/blocks/${id}/children?page_size=100`) return ok({ object: "list", results, has_more: false, next_cursor: null });
      }
      return new Response(null, { status: 404 });
    }) as unknown as typeof fetch;
    return { urls, impl };
  };
  const tmpFile = () => join(mkdtempSync(join(tmpdir(), "ai-trace-live-")), "summary.md");
  let probe: any;
  let reader: any;
  beforeAll(async () => {
    probe = await import(pathToFileURL(join(REPO_ROOT, "evals/scripts/ai-trace-notion-read.mjs")).href);
    reader = await import(pathToFileURL(join(REPO_ROOT, "evals/scripts/ai-trace-notion-content.mjs")).href);
  });

  test("the negative control is the owner-confirmed CR-005: a valid UUID that is none of the three probe pages", () => {
    expect(reader.NEGATIVE_CONTROL_PAGE_ID).toBe("431f4f9a-c80e-8140-8854-c861dfa3e53e");
    expect(reader.NEGATIVE_CONTROL_PAGE_ID).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(probe.PAGES.map((p: any) => p.id)).not.toContain(reader.NEGATIVE_CONTROL_PAGE_ID);
  });

  test("a 200 on the control page stops the run before any CR page or block is requested; a 404 lets it go on", async () => {
    const wide = notion(200);
    const failed = await live.runLive({ token: TOKEN, fetchImpl: wide.impl, root, summaryPath: tmpFile() });
    expect(failed.result.run).toMatchObject({ execution: "FAILED", failure: "control-wider-access", identity: "match" });
    expect(wide.urls.filter((u) => u.includes(CR6) || u.includes(CR7))).toEqual([]);
    const fine = notion(404);
    const done = await live.runLive({ token: TOKEN, fetchImpl: fine.impl, root, summaryPath: tmpFile() });
    expect(done.result.run).toMatchObject({ execution: "COMPLETED", mode: "live", control: "EXPECTED_404" });
    expect(done.code).toBe(0);
    expect(fine.urls.indexOf(`https://api.notion.com/v1/pages/${reader.NEGATIVE_CONTROL_PAGE_ID}`)).toBeLessThan(fine.urls.findIndex((u) => u.includes(CR6)));
  });

  test("the report is written to the job summary file; the log line and the file agree", async () => {
    const file = tmpFile();
    const { out, code } = await live.runLive({ token: TOKEN, fetchImpl: notion(404).impl, root, summaryPath: file });
    expect(code).toBe(0);
    expect(readFileSync(file, "utf8")).toBe(out.summary + "\n");
    expect(out.summary).toContain("#### CR-006");
    expect(out.inconsistent).toEqual([]);
  });

  test("a missing or unwritable job summary is an execution failure with a fixed code, with no verdict shown", async () => {
    for (const [summaryPath, failure] of [[undefined, "summary-unavailable"], ["", "summary-unavailable"], [join(tmpdir(), "no-such-dir-ai-trace", "summary.md"), "summary-unwritable"]] as const) {
      const { result, out, code } = await live.runLive({ token: TOKEN, fetchImpl: notion(404).impl, root, summaryPath });
      expect(result.run).toMatchObject({ execution: "FAILED", failure });
      expect(result.crs.map((c: any) => c.verdict)).toEqual(["VERIFICATION_NOT_COMPLETED", "VERIFICATION_NOT_COMPLETED"]);
      expect(out.line).toContain(`exec=FAILED mode=live`);
      expect(out.line).toContain(`failure=${failure}`);
      expect(out.line).not.toMatch(/approval=|integrity=|SOURCE_NOT_PINNED|NO_APPROVED_REQUIREMENT/);
      expect(code).toBe(1);
    }
  });

  test("a run that already failed keeps its own failure class when the summary is also unavailable", async () => {
    const { result, code } = await live.runLive({ token: TOKEN, fetchImpl: notion(200).impl, root, summaryPath: undefined });
    expect(result.run.failure).toBe("control-wider-access");
    expect(code).toBe(1);
  });

  test("the CLI without a token exits 1 with fixed words only, makes no request and ignores an unwritable summary", () => {
    const r = spawnSync("node", [join(REPO_ROOT, LIVE)], { env: { PATH: process.env.PATH ?? "", GITHUB_STEP_SUMMARY: join(REPO_ROOT, "no-such-dir", "summary.md") }, encoding: "utf8" });
    expect(r.status).toBe(1);
    expect(r.stderr).toBe("");
    expect(r.stdout.trim().split("\n")).toHaveLength(1);
    expect(r.stdout).toContain("exec=FAILED mode=live requests=0 failure=token-malformed"); // the run failed first; its class is kept
  });
});
