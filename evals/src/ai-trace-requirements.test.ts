/**
 * Static and unit gate for AI-TRACE-02 S3 (KAN-3): the bounded Notion content reader, normalization
 * v1, the deterministic verifier and its two outputs. Synthetic fixtures only: no network, no
 * credential, no model. Nothing here reads a real Notion page.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, test } from "vitest";
import { REPO_ROOT } from "./artifacts/paths.js";

/* eslint-disable @typescript-eslint/no-explicit-any */
const load = (name: string) => import(pathToFileURL(join(REPO_ROOT, "evals/scripts", name)).href) as Promise<any>;
const probe = await load("ai-trace-notion-read.mjs");
const norm = await load("ai-trace-normalize.mjs");
const reader = await load("ai-trace-notion-content.mjs");
const verify = await load("ai-trace-verify.mjs");
const req = await load("ai-trace-requirements.mjs");
const readSrc = (p: string) => readFileSync(join(REPO_ROOT, p), "utf8");
const codeOf = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const CR6 = probe.PAGES.find((p: any) => p.label === "cr-006").id as string;
const CR7 = probe.PAGES.find((p: any) => p.label === "cr-007").id as string;
const CONTROL = "00000000-0000-4000-8000-0000000000c0";
const CANARY = "canary-leak-9f3a";

// ---------------------------------------------------------------------------------------------
// Fixture builders: a synthetic Notion site and a synthetic Git repository
// ---------------------------------------------------------------------------------------------

let nextId = 1;
const uid = () => `00000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`;
const pieces = (text: string, split = false) =>
  split && text.length > 4
    ? [{ type: "text", plain_text: text.slice(0, 3), annotations: { bold: true } }, { type: "text", plain_text: text.slice(3), href: `https://example.test/${CANARY}` }]
    : [{ type: "text", plain_text: text, annotations: { bold: false } }];
const block = (type: string, text: string, extra: Record<string, unknown> = {}, split = false) => ({
  object: "block",
  id: uid(),
  type,
  has_children: false,
  [type]: { rich_text: pieces(text, split) },
  ...extra,
});
const h2 = (t: string) => block("heading_2", t);
const para = (t: string) => block("paragraph", t);

const APPROVED_TEXT = [para("A manager may remove one person from a future shift."), block("bulleted_list_item", "A reason category is required."), para("No medical details are collected.")];
const cr6Blocks = (over: { status?: string; section?: any[]; heading?: string } = {}) => [
  para(over.status ?? "Status: Approved by the product owner on 2026-12-14; implementation pending."),
  h2("Reason"),
  para("Synthetic reason text."),
  h2(over.heading ?? "Approved behavior"),
  ...(over.section ?? APPROVED_TEXT),
  h2("Technical decisions for the specification"),
  para("Synthetic technical text."),
];
const questionParas = (n: number) => [para("Meaning of delete"), para(Array.from({ length: n }, (_, i) => `${i + 1}. Question number ${i + 1}?`).join("\n"))];
const cr7Blocks = (over: { status?: string; section?: any[] } = {}) => [
  para(over.status ?? "Status: Draft on 2026-12-17. Not decided."),
  h2("Reason"),
  para("Synthetic reason."),
  h2("Open questions (decisions for the product owner)"),
  ...(over.section ?? questionParas(15)),
  h2("Preliminary impact"),
  para("Synthetic impact."),
];

type Page = { archived?: unknown; in_trash?: unknown; last_edited_time?: string; extra?: object; blocks: any[][] };
type SiteOptions = { pages?: Record<string, Page>; control?: number; botId?: string; children?: Record<string, any[][]>; failOn?: (url: string) => Response | undefined };

/** A fake Notion: records every call and answers GET only; a block list is a list of response pages. */
function site(options: SiteOptions = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const pages: Record<string, Page> = options.pages ?? { [CR6]: { archived: false, in_trash: false, blocks: [cr6Blocks()] }, [CR7]: { archived: false, in_trash: false, blocks: [cr7Blocks()] } };
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const forced = options.failOn?.(url);
    if (forced) return forced;
    const path = url.replace("https://api.notion.com", "");
    if (path === "/v1/users/me") return json(200, { object: "user", type: "bot", id: options.botId ?? probe.EXPECTED_BOT_USER_ID, name: CANARY });
    let m = /^\/v1\/pages\/([0-9a-f-]{36})$/.exec(path);
    if (m) {
      if (m[1] === CONTROL) return options.control === 200 ? json(200, { object: "page", id: CONTROL, title: CANARY }) : new Response(CANARY, { status: options.control ?? 404 });
      const page = pages[m[1]];
      if (!page) return new Response(CANARY, { status: 404 });
      const body: Record<string, unknown> = { object: "page", id: m[1], last_edited_time: page.last_edited_time ?? "2026-12-15T10:33:00.000Z", properties: { title: CANARY }, url: `https://notion.example/${CANARY}`, ...page.extra };
      if (page.archived !== undefined) body.archived = page.archived;
      if (page.in_trash !== undefined) body.in_trash = page.in_trash;
      return json(200, body);
    }
    m = /^\/v1\/blocks\/([0-9a-f-]{36})\/children\?page_size=100(?:&start_cursor=([A-Za-z0-9_=-]+))?$/.exec(path);
    if (m) {
      const lists = pages[m[1]]?.blocks ?? options.children?.[m[1]];
      if (!lists) return new Response(CANARY, { status: 404 });
      const index = m[2] ? Number(m[2].replace("c", "")) : 0;
      return json(200, { object: "list", results: lists[index], has_more: index + 1 < lists.length, next_cursor: index + 1 < lists.length ? `c${index + 1}` : null });
    }
    return new Response(CANARY, { status: 404 });
  }) as unknown as typeof fetch;
  return { calls, impl };
}
const blockCalls = (calls: { url: string }[]) => calls.filter((c) => c.url.includes("/children"));

const SPEC_ROWS = ["AC-001", "AC-002", "AC-003", "AC-004", "AC-005"].map((id) => `| ${id} | Given something |`).join("\n");
const ACMAP = [
  "| AC | Requirements | Required mode | Slice | Verdict | Mode reached | Owed |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  "| AC-001 | FR-001 | U / L | demo | met | unit + api-live | — |",
  "| AC-002 | FR-001 | M UI / L authorization | demo | partial (design only) | unit | owed |",
  "| AC-003 | FR-001 | U | demo | not started | — | demo |",
  "| AC-004 | FR-001 | L | demo | met | unit | wrong |",
  "| AC-009 | FR-001 | L | old | not started | — | old |",
].join("\n");

type RepoOptions = { pin?: string | string[]; status6?: string; status7?: string; omit7?: boolean; profileRow?: string };
/** A synthetic repository: profile row, baseline folder, AC map and CR register. Never the real files. */
function makeRepo(o: RepoOptions = {}) {
  const root = mkdtempSync(join(tmpdir(), "ai-trace-s3-"));
  const w = (rel: string, text: string) => {
    mkdirSync(join(root, rel, ".."), { recursive: true });
    writeFileSync(join(root, rel), text);
  };
  w("docs/sdd-profile.md", `| Item | Value |\n| --- | --- |\n${o.profileRow ?? "| Approved baseline | `docs/product/v9.0/` (synthetic) |"}\n`);
  w("docs/product/v9.0/spec.md", `# spec\n${SPEC_ROWS}\n`);
  w("docs/product/v8.0/old.md", "| AC-009 | stale folder |\n");
  w("docs/plans/ac-map.md", ACMAP + "\n");
  const pins = o.pin === undefined ? [] : Array.isArray(o.pin) ? o.pin : [o.pin];
  w(
    "docs/product/change-requests.md",
    [
      "| CR | Title | Impacted IDs | Status | Snapshot |",
      "| --- | --- | --- | --- | --- |",
      `| CR-006 | Remove | FR-008, AC-001–005, AC-009 | ${o.status6 ?? "Approved 2026-12-14; implementation pending"} | v9.0 |`,
      ...(o.omit7 ? [] : [`| CR-007 | Delete | none assigned | ${o.status7 ?? "Draft"} | - |`]),
      "",
      "### CR-006 — Remove",
      "- Notion page and revision: private page",
      ...pins.map((p) => `- Notion pin: ${p}`),
      "",
      "### CR-007 — Delete",
      "- Notion page and revision: private page",
    ].join("\n"),
  );
  return root;
}
const pinLine = (hash16: string, over: Partial<{ page: string; norm: string }> = {}) =>
  `page=${over.page ?? CR6} section="Approved behavior" norm=${over.norm ?? "v1"} sha256_16=${hash16} observed=2026-12-15T10:33:00.000Z pinned=2026-12-17 by=product_owner`;

const run = (s: ReturnType<typeof site>, root: string, extra: Record<string, unknown> = {}) =>
  req.runRequirements({ root, mode: "fixture", fetchImpl: s.impl, token: "fixture-token-0000000000000000", controlPageId: CONTROL, sleep: async () => {}, ...extra });
const cr = (result: any, id: string) => result.crs.find((c: any) => c.id === id);
const hashOf = (blocks: any[]) => norm.normalizeSection(blocks.map((b) => ({ type: b.type, text: b[b.type].rich_text.map((p: any) => p.plain_text).join(""), children: [] }))).hash16 as string;
const SECTION_HASH = hashOf(APPROVED_TEXT);

// ---------------------------------------------------------------------------------------------
// Normalization v1
// ---------------------------------------------------------------------------------------------

const node = (type: string, text: string, children: any[] = []) => ({ type, text, children });

describe("normalization v1: a fixed algorithm with a fixed hash", () => {
  test("golden: the lines and the SHA-256 are what the documented rules say, computed independently here", () => {
    const r = norm.normalizeSection([node("heading_3", "Scope"), node("paragraph", "Remove  one\u00a0person."), node("bulleted_list_item", "Reason", [node("numbered_list_item", "Nested")]), node("quote", "Q"), node("callout", "C")]);
    const lines = ["### Scope", "Remove one person.", "- Reason", "  1. Nested", "> Q", "!> C"];
    expect(r.state).toBe("ok");
    expect(r.lines).toEqual(lines);
    expect(r.hash16).toBe(createHash("sha256").update(lines.join("\n"), "utf8").digest("hex").slice(0, 16));
    expect(norm.NORM_VERSION).toBe("v1");
  });

  test("formatting, re-segmenting, whitespace, no-break and zero-width characters keep the hash; one word moves it", () => {
    const a = norm.normalizeSection([node("paragraph", "Remove one person from the shift.")]);
    for (const same of ["Remove  one person\nfrom the shift.", "Remove one\u00a0person from\u200b the shift. ", "Rem\u200bove one person from the shift.", "Remove one person from the shift."]) {
      expect(norm.normalizeSection([node("paragraph", same)]).hash16).toBe(a.hash16);
    }
    expect(norm.normalizeSection([node("paragraph", "Remove one person from the shifts.")]).hash16).not.toBe(a.hash16);
    expect(norm.normalizeSection([node("paragraph", "Remove two person from the shift.")]).hash16).not.toBe(a.hash16);
  });

  test("canonically equivalent Unicode forms keep the hash (NFC)", () => {
    expect(norm.normalizeSection([node("paragraph", "caf\u00e9 shift")]).hash16).toBe(norm.normalizeSection([node("paragraph", "cafe\u0301 shift")]).hash16);
  });

  test("the prefix is part of the hash: a bullet is not a paragraph, and nesting depth counts", () => {
    const text = "Same words";
    const hashes = [node("paragraph", text), node("bulleted_list_item", text), node("heading_2", text), node("quote", text)].map((n) => norm.normalizeSection([n]).hash16);
    expect(new Set(hashes).size).toBe(4);
    expect(norm.normalizeSection([node("bulleted_list_item", "a", [node("bulleted_list_item", text)])].slice(0, 1)).hash16).not.toBe(norm.normalizeSection([node("bulleted_list_item", "a"), node("bulleted_list_item", text)]).hash16);
  });

  test("a section without content after normalization is empty, whatever its service prefixes; a short real statement is valid", () => {
    expect(norm.normalizeSection([]).state).toBe("empty");
    expect(norm.normalizeSection([node("paragraph", "  \u00a0\u200b "), node("bulleted_list_item", ""), node("heading_2", " ")]).state).toBe("empty");
    expect(norm.normalizeSection([node("paragraph", "No undo.")]).state).toBe("ok"); // no arbitrary minimum length
  });

  test("any unsupported block type, at any depth, is reported with its type and never hashed", () => {
    for (const type of ["table", "toggle", "code", "embed", "synced_block", "child_page", "child_database", "image", "to_do"]) {
      const r = norm.normalizeSection([node("paragraph", "ok"), node("bulleted_list_item", "x", [node(type, "y")])]);
      expect(r).toEqual({ state: "unsupported", type });
    }
  });
});

describe("open-question counter: a deterministic parser that never guesses", () => {
  const q = (...texts: string[]) => texts.map((t) => node("paragraph", t));
  test("numbered text inside paragraphs, with line breaks, bold group headings and several blocks", () => {
    expect(norm.countQuestions([node("paragraph", "Meaning"), ...q("1. a\n2. b", "3. c\n4. d\n5. e"), node("heading_3", "Group"), ...q("6. f")])).toEqual({ count: 6 });
    expect(norm.countQuestions(q("1. A", "2. B\u00a0text", "3. C"))).toEqual({ count: 3 });
    expect(norm.countQuestions(q(Array.from({ length: 15 }, (_, i) => `${i + 1}. Q`).join("\n")))).toEqual({ count: 15 });
  });
  test("a skipped number, a duplicate, a wrong start and a wrong order are irregular", () => {
    for (const text of ["1. a\n3. c", "1. a\n1. b", "2. a\n3. b", "2. b\n1. a", "1. a\n2. b\n2. c"]) expect(norm.countQuestions(q(text))).toEqual({ reason: "NUMBERING_IRREGULAR" });
  });
  test("an unsupported or mixed format, an empty section and an absurd number give a reason and no count", () => {
    expect(norm.countQuestions([node("numbered_list_item", "a")])).toEqual({ reason: "FORMAT_UNSUPPORTED" });
    expect(norm.countQuestions([node("bulleted_list_item", "a"), ...q("1. b")])).toEqual({ reason: "FORMAT_UNSUPPORTED" });
    expect(norm.countQuestions([node("table", "")])).toEqual({ reason: "FORMAT_UNSUPPORTED" });
    expect(norm.countQuestions([node("paragraph", "1. a", [node("paragraph", "child")])])).toEqual({ reason: "FORMAT_UNSUPPORTED" });
    expect(norm.countQuestions([])).toEqual({ reason: "NO_ITEMS" });
    expect(norm.countQuestions(q("Just words", "no numbers"))).toEqual({ reason: "NO_ITEMS" });
    expect(norm.countQuestions(q("1. a\n2. b\n100. z"))).toEqual({ reason: "NUMBER_OUT_OF_RANGE" });
    expect(norm.countQuestions(q(Array.from({ length: 100 }, (_, i) => `${i + 1}. Q`).join("\n")))).toEqual({ reason: "NUMBER_OUT_OF_RANGE" });
  });
  test("a number in the middle of a line is not an item", () => {
    expect(norm.countQuestions(q("See item 2. below", "1. a"))).toEqual({ count: 1 });
  });
});

// ---------------------------------------------------------------------------------------------
// Verifier: parsers, approval, integrity, the verdict matrix
// ---------------------------------------------------------------------------------------------

describe("verifier: Git inputs", () => {
  test("the baseline folder comes from the profile row and nothing else", () => {
    expect(verify.parseBaselineFolder("| Approved baseline | `docs/product/v0.2.4/` (x) |")).toBe("docs/product/v0.2.4/");
    expect(verify.parseBaselineFolder("| Approved baseline | `../evil/` |")).toBeUndefined();
    expect(verify.parseBaselineFolder("no row")).toBeUndefined();
  });
  test("AC ids are table rows of the baseline; a stale folder does not count", () => {
    const ids = verify.parseBaselineAcIds(["| AC-001 | x |\ntext mentions AC-777 in prose"]);
    expect([...ids]).toEqual(["AC-001"]);
  });
  test("the AC map is parsed into a status and the required and reached evidence levels", () => {
    const rows = verify.parseAcMap(ACMAP);
    expect(rows.get("AC-001")).toEqual({ status: "met", required: 3, reached: 3, unsettled: false });
    expect(rows.get("AC-002")).toEqual({ status: "partial", required: 3, reached: 1, unsettled: false });
    expect(rows.get("AC-003")).toEqual({ status: "not_started", required: 1, reached: 0, unsettled: false });
    expect(rows.get("AC-004")).toEqual({ status: "met", required: 3, reached: 1, unsettled: false });
  });
  test("the CR register gives the Git class, the AC range and the pin; a second or a malformed pin is malformed", () => {
    const good = verify.parseCrRegister(readSrc("docs/product/change-requests.md"));
    expect(good.get("CR-006").acIds).toEqual(["AC-023", "AC-024", "AC-025", "AC-026", "AC-027", "AC-028", "AC-029"]);
    expect(good.get("CR-006").gitClass).toBe("approved");
    expect(good.get("CR-007")).toMatchObject({ gitClass: "draft", acIds: [] });
    const one = verify.parseCrRegister(readFileSync(join(makeRepo({ pin: pinLine("0123456789abcdef") }), "docs/product/change-requests.md"), "utf8"));
    expect(one.get("CR-006").pin).toEqual({ page: CR6, norm: "v1", hash16: "0123456789abcdef", observed: "2026-12-15T10:33:00.000Z" });
    const two = verify.parseCrRegister(readFileSync(join(makeRepo({ pin: [pinLine("0123456789abcdef"), pinLine("fedcba9876543210")] }), "docs/product/change-requests.md"), "utf8"));
    expect(two.get("CR-006").pin).toEqual({ malformed: true });
    const bad = verify.parseCrRegister(readFileSync(join(makeRepo({ pin: "page=x section=y" }), "docs/product/change-requests.md"), "utf8"));
    expect(bad.get("CR-006").pin).toEqual({ malformed: true });
  });
  test("the real repository parses: CR-006 lists AC-023 to AC-029, all in the baseline and in the map; CR-007 is a draft without ACs", () => {
    const git = req.loadGitInputs(REPO_ROOT);
    for (const id of git.register.get("CR-006").acIds) {
      expect(git.baselineIds.has(id)).toBe(true);
      expect(git.acMap.has(id)).toBe(true);
    }
    expect(git.register.get("CR-007").acIds).toEqual([]);
  });
});

describe("verifier: approval", () => {
  const g = (gitClass: string) => ({ gitClass, acIds: [] });
  test("DRAFT needs Notion and Git to both say Draft; a disagreement is CONFLICT", () => {
    expect(verify.deriveApproval("draft", g("draft")).value).toBe("DRAFT");
    expect(verify.deriveApproval("approved", g("approved")).value).toBe("APPROVED");
    expect(verify.deriveApproval("draft", g("approved"))).toEqual({ value: "CONFLICT", reason: "NOTION_GIT_DISAGREE" });
    expect(verify.deriveApproval("approved", g("draft"))).toEqual({ value: "CONFLICT", reason: "NOTION_GIT_DISAGREE" });
  });
  test("a missing or unrecognized keyword, an unknown Git status and a missing Git row are UNKNOWN, never APPROVED", () => {
    expect(verify.deriveApproval("missing", g("approved"))).toEqual({ value: "UNKNOWN", reason: "STATUS_MISSING" });
    expect(verify.deriveApproval("unrecognized", g("approved"))).toEqual({ value: "UNKNOWN", reason: "STATUS_UNRECOGNIZED" });
    expect(verify.deriveApproval("approved", g("unknown"))).toEqual({ value: "UNKNOWN", reason: "GIT_STATUS_UNRECOGNIZED" });
    expect(verify.deriveApproval("approved", undefined)).toEqual({ value: "UNKNOWN", reason: "GIT_ROW_MISSING" });
  });
  test("the Status keyword is the first word after 'Status:' and nothing else of the paragraph is used", () => {
    expect(verify.statusKeyword("Status: Approved by the owner")).toBe("approved");
    expect(verify.statusKeyword("Status:   DRAFT on 2026-12-17")).toBe("draft");
    expect(verify.statusKeyword("Status: Pending")).toBe("unrecognized");
    expect(verify.statusKeyword("Approved")).toBe("missing");
    expect(verify.statusKeyword(undefined)).toBe("missing");
    expect(verify.statusKeyword("Status: Approved-ish")).toBe("unrecognized"); // a keyword needs a terminator, not a suffix
    expect(verify.statusKeyword("Status: Approvedly")).toBe("unrecognized");
    expect(verify.statusKeyword("Status: Approved.")).toBe("approved");
    expect(verify.statusKeyword("Status: Draft")).toBe("draft");
  });
});

describe("verifier: the verdict matrix, approval x source, with a precedence that cannot be swapped", () => {
  const baselineIds = new Set(["AC-001", "AC-002"]);
  const acMap = verify.parseAcMap(ACMAP);
  const APPROVAL: Record<string, [string, string]> = { APPROVED: ["approved", "approved"], DRAFT: ["draft", "draft"], UNKNOWN: ["unrecognized", "approved"], CONFLICT: ["draft", "approved"] };
  const SOURCES = ["match", "changed", "not_pinned", "unsupported", "archived"];
  const expected = (approval: string, source: string) => {
    if (source === "archived") return "SOURCE_NOT_VERIFIED";
    if (approval === "DRAFT") return "NO_APPROVED_REQUIREMENT";
    if (approval === "UNKNOWN" || approval === "CONFLICT") return "APPROVAL_NOT_VERIFIED";
    return source === "match" ? "AC_STATUS_REPORTED" : "SOURCE_NOT_VERIFIED";
  };
  const input = (approval: string, source: string) => {
    const [keyword, gitClass] = APPROVAL[approval];
    const pin = source === "not_pinned" ? undefined : { page: CR6, norm: "v1", hash16: source === "changed" ? "ffffffffffffffff" : "0123456789abcdef", observed: "2026-12-15T10:33:00.000Z" };
    const section = source === "unsupported" ? { state: "unsupported", type: "table" } : { state: "ok", hash16: "0123456789abcdef" };
    return { id: "CR-006", pageId: CR6, git: { gitClass, acIds: ["AC-001", "AC-002"], pin }, source: { archived: source === "archived", observed: "2026-12-15T10:33:00.000Z", keyword, section, questions: { count: 3 } }, acMap, baselineIds };
  };

  for (const approval of Object.keys(APPROVAL)) {
    for (const source of SOURCES) {
      test(`${approval} x ${source}`, () => {
        const out = verify.judgeCr(input(approval, source));
        expect(out.verdict).toBe(expected(approval, source));
        // Whatever the verdict, a requirement that is not approved-and-matching never carries a per-AC verdict.
        if (out.verdict !== "AC_STATUS_REPORTED") expect(JSON.stringify(out)).not.toContain("MET_RECORDED");
        if (approval !== "APPROVED") expect(out.acs).toBeUndefined();
        if (approval !== "APPROVED" && source !== "archived") expect(out.integrity).toBe("NOT_EVALUATED");
        expect(out.approval).toBe(source === "archived" ? "UNKNOWN" : approval);
        expect(JSON.stringify(out)).not.toMatch(/\bPASS\b/);
      });
    }
  }

  test("SOURCE_ARCHIVED outranks every approval, with the archived reason", () => {
    for (const approval of Object.keys(APPROVAL)) {
      expect(verify.judgeCr(input(approval, "archived"))).toMatchObject({ approval: "UNKNOWN", integrity: "SOURCE_ARCHIVED", verdict: "SOURCE_NOT_VERIFIED", verdictReason: "SOURCE_ARCHIVED" });
    }
  });
  test("CONFLICT is not merged into DRAFT and UNKNOWN is not read as 'no requirement'", () => {
    expect(verify.judgeCr(input("CONFLICT", "match"))).toMatchObject({ approval: "CONFLICT", verdict: "APPROVAL_NOT_VERIFIED", verdictReason: "NOTION_GIT_DISAGREE" });
    expect(verify.judgeCr(input("UNKNOWN", "match"))).toMatchObject({ approval: "UNKNOWN", verdict: "APPROVAL_NOT_VERIFIED", verdictReason: "STATUS_UNRECOGNIZED" });
    expect(verify.judgeCr(input("DRAFT", "match")).verdict).toBe("NO_APPROVED_REQUIREMENT");
  });
  test("a pin present for a draft is ignored and said so; the draft is still not an approved requirement", () => {
    expect(verify.judgeCr(input("DRAFT", "match"))).toMatchObject({ verdict: "NO_APPROVED_REQUIREMENT", verdictReason: "PIN_IGNORED_FOR_DRAFT", integrity: "NOT_EVALUATED" });
    const unpinned = verify.judgeCr(input("DRAFT", "not_pinned"));
    expect(unpinned.verdictReason).toBeUndefined();
  });
  test("an unpinned or changed source shows the observed fingerprint and the Git-recorded rows, labelled as not verified", () => {
    for (const source of ["not_pinned", "changed"]) {
      const out = verify.judgeCr(input("APPROVED", source));
      expect(out).toMatchObject({ verdict: "SOURCE_NOT_VERIFIED", acBasis: "GIT_RECORDED_UNVERIFIED", hash16: "0123456789abcdef" });
      for (const a of out.acs) expect(a.status).toBeUndefined();
    }
    expect(verify.judgeCr(input("APPROVED", "unsupported")).hash16).toBeUndefined(); // no fingerprint of an unreadable section
  });
  test("a pin for another page, a malformed pin and another normalization version are not a match", () => {
    const base = input("APPROVED", "match");
    expect(verify.judgeCr({ ...base, git: { ...base.git, pin: { ...base.git.pin, page: CR7 } } })).toMatchObject({ integrity: "SOURCE_NOT_PINNED", integrityReason: "PIN_PAGE_MISMATCH" });
    expect(verify.judgeCr({ ...base, git: { ...base.git, pin: { malformed: true } } })).toMatchObject({ integrity: "SOURCE_NOT_PINNED", integrityReason: "PIN_MALFORMED" });
    expect(verify.judgeCr({ ...base, git: { ...base.git, pin: { ...base.git.pin, norm: "v2" } } })).toMatchObject({ integrity: "SOURCE_UNSUPPORTED", integrityReason: "NORM_VERSION" });
  });
});

describe("verifier: per-AC statuses for a matching source", () => {
  const baselineIds = new Set(["AC-001", "AC-002", "AC-003", "AC-004", "AC-005"]);
  const acMap = verify.parseAcMap(ACMAP + "\n| AC-005 | FR | L | s | weird | — | — |");
  const statusOf = (id: string) => verify.judgeAc(id, acMap, baselineIds);
  test("every class: met at the required mode, partial, not started, mode below required, unmapped, absent from the baseline, unrecognized", () => {
    expect(statusOf("AC-001")).toMatchObject({ status: "MET_RECORDED", required: "L", reached: "L" });
    expect(statusOf("AC-002")).toMatchObject({ status: "PARTIAL", required: "L", reached: "U" });
    expect(statusOf("AC-003")).toMatchObject({ status: "NOT_STARTED" });
    expect(statusOf("AC-004")).toMatchObject({ status: "EVIDENCE_INCONSISTENT", reason: "MODE_BELOW_REQUIRED" });
    expect(verify.judgeAc("AC-009", acMap, baselineIds).status).toBe("ID_NOT_IN_BASELINE"); // present in the map, absent from the baseline folder
    expect(verify.judgeAc("AC-777", acMap, new Set([...baselineIds, "AC-777"])).status).toBe("NOT_MAPPED");
    expect(statusOf("AC-005")).toMatchObject({ status: "EVIDENCE_INCONSISTENT", reason: "STATUS_UNRECOGNIZED" });
  });
  test("a met row with an unreadable required mode is inconsistent, never recorded as met", () => {
    const map = verify.parseAcMap("| AC-001 | FR | review | s | met | unit + api-live | — |");
    expect(verify.judgeAc("AC-001", map, new Set(["AC-001"]))).toMatchObject({ status: "EVIDENCE_INCONSISTENT", reason: "REQUIRED_MODE_UNKNOWN" });
  });
  test("a 'mode reached' cell that names owed or not-yet evidence never counts as reached evidence", () => {
    for (const cell of ["unit; api-live owed", "unit + api-live pending", "unit, api-live not run", "unit + browser-live not yet run", "unit (api-live not live)"]) {
      const map = verify.parseAcMap(`| AC-001 | FR | L | s | met | ${cell} | — |`);
      expect(verify.judgeAc("AC-001", map, new Set(["AC-001"]))).toMatchObject({ status: "EVIDENCE_INCONSISTENT", reason: "MODE_CELL_UNSETTLED" });
    }
    // ordinary words such as "not found" or "planned and projected hours" in a real cell do not trigger it
    const real = verify.parseAcMap("| AC-001 | FR | L | s | met | api-live + browser-mock (checking, not found, planned and projected hours) | — |");
    expect(verify.judgeAc("AC-001", real, new Set(["AC-001"])).status).toBe("MET_RECORDED");
  });
  test("no met row of the real AC map is unsettled by that rule", () => {
    for (const [id, row] of req.loadGitInputs(REPO_ROOT).acMap) if (row.status === "met") expect([id, row.unsettled]).toEqual([id, false]);
  });
  test("an approved, matching CR that lists no acceptance criteria says so instead of showing an empty confirmed table", () => {
    const out = verify.judgeCr({ id: "CR-006", pageId: CR6, git: { gitClass: "approved", acIds: [], pin: { page: CR6, norm: "v1", hash16: "0123456789abcdef", observed: "2026-12-15T10:33:00.000Z" } }, source: { archived: false, observed: "2026-12-15T10:33:00.000Z", keyword: "approved", section: { state: "ok", hash16: "0123456789abcdef" } }, acMap, baselineIds });
    expect(out).toMatchObject({ verdict: "AC_STATUS_REPORTED", verdictReason: "NO_AC_LISTED", acs: [] });
  });
  test("mock evidence does not satisfy a live requirement", () => {
    const map = verify.parseAcMap("| AC-001 | FR | L | s | met | browser-mock + unit | — |");
    expect(verify.judgeAc("AC-001", map, new Set(["AC-001"])).status).toBe("EVIDENCE_INCONSISTENT");
  });
});

// ---------------------------------------------------------------------------------------------
// The reader: bounds, sections, archived state, control, identity
// ---------------------------------------------------------------------------------------------

describe("reader: the request sequence and its allowlist", () => {
  test("identity, then the negative control, then the pages and blocks; GET only, one origin, a version, a timeout, no redirects", async () => {
    const s = site();
    const result = await run(s, makeRepo());
    expect(result.run).toMatchObject({ execution: "COMPLETED", identity: "match", control: "EXPECTED_404", requests: 8 });
    const urls = s.calls.map((c) => c.url.replace("https://api.notion.com", ""));
    expect(urls[0]).toBe("/v1/users/me");
    expect(urls[1]).toBe(`/v1/pages/${CONTROL}`);
    expect(urls.findIndex((u) => u.includes("/children"))).toBeGreaterThan(1); // no content before the control
    expect(urls.slice(2)).toEqual([`/v1/pages/${CR6}`, `/v1/blocks/${CR6}/children?page_size=100`, `/v1/pages/${CR6}`, `/v1/pages/${CR7}`, `/v1/blocks/${CR7}/children?page_size=100`, `/v1/pages/${CR7}`]);
    for (const c of s.calls) {
      expect(c.url).toMatch(/^https:\/\/api\.notion\.com\/v1\/(users\/me|pages\/[0-9a-f-]{36}|blocks\/[0-9a-f-]{36}\/children\?page_size=100(&start_cursor=[A-Za-z0-9_=-]+)?)$/);
      expect(c.init.method).toBe("GET");
      expect(c.init.redirect).toBe("error");
      expect(c.init.signal).toBeInstanceOf(AbortSignal);
      expect((c.init.headers as Record<string, string>)["Notion-Version"]).toBe(probe.NOTION_VERSION);
      expect(c.init.body).toBeUndefined();
    }
  });

  test("the reader stops paginating when the wanted section ends: the later response pages are never requested", async () => {
    const tail = [h2("Another"), para("tail")];
    const s = site({ pages: { [CR6]: { archived: false, in_trash: false, blocks: [cr6Blocks(), tail, tail, tail] }, [CR7]: { archived: false, in_trash: false, blocks: [cr7Blocks(), tail] } } });
    const result = await run(s, makeRepo());
    expect(result.run.execution).toBe("COMPLETED");
    expect(blockCalls(s.calls).filter((c) => c.url.includes(CR6))).toHaveLength(1);
    expect(blockCalls(s.calls).filter((c) => c.url.includes(CR7))).toHaveLength(1);
  });

  test("a section that spans two response pages gives the same fingerprint as the same section in one", async () => {
    const all = cr6Blocks();
    const split = [all.slice(0, 5), all.slice(5)];
    const one = await run(site(), makeRepo());
    const two = await run(site({ pages: { [CR6]: { archived: false, in_trash: false, blocks: split }, [CR7]: { archived: false, in_trash: false, blocks: [cr7Blocks()] } } }), makeRepo());
    expect(cr(two, "CR-006").hash16).toBe(cr(one, "CR-006").hash16);
    expect(cr(two, "CR-006").hash16).toBe(SECTION_HASH);
  });

  test("a requested page that Notion does not return is a failure of the run, never a verdict", async () => {
    const result = await run(site({ pages: { [CR6]: { archived: false, in_trash: false, blocks: [cr6Blocks()] } } }), makeRepo());
    expect(result.run).toMatchObject({ execution: "FAILED", failure: "http-404" });
    expect(result.crs.map((c: any) => c.verdict)).toEqual(["VERIFICATION_NOT_COMPLETED", "VERIFICATION_NOT_COMPLETED"]);
  });
});

describe("reader: a fingerprint is computed only for a complete, unambiguous section", () => {
  const withSection = async (blocks: any[][], extra: Partial<SiteOptions> = {}, repo: RepoOptions = {}) => {
    const s = site({ pages: { [CR6]: { archived: false, in_trash: false, blocks }, [CR7]: { archived: false, in_trash: false, blocks: [cr7Blocks()] } }, ...extra });
    return { s, result: await run(s, makeRepo(repo)) };
  };
  const expectNoHash = (c: any, reason: string) => {
    expect(c).toMatchObject({ approval: "APPROVED", integrity: "SOURCE_UNSUPPORTED", integrityReason: reason, verdict: "SOURCE_NOT_VERIFIED" });
    expect(c.hash16).toBeUndefined();
    expect(JSON.stringify(c)).not.toMatch(/[0-9a-f]{16}/);
  };

  test("a missing heading", async () => expectNoHash(cr((await withSection([cr6Blocks({ heading: "Something else" })])).result, "CR-006"), "SECTION_MISSING"));
  test("an ambiguous heading: the section is closed by another heading with the same name", async () => {
    const blocks = [cr6Blocks({ section: [...APPROVED_TEXT, h2("Approved behavior"), para("second")] })];
    expectNoHash(cr((await withSection(blocks)).result, "CR-006"), "SECTION_AMBIGUOUS");
  });
  test("an empty section, and one that holds only blank blocks", async () => {
    expectNoHash(cr((await withSection([cr6Blocks({ section: [] })])).result, "CR-006"), "SECTION_EMPTY");
    expectNoHash(cr((await withSection([cr6Blocks({ section: [para(" "), block("bulleted_list_item", "\u00a0")] })])).result, "CR-006"), "SECTION_EMPTY");
  });
  test("an unsupported block inside the section is named by a fixed type word; an unknown type is 'other'", async () => {
    const table = { object: "block", id: uid(), type: "table", has_children: false, table: { table_width: 2 } };
    const result = (await withSection([cr6Blocks({ section: [para("x"), table] })])).result;
    expectNoHash(cr(result, "CR-006"), "BLOCK_UNSUPPORTED");
    expect(cr(result, "CR-006").unsupportedType).toBe("table");
    const odd = { object: "block", id: uid(), type: "canary_block_type", has_children: false, canary_block_type: {} };
    expect(cr((await withSection([cr6Blocks({ section: [odd] })])).result, "CR-006").unsupportedType).toBe("other");
  });
  test("unsupported nesting: a paragraph or toggle with children, and an unsupported child of a list item", async () => {
    const nested = (type: string) => ({ ...block(type, "x"), has_children: true });
    expectNoHash(cr((await withSection([cr6Blocks({ section: [nested("paragraph")] })])).result, "CR-006"), "BLOCK_UNSUPPORTED");
    const parent = { ...block("bulleted_list_item", "p"), has_children: true };
    const table = { object: "block", id: uid(), type: "table", has_children: false, table: {} };
    const result = (await withSection([cr6Blocks({ section: [parent] })], { children: { [parent.id]: [[table]] } })).result;
    expect(cr(result, "CR-006").unsupportedType).toBe("table");
  });
  test("a malformed block inside the section", async () => {
    const broken = { ...block("paragraph", "x"), paragraph: { rich_text: [{ type: "text" }] } };
    expectNoHash(cr((await withSection([cr6Blocks({ section: [broken] })])).result, "CR-006"), "BLOCK_MALFORMED");
  });
  test("a pagination limit reached before the section ends: five response pages are read, then the read is incomplete and nothing is hashed", async () => {
    const filler = Array.from({ length: 8 }, () => [para("more section text")]);
    const { s, result } = await withSection([cr6Blocks().slice(0, 5), ...filler]);
    expectNoHash(cr(result, "CR-006"), "SECTION_INCOMPLETE");
    expect(blockCalls(s.calls).filter((c) => c.url.includes(CR6))).toHaveLength(5);
  });
  test("a depth limit: three levels of nesting are read, a fourth is incomplete", async () => {
    const chain = (depth: number) => {
      const lists: Record<string, any[][]> = {};
      const top = { ...block("bulleted_list_item", "level 0"), has_children: depth > 0 };
      let parent = top;
      for (let d = 1; d <= depth; d += 1) {
        const child = { ...block("bulleted_list_item", `level ${d}`), has_children: d < depth };
        lists[parent.id] = [[child]];
        parent = child;
      }
      return { top, lists };
    };
    const ok = chain(3);
    const okResult = (await withSection([cr6Blocks({ section: [ok.top] })], { children: ok.lists })).result;
    expect(cr(okResult, "CR-006").integrity).toBe("SOURCE_NOT_PINNED");
    expect(cr(okResult, "CR-006").hash16).toMatch(/^[0-9a-f]{16}$/);
    const deep = chain(4);
    expectNoHash(cr((await withSection([cr6Blocks({ section: [deep.top] })], { children: deep.lists })).result, "CR-006"), "SECTION_INCOMPLETE");
  });
  test("a truncated, oversized or malformed response is a failure of the run, not a hash of part of the text", async () => {
    const cases: [string, (u: string) => Response | undefined][] = [
      ["bad-json", (u) => (u.includes(`${CR6}/children`) ? new Response(`{"object":"list","results":[${CANARY}`, { status: 200, headers: { "content-type": "application/json" } }) : undefined)],
      ["too-large", (u) => (u.includes(`${CR6}/children`) ? new Response("x".repeat(probe.MAX_BYTES + 10), { status: 200, headers: { "content-type": "application/json" } }) : undefined)],
      ["bad-content-type", (u) => (u.includes(`${CR6}/children`) ? new Response("{}", { status: 200, headers: { "content-type": "text/html" } }) : undefined)],
      ["bad-shape", (u) => (u.includes(`${CR6}/children`) ? new Response(JSON.stringify({ object: "list", results: [], has_more: true, next_cursor: null }), { status: 200, headers: { "content-type": "application/json" } }) : undefined)],
      ["bad-shape", (u) => (u.includes(`${CR6}/children`) ? new Response(JSON.stringify({ object: "list", results: [], has_more: true, next_cursor: "../../x" }), { status: 200, headers: { "content-type": "application/json" } }) : undefined)],
      ["bad-shape", (u) => (u.includes(`${CR6}/children`) ? new Response(JSON.stringify({ object: "list", results: [{ object: "block", id: "../../x", type: "paragraph", has_children: false }], has_more: false, next_cursor: null }), { status: 200, headers: { "content-type": "application/json" } }) : undefined)],
      ["http-500", (u) => (u.includes(`${CR6}/children`) ? new Response(CANARY, { status: 500 }) : undefined)],
    ];
    for (const [kind, failOn] of cases) {
      const result = await run(site({ failOn }), makeRepo());
      expect(result.run).toMatchObject({ execution: "FAILED", failure: kind });
      expect(JSON.stringify(result)).not.toContain(CANARY);
      expect(JSON.stringify(result)).not.toMatch(/[0-9a-f]{16}/);
    }
  });
  test("a heading with a malformed text, which hides where a section ends, is a failure of the run", async () => {
    const bad = { ...h2("x"), heading_2: { rich_text: "not an array" } };
    const result = await run(site({ pages: { [CR6]: { archived: false, in_trash: false, blocks: [[para("Status: Approved"), bad]] }, [CR7]: { archived: false, in_trash: false, blocks: [cr7Blocks()] } } }), makeRepo());
    expect(result.run).toMatchObject({ execution: "FAILED", failure: "bad-shape" });
  });
});

describe("reader: archived and trashed pages fail closed", () => {
  const archivedRun = async (flags: Partial<Page>) => {
    const s = site({ pages: { [CR6]: { ...flags, blocks: [cr6Blocks()] }, [CR7]: { archived: false, in_trash: false, blocks: [cr7Blocks()] } } });
    return { s, result: await run(s, makeRepo({ pin: pinLine(SECTION_HASH) })) };
  };
  test("archived, or in_trash, or both: SOURCE_ARCHIVED, no block is requested, approval UNKNOWN, no match even with a correct pin", async () => {
    for (const flags of [{ archived: true, in_trash: false }, { archived: false, in_trash: true }, { archived: true, in_trash: true }, { archived: true }, { in_trash: true }]) {
      const { s, result } = await archivedRun(flags);
      expect(cr(result, "CR-006")).toMatchObject({ approval: "UNKNOWN", integrity: "SOURCE_ARCHIVED", verdict: "SOURCE_NOT_VERIFIED", verdictReason: "SOURCE_ARCHIVED" });
      expect(blockCalls(s.calls).filter((c) => c.url.includes(CR6))).toHaveLength(0);
      expect(cr(result, "CR-007").verdict).toBe("NO_APPROVED_REQUIREMENT"); // a verdict per CR, not one shared status
    }
  });
  test("conflicting fields use the conservative rule: any true is archived", async () => {
    expect(cr((await archivedRun({ archived: false, in_trash: true })).result, "CR-006").integrity).toBe("SOURCE_ARCHIVED");
    expect(cr((await archivedRun({ archived: true, in_trash: false })).result, "CR-006").integrity).toBe("SOURCE_ARCHIVED");
  });
  test("neither field present is a failure of the run, and a non-boolean value is a malformed answer", async () => {
    expect((await archivedRun({})).result.run).toMatchObject({ execution: "FAILED", failure: "archived-fields-missing" });
    expect((await archivedRun({ archived: "false" })).result.run).toMatchObject({ execution: "FAILED", failure: "bad-shape" });
    expect((await archivedRun({ archived: false, in_trash: null })).result.run).toMatchObject({ execution: "FAILED", failure: "bad-shape" });
  });
  test("the presence of the two fields is recorded in the result", async () => {
    expect((await archivedRun({ archived: false, in_trash: false })).result.run.archivedFields).toBe("both");
    const only = site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks()] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } });
    expect((await run(only, makeRepo())).run.archivedFields).toBe("archived_only");
    const trash = site({ pages: { [CR6]: { in_trash: false, blocks: [cr6Blocks()] }, [CR7]: { in_trash: false, blocks: [cr7Blocks()] } } });
    expect((await run(trash, makeRepo())).run.archivedFields).toBe("in_trash_only");
    const mixed = site({ pages: { [CR6]: { archived: false, in_trash: false, blocks: [cr6Blocks()] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } });
    expect((await run(mixed, makeRepo())).run.archivedFields).toBe("mixed");
  });
  test("an invalid last-edited timestamp is a malformed answer", async () => {
    const s = site({ pages: { [CR6]: { archived: false, last_edited_time: CANARY, blocks: [cr6Blocks()] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } });
    expect((await run(s, makeRepo())).run).toMatchObject({ execution: "FAILED", failure: "bad-shape" });
  });
});

describe("reader: the negative control, the identity, rate limits and budgets", () => {
  test("the body of the control answer is never read, whether it is a 404 or a 200", async () => {
    for (const status of [404, 200]) {
      const s = site({ control: status === 200 ? 200 : 404 });
      let read = false;
      const spy = (async (url: string, init: RequestInit) => {
        if (!url.includes(CONTROL)) return s.impl(url, init);
        const body = new ReadableStream({ pull(c) { read = true; c.enqueue(new TextEncoder().encode("{}")); c.close(); } }, { highWaterMark: 0 });
        return new Response(body, { status, headers: { "content-type": "application/json" } });
      }) as unknown as typeof fetch;
      const result = await req.runRequirements({ root: makeRepo(), mode: "fixture", fetchImpl: spy, token: "fixture-token-0000000000000000", controlPageId: CONTROL, sleep: async () => {} });
      expect(result.run.control ?? result.run.failure).toBe(status === 404 ? "EXPECTED_404" : "control-wider-access");
      expect(read).toBe(false);
    }
  });
  test("a 200 on the control page means access wider than agreed: the run fails before any CR page or block is requested", async () => {
    const s = site({ control: 200 });
    const result = await run(s, makeRepo());
    expect(result.run).toMatchObject({ execution: "FAILED", failure: "control-wider-access" });
    expect(s.calls.map((c) => c.url).filter((u) => u.includes(CR6) || u.includes(CR7))).toEqual([]);
    expect(JSON.stringify(result)).not.toContain(CANARY);
  });
  test("any other answer, and a missing or malformed control id, fail closed", async () => {
    expect((await run(site({ control: 500 }), makeRepo())).run.failure).toBe("control-unexpected");
    expect((await run(site({ control: 403 }), makeRepo())).run.failure).toBe("control-unexpected");
    expect((await run(site(), makeRepo(), { controlPageId: "" })).run.failure).toBe("control-missing");
    expect((await run(site(), makeRepo(), { controlPageId: "../../users/me" })).run.failure).toBe("control-missing");
    expect(reader.NEGATIVE_CONTROL_PAGE_ID === "" || /^[0-9a-f-]{36}$/.test(reader.NEGATIVE_CONTROL_PAGE_ID)).toBe(true);
  });
  test("a wrong, unavailable or unverified identity stops the run before the control and the pages", async () => {
    const s = site({ botId: "11111111-2222-4333-8444-555555555555" });
    const result = await run(s, makeRepo());
    expect(result.run).toMatchObject({ execution: "FAILED", failure: "identity-mismatch" });
    expect(s.calls).toHaveLength(1);
    const down = site({ failOn: (u) => (u.endsWith("/users/me") ? new Response(CANARY, { status: 401 }) : undefined) });
    expect((await run(down, makeRepo())).run.failure).toBe("identity-unavailable");
  });
  test("a 429 is retried once after Retry-After capped at 10 s; a second 429 is a failure of the run", async () => {
    let n = 0;
    const sleeps: number[] = [];
    const once = site({ failOn: (u) => (u.includes(`${CR6}/children`) && n++ === 0 ? new Response(CANARY, { status: 429, headers: { "retry-after": "3" } }) : undefined) });
    const ok = await run(once, makeRepo(), { sleep: async (ms: number) => void sleeps.push(ms) });
    expect(ok.run.execution).toBe("COMPLETED");
    expect(sleeps).toContain(3000);
    const long = site({ failOn: (u) => (u.includes(`${CR6}/children`) && n++ === 1 ? new Response(null, { status: 429, headers: { "retry-after": "9999" } }) : undefined) });
    n = 0;
    const sleeps2: number[] = [];
    await run(long, makeRepo(), { sleep: async (ms: number) => void sleeps2.push(ms) });
    expect(Math.max(...sleeps2)).toBeLessThanOrEqual(10_000);
    const always = site({ failOn: (u) => (u.includes(`${CR6}/children`) ? new Response(null, { status: 429 }) : undefined) });
    expect((await run(always, makeRepo())).run).toMatchObject({ execution: "FAILED", failure: "rate-limited" });
  });
  test("requests are paced at least 350 ms apart and the whole run has a deadline", async () => {
    let clock = 0;
    const times: number[] = [];
    const s = site();
    const timed = (async (url: string, init: RequestInit) => (times.push(clock), s.impl(url, init))) as unknown as typeof fetch;
    const result = await req.runRequirements({ root: makeRepo(), mode: "fixture", fetchImpl: timed, token: "fixture-token-0000000000000000", controlPageId: CONTROL, sleep: async (ms: number) => void (clock += ms), now: () => clock });
    expect(result.run.execution).toBe("COMPLETED");
    for (let i = 1; i < times.length; i += 1) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(reader.LIMITS.spacingMs);
    clock = 0;
    const slow = site({ failOn: () => void (clock += reader.LIMITS.totalMs + 1) });
    const late = await req.runRequirements({ root: makeRepo(), mode: "fixture", fetchImpl: slow.impl, token: "fixture-token-0000000000000000", controlPageId: CONTROL, sleep: async () => {}, now: () => clock });
    expect(late.run).toMatchObject({ execution: "FAILED", failure: "deadline" });
  });
  test("the request budget is a hard cap", async () => {
    const lists: Record<string, any[][]> = {};
    const items = Array.from({ length: 40 }, () => ({ ...block("bulleted_list_item", "x"), has_children: true }));
    for (const item of items) lists[item.id] = [[block("bulleted_list_item", "child")]];
    const s = site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks({ section: items })] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } }, children: lists });
    const result = await run(s, makeRepo(), { options: undefined });
    expect(result.run).toMatchObject({ execution: "FAILED", failure: "request-budget" });
    expect(s.calls.length).toBeLessThanOrEqual(reader.LIMITS.maxRequests + 1);
  });
  test("a thrown fetch error is a fixed class: its message, which could quote a header, is never kept", async () => {
    const boom = (async () => {
      throw Object.assign(new Error(`Bearer ${CANARY}`), { name: "TypeError" });
    }) as unknown as typeof fetch;
    const result = await req.runRequirements({ root: makeRepo(), mode: "fixture", fetchImpl: boom, token: "fixture-token-0000000000000000", controlPageId: CONTROL, sleep: async () => {} });
    expect(result.run.execution).toBe("FAILED");
    expect(JSON.stringify(result) + req.render(result).summary + req.render(result).line).not.toContain(CANARY);
  });
});

describe("reader: a page answer must be about the page that was asked for; unneeded sections are not read", () => {
  test("a page answer with another id is a malformed answer", async () => {
    const s = site({ failOn: (u) => (u.endsWith(`/pages/${CR6}`) ? new Response(JSON.stringify({ object: "page", id: CR7, last_edited_time: "2026-12-15T10:33:00.000Z", archived: false }), { status: 200, headers: { "content-type": "application/json" } }) : undefined) });
    expect((await run(s, makeRepo())).run).toMatchObject({ execution: "FAILED", failure: "bad-shape" });
  });
  test("for UNKNOWN and CONFLICT approval no section is read: only the response page that holds the status paragraph is requested", async () => {
    const tail = [h2("Approved behavior"), para("x"), h2("Open questions"), para("1. a")];
    const two = (first: any[]) => [first, tail, tail];
    const pages = (status6: string, status7: string) => ({ [CR6]: { archived: false, blocks: two([para(status6), h2("Reason")]) }, [CR7]: { archived: false, blocks: two([para(status7), h2("Reason")]) } });
    for (const [status6, status7, repo] of [["Status: Pending", "Status: Pending", {}], ["Status: Draft on today", "Status: Approved on today", {}]] as const) {
      const s = site({ pages: pages(status6, status7) });
      const result = await run(s, makeRepo(repo));
      expect(cr(result, "CR-006").verdict).toBe("APPROVAL_NOT_VERIFIED");
      expect(blockCalls(s.calls).filter((c) => c.url.includes(CR6))).toHaveLength(1);
      expect(blockCalls(s.calls).filter((c) => c.url.includes(CR7))).toHaveLength(1);
    }
  });
});

describe("reader: review findings (toggle heading, change during the read, duplicate blocks, origin, token)", () => {
  const meta = (id: string, time: string, extra: object = {}) => new Response(JSON.stringify({ object: "page", id, last_edited_time: time, archived: false, in_trash: false, ...extra }), { status: 200, headers: { "content-type": "application/json" } });

  test("a matched heading that hides its body in a toggle is not hashed from its siblings", async () => {
    const toggle = { ...h2("Approved behavior"), has_children: true };
    const blocks = [para("Status: Approved on today"), toggle, para("a sibling that is not the section body")];
    const s = site({ pages: { [CR6]: { archived: false, blocks: [blocks] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } });
    const out = cr(await run(s, makeRepo()), "CR-006");
    expect(out).toMatchObject({ integrity: "SOURCE_UNSUPPORTED", integrityReason: "BLOCK_UNSUPPORTED", unsupportedType: "nested_children" });
    expect(out.hash16).toBeUndefined();
  });

  test("a revision timestamp that moves while the blocks are read gives no fingerprint (CR-006) and no count (CR-007)", async () => {
    const seen: Record<string, number> = {};
    const s = site({ failOn: (u) => {
      const m = /\/v1\/pages\/([0-9a-f-]{36})$/.exec(u);
      if (!m || m[1] === CONTROL) return undefined;
      seen[m[1]] = (seen[m[1]] ?? 0) + 1;
      return seen[m[1]] === 2 ? meta(m[1], "2026-12-15T10:34:00.000Z") : undefined;
    } });
    const result = await run(s, makeRepo());
    expect(cr(result, "CR-006")).toMatchObject({ integrity: "SOURCE_UNSUPPORTED", integrityReason: "REVISION_CHANGED" });
    expect(cr(result, "CR-006").hash16).toBeUndefined();
    expect(cr(result, "CR-007").questions).toEqual({ reason: "REVISION_CHANGED" });
    expect(cr(result, "CR-007").verdict).toBe("NO_APPROVED_REQUIREMENT");
  });

  test("a page that becomes archived while it is read is not fingerprinted", async () => {
    let n = 0;
    const s = site({ failOn: (u) => (u.endsWith(`/pages/${CR6}`) && ++n === 2 ? meta(CR6, "2026-12-15T10:33:00.000Z", { in_trash: true }) : undefined) });
    expect(cr(await run(s, makeRepo()), "CR-006").hash16).toBeUndefined();
  });

  test("the same block listed on two response pages means the page moved between requests: the run fails", async () => {
    const dup = para("same block twice");
    const s = site({ pages: { [CR6]: { archived: false, blocks: [[para("Status: Approved on today"), h2("Approved behavior"), dup], [dup]] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } });
    expect((await run(s, makeRepo())).run).toMatchObject({ execution: "FAILED", failure: "inconsistent-read" });
  });

  test("an answer that arrives from another origin, and a fetch error caused by a redirect, are redirect failures", async () => {
    const other = site({ failOn: (u) => {
      if (!u.includes(`${CR6}/children`)) return undefined;
      const r = new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
      Object.defineProperty(r, "url", { value: `https://evil.example/${CANARY}` });
      return r;
    } });
    expect((await run(other, makeRepo())).run).toMatchObject({ execution: "FAILED", failure: "redirect" });
    const base = site();
    const redirected = (async (u: string, init: RequestInit) => {
      if (u.includes(`${CR6}/children`)) throw Object.assign(new TypeError("fetch failed"), { cause: new Error(`redirect mode is set to error: ${CANARY}`) });
      return base.impl(u, init);
    }) as unknown as typeof fetch;
    const result = await req.runRequirements({ root: makeRepo(), mode: "fixture", fetchImpl: redirected, token: "fixture-token-0000000000000000", controlPageId: CONTROL, sleep: async () => {} });
    expect(result.run.failure).toBe("redirect");
    expect(JSON.stringify(result)).not.toContain(CANARY);
  });

  test("the token must look like a token before any request is made", async () => {
    for (const token of ["", "short", `"${"a".repeat(30)}"`, "a b ".repeat(10), undefined]) {
      const s = site();
      const result = await run(s, makeRepo(), { token });
      expect(result.run).toMatchObject({ execution: "FAILED", failure: "token-malformed", requests: 0 });
      expect(s.calls).toHaveLength(0);
    }
  });

  test("the identity request is subject to the deadline", async () => {
    let clock = 0;
    const s = site();
    const result = await req.runRequirements({ root: makeRepo(), mode: "fixture", fetchImpl: s.impl, token: "fixture-token-0000000000000000", controlPageId: CONTROL, sleep: async () => {}, now: () => (clock += reader.LIMITS.totalMs + 1) });
    expect(result.run).toMatchObject({ execution: "FAILED", failure: "deadline", requests: 0 });
    expect(s.calls).toHaveLength(0); // not even the identity request is sent after the deadline
  });
});

// ---------------------------------------------------------------------------------------------
// End to end on a synthetic repository: first run, pin, drift, draft, conflict
// ---------------------------------------------------------------------------------------------

describe("end to end: the pilot sequence", () => {
  test("run 1: CR-006 is not pinned (fingerprint and revision shown, Git-recorded ACs labelled), CR-007 has no approved requirement and a count", async () => {
    const root = makeRepo();
    const result = await run(site(), root);
    expect(result.run.execution).toBe("COMPLETED");
    expect(cr(result, "CR-006")).toMatchObject({ approval: "APPROVED", integrity: "SOURCE_NOT_PINNED", verdict: "SOURCE_NOT_VERIFIED", hash16: SECTION_HASH, observed: "2026-12-15T10:33:00.000Z", acBasis: "GIT_RECORDED_UNVERIFIED" });
    expect(cr(result, "CR-006").acs.map((a: any) => [a.id, a.git])).toEqual([["AC-001", "MET"], ["AC-002", "PARTIAL"], ["AC-003", "NOT_STARTED"], ["AC-004", "MET"], ["AC-005", "NOT_MAPPED"], ["AC-009", "ID_NOT_IN_BASELINE"]]);
    expect(cr(result, "CR-007")).toMatchObject({ approval: "DRAFT", integrity: "NOT_EVALUATED", verdict: "NO_APPROVED_REQUIREMENT", questions: { count: 15 } });
    const out = req.render(result);
    expect(out.inconsistent).toEqual([]);
    expect(out.summary).toContain("Git-recorded acceptance criteria (not verified against the Notion source)");
    expect(out.summary + out.line).not.toContain("MET_RECORDED");
    expect(out.line).toContain("questions=15");
  });

  test("run 2 after the human pin: the source matches and each AC gets its own status", async () => {
    const root = makeRepo({ pin: pinLine(SECTION_HASH) });
    const result = await run(site(), root);
    expect(cr(result, "CR-006")).toMatchObject({ integrity: "SOURCE_MATCH", verdict: "AC_STATUS_REPORTED", acBasis: "VERIFIED_AGAINST_SOURCE" });
    expect(cr(result, "CR-006").acs.map((a: any) => a.status)).toEqual(["MET_RECORDED", "PARTIAL", "NOT_STARTED", "EVIDENCE_INCONSISTENT", "NOT_MAPPED", "ID_NOT_IN_BASELINE"]);
    expect(req.render(result).inconsistent).toEqual([]);
  });

  test("the source changes between the human review and the next run: SOURCE_CHANGED, and nothing rewrites the pin or any Git file", async () => {
    const root = makeRepo({ pin: pinLine(SECTION_HASH) });
    const before = ["docs/product/change-requests.md", "docs/plans/ac-map.md", "docs/sdd-profile.md"].map((f) => readFileSync(join(root, f), "utf8"));
    const edited = [para("A manager may remove two people from a future shift."), ...APPROVED_TEXT.slice(1)];
    const result = await run(site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks({ section: edited })] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } }), root);
    expect(cr(result, "CR-006")).toMatchObject({ integrity: "SOURCE_CHANGED", verdict: "SOURCE_NOT_VERIFIED", hash16: hashOf(edited) });
    expect(cr(result, "CR-006").hash16).not.toBe(SECTION_HASH);
    expect(["docs/product/change-requests.md", "docs/plans/ac-map.md", "docs/sdd-profile.md"].map((f) => readFileSync(join(root, f), "utf8"))).toEqual(before);
  });

  test("edits outside the approved section do not move the fingerprint; the status text and the revision time do not either", async () => {
    const root = makeRepo({ pin: pinLine(SECTION_HASH) });
    const edited = cr6Blocks({ status: "Status: Approved by someone else on another day." });
    edited[2] = para("A completely different reason.");
    edited[edited.length - 1] = para("Other technical text.");
    const result = await run(site({ pages: { [CR6]: { archived: false, last_edited_time: "2026-12-30T00:00:00.000Z", blocks: [edited] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } }), root);
    expect(cr(result, "CR-006").integrity).toBe("SOURCE_MATCH");
  });

  test("re-segmenting and formatting of the approved text keep the match", async () => {
    const resegmented = APPROVED_TEXT.map((b: any) => block(b.type, b[b.type].rich_text.map((p: any) => p.plain_text).join(""), {}, true));
    const root = makeRepo({ pin: pinLine(SECTION_HASH) });
    const result = await run(site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks({ section: resegmented })] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } }), root);
    expect(cr(result, "CR-006").integrity).toBe("SOURCE_MATCH");
  });

  test("Notion Draft against an approved Git row is CONFLICT; both Draft with a pin ignores the pin; an unknown keyword is UNKNOWN", async () => {
    const draftNotion = site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks({ status: "Status: Draft on 2026-12-17" })] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } });
    expect(cr(await run(draftNotion, makeRepo({ pin: pinLine(SECTION_HASH) })), "CR-006")).toMatchObject({ approval: "CONFLICT", verdict: "APPROVAL_NOT_VERIFIED", integrity: "NOT_EVALUATED" });
    expect(cr(await run(draftNotion, makeRepo({ status6: "Draft", pin: pinLine(SECTION_HASH) })), "CR-006")).toMatchObject({ approval: "DRAFT", verdict: "NO_APPROVED_REQUIREMENT", verdictReason: "PIN_IGNORED_FOR_DRAFT" });
    const pending = site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks({ status: `Status: ${"Pending"} review` })] }, [CR7]: { archived: false, blocks: [cr7Blocks({ status: "No status line here" })] } } });
    const out = await run(pending, makeRepo());
    expect(cr(out, "CR-006")).toMatchObject({ approval: "UNKNOWN", approvalReason: "STATUS_UNRECOGNIZED", verdict: "APPROVAL_NOT_VERIFIED" });
    expect(cr(out, "CR-007")).toMatchObject({ approval: "UNKNOWN", approvalReason: "STATUS_MISSING", verdict: "APPROVAL_NOT_VERIFIED" });
    expect(cr(await run(site(), makeRepo({ omit7: true })), "CR-007")).toMatchObject({ approval: "UNKNOWN", approvalReason: "GIT_ROW_MISSING" });
  });

  test("an archived CR is not verified while the other CR keeps its own verdict; the run is still COMPLETED", async () => {
    const result = await run(site({ pages: { [CR6]: { archived: true, in_trash: false, blocks: [] }, [CR7]: { archived: false, in_trash: false, blocks: [cr7Blocks()] } } }), makeRepo());
    expect(result.run.execution).toBe("COMPLETED");
    expect([cr(result, "CR-006").verdict, cr(result, "CR-007").verdict]).toEqual(["SOURCE_NOT_VERIFIED", "NO_APPROVED_REQUIREMENT"]);
    const out = req.render(result);
    expect(out.summary).toContain("SOURCE_ARCHIVED");
    expect(out.inconsistent).toEqual([]);
  });

  test("open questions: an irregular list gives QUESTION_COUNT_UNAVAILABLE and the verdict does not change", async () => {
    const irregular = [para("1. a\n2. b\n4. d")];
    const result = await run(site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks()] }, [CR7]: { archived: false, blocks: [cr7Blocks({ section: irregular })] } } }), makeRepo());
    expect(cr(result, "CR-007")).toMatchObject({ verdict: "NO_APPROVED_REQUIREMENT", questions: { reason: "NUMBERING_IRREGULAR" } });
    const out = req.render(result);
    expect(out.line).toContain("questions=QUESTION_COUNT_UNAVAILABLE");
    expect(out.line).not.toMatch(/questions=\d/);
    const none = await run(site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks()] }, [CR7]: { archived: false, blocks: [[para("Status: Draft"), h2("Reason"), para("only")]] } } }), makeRepo());
    expect(cr(none, "CR-007").questions).toEqual({ reason: "SECTION_MISSING" });
  });

  test("a failed run says so, reports no verdict, and shows no partial table", async () => {
    const result = await run(site({ control: 200 }), makeRepo());
    const out = req.render(result);
    expect(out.summary).toContain("Execution: FAILED (control-wider-access). Verification: not completed. No verdict is reported.");
    expect(out.summary).not.toContain("Execution: COMPLETED");
    expect(out.summary).not.toContain("| AC-");
    expect(out.line).toContain("exec=FAILED");
    expect(out.line).toContain("verdict=VERIFICATION_NOT_COMPLETED");
    expect(out.line).not.toMatch(/approval=|integrity=|hash16=/);
    expect(out.inconsistent).toEqual([]);
  });

  test("git inputs that cannot be read are a failure of the run, not a verdict", async () => {
    expect((await run(site(), makeRepo({ profileRow: "| Approved baseline | none |" }))).run.failure).toBe("git-input-invalid");
    expect((await run(site(), join(tmpdir(), "no-such-root-ai-trace"))).run.failure).toBe("git-input-invalid");
  });

  test("a real-world shaped CR-007 (bold group headings, numbered lines joined by line breaks) counts 15", async () => {
    const section = [para("Meaning of delete"), para("1. a\n2. b"), para("Assignments, history and audit"), para("3. c\n4. d\n5. e\n6. f"), para("Authorization"), para(Array.from({ length: 9 }, (_, i) => `${i + 7}. q`).join("\n"))];
    const result = await run(site({ pages: { [CR6]: { archived: false, blocks: [cr6Blocks()] }, [CR7]: { archived: false, blocks: [cr7Blocks({ section })] } } }), makeRepo());
    expect(cr(result, "CR-007").questions).toEqual({ count: 15 });
  });
});

// ---------------------------------------------------------------------------------------------
// Outputs: one projection, one allowlist, two renderers
// ---------------------------------------------------------------------------------------------

describe("outputs: allowlist, canaries and consistency", () => {
  const poisonedPages = () => {
    const evil = (t: string) => `${t} ${CANARY}`;
    const section = [para(evil("Approved text")), block("bulleted_list_item", evil("item"), {}, true)];
    const cr6 = [para(`Status: Approved ${CANARY}`), h2(evil("Reason")), para(evil("reason")), h2("Approved behavior"), ...section, h2(evil("Next")), para(evil("tail"))];
    const cr7 = [para(`Status: Draft ${CANARY}`), h2("Open questions"), para(`1. ${CANARY}\n2. ${CANARY}`), h2(evil("Next"))];
    return { [CR6]: { archived: false, extra: { created_by: { name: CANARY }, parent: { workspace: CANARY } }, blocks: [cr6] }, [CR7]: { archived: false, blocks: [cr7] } };
  };
  const everything = (result: any) => {
    const out = req.render(result);
    return JSON.stringify(result) + out.summary + out.line;
  };

  test("text planted in every Notion field (statuses, titles, headings, section text, annotations, links, property values) reaches no output", async () => {
    const result = await run(site({ pages: poisonedPages() }), makeRepo());
    expect(cr(result, "CR-006").integrity).toBe("SOURCE_NOT_PINNED");
    expect(cr(result, "CR-007").questions).toEqual({ count: 2 });
    expect(everything(result)).not.toContain(CANARY);
    expect(everything(result)).not.toContain("canary");
  });
  test("the canary stays out of every failure path too: error bodies, thrown errors, broken JSON, wrong shapes", async () => {
    for (const failOn of [(u: string) => (u.includes("/children") ? new Response(CANARY, { status: 500 }) : undefined), (u: string) => (u.includes("/children") ? new Response(`{${CANARY}`, { status: 200, headers: { "content-type": "application/json" } }) : undefined), (u: string) => (u.includes(`/pages/${CR7}`) ? new Response(JSON.stringify({ object: CANARY }), { status: 200, headers: { "content-type": "application/json" } }) : undefined)]) {
      const result = await run(site({ pages: poisonedPages(), failOn }), makeRepo());
      expect(result.run.execution).toBe("FAILED");
      expect(everything(result)).not.toContain(CANARY);
    }
  });
  test("Node's JSON.parse message can quote its input: a bare-word body fails with the fixed class and the quote never leaves the reader", async () => {
    expect(() => JSON.parse(CANARY)).toThrow(CANARY); // the premise, verified on this Node: the message quotes the input
    const failOn = (u: string) => (u.includes(`${CR6}/children`) ? new Response(CANARY, { status: 200, headers: { "content-type": "application/json" } }) : undefined);
    const result = await run(site({ failOn }), makeRepo());
    expect(result.run).toMatchObject({ execution: "FAILED", failure: "bad-json" });
    expect(everything(result)).not.toContain(CANARY);
  });
  test("a value outside the allowlist is replaced by a fixed word in both outputs, never printed", () => {
    const result = { schema: "x", run: { execution: "COMPLETED", mode: "fixture", requests: 3 }, crs: [{ id: "CR-006", verdict: "AC_STATUS_REPORTED", approval: "APPROVED", integrity: `SOURCE_MATCH ${CANARY}`, acBasis: "VERIFIED_AGAINST_SOURCE", acs: [{ id: "AC-001", status: "MET_RECORDED\n::error::x", required: "L", reached: "L" }] }] };
    const out = req.render(result);
    expect(out.line).toBe("ai-trace-requirements: unsafe-output");
    expect(out.summary).not.toContain(CANARY);
    expect(out.summary).toContain("unsafe-output");
  });
  test("the log line is one line from a safe alphabet, without a workflow command", async () => {
    for (const root of [makeRepo(), makeRepo({ pin: pinLine(SECTION_HASH) })]) {
      const line = req.render(await run(site(), root)).line;
      expect(line).toMatch(/^ai-trace-requirements: [A-Za-z0-9_=.,;:/ -]+$/);
      expect(line).not.toContain("::");
      expect(line.split("\n")).toHaveLength(1);
    }
  });
  test("the summary and the log line agree on every fact; a tampered output is detected", async () => {
    const result = await run(site(), makeRepo({ pin: pinLine(SECTION_HASH) }));
    const out = req.render(result);
    expect(out.inconsistent).toEqual([]);
    expect(verify.checkConsistency(result, out.summary.replaceAll("AC_STATUS_REPORTED", "SOMETHING_ELSE"), out.line).length).toBeGreaterThan(0);
    expect(verify.checkConsistency(result, out.summary, out.line.replace("verdict=AC_STATUS_REPORTED", "verdict=NOPE")).length).toBeGreaterThan(0);
    expect(verify.checkConsistency(result, out.summary, out.line.replace("AC-001/MET_RECORDED", "AC-001/PARTIAL")).length).toBeGreaterThan(0);
    expect(verify.checkConsistency(result, out.summary.replace("| AC-004 | EVIDENCE_INCONSISTENT |", "| AC-004 | MET_RECORDED |"), out.line).length).toBeGreaterThan(0);
    const unpinned = await run(site(), makeRepo());
    const o2 = req.render(unpinned);
    expect(o2.inconsistent).toEqual([]);
    expect(verify.checkConsistency(unpinned, o2.summary.replace("(NOT_PINNED)", ""), o2.line).length).toBeGreaterThan(0); // a dropped reason
    expect(verify.checkConsistency(unpinned, o2.summary.replace("not verified against the Notion source", "x"), o2.line).length).toBeGreaterThan(0); // the basis is a phrase in the summary and a word in the log
    expect(verify.checkConsistency(unpinned, o2.summary, o2.line.replace("integrity_reason=NOT_PINNED", "")).length).toBeGreaterThan(0);
  });
  test("the vocabulary has no PASS, success or confirmation word; execution and verification are separate statements", async () => {
    const results = [await run(site(), makeRepo()), await run(site(), makeRepo({ pin: pinLine(SECTION_HASH) })), await run(site({ control: 200 }), makeRepo())];
    for (const result of results) {
      const out = req.render(result);
      const prose = (out.summary + "\n" + out.line).replace(/\b[A-Z][A-Z0-9_]{2,}\b/g, "");
      expect(prose).not.toMatch(/\b(pass|passed|success|successful|succeeded|ok|confirmed)\b/i);
      expect(prose).not.toMatch(/(?<!not )\bverified\b/i);
      expect(out.summary).toMatch(/^### AI-TRACE requirements verification \(observation mode\)\n\nExecution: (COMPLETED|FAILED)/);
    }
    for (const word of [...verify.VERDICTS, ...verify.AC_STATUSES, ...verify.INTEGRITY, ...verify.APPROVALS]) expect(word).not.toMatch(/PASS/);
  });
  test("the summary shows each CR with its own verdict and the execution status once", async () => {
    const result = await run(site({ pages: { [CR6]: { archived: true, blocks: [] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } }), makeRepo());
    const summary = req.render(result).summary;
    expect(summary.match(/^Execution:/gm)).toHaveLength(1);
    expect(summary).toContain("#### CR-006");
    expect(summary).toContain("#### CR-007");
    expect(summary).toContain("Verification verdict: SOURCE_NOT_VERIFIED (SOURCE_ARCHIVED)");
    expect(summary).toContain("Verification verdict: NO_APPROVED_REQUIREMENT");
  });
});

// ---------------------------------------------------------------------------------------------
// The CLI in fixture mode
// ---------------------------------------------------------------------------------------------

describe("CLI fixture mode: offline, no token, no environment", () => {
  const write = (name: string, body: unknown) => {
    const dir = mkdtempSync(join(tmpdir(), "ai-trace-fixture-"));
    writeFileSync(join(dir, name), JSON.stringify(body));
    return join(dir, name);
  };
  const route = (body: unknown, status = 200) => ({ status, body });
  const fixture = () => ({
    controlPageId: CONTROL,
    routes: {
      "/v1/users/me": route({ object: "user", type: "bot", id: probe.EXPECTED_BOT_USER_ID }),
      [`/v1/pages/${CR6}`]: route({ object: "page", id: CR6, last_edited_time: "2026-12-15T10:33:00.000Z", archived: false, in_trash: false }),
      [`/v1/pages/${CR7}`]: route({ object: "page", id: CR7, last_edited_time: "2026-12-15T10:33:00.000Z", archived: false, in_trash: false }),
      [`/v1/blocks/${CR6}/children?page_size=100`]: route({ object: "list", results: cr6Blocks(), has_more: false, next_cursor: null }),
      [`/v1/blocks/${CR7}/children?page_size=100`]: route({ object: "list", results: cr7Blocks(), has_more: false, next_cursor: null }),
    },
  });
  const cli = (args: string[], env: Record<string, string> = {}) => spawnSync("node", [join(REPO_ROOT, "evals/scripts/ai-trace-requirements.mjs"), ...args], { env: { PATH: process.env.PATH ?? "", ...env }, encoding: "utf8" });

  test("a recorded fixture runs to a log line, a summary file and exit 0, and a poisoned environment changes nothing", () => {
    const summary = join(mkdtempSync(join(tmpdir(), "ai-trace-summary-")), "summary.md");
    const r = cli(["--fixtures", write("f.json", fixture()), "--repo", makeRepo({ pin: pinLine(SECTION_HASH) }), "--summary-file", summary], { NOTION_API_TOKEN: `ntn_${CANARY}`, HTTPS_PROXY: "http://127.0.0.1:9" });
    expect(r.status).toBe(0);
    expect(r.stderr).toBe("");
    expect(r.stdout.trim().split("\n")).toHaveLength(1);
    expect(r.stdout).toContain("exec=COMPLETED mode=fixture");
    expect(r.stdout).toContain("integrity=SOURCE_MATCH");
    expect(r.stdout).not.toContain(CANARY);
    expect(readFileSync(summary, "utf8")).toContain("#### CR-006");
  });
  test("a failed run exits 1 with a failed line; missing or unreadable arguments exit 2 with a fixed word", () => {
    const bad = fixture();
    bad.routes[`/v1/pages/${CONTROL}`] = route({ object: "page", id: CONTROL });
    expect(cli(["--fixtures", write("f.json", bad), "--repo", makeRepo()]).status).toBe(1);
    expect(cli([]).status).toBe(2);
    expect(cli([]).stdout).toBe("ai-trace-requirements: result=failed reason=fixtures-required\n");
    expect(cli(["--fixtures", "/no/such/file.json"]).stdout).toBe("ai-trace-requirements: result=failed reason=fixtures-unreadable\n");
  });
  test("the exit code follows the execution status and the agreement of the outputs, never a verdict", async () => {
    const done = await run(site(), makeRepo());
    expect(req.exitCodeFor(done, [])).toBe(0);
    expect(req.exitCodeFor(done, ["log:verdict"])).toBe(1);
    expect(req.exitCodeFor(await run(site({ control: 200 }), makeRepo()), [])).toBe(1);
    const verdictsOnly = await run(site({ pages: { [CR6]: { archived: true, blocks: [] }, [CR7]: { archived: false, blocks: [cr7Blocks()] } } }), makeRepo());
    expect(verdictsOnly.crs.map((c: any) => c.verdict)).toEqual(["SOURCE_NOT_VERIFIED", "NO_APPROVED_REQUIREMENT"]);
    expect(req.exitCodeFor(verdictsOnly, [])).toBe(0);
  });
  test("an unexpected failure in the CLI prints a fixed word, never a stack trace", () => {
    const r = cli(["--fixtures", write("f.json", null), "--repo", makeRepo()]);
    expect(r.status).toBe(1);
    expect(r.stdout).toBe("ai-trace-requirements: result=failed reason=unexpected\n");
    expect(r.stderr).toBe("");
  });
  test("an unknown route answers 404 and nothing leaves the process", () => {
    const empty = { controlPageId: CONTROL, routes: {} };
    const r = cli(["--fixtures", write("f.json", empty), "--repo", makeRepo()]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("failure=identity-unavailable");
  });
});

// ---------------------------------------------------------------------------------------------
// Capability surface: the S2 probe stays metadata-only; the new modules are separately bounded
// ---------------------------------------------------------------------------------------------

describe("capability guard: separate rules for the metadata-only probe and the content modules", () => {
  const files = { probe: "evals/scripts/ai-trace-notion-read.mjs", normalize: "evals/scripts/ai-trace-normalize.mjs", content: "evals/scripts/ai-trace-notion-content.mjs", verify: "evals/scripts/ai-trace-verify.mjs", requirements: "evals/scripts/ai-trace-requirements.mjs" };
  const code = (k: keyof typeof files) => codeOf(readSrc(files[k]));
  const imports = (k: keyof typeof files) => [...code(k).matchAll(/^import\s[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]);

  test("regression: the S2 probe is untouched in capability: it imports nothing of S3, reads no blocks, paginates nothing, hashes nothing", () => {
    const src = code("probe");
    expect(imports("probe")).toEqual(["node:fs", "node:url"]);
    expect(src).not.toMatch(/ai-trace-(normalize|notion-content|verify|requirements)/);
    expect(src).not.toMatch(/\/children|blocks|start_cursor|next_cursor|page_size|createHash|node:crypto|\.normalize\(/);
    expect(Object.keys(probe).sort()).toEqual(["EXPECTED_BOT_USER_ID", "MAX_BYTES", "NOTION_ORIGIN", "NOTION_VERSION", "PAGES", "STATUSES", "TIMEOUT_MS", "formatLine", "probe", "probeIdentity", "probePage"]);
  });
  test("regression: only the requirements workflow runs an S3 module, and only through the live entry; the probe workflow runs only the probe", () => {
    for (const f of readdirSync(join(REPO_ROOT, ".github/workflows"))) {
      const text = readSrc(`.github/workflows/${f}`);
      if (f === "ai-trace-requirements.yml") {
        expect(text.match(/ai-trace-[a-z-]+\.mjs/g)).toEqual(["ai-trace-requirements-live.mjs"]);
      } else {
        expect(text, f).not.toMatch(/ai-trace-(normalize|notion-content|verify|requirements|requirements-live)\.mjs/); // a trigger path to the workflow file itself is not a run of a module
      }
    }
    const probeWorkflow = readSrc(".github/workflows/ai-trace-notion-probe.yml");
    expect(probeWorkflow).toContain("ai-trace-notion-read.mjs");
    expect(probeWorkflow).not.toMatch(/--fixtures|requirements/);
  });
  test("normalization and the verifier are pure: no network, no file system, no environment, no process", () => {
    for (const k of ["normalize", "verify"] as const) {
      expect(code(k)).not.toMatch(/\bfetch\b|process\.|child_process|node:fs|node:http|node:net|eval\(|new Function|import\(/);
    }
    expect(imports("normalize")).toEqual(["node:crypto"]);
    expect(imports("verify")).toEqual([]);
    expect(code("normalize")).toMatch(/createHash\("sha256"\)/);
    expect(code("normalize").match(/createHash\(/g)).toHaveLength(1);
  });
  test("the content reader does not hash, write, spawn, evaluate or read the environment, and imports only the probe constants", () => {
    const src = code("content");
    expect(imports("content")).toEqual(["./ai-trace-notion-read.mjs"]);
    expect(src).not.toMatch(/createHash|node:crypto|node:fs|child_process|eval\(|new Function|process\.|import\(/);
    expect(src).not.toMatch(/method:\s*"(POST|PUT|PATCH|DELETE)"/);
    expect(src.match(/method: "GET"/g)).toHaveLength(1);
    expect(src.match(/ctx\.fetchImpl\(/g)).toHaveLength(1);
    expect(src).toContain('redirect: "error"');
    expect(src).toContain("AbortSignal.timeout(TIMEOUT_MS)");
    expect(src).toContain('"Notion-Version": NOTION_VERSION');
    // the only paths it can build
    const paths = [...src.matchAll(/`(\/v1\/[^`]*)`/g)].map((m) => m[1]);
    expect(paths.sort()).toEqual(["/v1/blocks/${parentId}/children?${query}", "/v1/pages/${controlId}", "/v1/pages/${page.id}"]);
  });
  test("the run module has no live mode: no fetch of its own, no environment, no token source, no network module", () => {
    const src = code("requirements");
    expect(imports("requirements").sort()).toEqual(["./ai-trace-normalize.mjs", "./ai-trace-notion-content.mjs", "./ai-trace-notion-read.mjs", "./ai-trace-verify.mjs", "node:fs", "node:path", "node:url"]);
    expect(src).not.toMatch(/\bfetch\(|process\.env|child_process|node:http|node:net|npm|install|Authorization/);
    expect(src).not.toMatch(/NOTION_API_TOKEN/);
  });
  test("the whole S3 surface writes no file except a summary file named on the command line", () => {
    for (const k of ["normalize", "content", "verify"] as const) expect(code(k)).not.toMatch(/writeFile|appendFile|mkdir|createWriteStream|tmpdir/);
    expect(code("requirements").match(/appendFileSync\(/g)).toHaveLength(1);
    expect(code("requirements")).not.toMatch(/writeFileSync|createWriteStream/);
  });
  test("the page and negative-control ids are public identifiers fixed in Git, never taken from Notion data", () => {
    expect(probe.PAGES.map((p: any) => p.id)).toContain(CR6);
    expect(code("content")).not.toMatch(/json\.results\[\d\]\.id\b.*\/v1\/pages/);
  });
  test("the S3 modules keep the vocabulary free of a PASS state", () => {
    for (const k of ["normalize", "content", "verify", "requirements"] as const) expect(code(k)).not.toMatch(/["'`]PASS(ED)?["'`]/);
  });
});
