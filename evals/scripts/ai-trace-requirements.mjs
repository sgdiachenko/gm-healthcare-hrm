#!/usr/bin/env node
/**
 * AI-TRACE / KAN-3, step S3: the requirements verification run, in FIXTURE MODE ONLY.
 *
 * The orchestration reads the Git inputs named by the profile, drives the bounded Notion content
 * reader through a `fetch` it is given, and renders one structured result as a job summary and as
 * one log line. In this step the only caller is the fixture mode below: recorded, synthetic
 * Notion answers served from a JSON file. There is no live mode, no token, no environment
 * variable and no real network request here; the hosted workflow and the live wiring belong to
 * step S4 and need a deliberate change of the guard test.
 *
 * CLI:  node evals/scripts/ai-trace-requirements.mjs --fixtures <file.json> [--repo <root>] [--summary-file <path>]
 * Exit: 0 when the run completed (whatever the verdicts), 1 when the run itself failed, 2 for bad arguments.
 *
 * Fixture file: { "controlPageId": "<uuid>", "routes": { "<path and query>": { "status": 200, "body": {...}, "headers": {...} } } }
 * An unknown route answers 404 with no body.
 */
import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PAGES } from "./ai-trace-notion-read.mjs";
import { countQuestions, normalizeSection } from "./ai-trace-normalize.mjs";
import {
  NEGATIVE_CONTROL_PAGE_ID,
  ReadFailure,
  blockStream,
  checkIdentity,
  checkNegativeControl,
  collectSection,
  createContext,
  readFirstText,
  readPageMeta,
} from "./ai-trace-notion-content.mjs";
import { buildResult, checkConsistency, deriveApproval, judgeCr, parseAcMap, parseBaselineAcIds, parseBaselineFolder, parseCrRegister, renderLogLine, renderSummary, statusKeyword } from "./ai-trace-verify.mjs";

const SUBJECTS = [
  { id: "CR-006", page: PAGES.find((p) => p.label === "cr-006") },
  { id: "CR-007", page: PAGES.find((p) => p.label === "cr-007") },
];

/** The Git inputs: the profile row, the baseline folder it names, the AC map and the CR register. */
export function loadGitInputs(root, acMapText) {
  const text = (rel) => readFileSync(join(root, rel), "utf8");
  const folder = parseBaselineFolder(text("docs/sdd-profile.md"));
  if (!folder) throw new ReadFailure("git-input-invalid");
  const files = readdirSync(join(root, folder)).filter((f) => f.endsWith(".md"));
  return {
    baselineIds: parseBaselineAcIds(files.map((f) => text(folder + f))),
    // The report flow passes the AC map of the pull request revision as data; the register, the pin and the baseline always come from the trusted checkout.
    acMap: parseAcMap(typeof acMapText === "string" ? acMapText : text("docs/plans/ac-map.md")),
    register: parseCrRegister(text("docs/product/change-requests.md")),
  };
}

/**
 * One more metadata read after the blocks: a revision timestamp or an archived state that moved
 * while the blocks were being read means the text may mix two revisions, so no fingerprint is
 * taken. Notion rounds the timestamp to the minute, so this narrows the window; it does not close it.
 */
async function changedDuringRead(ctx, subject, before) {
  const after = await readPageMeta(ctx, subject.page);
  return after.observed !== before.observed || after.archived !== before.archived;
}

/** What one CR page shows: archived state, then (by approval) the hashed section or the questions. */
async function observe(ctx, subject, git) {
  const meta = await readPageMeta(ctx, subject.page);
  const base = { observed: meta.observed, fields: meta.fields };
  if (meta.archived) return { ...base, archived: true };
  const stream = blockStream(ctx, subject.page.id);
  const keyword = statusKeyword(await readFirstText(stream));
  const approval = deriveApproval(keyword, git).value;
  const source = { ...base, archived: false, keyword };
  if (approval === "APPROVED") {
    const read = await collectSection(ctx, stream, { name: "Approved behavior", match: "exact" });
    const section = read.state === "ok" && (await changedDuringRead(ctx, subject, meta)) ? { state: "changed" } : read;
    const hashed = section.state === "ok" ? normalizeSection(section.nodes) : section;
    source.section = hashed.state === "ok" ? { state: "ok", hash16: hashed.hash16 } : { state: hashed.state, type: hashed.type }; // the text itself is dropped here
  } else if (approval === "DRAFT") {
    const section = await collectSection(ctx, stream, { name: "Open questions", match: "prefix" });
    const stable = section.state !== "ok" || !(await changedDuringRead(ctx, subject, meta));
    source.questions = section.state === "ok" && stable ? countQuestions(section.nodes) : { reason: !stable ? "REVISION_CHANGED" : ({ missing: "SECTION_MISSING", ambiguous: "SECTION_AMBIGUOUS", incomplete: "SECTION_INCOMPLETE" }[section.state] ?? "FORMAT_UNSUPPORTED") };
  }
  return source;
}

/**
 * One run. Never throws: a failure of the run becomes a FAILED result with a fixed class and no verdicts.
 * @param {{ root: string, mode: "fixture" | "live", fetchImpl: typeof fetch, token: string, controlPageId: string, sleep?: Function, now?: Function, subjects?: string[], acMapText?: string }} options
 * `subjects` limits the run to the named CR ids (default: all); `acMapText` replaces the AC map file with text read from a pull request revision.
 */
export async function runRequirements(options) {
  const state = { identity: undefined, control: undefined, archivedFields: undefined };
  const crs = [];
  const subjects = options.subjects ? SUBJECTS.filter((s) => options.subjects.includes(s.id)) : SUBJECTS;
  let ctx = { requests: 0 };
  const fail = (failure) => buildResult({ mode: options.mode, execution: "FAILED", failure, requests: ctx.requests, ...state, crs: subjects });
  try {
    ctx = createContext({ fetchImpl: options.fetchImpl, token: options.token, sleep: options.sleep, now: options.now });
    const git = loadGitInputs(options.root, options.acMapText);
    state.identity = await checkIdentity(ctx);
    state.control = await checkNegativeControl(ctx, options.controlPageId); // before any private text is read
    for (const subject of subjects) {
      const entry = git.register.get(subject.id);
      const source = await observe(ctx, subject, entry);
      state.archivedFields = state.archivedFields === undefined || state.archivedFields === source.fields ? source.fields : "mixed";
      crs.push(judgeCr({ id: subject.id, pageId: subject.page.id, git: entry, source, acMap: git.acMap, baselineIds: git.baselineIds }));
    }
  } catch (error) {
    return fail(error instanceof ReadFailure ? error.kind : error && error.code === "ENOENT" ? "git-input-invalid" : "unexpected");
  }
  return buildResult({ mode: options.mode, execution: "COMPLETED", requests: ctx.requests, ...state, crs });
}

/** A fetch that answers from recorded routes; nothing leaves the process. */
export function fixtureFetch(fixture) {
  return async (url) => {
    const path = String(url).replace(/^https:\/\/api\.notion\.com/, "");
    const route = fixture.routes?.[path];
    if (!route) return new Response(null, { status: 404 });
    return new Response(route.status === 200 ? JSON.stringify(route.body) : null, { status: route.status, headers: { "content-type": "application/json", ...(route.headers ?? {}) } });
  };
}

/** Exit 0 only for a run that completed with two outputs that agree; a verdict never changes it. */
export const exitCodeFor = (result, inconsistent) => (result.run.execution === "COMPLETED" && inconsistent.length === 0 ? 0 : 1);

/** The result as the two outputs plus the consistency verdict between them. */
export function render(result) {
  const summary = renderSummary(result);
  const line = renderLogLine(result);
  return { summary, line, inconsistent: checkConsistency(result, summary, line) };
}

async function main(argv) {
  try {
    return await runCli(argv);
  } catch {
    console.log("ai-trace-requirements: result=failed reason=unexpected"); // never a stack trace or a message
    return 1;
  }
}

async function runCli(argv) {
  const arg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const fixturePath = arg("--fixtures");
  if (!fixturePath) {
    console.log("ai-trace-requirements: result=failed reason=fixtures-required");
    return 2;
  }
  let fixture;
  try {
    fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
  } catch {
    console.log("ai-trace-requirements: result=failed reason=fixtures-unreadable");
    return 2;
  }
  const result = await runRequirements({
    root: arg("--repo") ?? process.cwd(),
    mode: "fixture",
    fetchImpl: fixtureFetch(fixture),
    token: "fixture-token-0000000000000000",
    controlPageId: typeof fixture.controlPageId === "string" ? fixture.controlPageId : NEGATIVE_CONTROL_PAGE_ID,
    sleep: async () => {},
  });
  const out = render(result);
  console.log(out.line);
  if (out.inconsistent.length > 0) console.log("ai-trace-requirements: outputs-inconsistent");
  const summaryFile = arg("--summary-file");
  if (summaryFile) {
    try {
      appendFileSync(summaryFile, out.summary + "\n");
    } catch {
      // The summary is a convenience; the log line above is already printed.
    }
  }
  return exitCodeFor(result, out.inconsistent);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2));
