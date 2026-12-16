/**
 * Static gate for the AI-TRACE-01 smoke workflow (KAN-2) — no model, no network.
 * Guards the properties that make it safe to hand a subscription token to a CI job: trusted
 * ref only, read-only permissions, pinned actions, a read-only tool set, no paid API fallback,
 * no transcript in the public log, and a deterministic check of the model's answer.
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { afterAll, describe, expect, test } from "vitest";
import { REPO_ROOT } from "./artifacts/paths.js";

const read = (p: string) => readFileSync(join(REPO_ROOT, p), "utf8");
const WORKFLOW = ".github/workflows/ai-trace-smoke.yml";
const ACTION = "anthropics/claude-code-action/base-action@bbf0250c9672175517039bce8e01e0ec1dfc7b23";

type Step = { name?: string; id?: string; uses?: string; run?: string; env?: Record<string, string>; with?: Record<string, string> };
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
    expect(code).not.toMatch(/upload-artifact|execution_file|ACTIONS_STEP_DEBUG/);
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
