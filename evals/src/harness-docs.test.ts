/**
 * Static gate for the HRM harness — no model, no network. Run with `npm run eval:static`.
 * Guards what the model-backed evals assume: instruction files load, agents and skills are
 * well-formed and registered, routing covers every skill, read-only roles stay read-only,
 * and relative links in the instruction files resolve.
 */

import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import matter from "gray-matter";
import { describe, expect, test } from "vitest";
import { AGENTS_DIR, REPO_ROOT, SKILLS_DIR } from "./artifacts/paths.js";

const read = (p: string) => readFileSync(join(REPO_ROOT, p), "utf8");
const agentFiles = readdirSync(AGENTS_DIR).filter((f) => f.endsWith(".md") && f !== "README.md");
const skillDirs = readdirSync(SKILLS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
const CODEX_SKILLS_DIR = join(REPO_ROOT, ".agents", "skills");
const REVIEWER_DOCS: Record<string, string> = {
  "architecture-reviewer": "architecture",
  "security-reviewer": "security",
  "domain-transaction-reviewer": "domain-transaction",
};
const READ_ONLY = [
  "researcher",
  "brainstorm",
  "implementation-planner",
  "plan-verifier",
  "architecture-reviewer",
  "security-reviewer",
  "domain-transaction-reviewer",
];
const LINK_RE = /\[[^\]]*\]\(([^)\s]+)\)/g;

/** The approved baseline folder, defined once in the "Approved baseline" row of docs/sdd-profile.md. */
const BASELINE_PATH_RE = /docs\/product\/v0\.2(?:\.\d+)?\//g;
const baselineFolder = (): string => {
  const row = read("docs/sdd-profile.md").match(/^\| Approved baseline \| `(docs\/product\/v0\.2(?:\.\d+)?\/)`/m);
  if (!row) throw new Error("docs/sdd-profile.md has no 'Approved baseline' row with a docs/product/v0.2.N/ folder");
  return row[1];
};
/** Active instruction files: agents, skills, templates, the shared reviewer checklists. */
function activeInstructionFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string, accept: (name: string) => boolean) => {
    for (const e of readdirSync(join(REPO_ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) {
        if (e.name === "evals" || e.name === "node_modules") continue;
        walk(rel, accept);
      } else if (accept(e.name)) out.push(rel);
    }
  };
  walk(".claude/agents", (n) => n.endsWith(".md"));
  walk(".codex/agents", (n) => n.endsWith(".toml"));
  walk(".claude/skills", (n) => n.endsWith(".md"));
  walk("docs/harness/reviewers", (n) => n.endsWith(".md"));
  return out;
}

function tools(fm: Record<string, unknown>, key: string): string[] {
  const v = fm[key];
  if (Array.isArray(v)) return v.map(String);
  return typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

describe("instruction files", () => {
  test("CLAUDE.md imports AGENTS.md", () => {
    expect(read("CLAUDE.md")).toContain("@AGENTS.md");
  });

  test.each(["AGENTS.md", "README.md", "docs/sdd-profile.md", ".claude/agents/README.md", ".claude/skills/README.md"])(
    "relative links resolve in %s",
    (file) => {
      const text = read(file).replace(/```[\s\S]*?```/g, "");
      const broken = [...text.matchAll(LINK_RE)]
        .map(([, t]) => t)
        .filter((t) => !/^(https?:|mailto:|#)/.test(t))
        .filter((t) => !existsSync(join(REPO_ROOT, dirname(file), t.split("#")[0])));
      expect(broken).toEqual([]);
    },
  );
});

describe("agents", () => {
  test.each(agentFiles)("%s: name matches file, has description and tools", (file) => {
    const { data } = matter(readFileSync(join(AGENTS_DIR, file), "utf8"));
    expect(data.name).toBe(file.replace(/\.md$/, ""));
    expect(String(data.description ?? "").length).toBeGreaterThan(40);
    expect(tools(data, "tools").length).toBeGreaterThan(0);
  });

  test.each(READ_ONLY)("%s cannot edit files or run shell commands", (name) => {
    const { data } = matter(readFileSync(join(AGENTS_DIR, `${name}.md`), "utf8"));
    const allowed = tools(data, "tools");
    expect(allowed).not.toContain("Edit");
    expect(allowed).not.toContain("Bash");
    if (name !== "plan-verifier") expect(allowed).not.toContain("Write");
  });

  test.each(agentFiles)("%s: every preloaded skill exists", (file) => {
    const { data } = matter(readFileSync(join(AGENTS_DIR, file), "utf8"));
    for (const s of (data.skills as string[] | undefined) ?? []) {
      expect(existsSync(join(SKILLS_DIR, s, "SKILL.md")), `missing skill ${s}`).toBe(true);
    }
  });

  test.each(agentFiles)("%s is listed in the agents registry", (file) => {
    expect(read(".claude/agents/README.md")).toContain("`" + file.replace(/\.md$/, "") + "`");
  });
});

describe("skills", () => {
  test.each(skillDirs)("%s: name matches folder and description is present", (dir) => {
    const { data } = matter(readFileSync(join(SKILLS_DIR, dir, "SKILL.md"), "utf8"));
    expect(data.name).toBe(dir);
    expect(String(data.description ?? "").length).toBeGreaterThan(40);
  });

  test.each(skillDirs)("%s is routed by pr-self-review and listed in the registry", (dir) => {
    expect(read(".claude/skills/pr-self-review/routing.md")).toContain("`" + dir + "`");
    expect(read(".claude/skills/README.md")).toContain("`" + dir + "`");
  });
});

describe("Codex discovery and shared reviewer instructions", () => {
  test("every Claude skill is exposed to Codex by a link to the same folder", () => {
    expect(readdirSync(CODEX_SKILLS_DIR).sort()).toEqual([...skillDirs].sort());
    for (const name of skillDirs) {
      const link = join(CODEX_SKILLS_DIR, name);
      expect(lstatSync(link).isSymbolicLink(), `${name} is a copied skill`).toBe(true);
      expect(realpathSync(link)).toBe(realpathSync(join(SKILLS_DIR, name)));
    }
  });

  test("both delivery entry points refer to one phase definition", () => {
    const shared = "docs/harness/delivery.md";
    expect(read(shared)).toContain("## Phase 6 — Close");
    expect(read("AGENTS.md")).toContain(shared);
    expect(read(".claude/skills/hrm-delivery/SKILL.md")).toContain(shared);
    expect(read(".claude/skills/hrm-delivery/SKILL.md")).not.toContain("## Phase 1 — Plan");
  });

  test.each([
    "brainstorm", "doc-writer", "implementation-planner", "implementer",
    "plan-verifier", "researcher", "spec-creator", "test-writer",
  ])("%s has a current Codex phase-agent entry point", (role) => {
    const codex = read(`.codex/agents/${role}.toml`);
    expect(codex).toMatch(new RegExp(`^name = "${role}"$`, "m"));
    expect(codex).toMatch(/^description = ".+"$/m);
    expect(codex).toMatch(/^developer_instructions = """$/m);
    expect(codex).not.toMatch(/\.Codex\//);
  });

  test.each(Object.entries(REVIEWER_DOCS))("%s has one checklist and two native entry points", (role, slug) => {
    const shared = `docs/harness/reviewers/${slug}.md`;
    const claude = read(`.claude/agents/${role}.md`);
    const codex = read(`.codex/agents/${role}.toml`);
    expect(read(shared)).toContain("GAP");
    expect(claude).toContain(shared);
    expect(claude).not.toContain("Check:");
    expect(codex).toMatch(new RegExp(`^name = "${role}"$`, "m"));
    expect(codex).toMatch(/^description = ".+"$/m);
    expect(codex).toMatch(/^developer_instructions = """$/m);
    expect(codex).toContain(shared);
    expect(read(shared)).toContain(`.claude/agents/${role}.md`);
    expect(read(shared)).toContain(".agents/skills/<name>/SKILL.md");
  });
});

describe("module instructions", () => {
  // A module is a folder with its own build or contract file. evals/ is harness tooling, documented in evals/README.md.
  const MARKERS = ["package.json", "build.gradle", "build.gradle.kts", "pom.xml", "openapi.yaml"];
  const SKIP = new Set([".git", ".claude", ".github", "node_modules", "evals", "docs", "specs", "dist", "build", "target"]);
  function modules(dir: string, depth: number): string[] {
    if (depth > 3) return [];
    const found: string[] = [];
    for (const entry of readdirSync(join(REPO_ROOT, dir), { withFileTypes: true })) {
      if (!entry.isDirectory() || SKIP.has(entry.name) || entry.name.startsWith(".")) continue;
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (MARKERS.some((m) => existsSync(join(REPO_ROOT, rel, m)))) found.push(rel);
      else found.push(...modules(rel, depth + 1));
    }
    return found;
  }
  const mods = modules("", 0);

  test("module discovery runs (an empty list is valid before the scaffold)", () => {
    expect(Array.isArray(mods)).toBe(true);
  });

  test.each(mods)("%s has AGENTS.md and INSIGHTS.md and is listed in the root AGENTS.md", (mod) => {
    expect(existsSync(join(REPO_ROOT, mod, "AGENTS.md")), `${mod}/AGENTS.md missing`).toBe(true);
    expect(existsSync(join(REPO_ROOT, mod, "INSIGHTS.md")), `${mod}/INSIGHTS.md missing`).toBe(true);
    expect(read("AGENTS.md"), `root AGENTS.md does not list ${mod}/AGENTS.md`).toContain(`${mod}/AGENTS.md`);
  });
});

describe("project settings and SDD artifacts", () => {
  const settings = JSON.parse(read(".claude/settings.json"));
  const codexHooks = JSON.parse(read(".codex/hooks.json"));

  test("competing marketplace plugins are disabled for this project", () => {
    const enabled = settings.enabledPlugins ?? {};
    for (const p of ["sdd-engineering", "architecture-review", "engineering-paved-path", "research-tools"]) {
      expect(enabled[`${p}@gm-ai-marketplace-angular-nestjs`]).toBe(false);
    }
  });

  test("volume-destroying Docker commands are denied", () => {
    const deny: string[] = settings.permissions?.deny ?? [];
    expect(deny.some((d) => d.includes("docker compose down -v"))).toBe(true);
    expect(deny.some((d) => d.includes("docker volume rm"))).toBe(true);
  });

  test("PR self-review gate hook points at an existing script", () => {
    expect(JSON.stringify(settings.hooks)).toContain("pr-self-review/assets/gate.sh");
    expect(JSON.stringify(codexHooks.hooks.PreToolUse)).toContain("pr-self-review/assets/gate.sh");
    expect(codexHooks.hooks.PreToolUse[0].matcher).toBe("^Bash$");
    expect(existsSync(join(SKILLS_DIR, "pr-self-review", "assets", "gate.sh"))).toBe(true);
  });

  test("CI runs static checks when either client's harness changes", () => {
    const workflow = read(".github/workflows/harness-static.yml");
    expect(workflow).toContain('".agents/**"');
    expect(workflow).toContain('".codex/**"');
    expect(workflow).toContain('".github/workflows/harness-static.yml"');
    expect(workflow).toContain("npm run eval:static");
  });

  test("Codex code review has an independent fallback", () => {
    expect(read("docs/harness/delivery.md")).toContain("If `/review` is unavailable, delegate an independent general correctness review");
  });

  test("acceptance map covers every approved baseline acceptance criterion", () => {
    const ids = (path: string) => read(path).split("\n")
      .flatMap((line) => line.match(/^\| ((?:OPT-)?AC-\d+) \|/)?.slice(1) ?? []);
    const folder = baselineFolder();
    const version = folder.match(/(v0\.2(?:\.\d+)?)\/$/)![1];
    const approved = ids(`${folder}feature-specification-${version}.md`);
    expect(approved).toHaveLength(36);
    expect(ids("docs/plans/ac-map.md")).toEqual(approved);
  });
});

describe("one approved baseline", () => {
  const folder = baselineFolder();

  test("the baseline folder named in the profile exists with its three documents", () => {
    const version = folder.match(/(v0\.2(?:\.\d+)?)\/$/)![1];
    for (const doc of ["feature-specification", "business-rules", "product-scope"]) {
      expect(existsSync(join(REPO_ROOT, `${folder}${doc}-${version}.md`)), `${folder}${doc}-${version}.md`).toBe(true);
    }
  });

  test("agents, skills, templates and reviewer checklists name no version folder; they refer to the profile", () => {
    for (const file of activeInstructionFiles()) {
      expect(read(file).match(BASELINE_PATH_RE) ?? [], `${file} hard-codes a baseline folder`).toEqual([]);
    }
  });

  test.each(["AGENTS.md", "docs/README.md", "docs/kickoff.md", "docs/harness/delivery.md"])(
    "%s points at the profile's baseline and at no other version folder",
    (file) => {
      const version = folder.match(/(v0\.2(?:\.\d+)?)\/$/)![1];
      const found = new Set((read(file).match(/product\/v0\.2(?:\.\d+)?\//g) ?? []).map((p) => p.slice("product/".length, -1)));
      expect(found.has(version), `${file} does not name ${version}`).toBe(true);
      expect([...found].filter((v) => v !== version), `${file} names another baseline`).toEqual([]);
    },
  );
});
