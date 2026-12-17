/**
 * AI-TRACE-01 report slice: the read side of one pull request, and the collection of one report.
 *
 * Runs only in trusted code from the default branch (the `verify` job of ai-trace-report.yml). The
 * pull request is DATA: its description, its file list, its AC map and its evidence file are read
 * through the GitHub REST API (GET only, one fixed origin) and are never checked out, imported,
 * executed or used to build a path, a URL or a command, except through the fixed patterns below.
 * The page that may be written is chosen from the allowlist in ai-trace-report.mjs, never from the PR.
 *
 * The verdict rules are not re-implemented: the existing verifier (ai-trace-requirements.mjs) runs
 * with the AC map of the pull request revision as text; the pin, the CR register and the baseline
 * come from the trusted checkout.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NEGATIVE_CONTROL_PAGE_ID } from "./ai-trace-notion-content.mjs";
import { runRequirements } from "./ai-trace-requirements.mjs";
import { parseAcOwed, parseBaselineFolder } from "./ai-trace-verify.mjs";
import { AC_MAP_PATH, REPO, WRITABLE_CRS, buildReport, integrationDiffers, isEvidencePath, judgeFreshness, parseVerificationCr, pickEvidenceFile, relevantDrift } from "./ai-trace-report.mjs";

export const GITHUB_ORIGIN = "https://api.github.com";
const TIMEOUT_MS = 15_000;
const MAX_BYTES = 6 * 1024 * 1024;
const SHA = /^[0-9a-f]{40}$/;
const NUMBER = /^[1-9]\d{0,5}$/;
// The format of GITHUB_TOKEN is not ours to fix (it can hold "-" or "." and be long): accept any printable, space-free value that is safe in a header. Only an empty, short or header-breaking value is refused.
const TOKEN = /^[\x21-\x7e]{20,2000}$/;

export class GithubFailure extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

/** One GET. Failures are fixed words (never a body, a header or a message). 404 returns undefined. */
async function get(ctx, path) {
  let response;
  try {
    response = await ctx.fetchImpl(GITHUB_ORIGIN + path, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Authorization: `Bearer ${ctx.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "ai-trace-report" },
    });
  } catch {
    throw new GithubFailure("github-network");
  }
  try {
    if (response.status === 404) {
      await response.body?.cancel().catch(() => {});
      return undefined;
    }
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {});
      throw new GithubFailure(`github-http-${response.status >= 500 ? "5xx" : response.status === 403 || response.status === 429 ? "limited" : "other"}`);
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new GithubFailure("github-too-large");
    return JSON.parse(text);
  } catch (error) {
    throw error instanceof GithubFailure ? error : new GithubFailure(error instanceof SyntaxError ? "github-bad-json" : "github-network");
  }
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const need = (cond) => {
  if (!cond) throw new GithubFailure("github-bad-shape");
};

export async function readPull(ctx, number) {
  need(NUMBER.test(String(number)));
  const p = await get(ctx, `/repos/${REPO}/pulls/${number}`);
  need(isObject(p) && p.number === Number(number) && isObject(p.head) && SHA.test(p.head.sha ?? ""));
  return {
    number: p.number,
    open: p.state === "open",
    draft: p.draft === true,
    merged: p.merged === true,
    sameRepo: isObject(p.head.repo) && p.head.repo.full_name === REPO,
    baseRef: isObject(p.base) ? p.base.ref : undefined,
    headSha: p.head.sha,
    mergeSha: SHA.test(p.merge_commit_sha ?? "") ? p.merge_commit_sha : undefined,
    mergedAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(p.merged_at ?? "") ? p.merged_at : undefined,
    body: typeof p.body === "string" ? p.body.slice(0, 20_000) : "",
  };
}

/**
 * The pull request of this event when `workflow_run.pull_requests` is empty: the pull requests GitHub
 * associates with the head commit, narrowed to exactly one of this repository, with that very head
 * and the base `main`. Zero or several matches resolve nothing; the number is then read again by readPull.
 */
export async function resolvePullByHead(ctx, headSha, headBranch) {
  need(SHA.test(headSha));
  const exact = (list) => {
    need(Array.isArray(list) && list.length < 100);
    return list.filter((p) => isObject(p) && Number.isInteger(p.number) && isObject(p.head) && p.head.sha === headSha && isObject(p.head.repo) && p.head.repo.full_name === REPO && isObject(p.base) && p.base.ref === "main");
  };
  let hits = exact(await get(ctx, `/repos/${REPO}/commits/${headSha}/pulls?per_page=100`));
  // GitHub no longer lists a pull request closed without a merge for its head commit: look it up by its branch, any state.
  // The branch name comes from the event, so it is only used when it has a plain shape, and every hit is still matched exactly.
  if (hits.length === 0 && typeof headBranch === "string" && BRANCH.test(headBranch) && !headBranch.includes("..")) {
    hits = exact(await get(ctx, `/repos/${REPO}/pulls?state=all&head=${encodeURIComponent(`${REPO.split("/")[0]}:${headBranch}`)}&per_page=100`));
  }
  if (hits.length === 0) return { state: "none" };
  return hits.length === 1 ? { state: "ok", number: hits[0].number } : { state: "ambiguous" };
}

export async function readPullFiles(ctx, number) {
  need(NUMBER.test(String(number)));
  const files = [];
  for (let page = 1; page <= 3; page += 1) {
    const list = await get(ctx, `/repos/${REPO}/pulls/${number}/files?per_page=100&page=${page}`);
    need(Array.isArray(list));
    for (const f of list) {
      need(isObject(f) && typeof f.filename === "string" && f.filename.length <= 300 && typeof f.status === "string");
      files.push({ filename: f.filename, status: f.status, sha: typeof f.sha === "string" ? f.sha : undefined });
    }
    if (list.length < 100) return files;
  }
  throw new GithubFailure("pr-too-large");
}

/** A text file at a revision. Only the AC map and evidence files of the allowed shape can be requested. */
export async function readText(ctx, path, ref) {
  need(path === AC_MAP_PATH || isEvidencePath(path));
  need(SHA.test(ref));
  const f = await get(ctx, `/repos/${REPO}/contents/${path}?ref=${ref}`);
  if (f === undefined) return undefined;
  need(isObject(f) && f.type === "file" && f.encoding === "base64" && typeof f.content === "string");
  return Buffer.from(f.content, "base64").toString("utf8");
}

/** Files changed between the evidence revision and the head, or undefined when they cannot be compared reliably. */
export async function readCompare(ctx, revision, head) {
  need(SHA.test(revision) && SHA.test(head));
  const c = await get(ctx, `/repos/${REPO}/compare/${revision}...${head}?per_page=100`);
  if (c === undefined || !isObject(c) || (c.status !== "ahead" && c.status !== "identical") || !Array.isArray(c.files) || c.files.length >= 100) return undefined;
  return c.files.filter((f) => isObject(f) && typeof f.filename === "string").map((f) => ({ filename: f.filename, previous_filename: typeof f.previous_filename === "string" ? f.previous_filename : undefined }));
}

/** The parents of a commit: for a merge or squash commit, the first one is the base branch tip before the merge. */
export async function readParents(ctx, sha) {
  need(SHA.test(sha));
  const c = await get(ctx, `/repos/${REPO}/commits/${sha}`);
  need(isObject(c) && Array.isArray(c.parents) && c.parents.every((p) => isObject(p) && SHA.test(p.sha ?? "")));
  return c.parents.map((p) => p.sha);
}

/** Files changed on the base tip since it diverged from the head (three-dot comparison), or { unknown: true }. */
export async function readBaseDrift(ctx, head, baseTip) {
  need(SHA.test(head) && SHA.test(baseTip));
  const c = await get(ctx, `/repos/${REPO}/compare/${head}...${baseTip}?per_page=100`);
  if (!isObject(c) || !Array.isArray(c.files) || c.files.length >= 100) return { unknown: true };
  return { files: relevantDrift(c.files.filter((f) => isObject(f) && typeof f.filename === "string").flatMap((f) => [f.filename, f.previous_filename]).filter((p) => typeof p === "string")) };
}

export async function readTree(ctx, sha) {
  need(SHA.test(sha));
  const t = await get(ctx, `/repos/${REPO}/git/trees/${sha}?recursive=1`);
  need(isObject(t) && Array.isArray(t.tree));
  if (t.truncated === true) return undefined;
  return new Map(t.tree.filter((e) => isObject(e) && e.type === "blob" && typeof e.path === "string").map((e) => [e.path, e.sha]));
}

const BRANCH = /^[A-Za-z0-9._\/-]{1,200}$/;

const skip = (reason) => ({ publish: false, reason });

/**
 * One collection. Never throws: an unexpected problem is a fixed reason and nothing is published.
 * @param {{ fetchImpl: typeof fetch, githubToken: string, notionFetch: typeof fetch, notionToken: string, prNumber: string, eventHeadSha: string, root: string, runUrl?: string, now?: () => Date }} o
 */
export async function collectReport(o) {
  try {
    const given = o.prNumber === undefined || o.prNumber === "" ? undefined : String(o.prNumber); // empty: the event carried no pull request
    if (!TOKEN.test(o.githubToken ?? "") || (given !== undefined && !NUMBER.test(given)) || (given === undefined && !SHA.test(o.eventHeadSha ?? ""))) return skip("input-invalid");
    const gh = { fetchImpl: o.fetchImpl, token: o.githubToken };
    let number = given;
    if (number === undefined) {
      const found = await resolvePullByHead(gh, o.eventHeadSha, o.eventHeadBranch);
      if (found.state !== "ok") return skip(found.state === "none" ? "pr-not-resolved" : "pr-ambiguous");
      number = String(found.number);
    }
    const pr = await readPull(gh, number);
    if (!SHA.test(o.eventHeadSha ?? "") || pr.headSha !== o.eventHeadSha) return skip("event-stale"); // the event is about another revision: a newer run handles the current one
    if (!pr.sameRepo) return skip("fork");
    if (pr.draft) return skip("draft");
    if (!pr.open && !pr.merged) {
      // A pull request closed without a merge must not leave its pending report standing: ask the publisher to retire it.
      const closedFor = parseVerificationCr(pr.body);
      return closedFor.state === "ok" ? { publish: false, reason: "closed-unmerged", retire: { key: closedFor.id, pr: pr.number } } : skip("closed-unmerged");
    }
    if (pr.baseRef !== "main") return skip("base-not-main");
    const named = parseVerificationCr(pr.body);
    if (named.state !== "ok") return skip(`cr-${named.state}`);
    if (pr.merged && (pr.mergeSha === undefined || pr.mergedAt === undefined)) return skip("merge-sha-missing");

    const state = pr.merged ? "MERGED" : "IN_REVIEW";
    const ref = pr.merged ? pr.mergeSha : pr.headSha; // the merged tree is what was integrated; the head is what is under review
    const files = await readPullFiles(gh, pr.number);
    const picked = pickEvidenceFile(files);
    const acMapText = await readText(gh, AC_MAP_PATH, ref);
    if (acMapText === undefined) return skip("ac-map-missing");

    let evidenceText = "";
    if (picked.state === "ok") evidenceText = (await readText(gh, picked.path, ref)) ?? "";
    let changed;
    let differs = [];
    let drift;
    let fresh = { value: "NOT_RECORDED", reasons: ["EVIDENCE_REVISION_NOT_RECORDED"] };
    if (picked.state === "ok") {
      const probe = judgeFreshness({ evidencePath: picked.path, evidenceText, headSha: pr.headSha, changedSinceRevision: [] });
      if (probe.revision !== undefined && probe.revision !== pr.headSha) changed = await readCompare(gh, probe.revision, pr.headSha);
      if (pr.merged) {
        const tree = await readTree(gh, pr.mergeSha);
        differs = tree === undefined ? ["(merge tree not readable)"] : integrationDiffers(files, tree);
        const parents = await readParents(gh, pr.mergeSha);
        drift = parents.length === 0 ? { unknown: true } : await readBaseDrift(gh, pr.headSha, parents[0]);
      }
      fresh = judgeFreshness({ evidencePath: picked.path, evidenceText, headSha: pr.headSha, changedSinceRevision: probe.revision === pr.headSha ? [] : changed, integrationDiffers: differs, baseDrift: drift });
    }

    const result = await runRequirements({ root: o.root, mode: "live", fetchImpl: o.notionFetch, token: o.notionToken, controlPageId: NEGATIVE_CONTROL_PAGE_ID, subjects: [named.id], acMapText });
    const cr = { approval: "UNKNOWN", integrity: "NOT_EVALUATED", ...(result.crs[0] ?? { id: named.id, verdict: "VERIFICATION_NOT_COMPLETED" }) };
    const profile = readFileSync(join(o.root, "docs/sdd-profile.md"), "utf8");
    const baseline = /\/(v\d+(?:\.\d+)*)\/$/.exec(parseBaselineFolder(profile) ?? "")?.[1];
    const report = buildReport({
      cr,
      execution: result.run.execution,
      pr: { number: pr.number, state, headSha: pr.headSha, mergeSha: pr.mergeSha, mergedAt: pr.mergedAt },
      freshness: fresh,
      owed: parseAcOwed(acMapText),
      evidencePath: picked.state === "ok" ? picked.path : undefined,
      evidenceState: picked.state,
      baseline,
      generatedAt: (o.now ?? (() => new Date()))().toISOString().replace(/\.\d{3}Z$/, "Z"),
      runUrl: o.runUrl,
    });
    // Never reach the allowlist page except through the constant.
    return Object.hasOwn(WRITABLE_CRS, report.key) ? { publish: true, reason: "ready", report } : skip("cr-not-enabled");
  } catch (error) {
    return skip(error instanceof GithubFailure ? error.kind : "unexpected");
  }
}
