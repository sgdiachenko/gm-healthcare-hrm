/**
 * Static gate for the AI-TRACE-01 smoke workflow (KAN-2) — no model, no network.
 * Guards the properties that make it safe to hand a subscription token to a CI job: trusted
 * ref only, read-only permissions, pinned actions, a read-only tool set, no paid API fallback,
 * no transcript in the public log, and a deterministic check of the model's answer.
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { afterAll, describe, expect, test } from "vitest";
import { REPO_ROOT } from "./artifacts/paths.js";

const read = (p: string) => readFileSync(join(REPO_ROOT, p), "utf8");
const WORKFLOW = ".github/workflows/ai-trace-smoke.yml";
const ACTION = "anthropics/claude-code-action/base-action@bbf0250c9672175517039bce8e01e0ec1dfc7b23";

type Step = { name?: string; id?: string; if?: string; uses?: string; run?: string; env?: Record<string, string>; with?: Record<string, string> };
const text = read(WORKFLOW);
// gray-matter bundles js-yaml but does not type its engines; reuse it instead of a new dependency.
const parseYaml = (matter as unknown as { engines: { yaml: { parse(s: string): unknown } } }).engines.yaml.parse;
const workflow = parseYaml(text) as {
  on: Record<string, { inputs?: Record<string, Record<string, unknown>> }>;
  permissions: Record<string, string>;
  jobs: Record<string, { if?: string; environment?: string; permissions?: Record<string, string>; "timeout-minutes"?: number; steps: Step[] }>;
};
const job = workflow.jobs.smoke;
const claudeStep = job.steps.find((s) => s.uses?.startsWith("anthropics/claude-code-action/"))!;
const claudeArgs = claudeStep.with?.claude_args ?? "";
/** The workflow without comment lines, for "must not appear" checks. */
const code = text.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");

describe("ai-trace-smoke workflow: trigger and trust", () => {
  test("runs only on manual dispatch and offers a GitHub Environment selector", () => {
    expect(Object.keys(workflow.on)).toEqual(["workflow_dispatch"]);
    const input = workflow.on.workflow_dispatch.inputs?.environment;
    expect(input?.type).toBe("environment");
    expect(input?.required).toBe(true);
  });

  test("the job takes its environment from the selector and runs on trusted main only", () => {
    expect(job.environment).toBe("${{ inputs.environment }}");
    expect(job.if).toContain("github.event_name == 'workflow_dispatch'");
    expect(job.if).toContain("github.ref == 'refs/heads/main'");
  });

  test("permissions are read-only at workflow and job level", () => {
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(job.permissions).toEqual({ contents: "read" });
    expect(code).not.toMatch(/id-token|:\s*write/);
  });

  test("the job has a timeout", () => {
    expect(job["timeout-minutes"]).toBeLessThanOrEqual(15);
  });

  test("checkout does not keep the token and takes only docs and the checker", () => {
    const checkout = job.steps.find((s) => s.uses?.startsWith("actions/checkout@"))!;
    expect(checkout.with?.["persist-credentials"]).toBe(false);
    expect(String(checkout.with?.["sparse-checkout"])).toMatch(/\/docs\/\s+\/evals\/scripts\//);
    expect(checkout.with?.["sparse-checkout-cone-mode"]).toBe(false);
  });
});

describe("ai-trace-smoke workflow: third-party actions and secrets", () => {
  test("every action is pinned by a full commit SHA", () => {
    const uses = job.steps.flatMap((s) => (s.uses ? [s.uses] : []));
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u, u).toMatch(/@[0-9a-f]{40}$/);
  });

  test("the official Claude Code base action is used at the verified v1 commit", () => {
    expect(claudeStep.uses).toBe(ACTION);
  });

  test("the only secret is the environment's CLAUDE_CODE_OAUTH_TOKEN, passed as an action input", () => {
    expect([...code.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((m) => m[1])).toEqual(["CLAUDE_CODE_OAUTH_TOKEN"]);
    expect(claudeStep.with?.claude_code_oauth_token).toBe("${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}");
    expect(code).not.toContain("secrets.GITHUB_TOKEN");
  });

  test("no paid API fallback and no other provider", () => {
    expect(code).not.toMatch(/anthropic_api_key|ANTHROPIC_API_KEY|use_bedrock|use_vertex|use_foundry|anthropic_federation|ANTHROPIC_BASE_URL/);
  });

  test("the transcript stays out of the public log and is not uploaded", () => {
    expect(code).not.toMatch(/show_full_output/);
    expect(code).not.toMatch(/upload-artifact|ACTIONS_STEP_DEBUG|ACTIONS_RUNNER_DEBUG|continue-on-error/);
    // The execution file path is allowed in exactly one place: the failure-only diagnostic step,
    // which hands it to a script that prints allowlisted values only.
    const users = job.steps.filter((s) => JSON.stringify(s).includes("execution_file"));
    expect(users.map((s) => s.run)).toEqual(["node evals/scripts/ai-trace-smoke-diagnose.mjs"]);
    expect(code.match(/execution_file/g)).toHaveLength(1); // the env value of that step only
  });

  test("the model answer reaches the checker through the environment, never through script text", () => {
    for (const s of job.steps) expect(s.run ?? "", s.name).not.toContain("${{");
    const check = job.steps.find((s) => s.run?.includes("ai-trace-smoke-check.mjs"))!;
    expect(check.env?.STRUCTURED_OUTPUT).toBe("${{ steps.claude.outputs.structured_output }}");
    expect(claudeStep.id).toBe("claude");
  });

  test("the run ends with a clean working tree check", () => {
    const last = job.steps.at(-1)!;
    expect(last.run).toContain("git status --porcelain");
  });
});

describe("ai-trace-smoke workflow: Claude Code is read-only and isolated", () => {
  test("only Read, Glob and Grep exist, limited to docs/", () => {
    expect(claudeArgs).toContain('--tools "Read,Glob,Grep"');
    expect(claudeArgs).toContain('--allowedTools "Read(./docs/**)" "Glob(./docs/**)" "Grep(./docs/**)"');
  });

  test("write, shell, network and delegation tools are denied by name", () => {
    const denied = claudeArgs.match(/--disallowedTools "([^"]+)"/)![1].split(",");
    for (const t of ["Bash", "Edit", "Write", "NotebookEdit", "WebFetch", "WebSearch", "Task", "Agent", "Skill"]) {
      expect(denied, t).toContain(t);
    }
  });

  test("nothing widens the tool permissions or the session's settings", () => {
    for (const flag of ["--dangerously-skip-permissions", "--permission-mode", "bypassPermissions", "--add-dir", "--settings", "--allow-dangerously"]) {
      expect(claudeArgs, flag).not.toContain(flag);
    }
    expect(Object.keys(claudeStep.with ?? {}).sort()).toEqual(["claude_args", "claude_code_oauth_token", "prompt"]);
    expect(claudeArgs.match(/--tools "([^"]+)"/)![1]).toBe("Read,Glob,Grep");
    for (const t of ['"Read(./.git/**)"', '"Grep(./.git/**)"', '"Glob(./.git/**)"']) expect(claudeArgs).toContain(t);
  });

  test("no MCP servers, no repository settings, no slash commands, no plugins", () => {
    expect(claudeArgs).toContain("--strict-mcp-config");
    expect(claudeArgs).toContain(`--mcp-config '{"mcpServers":{}}'`);
    expect(claudeArgs).toContain("--setting-sources user");
    expect(claudeArgs).toContain("--disable-slash-commands");
    expect(claudeStep.with).not.toHaveProperty("plugins");
    expect(claudeStep.with).not.toHaveProperty("plugin_marketplaces");
  });

  test("a bounded session returns schema-checked structured output", () => {
    expect(claudeArgs).toMatch(/--max-turns \d+/);
    const schema = JSON.parse(claudeArgs.match(/--json-schema '([^']+)'/)![1]);
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(["baseline_path", "revision", "directory_exists"]);
  });

  test("the prompt asks for the baseline dynamically and names no version folder", () => {
    expect(claudeStep.with?.prompt).toContain("docs/sdd-profile.md");
    expect(claudeStep.with?.prompt).toContain('"Approved baseline"');
    expect(claudeStep.with?.prompt).not.toMatch(/product\/v\d/);
  });
});

describe("ai-trace-smoke workflow: failure-only diagnostic", () => {
  const diag = job.steps.find((s) => s.run?.includes("ai-trace-smoke-diagnose.mjs"))!;
  const check = job.steps.find((s) => s.run?.includes("ai-trace-smoke-check.mjs"))!;
  const index = (s: Step) => job.steps.indexOf(s);

  test("runs after a failed Claude step even when the action left no execution file", () => {
    expect(diag).toBeDefined();
    // `outcome` is the Claude step's own result (success, failure, cancelled, skipped), so the
    // step is tied to that step failing, not to an output that may be missing; a missing file is
    // reported by the script as reason=missing instead of the step being skipped.
    expect(diag.if).toBe("${{ failure() && steps.claude.outcome == 'failure' }}");
    expect(diag.env).toEqual({ EXECUTION_FILE: "${{ steps.claude.outputs.execution_file }}" });
  });

  test("sits between the Claude step and the check, with Node available after a failure", () => {
    expect(index(claudeStep)).toBeLessThan(index(diag));
    expect(index(diag)).toBeLessThan(index(check));
    const node = job.steps.find((s) => s.uses?.startsWith("actions/setup-node@"))!;
    expect(index(node)).toBeLessThan(index(diag));
    expect(node.if).toBe("${{ !cancelled() }}");
  });

  test("deterministic validation stays: the check runs on success only and the failed Claude step fails the job", () => {
    expect(check.if).toBeUndefined();
    expect(claudeStep).not.toHaveProperty("continue-on-error");
    expect(diag).not.toHaveProperty("continue-on-error");
    expect(code).not.toMatch(/continue-on-error/);
  });

  test("the diagnostic step gets no secret and no network-capable action", () => {
    expect(JSON.stringify(diag)).not.toMatch(/secrets\./);
    expect(diag.uses).toBeUndefined();
  });
});

/** Source without comments and string-free of the header prose, so a scan sees code only. */
function codeOf(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

describe("ai-trace-smoke-diagnose: safe classification of a failed Claude Code step", () => {
  type Diag = { class: string; fields: Record<string, string | number | boolean> };
  type Mod = {
    diagnose(file: string | undefined, runnerTemp: string | undefined): Diag;
    classify(result: object | undefined): string;
    formatLine(d: Diag): string;
    EXECUTION_FILENAME: string;
    CLASSES: Record<string, string>;
  };
  const SCRIPT = join(REPO_ROOT, "evals/scripts/ai-trace-smoke-diagnose.mjs");
  const loaded = import(pathToFileURL(SCRIPT).href) as Promise<Mod>;
  const dirs: string[] = [];
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

  /** A runner temp directory holding an execution file with `messages`. */
  function runnerTemp(messages: unknown, filename = "claude-execution-output.json"): { dir: string; file: string } {
    const dir = mkdtempSync(join(tmpdir(), "ai-trace-diag-"));
    dirs.push(dir);
    const file = join(dir, filename);
    writeFileSync(file, typeof messages === "string" ? messages : JSON.stringify(messages));
    return { dir, file };
  }
  const result = (over: object) => ({
    type: "result", subtype: "success", is_error: true, duration_ms: 26, num_turns: 1, total_cost_usd: 0,
    modelUsage: {}, permission_denials: [], ...over,
  });
  const init = { type: "system", subtype: "init", model: "claude-haiku-5-5" };

  test.each([
    // The failed run of 2026-12-16: 26 ms, one turn, no cost, no model used. The CLI answers
    // "Not logged in" in about 25 ms when it holds no credential; a network error takes ~2 s.
    ["no credential reached the CLI (the observed run)", result({ result: "Not logged in · Please run /login" }), "not-logged-in"],
    ["a rejected token", result({ api_error_status: 401, duration_ms: 2100, result: "Failed to authenticate. API Error: 401 OAuth access token is invalid." }), "credentials-rejected"],
    ["a subscription usage limit", result({ api_error_status: 429, duration_ms: 300, result: "You've hit your session limit · resets 1:10am (UTC)" }), "usage-or-rate-limit"],
    ["a model the token cannot use", result({ api_error_status: 404, result: "There's an issue with the selected model. It may not exist or you may not have access to it." }), "model-unavailable"],
    ["a rejected request", result({ api_error_status: 400, result: "x" }), "request-rejected"],
    ["an overloaded service", result({ api_error_status: 529, result: "x" }), "service-unavailable"],
    ["an error nobody has seen", result({ result: "something new" }), "unclassified-error"],
    ["the turn limit", result({ subtype: "error_max_turns", is_error: false, num_turns: 9 }), "max-turns"],
    ["a clean result without structured output", result({ is_error: false, num_turns: 3, total_cost_usd: 0.004, modelUsage: { "claude-haiku-5-5": {} } }), "no-structured-output"],
    ["a clean result with structured output", result({ is_error: false, structured_output: { a: 1 } }), "completed"],
  ])("classifies %s", async (_name, res, cls) => {
    const { diagnose } = await loaded;
    const { dir, file } = runnerTemp([init, res]);
    expect(diagnose(file, dir).class).toBe(cls);
  });

  test("reads the last result message and reports only numbers, booleans and allowlisted codes", async () => {
    const { diagnose, formatLine } = await loaded;
    const { dir, file } = runnerTemp([init, result({ result: "Not logged in · Please run /login", terminal_reason: "api_error" })]);
    const d = diagnose(file, dir);
    expect(formatLine(d)).toBe(
      "class=not-logged-in subtype=success is_error=true api_error_status=none terminal_reason=api_error num_turns=1 duration_ms=26 cost_usd=0 models_used=0 permission_denials=0 structured_output=false",
    );
  });

  test("a missing result message is reported, not guessed", async () => {
    const { diagnose } = await loaded;
    const { dir, file } = runnerTemp([init]);
    expect(diagnose(file, dir).class).toBe("no-result-message");
  });

  test.each([
    ["undefined path", undefined, "missing"],
    ["a path outside the runner temp directory", "/etc/hosts", "outside-runner-temp"],
    ["a different file name in the temp directory", "other.json", "outside-runner-temp"],
  ])("refuses %s", async (_name, path, reason) => {
    const { diagnose } = await loaded;
    const { dir } = runnerTemp([init]);
    const file = path === undefined ? undefined : path.startsWith("/") ? path : join(dir, path);
    const d = diagnose(file, dir);
    expect(d.class).toBe("execution-file-unusable");
    expect(d.fields.reason).toBe(reason);
  });

  test.each([
    ["JSON that is not an array", '{"type":"result"}', "not-an-array"],
    ["text that is not JSON", "not json", "unreadable"],
  ])("refuses %s", async (_name, body, reason) => {
    const { diagnose } = await loaded;
    const { dir, file } = runnerTemp(body);
    expect(diagnose(file, dir).fields.reason).toBe(reason);
  });

  test("a missing file and a missing runner temp directory are reported", async () => {
    const { diagnose, EXECUTION_FILENAME } = await loaded;
    const dir = mkdtempSync(join(tmpdir(), "ai-trace-diag-"));
    dirs.push(dir);
    expect(diagnose(join(dir, EXECUTION_FILENAME), dir).fields.reason).toBe("missing");
    expect(diagnose(join(dir, EXECUTION_FILENAME), undefined).fields.reason).toBe("missing");
    expect(diagnose("", dir).fields.reason).toBe("missing");
    expect(diagnose(undefined, dir).fields.reason).toBe("missing");
  });

  test("nothing the model, a tool or a server wrote reaches the output", async () => {
    const { diagnose, formatLine } = await loaded;
    const canary = "canary-leak-sk-ant-oat01-abc123";
    const messages = [
      { type: "system", subtype: "init", model: canary, session_id: canary },
      { type: "assistant", message: { content: [{ type: "text", text: canary }, { type: "tool_use", name: canary, input: { file_path: canary } }] } },
      { type: "user", message: { content: [{ type: "tool_result", content: canary }] } },
      result({
        subtype: canary, result: `Failed to authenticate. ${canary}`, api_error_status: canary, terminal_reason: canary,
        num_turns: canary, duration_ms: canary, total_cost_usd: canary, modelUsage: { [canary]: {} },
        permission_denials: [canary], errors: [canary], structured_output: canary,
      }),
    ];
    const { dir, file } = runnerTemp(messages);
    const d = diagnose(file, dir);
    const printed = `${formatLine(d)}\n${JSON.stringify(d)}`;
    expect(printed).not.toMatch(/canary|sk-ant|abc123/);
    expect(formatLine(d)).toMatch(/^[a-z0-9_=. -]+$/);
    expect(d.class).toBe("credentials-rejected");
    expect(d.fields).toMatchObject({ subtype: "other", api_error_status: "other", terminal_reason: "other", num_turns: 0, models_used: 1 });
  });

  test("numbers are clamped so a hostile file cannot print a huge or odd value", async () => {
    const { diagnose, formatLine } = await loaded;
    const { dir, file } = runnerTemp([result({ num_turns: 1e12, duration_ms: -5, total_cost_usd: 1e12, result: "x" })]);
    const line = formatLine(diagnose(file, dir));
    expect(line).toContain("num_turns=1000 duration_ms=0 cost_usd=1000");
  });

  test("the unsafe-output guard replaces a line that leaves the safe alphabet", async () => {
    const { formatLine } = await loaded;
    expect(formatLine({ class: "x", fields: { reason: "[a](http://e.example)" } })).toBe("class=unclassified-error reason=unsafe-output");
  });

  test("every class has a fixed hint, and no hint quotes a value", async () => {
    const { CLASSES } = await loaded;
    expect(Object.keys(CLASSES).length).toBeGreaterThanOrEqual(13);
    for (const [name, hint] of Object.entries(CLASSES)) expect(hint, name).toMatch(/^[A-Z].*[.]$/);
  });

  test("the CLI prints the class line, writes the job summary, never the transcript, and exits 0", async () => {
    const canary = "canary-transcript-sk-ant-oat01-abc123";
    const { dir, file } = runnerTemp([init, { type: "assistant", message: { content: [{ type: "text", text: canary }] } }, result({ result: "Not logged in · Please run /login" })]);
    const summary = join(dir, "summary.md");
    const out = execFileSync("node", [SCRIPT], { env: { PATH: process.env.PATH, EXECUTION_FILE: file, RUNNER_TEMP: dir, GITHUB_STEP_SUMMARY: summary }, encoding: "utf8" });
    expect(out).toContain("ai-trace-smoke diagnostic: class=not-logged-in");
    const written = readFileSync(summary, "utf8");
    expect(written).toContain("Class: `not-logged-in`");
    expect(out + written).not.toMatch(/canary|sk-ant|abc123/);
  });

  test("the CLI still exits 0 when the file cannot be used", () => {
    const out = execFileSync("node", [SCRIPT], { env: { PATH: process.env.PATH, EXECUTION_FILE: "/etc/hosts", RUNNER_TEMP: tmpdir() }, encoding: "utf8" });
    expect(out).toContain("class=execution-file-unusable reason=outside-runner-temp");
  });

  test("a symlink named like the execution file is refused, not followed", async () => {
    const { diagnose, EXECUTION_FILENAME } = await loaded;
    const { dir } = runnerTemp([init, result({ result: "x" })], "elsewhere.json");
    symlinkSync(join(dir, "elsewhere.json"), join(dir, EXECUTION_FILENAME));
    expect(diagnose(join(dir, EXECUTION_FILENAME), dir).fields.reason).toBe("not-a-regular-file");
    expect(diagnose(join(tmpdir(), "..", EXECUTION_FILENAME), dir).fields.reason).toBe("outside-runner-temp");
  });

  test("an empty execution_file output still prints a safe line and exits 0 (the step is not skipped)", () => {
    const dir = mkdtempSync(join(tmpdir(), "ai-trace-diag-"));
    dirs.push(dir);
    const summary = join(dir, "summary.md");
    const out = execFileSync("node", [SCRIPT], { env: { PATH: process.env.PATH, EXECUTION_FILE: "", RUNNER_TEMP: dir, GITHUB_STEP_SUMMARY: summary }, encoding: "utf8" });
    expect(out).toContain("ai-trace-smoke diagnostic: class=execution-file-unusable reason=missing");
    expect(readFileSync(summary, "utf8")).toContain("reason=missing");
  });

  test("an oversized file is refused from its size, without reading it", async () => {
    const { diagnose, EXECUTION_FILENAME } = await loaded;
    const dir = mkdtempSync(join(tmpdir(), "ai-trace-diag-"));
    dirs.push(dir);
    const file = join(dir, EXECUTION_FILENAME);
    writeFileSync(file, "");
    truncateSync(file, 64 * 1024 * 1024 + 1); // sparse: no real 64 MiB is written or read
    expect(diagnose(file, dir).fields.reason).toBe("too-large");
  });

  test("a directory or a FIFO named like the execution file is refused and cannot hang the step", async () => {
    const { diagnose, EXECUTION_FILENAME } = await loaded;
    const asDir = mkdtempSync(join(tmpdir(), "ai-trace-diag-"));
    dirs.push(asDir);
    mkdirSync(join(asDir, EXECUTION_FILENAME));
    expect(["not-a-regular-file", "unreadable"]).toContain(diagnose(join(asDir, EXECUTION_FILENAME), asDir).fields.reason);
    const asFifo = mkdtempSync(join(tmpdir(), "ai-trace-diag-"));
    dirs.push(asFifo);
    execFileSync("mkfifo", [join(asFifo, EXECUTION_FILENAME)]);
    expect(diagnose(join(asFifo, EXECUTION_FILENAME), asFifo).fields.reason).toBe("not-a-regular-file");
  });

  test("an unwritable job summary neither fails the step nor leaks anything", () => {
    const canary = "canary-transcript-sk-ant-oat01-abc123";
    const { dir, file } = runnerTemp([init, { type: "assistant", message: { content: [{ type: "text", text: canary }] } }, result({ result: "Not logged in · Please run /login" })]);
    const out = execFileSync("node", [SCRIPT], { env: { PATH: process.env.PATH, EXECUTION_FILE: file, RUNNER_TEMP: dir, GITHUB_STEP_SUMMARY: join(dir, "no-such-dir", "summary.md") }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    expect(out).toContain("class=not-logged-in");
    expect(out).not.toMatch(/canary|sk-ant|abc123/);
  });

  test("the file is opened without following links and read through the same descriptor", () => {
    const body = codeOf(readFileSync(SCRIPT, "utf8"));
    expect(body).toMatch(/O_NOFOLLOW/);
    expect(body).toMatch(/fstatSync\(fd\)/);
    expect(body).toMatch(/readSync\(fd,/);
    expect(body).toMatch(/finally\s*\{\s*if \(fd !== undefined\) \{\s*try \{\s*closeSync\(fd\);/); // closed on every return path
    expect(body).toMatch(/O_NOFOLLOW === undefined/); // no silent loss of the symlink protection
    expect(body).not.toMatch(/\b(lstatSync|statSync|readFileSync|readFile|createReadStream|existsSync|accessSync)\b/); // nothing re-resolves the path
  });
});

describe("ai-trace-smoke-diagnose: capability surface", () => {
  const SCRIPT = join(REPO_ROOT, "evals/scripts/ai-trace-smoke-diagnose.mjs");
  const body = codeOf(readFileSync(SCRIPT, "utf8"));
  const ALLOWED_IMPORTS: Record<string, string[]> = {
    "node:fs": ["appendFileSync", "closeSync", "constants", "fstatSync", "openSync", "readSync"],
    "node:path": ["join", "resolve"],
    "node:url": ["pathToFileURL"],
  };

  test("imports only an allowlist of node modules and names", () => {
    const imports = [...body.matchAll(/^import\s+\{([^}]*)\}\s+from\s+"([^"]+)";?$/gm)];
    expect(imports.map((m) => m[2]).sort()).toEqual(Object.keys(ALLOWED_IMPORTS).sort());
    for (const m of imports) {
      const names = m[1].split(",").map((n) => n.trim()).filter(Boolean);
      for (const n of names) expect(ALLOWED_IMPORTS[m[2]], `${m[2]} → ${n}`).toContain(n);
    }
    // Every import statement is one of those: no default, namespace, side-effect or dynamic form.
    expect(body.match(/\bimport\b/g)).toHaveLength(imports.length + 1); // + import.meta.url
    expect(body.match(/\bfrom\s+["']/g)).toHaveLength(imports.length); // no re-export from a module
    expect(body).not.toMatch(/\bimport\s*\(|\brequire\b|\bcreateRequire\b|\bmodule\.|\bprocess\.binding\b|\bprocess\.dlopen\b/);
  });

  test("has no way to start a process, evaluate code or open a connection", () => {
    expect(body).not.toMatch(/child_process|\bspawn|\bexec(Sync|File)?\b|\bfork\b|\bworker_threads|\bcluster\b/);
    expect(body).not.toMatch(/\beval\b|new\s+Function|\bvm\b|\bWebAssembly\b/);
    expect(body).not.toMatch(/\bfetch\b|\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b|\bnavigator\b|https?:\/\/|node:(net|http|https|http2|dgram|tls|dns)\b/);
    expect(body).not.toMatch(/\bglobalThis\b|\bgetBuiltinModule\b|\bprocess\s*\[|\bexport\s+(\*|\{[^}]*\}\s+from)/);
  });

  test("reads only three environment variables and never the whole environment", () => {
    const names = [...body.matchAll(/process\.env\.([A-Z_]+)/g)].map((m) => m[1]);
    expect([...new Set(names)].sort()).toEqual(["EXECUTION_FILE", "GITHUB_STEP_SUMMARY", "RUNNER_TEMP"]);
    expect(body.match(/process\.env/g)).toHaveLength(names.length); // no process.env[...] and no spread
  });

  test("writes only to the job summary", () => {
    expect(body.match(/\bappendFileSync\(/g)).toHaveLength(1);
    expect(body).toMatch(/appendFileSync\(\s*process\.env\.GITHUB_STEP_SUMMARY/);
    expect(body).not.toMatch(/\b(writeFileSync|writeFile|createWriteStream|unlinkSync|rmSync|renameSync|copyFileSync|mkdirSync|chmodSync)\b/);
  });
});

describe("ai-trace-smoke workflow: static CI covers it", () => {
  test("harness-static runs when the workflow or its checker changes", () => {
    const ci = read(".github/workflows/harness-static.yml");
    expect(ci).toContain('".github/workflows/ai-trace-smoke.yml"');
    expect(ci).toContain('"evals/**"');
  });
});

describe("ai-trace-smoke-check: the model answer is compared with the profile", () => {
  type Check = (output: string | undefined, root: string) => { ok: boolean; expected: { path: string; revision: string }; problems: string[] };
  const loaded = import(pathToFileURL(join(REPO_ROOT, "evals/scripts/ai-trace-smoke-check.mjs")).href) as Promise<{ checkAnswer: Check }>;
  const answer = (o: object) => JSON.stringify(o);
  const tmp: string[] = [];
  afterAll(() => tmp.forEach((d) => rmSync(d, { recursive: true, force: true })));

  /** A repository root whose profile names `row` and that has the folders in `dirs`. */
  function fakeRepo(row: string, dirs: string[]): string {
    const root = mkdtempSync(join(tmpdir(), "ai-trace-smoke-"));
    tmp.push(root);
    mkdirSync(join(root, "docs"), { recursive: true });
    writeFileSync(join(root, "docs/sdd-profile.md"), `| What | Path |\n| --- | --- |\n${row}\n`);
    for (const d of dirs) mkdirSync(join(root, d), { recursive: true });
    return root;
  }

  test("accepts the baseline the real profile names", async () => {
    const { checkAnswer } = await loaded;
    const expected = checkAnswer("{}", REPO_ROOT).expected;
    expect(expected.path).toMatch(/^docs\/product\/v\d+\.\d+\.\d+\/$/);
    const result = checkAnswer(answer({ baseline_path: expected.path, revision: expected.revision, directory_exists: true }), REPO_ROOT);
    expect(result.problems).toEqual([]);
    expect(result.ok).toBe(true);
  });

  test("follows a baseline change in the profile instead of a hard-coded value", async () => {
    const { checkAnswer } = await loaded;
    const root = fakeRepo("| Approved baseline | `docs/product/v9.8.7/` (x) |", ["docs/product/v9.8.7"]);
    expect(checkAnswer(answer({ baseline_path: "docs/product/v9.8.7/", revision: "v9.8.7", directory_exists: true }), root).ok).toBe(true);
    expect(checkAnswer(answer({ baseline_path: "docs/product/v0.2.4/", revision: "v0.2.4", directory_exists: true }), root).ok).toBe(false);
  });

  test.each([
    ["a stale folder", { baseline_path: "docs/product/v0.2.3/", revision: "v0.2.3", directory_exists: true }],
    ["a wrong revision", { baseline_path: "docs/product/v9.8.7/", revision: "v9.8.6", directory_exists: true }],
    ["a path without the trailing slash", { baseline_path: "docs/product/v9.8.7", revision: "v9.8.7", directory_exists: true }],
    ["directory_exists false", { baseline_path: "docs/product/v9.8.7/", revision: "v9.8.7", directory_exists: false }],
    ["directory_exists as a string", { baseline_path: "docs/product/v9.8.7/", revision: "v9.8.7", directory_exists: "true" }],
    ["an extra key", { baseline_path: "docs/product/v9.8.7/", revision: "v9.8.7", directory_exists: true, note: "x" }],
    ["a missing key", { baseline_path: "docs/product/v9.8.7/", revision: "v9.8.7" }],
  ])("rejects %s", async (_name, body) => {
    const { checkAnswer } = await loaded;
    const root = fakeRepo("| Approved baseline | `docs/product/v9.8.7/` (x) |", ["docs/product/v9.8.7"]);
    expect(checkAnswer(answer(body), root).ok).toBe(false);
  });

  test.each([["undefined", undefined], ["empty", ""], ["not JSON", "baseline"], ["an array", "[]"], ["null", "null"]])(
    "rejects a missing or malformed answer: %s",
    async (_name, body) => {
      const { checkAnswer } = await loaded;
      expect(checkAnswer(body, REPO_ROOT).ok).toBe(false);
    },
  );

  test("values echoed from the model carry no Markdown or HTML that could render in the summary", async () => {
    const { checkAnswer } = await loaded;
    const result = checkAnswer(answer({ baseline_path: "[x](http://e.example)<img src=x>`y`", revision: "v0.2.4", directory_exists: true }), REPO_ROOT);
    expect(result.ok).toBe(false);
    expect(result.problems.join("\n")).not.toMatch(/[`<>\[\]]|\]\(/);
  });

  test("rejects a correct answer when the folder is missing from the checkout", async () => {
    const { checkAnswer } = await loaded;
    const root = fakeRepo("| Approved baseline | `docs/product/v9.8.7/` (x) |", []);
    const result = checkAnswer(answer({ baseline_path: "docs/product/v9.8.7/", revision: "v9.8.7", directory_exists: true }), root);
    expect(result.ok).toBe(false);
    expect(result.problems.join()).toContain("does not exist");
  });

  test("fails loudly when the profile has no baseline row", async () => {
    const { checkAnswer } = await loaded;
    const root = fakeRepo("| Something else | `x` |", []);
    expect(() => checkAnswer("{}", root)).toThrow(/Approved baseline/);
  });
});
