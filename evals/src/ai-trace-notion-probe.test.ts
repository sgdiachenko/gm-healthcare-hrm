/**
 * Static and unit gate for the AI-TRACE-02 S2 Notion read probe (KAN-3) — no network, no model.
 * Guards what makes it safe to hand a Notion token to a CI job: one fixed origin, GET only, a
 * pinned API version, a timeout, a bounded response, no redirects, no blocks, no hashing, no
 * Claude token, and a log that can carry only ids, status classes, a validated timestamp and an
 * identity status.
 */

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { describe, expect, test } from "vitest";
import { REPO_ROOT } from "./artifacts/paths.js";

const read = (p: string) => readFileSync(join(REPO_ROOT, p), "utf8");
const WORKFLOW = ".github/workflows/ai-trace-notion-probe.yml";
const SCRIPT_PATH = "evals/scripts/ai-trace-notion-read.mjs";

type Step = { name?: string; id?: string; if?: string; uses?: string; run?: string; env?: Record<string, string>; with?: Record<string, string> };
const text = read(WORKFLOW);
const parseYaml = (matter as unknown as { engines: { yaml: { parse(s: string): unknown } } }).engines.yaml.parse;
const workflow = parseYaml(text) as {
  on: Record<string, { inputs?: Record<string, Record<string, unknown>> }>;
  permissions: Record<string, string>;
  env?: unknown;
  jobs: Record<string, { if?: string; environment?: string; env?: unknown; permissions?: Record<string, string>; "timeout-minutes"?: number; steps: Step[] }>;
};
const job = workflow.jobs.probe;
const code = text.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");

/** Source without comments, so a scan sees code only. */
function codeOf(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

describe("ai-trace-notion-probe workflow: trigger, trust and secrets", () => {
  test("runs only on manual dispatch, with no inputs and a fixed environment, on trusted main only", () => {
    expect(Object.keys(workflow.on)).toEqual(["workflow_dispatch"]);
    expect(workflow.on.workflow_dispatch?.inputs).toBeUndefined(); // nothing a dispatcher can steer
    expect(job.environment).toBe("ai-trace");
    expect(code).not.toMatch(/inputs\./);
    expect(job.if).toBe("github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'");
  });

  test("permissions are read-only, the job has a short timeout and a serial concurrency group", () => {
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(job.permissions).toEqual({ contents: "read" });
    expect(job["timeout-minutes"]).toBeLessThanOrEqual(10);
    expect(code).not.toMatch(/id-token|:\s*write/);
    expect(code).toMatch(/cancel-in-progress: false/);
  });

  test("only checkout and setup-node are used, both pinned by full SHA", () => {
    const uses = job.steps.filter((s) => s.uses).map((s) => s.uses!);
    expect(uses.map((u) => u.split("@")[0])).toEqual(["actions/checkout", "actions/setup-node"]);
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
  });

  test("checkout keeps no credentials and takes only the probe script directory", () => {
    const checkout = job.steps.find((s) => s.uses?.startsWith("actions/checkout@"))!;
    expect(checkout.with?.["persist-credentials"]).toBe(false);
    expect(String(checkout.with?.["sparse-checkout"]).trim()).toBe("/evals/scripts/");
  });

  test("the Notion token reaches exactly one step, through its environment, and nothing else is a secret", () => {
    expect(code.match(/secrets\./g)).toHaveLength(1);
    const probeStep = job.steps.find((s) => s.run?.includes("ai-trace-notion-read.mjs"))!;
    expect(probeStep.env).toEqual({ NOTION_API_TOKEN: "${{ secrets.NOTION_API_TOKEN }}" });
    expect(probeStep.uses).toBeUndefined();
    expect(workflow.env).toBeUndefined();
    expect(job.env).toBeUndefined();
    expect(code).not.toMatch(/CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC|claude-code-action|claude_args|GITHUB_TOKEN/i);
  });

  test("no transcript, artifact, debug or failure-masking switch, and no workflow expression inside a script", () => {
    expect(code).not.toMatch(/upload-artifact|show_full_output|ACTIONS_STEP_DEBUG|ACTIONS_RUNNER_DEBUG|continue-on-error/);
    for (const s of job.steps) expect(s.run ?? "", s.name).not.toContain("${{");
    expect(job.steps.map((s) => s.run).filter(Boolean)).toEqual(["node evals/scripts/ai-trace-notion-read.mjs"]);
  });

  test("harness-static runs when this workflow changes", () => {
    expect(read(".github/workflows/harness-static.yml")).toContain('".github/workflows/ai-trace-notion-probe.yml"');
  });
});

type Mod = {
  probe(token: string | undefined, fetchImpl: typeof fetch, options?: { expectedBotUserId?: string }): Promise<{ code: number; lines: string[]; rows: Record<string, string>[] }>;
  formatLine(fields: Record<string, string | number>): string;
  PAGES: { label: string; id: string }[];
  NOTION_ORIGIN: string;
  NOTION_VERSION: string;
  MAX_BYTES: number;
  TIMEOUT_MS: number;
  EXPECTED_BOT_USER_ID: string;
};
const loaded = import(pathToFileURL(join(REPO_ROOT, SCRIPT_PATH)).href) as Promise<Mod>;

const TOKEN = "ntn_0123456789abcdefghijklmnopqrstuvwxyz";
const CANARY = "canary-leak-ntn-abc123";
const BOT = "9a8b7c6d-1234-4abc-8def-0123456789ab";
const json = (status: number, body: unknown, headers: Record<string, string> = { "content-type": "application/json; charset=utf-8" }) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });
const pageBody = (id: string, extra: object = {}) => ({ object: "page", id, last_edited_time: "2026-12-15T10:33:00.000Z", ...extra });
const botBody = (extra: object = {}) => ({ object: "user", type: "bot", id: BOT, ...extra });

type Call = { url: string; init: RequestInit };
/** A fake fetch that records every call and answers from `handler`. */
function fake(handler: (url: string, n: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return handler(url, calls.length);
  }) as unknown as typeof fetch;
  return { calls, impl };
}
const happy = (url: string) => (url.endsWith("/v1/users/me") ? json(200, botBody()) : json(200, pageBody(url.split("/").pop()!)));

describe("ai-trace-notion-read: requests", () => {
  test("sends exactly four GET requests to the fixed origin and nothing else", async () => {
    const { probe, PAGES, NOTION_ORIGIN, NOTION_VERSION } = await loaded;
    const { calls, impl } = fake(happy);
    await probe(TOKEN, impl);
    expect(calls.map((c) => c.url).sort()).toEqual([`${NOTION_ORIGIN}/v1/users/me`, ...PAGES.map((p) => `${NOTION_ORIGIN}/v1/pages/${p.id}`)].sort());
    for (const c of calls) {
      expect(c.init.method).toBe("GET");
      expect(c.init.body).toBeUndefined();
      expect(Object.keys(c.init).sort()).toEqual(["headers", "method", "redirect", "signal"]); // no dispatcher, keepalive, credentials or body
      expect(c.init.redirect).toBe("error");
      expect(c.init.signal).toBeInstanceOf(AbortSignal);
      expect(c.init.headers).toEqual({ Authorization: `Bearer ${TOKEN}`, "Notion-Version": NOTION_VERSION, Accept: "application/json" });
      expect(c.url).not.toContain(TOKEN);
      expect(c.url).not.toMatch(/blocks|children|start_cursor|page_size/);
    }
    const { TIMEOUT_MS, MAX_BYTES } = await loaded;
    expect(TIMEOUT_MS).toBeLessThanOrEqual(30_000);
    expect(MAX_BYTES).toBeLessThanOrEqual(4 * 1024 * 1024);
    expect(NOTION_ORIGIN).toBe("https://api.notion.com");
    expect(NOTION_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("the page ids are the ones the repository already publishes", async () => {
    const { PAGES } = await loaded;
    expect(PAGES.map((p) => p.label)).toEqual(["feature-spec-v0.2", "cr-006", "cr-007"]);
    const published = read("docs/product/change-requests.md") + read("docs/product/v0.2.4/business-rules-v0.2.4.md");
    for (const p of PAGES) {
      expect(p.id).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
      expect(published.includes(p.id.replaceAll("-", "")), p.label).toBe(true);
    }
  });
});

describe("ai-trace-notion-read: results", () => {
  test("success needs three readable pages AND a matching bot identity: ids, 200, a validated timestamp, identity=match, exit 0", async () => {
    const { probe, PAGES } = await loaded;
    const { lines, code: exit } = await probe(TOKEN, fake(happy).impl, { expectedBotUserId: BOT });
    expect(exit).toBe(0);
    expect(lines).toEqual([
      ...PAGES.map((p) => `ai-trace-notion-probe: page=${p.label} id=${p.id} http=200 last_edited=2026-12-15T10:33:00.000Z`),
      "ai-trace-notion-probe: identity=match http=200",
      "ai-trace-notion-probe: result=ok pages_ok=3 pages=3 identity=match",
    ]);
  });

  test("an unpinned, mismatching or unavailable identity fails the run even when all three pages answer 200", async () => {
    const { probe } = await loaded;
    const unpinned = await probe(TOKEN, fake(happy).impl, { expectedBotUserId: "" });
    expect(unpinned.code).toBe(1);
    expect(unpinned.lines.at(-1)).toBe("ai-trace-notion-probe: result=failed pages_ok=3 pages=3 identity=unverified");
    const wrong = await probe(TOKEN, fake(happy).impl, { expectedBotUserId: "00000000-0000-4000-8000-000000000000" });
    expect(wrong.code).toBe(1);
    expect(wrong.lines.at(-2)).toBe("ai-trace-notion-probe: identity=mismatch http=200");
    expect(wrong.lines.join("\n")).not.toContain(BOT);
    const refused = await probe(TOKEN, fake((u) => (u.endsWith("/v1/users/me") ? json(403, { message: CANARY }) : happy(u))).impl, { expectedBotUserId: BOT });
    expect(refused.code).toBe(1);
    expect(refused.lines.at(-2)).toBe("ai-trace-notion-probe: identity=unavailable http=403"); // a safe diagnostic, nothing widened
    expect(refused.lines.join("\n")).not.toContain(CANARY);
  });

  test("a person user, a wrong shape or an uppercase id is 'unavailable' and fails the run", async () => {
    const { probe } = await loaded;
    for (const body of [{ object: "user", type: "person", id: BOT }, { object: "user", type: "bot", id: BOT.toUpperCase() }, { object: "list", results: [] }, { object: "user", type: "bot" }, "[]"]) {
      const r = await probe(TOKEN, fake((u) => (u.endsWith("/v1/users/me") ? json(200, body) : happy(u))).impl, { expectedBotUserId: BOT });
      expect(r.code).toBe(1);
      expect(r.lines.at(-2)).toBe("ai-trace-notion-probe: identity=unavailable http=200 error=bad-shape");
    }
  });

  test("zero pages checked is never a success, even with a matching identity", async () => {
    const { probe } = await loaded;
    const r = await probe(TOKEN, fake(happy).impl, { expectedBotUserId: BOT, pages: [] } as never);
    expect(r.code).toBe(1);
  });

  test("the bot id is pinned (a lowercase UUID, never empty) and the default run uses exactly that pin", async () => {
    const { probe, EXPECTED_BOT_USER_ID } = await loaded;
    expect(EXPECTED_BOT_USER_ID).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/); // an empty pin would make every run fail as unverified
    const bot = (id: string) => (u: string) => (u.endsWith("/v1/users/me") ? json(200, botBody({ id })) : happy(u));
    const own = await probe(TOKEN, fake(bot(EXPECTED_BOT_USER_ID)).impl); // no override: the constant decides
    expect(own.code).toBe(0);
    expect(own.lines.at(-2)).toBe("ai-trace-notion-probe: identity=match http=200");
    const other = await probe(TOKEN, fake(bot(BOT)).impl);
    expect(other.code).toBe(1);
    expect(other.lines.at(-2)).toBe("ai-trace-notion-probe: identity=mismatch http=200"); // any other bot fails
    expect(JSON.stringify([own, other])).not.toContain(EXPECTED_BOT_USER_ID); // the id is never printed
  });

  test.each([401, 403, 404, 429, 500, 503])("status %i is reported as a number and fails the run", async (status) => {
    const { probe } = await loaded;
    const { lines, code: exit } = await probe(TOKEN, fake((url) => (url.endsWith("/v1/users/me") ? json(200, botBody()) : json(status, { message: CANARY }))).impl);
    expect(exit).toBe(1);
    expect(lines[0]).toContain(`http=${status}`);
    expect(lines.join("\n")).not.toContain(CANARY);
  });

  test("an unlisted status is 'other'", async () => {
    const { probe } = await loaded;
    expect((await probe(TOKEN, fake((u) => (u.endsWith("/v1/users/me") ? json(200, botBody()) : json(418, {}))).impl)).lines[0]).toContain("http=other");
  });

  test("thrown errors become fixed classes and their text, which can quote the token, is never kept", async () => {
    const { probe } = await loaded;
    const boom = (error: unknown) => fake(() => { throw error; }).impl;
    const timeout = Object.assign(new Error(TOKEN), { name: "TimeoutError" });
    const redirect = Object.assign(new TypeError(`fetch failed ${TOKEN}`), { cause: new Error("unexpected redirect") });
    for (const [error, cls] of [[timeout, "timeout"], [redirect, "redirect"], [new Error(`ECONNRESET ${TOKEN} ${CANARY}`), "network"]] as const) {
      const r = await probe(TOKEN, boom(error));
      expect(r.code).toBe(1);
      expect(r.lines[0]).toContain(`error=${cls}`);
      expect(r.lines.join("\n")).not.toMatch(new RegExp(`${TOKEN}|${CANARY}`));
    }
  });

  test("a response that arrives from another host is a redirect failure", async () => {
    const { probe } = await loaded;
    const moved = (u: string) => {
      const r = happy(u);
      Object.defineProperty(r, "url", { value: "https://evil.example/v1/pages/x" });
      return r;
    };
    const r = await probe(TOKEN, fake(moved).impl);
    expect(r.code).toBe(1);
    expect(r.lines[0]).toContain("error=redirect");
  });

  test("a wrong content type, broken JSON, an oversized body and a wrong shape are fixed classes", async () => {
    const { probe, MAX_BYTES, PAGES } = await loaded;
    const only = (res: () => Response) => fake((u) => (u.endsWith("/v1/users/me") ? json(200, botBody()) : res())).impl;
    expect((await probe(TOKEN, only(() => json(200, "<html>", { "content-type": "text/html" })))).lines[0]).toContain("error=bad-content-type");
    expect((await probe(TOKEN, only(() => json(200, "{not json")))).lines[0]).toContain("error=bad-json");
    expect((await probe(TOKEN, only(() => json(200, { object: "database", id: PAGES[0].id })))).lines[0]).toContain("error=bad-shape");
    expect((await probe(TOKEN, only(() => json(200, pageBody("00000000-0000-4000-8000-000000000000"))))).lines[0]).toContain("error=bad-shape");

    const pulls: number[] = [];
    const endless = () => {
      let pulled = 0;
      pulls.push(0);
      const index = pulls.length - 1;
      return new Response(new ReadableStream({ pull(controller) { pulls[index] = ++pulled; if (pulled > 64) controller.close(); else controller.enqueue(new Uint8Array(256 * 1024)); } }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const big = await probe(TOKEN, only(endless));
    expect(big.lines[0]).toContain("error=too-large");
    for (const n of pulls) expect(n * 256 * 1024).toBeLessThan(MAX_BYTES + 4 * 256 * 1024); // each stream was read only up to the cap (the fake ends after 64 chunks, so a missing cap fails instead of hanging)
  });

  test("a last_edited_time that is not a plausible timestamp is 'invalid' and fails the run", async () => {
    const { probe } = await loaded;
    for (const bad of [CANARY, "2026-12-15", "1999-01-01T00:00:00.000Z", "2026-13-45T25:61:61.000Z", 12345, null]) {
      const r = await probe(TOKEN, fake((u) => (u.endsWith("/v1/users/me") ? json(200, botBody()) : json(200, pageBody(u.split("/").pop()!, { last_edited_time: bad })))).impl);
      expect(r.code).toBe(1);
      expect(r.lines[0]).toMatch(/last_edited=invalid$/);
      expect(r.lines.join("\n")).not.toContain(CANARY);
    }
  });

  test("nothing Notion sends back except the checked fields reaches the lines or the rows", async () => {
    const { probe } = await loaded;
    const hostile = { title: [{ plain_text: CANARY }], properties: { Name: { title: [{ plain_text: CANARY }] } }, url: `https://notion.so/${CANARY}`, created_by: { id: CANARY }, parent: { workspace: CANARY }, icon: { emoji: CANARY }, name: CANARY };
    const r = await probe(TOKEN, fake((u) => (u.endsWith("/v1/users/me") ? json(200, botBody({ name: CANARY, avatar_url: CANARY, bot: { workspace_name: CANARY, owner: { type: CANARY } } })) : json(200, pageBody(u.split("/").pop()!, hostile)))).impl, { expectedBotUserId: BOT });
    const printed = JSON.stringify(r);
    expect(printed).not.toMatch(/canary|abc123|notion\.so/);
    expect(printed).not.toContain(BOT);
    expect(r.code).toBe(0);
  });
});

describe("ai-trace-notion-read: the job summary rows", () => {
  test("a row whose log line was replaced as unsafe never reaches the summary table with its raw values", async () => {
    const { probe } = await loaded;
    const hostile = { label: CANARY.toUpperCase(), id: "439f4f9a-c80e-81b0-95bc-ee460ad130e7" };
    const r = await probe(TOKEN, fake(happy).impl, { pages: [hostile] } as never);
    expect(r.lines[0]).toBe("ai-trace-notion-probe: unsafe-output");
    expect(JSON.stringify(r.rows)).not.toMatch(/canary|CANARY/i);
    expect(r.rows[0]).toEqual({ page: "unsafe", id: "unsafe", error: "unsafe-output" });
  });
});

describe("ai-trace-notion-read: token handling", () => {
  test.each([
    ["undefined", undefined, "token-missing"],
    ["empty", "", "token-missing"],
    ["a trailing newline", `${TOKEN}\n`, "token-malformed"],
    ["surrounding spaces", ` ${TOKEN} `, "token-malformed"],
    ["quotes", `"${TOKEN}"`, "token-malformed"],
    ["a Bearer prefix", `Bearer ${TOKEN}`, "token-malformed"],
    ["too short", "ntn_short", "token-malformed"],
    ["a header break", `${TOKEN}\r\nX-Evil: 1`, "token-malformed"],
  ])("%s sends no request and is named by class only", async (_name, token, reason) => {
    const { probe } = await loaded;
    const { calls, impl } = fake(happy);
    const r = await probe(token as string | undefined, impl);
    expect(calls).toHaveLength(0);
    expect(r.code).toBe(1);
    expect(r.lines).toEqual([`ai-trace-notion-probe: result=failed reason=${reason}`]);
  });

  test("the token never appears in any output", async () => {
    const { probe } = await loaded;
    const r = await probe(TOKEN, fake(() => json(401, { message: `invalid ${TOKEN}` })).impl);
    expect(JSON.stringify(r)).not.toContain(TOKEN);
  });

  test("the line guard replaces a line that leaves the safe alphabet", async () => {
    const { formatLine } = await loaded;
    for (const bad of [CANARY.toUpperCase(), "a\nb", "::error::x", "a b%0A", "`x`", "<b>", "a|b"]) {
      expect(formatLine({ page: "cr-006", note: bad })).toBe("ai-trace-notion-probe: unsafe-output");
    }
    expect(formatLine({ page: "cr-006", last_edited: "2026-12-15T10:33:00.000Z" })).toBe("ai-trace-notion-probe: page=cr-006 last_edited=2026-12-15T10:33:00.000Z");
    expect(formatLine({ page: "cr-006", last_edited: "2026-12-15T10:33:00.000Z::error::x" })).toBe("ai-trace-notion-probe: unsafe-output");
    expect(formatLine({ note: "2026-12-15T10:33:00.000Z" })).toBe("ai-trace-notion-probe: unsafe-output"); // a timestamp is allowed only as last_edited
    for (const tail of ["abc", "-x", "_y", ".z"]) {
      expect(formatLine({ page: "cr-006", last_edited: `2026-12-15T10:33:00.000Z${tail}` })).toBe("ai-trace-notion-probe: unsafe-output"); // the timestamp exception is anchored
    }
    expect(formatLine({ page: "cr-006", xlast_edited: "2026-12-15T10:33:00.000Z" })).toBe("ai-trace-notion-probe: unsafe-output");
  });
});

describe("ai-trace-notion-read: the CLI", () => {
  const run = (env: Record<string, string>) =>
    spawnSync("node", [join(REPO_ROOT, SCRIPT_PATH)], { env: { PATH: process.env.PATH ?? "", ...env }, encoding: "utf8" });

  test("without a token it exits 1 with a class line, makes no request and survives an unwritable summary", () => {
    const r = run({ GITHUB_STEP_SUMMARY: join(REPO_ROOT, "no-such-dir", "summary.md") });
    expect(r.status).toBe(1);
    expect(r.stdout).toBe("ai-trace-notion-probe: result=failed reason=token-missing\n");
    expect(r.stderr).toBe("");
  });

  test("a malformed token exits 1 and is not echoed", () => {
    const r = run({ NOTION_API_TOKEN: `"${TOKEN}"` });
    expect(r.status).toBe(1);
    expect(r.stdout + r.stderr).not.toContain(TOKEN);
    expect(r.stdout).toContain("reason=token-malformed");
  });
});

describe("ai-trace-notion-read: capability surface", () => {
  const body = codeOf(read(SCRIPT_PATH));

  test("imports only appendFileSync and pathToFileURL", () => {
    const imports = [...body.matchAll(/^import\s+\{([^}]*)\}\s+from\s+"([^"]+)";?$/gm)];
    expect(imports.map((m) => `${m[2]}:${m[1].trim()}`).sort()).toEqual(["node:fs:appendFileSync", "node:url:pathToFileURL"]);
    expect(body.match(/\bimport\b/g)).toHaveLength(imports.length + 1); // + import.meta.url
    expect(body.match(/\bfrom\s+["']/g)).toHaveLength(imports.length);
    expect(body).not.toMatch(/\bimport\s*\(|\brequire\b|\bcreateRequire\b|\bprocess\.binding\b|\bprocess\.dlopen\b|\bgetBuiltinModule\b|\bexport\s+(\*|\{[^}]*\}\s+from)/);
  });

  test("has no way to start a process, evaluate code, hash or open another connection", () => {
    expect(body).not.toMatch(/child_process|\bspawn|\bexec(Sync|File)?\b|\bfork\b|\bworker_threads|\bcluster\b/);
    expect(body).not.toMatch(/\beval\b|new\s+Function|\bvm\b|\bWebAssembly\b|\bglobalThis\b|\bprocess\s*\[/);
    expect(body).not.toMatch(/\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b|node:(net|http|https|http2|dgram|tls|dns)\b/);
    expect(body).not.toMatch(/createHash|\bcrypto\b|\bsubtle\b|\bsha\d*\b|\bnormalize\(/i); // content hashing belongs to S3
  });

  test("makes GET requests to one origin, through one fetch, with a version, a timeout and no redirects", () => {
    expect(body.match(/\bfetch\b/g)).toHaveLength(1); // the CLI hands it to probe(); everything else uses the parameter
    expect(body.match(/https?:\/\//g)).toHaveLength(1);
    expect(body).toMatch(/NOTION_ORIGIN = "https:\/\/api\.notion\.com"/);
    expect(body).toMatch(/method: "GET"/);
    expect(body).not.toMatch(/\b(POST|PATCH|PUT|DELETE)\b|body:\s/);
    expect(body).toMatch(/redirect: "error"/);
    expect(body).toMatch(/signal: AbortSignal\.timeout\(TIMEOUT_MS\)/);
    expect(body).toMatch(/"Notion-Version": NOTION_VERSION/);
    expect(body).toMatch(/MAX_BYTES/);
    expect(body.match(/\/v1\/[a-z/${}.]*/g)?.sort()).toEqual(["/v1/pages/${page.id}", "/v1/users/me"]);
    expect(body).not.toMatch(/blocks|children|start_cursor|page_size|has_more|next_cursor/); // no blocks, no pagination
  });

  test("reads only two environment variables and writes only to the job summary", () => {
    const names = [...body.matchAll(/process\.env\.([A-Z_]+)/g)].map((m) => m[1]);
    expect([...new Set(names)].sort()).toEqual(["GITHUB_STEP_SUMMARY", "NOTION_API_TOKEN"]);
    expect(body.match(/process\.env/g)).toHaveLength(names.length);
    expect(body.match(/\bappendFileSync\(/g)).toHaveLength(1);
    expect(body).toMatch(/appendFileSync\(\s*process\.env\.GITHUB_STEP_SUMMARY/);
    expect(body).not.toMatch(/\b(writeFileSync|writeFile|createWriteStream|unlinkSync|rmSync|renameSync|mkdirSync|readFileSync|readFile)\b/);
  });

  test("never prints a response header or body, an error message or the identity", () => {
    expect(body.match(/console\.log\(/g)).toHaveLength(1);
    expect(body).toMatch(/console\.log\(line\)/); // the only thing printed is a guarded line
    expect(body).not.toMatch(/console\.(error|warn|info|debug)|process\.stderr|\.stack\b|error\.message|\.message\)|response\.text\(|\.json\(\)|headers\.(entries|forEach)|JSON\.stringify/);
    expect(body).not.toMatch(/\.name\b[^=]*\)\s*console/); // nothing like console.log(user.name)
  });

  test("the token pattern is strict", () => {
    expect(body).toMatch(/TOKEN = \/\^\[A-Za-z0-9_\.-\]\{20,300\}\$\//);
  });
});
