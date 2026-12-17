/**
 * AI-TRACE-01 report slice: the Notion writer. The only module of the repository that sends a
 * write to Notion, and it runs only in the `publish` job of ai-trace-report.yml with the Writer
 * integration's token (Read, Update and Insert content; nothing else).
 *
 * What it may do, and nothing more:
 *  - GET the bot identity and require the pinned Writer bot id (an empty pin fails closed);
 *  - GET two pages that must NOT be shared with the Writer (CR-007 stays read-only, and the
 *    negative control) and require 404;
 *  - GET the children of the one allowlisted CR page (id from a constant, never from a pull request);
 *  - PATCH `/children` of that page to append the managed Verification Report block;
 *  - DELETE only a block that it listed as a top-level child of that page and recognised as an
 *    older managed report of the same key, or as the adopted manual report (strict conditions).
 * Approved behavior, the status paragraph and every other block are never touched. No page text, title,
 * header or error body is printed: every failure is a fixed word.
 */
import { MAX_BYTES, NOTION_ORIGIN, NOTION_VERSION, PAGES, TIMEOUT_MS } from "./ai-trace-notion-read.mjs";
import { NEGATIVE_CONTROL_PAGE_ID } from "./ai-trace-notion-content.mjs";
import { HEADING, HEADING_PENDING, WRITABLE_CRS, applyPrevious, parseMarker, renderBlock, shouldWrite } from "./ai-trace-report.mjs";

/** The Writer integration's bot user id (a UUID, not a credential), read once by the owner with a local GET /v1/users/me (2026-12-17). Empty would fail every run closed; a new integration needs a new pin. */
export const EXPECTED_WRITER_BOT_USER_ID = "439f4f9a-c80e-81da-b516-0027c34e5795";
/** The manual report of 2026-12-17 on the CR-006 page is replaced by the managed one (no duplicate), under the strict conditions of `findLegacy`. */
export const ADOPT_MANUAL_REPORT = true;

const LIMITS = { maxRequests: 60, spacingMs: 350, totalMs: 120_000, maxListPages: 5, maxLegacyBlocks: 40 };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CURSOR = /^[A-Za-z0-9_=-]{1,200}$/;
const TOKEN = /^[A-Za-z0-9_.-]{20,300}$/;
const LEGACY_HEADINGS = new Set(["Delivery and verification summary", "Acceptance criteria and evidence", "Outstanding actions", "Evidence and limitations"]);
const LEGACY_TYPES = new Set(["heading_2", "heading_3", "callout", "paragraph", "table", "bulleted_list_item", "numbered_list_item", "divider"]);

export class WriteFailure extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

/** The only requests this module can make. */
const ALLOWED = [
  ["GET", /^\/v1\/users\/me$/],
  ["GET", /^\/v1\/pages\/[0-9a-f-]{36}$/],
  ["GET", /^\/v1\/blocks\/[0-9a-f-]{36}\/children\?page_size=100(&start_cursor=[A-Za-z0-9_=-]{1,200})?$/],
  ["PATCH", /^\/v1\/blocks\/[0-9a-f-]{36}\/children$/],
  ["DELETE", /^\/v1\/blocks\/[0-9a-f-]{36}$/],
];

export function createWriteContext({ fetchImpl, token, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => Date.now() }) {
  if (typeof token !== "string" || !TOKEN.test(token)) throw new WriteFailure("token-malformed");
  return { fetchImpl, token, sleep, now, requests: 0, startedAt: now(), lastAt: undefined };
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const plain = (richText) => (Array.isArray(richText) ? richText.map((t) => (isObject(t) && typeof t.plain_text === "string" ? t.plain_text : "")).join("").slice(0, 400) : "");

async function send(ctx, method, path, body) {
  if (!ALLOWED.some(([m, re]) => m === method && re.test(path))) throw new WriteFailure("request-not-allowed");
  if (ctx.requests >= LIMITS.maxRequests) throw new WriteFailure("request-budget");
  if (ctx.now() - ctx.startedAt > LIMITS.totalMs) throw new WriteFailure("deadline");
  const wait = ctx.lastAt === undefined ? 0 : LIMITS.spacingMs - (ctx.now() - ctx.lastAt);
  if (wait > 0) await ctx.sleep(wait);
  ctx.requests += 1;
  ctx.lastAt = ctx.now();
  let response;
  try {
    response = await ctx.fetchImpl(NOTION_ORIGIN + path, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Authorization: `Bearer ${ctx.token}`, "Notion-Version": NOTION_VERSION, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new WriteFailure("network");
  }
  try {
    if (typeof response.url === "string" && response.url !== "" && !response.url.startsWith(NOTION_ORIGIN + "/")) throw new WriteFailure("redirect");
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {}); // an error body is never read
      return { status: response.status };
    }
    if (!(response.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) throw new WriteFailure("bad-content-type");
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new WriteFailure("too-large");
    return { status: 200, json: JSON.parse(text) };
  } catch (error) {
    throw error instanceof WriteFailure ? error : new WriteFailure(error instanceof SyntaxError ? "bad-json" : "network");
  }
}

const ok = (r, kind) => {
  if (r.status !== 200) throw new WriteFailure(kind);
  return r.json;
};

async function checkIdentity(ctx, expected) {
  if (expected === "") throw new WriteFailure("identity-unverified");
  const j = ok(await send(ctx, "GET", "/v1/users/me"), "identity-unavailable");
  if (!isObject(j) || j.object !== "user" || j.type !== "bot" || typeof j.id !== "string" || !UUID.test(j.id)) throw new WriteFailure("identity-unavailable");
  if (j.id !== expected) throw new WriteFailure("identity-mismatch");
}

/** The Writer must not reach CR-007 (read-only) or the negative control page: a 404 is the only good answer. */
async function checkNoAccess(ctx, ids) {
  for (const id of ids) {
    if (!UUID.test(id)) throw new WriteFailure("control-missing");
    const r = await send(ctx, "GET", `/v1/pages/${id}`);
    if (r.status !== 404) throw new WriteFailure(r.status === 200 ? "control-wider-access" : "control-unexpected");
  }
}

async function listChildren(ctx, parentId, { all }) {
  if (!UUID.test(parentId)) throw new WriteFailure("bad-shape");
  const blocks = [];
  let cursor;
  for (let page = 0; page < (all ? LIMITS.maxListPages : 1); page += 1) {
    if (cursor !== undefined && !CURSOR.test(cursor)) throw new WriteFailure("bad-shape");
    const j = ok(await send(ctx, "GET", `/v1/blocks/${parentId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`), "list-failed");
    if (!isObject(j) || j.object !== "list" || !Array.isArray(j.results) || j.results.length > 100 || typeof j.has_more !== "boolean") throw new WriteFailure("bad-shape");
    for (const b of j.results) {
      if (!isObject(b) || b.object !== "block" || typeof b.id !== "string" || !UUID.test(b.id) || typeof b.type !== "string") throw new WriteFailure("bad-shape");
      blocks.push(b);
    }
    if (!j.has_more) return { blocks, complete: true };
    cursor = j.next_cursor;
  }
  return { blocks, complete: false };
}

/** Managed reports of this key: top-level toggle headings named like the report whose first child is a valid marker. */
async function findManaged(ctx, blocks, key) {
  const found = [];
  for (const b of blocks) {
    if (b.type !== "heading_2" || !isObject(b.heading_2) || b.heading_2.is_toggleable !== true || ![HEADING, HEADING_PENDING].includes(plain(b.heading_2.rich_text)) || b.has_children !== true) continue;
    const first = (await listChildren(ctx, b.id, { all: false })).blocks[0];
    const marker = first && first.type === "paragraph" ? parseMarker(plain(first.paragraph?.rich_text)) : undefined;
    if (marker && marker.key === key) found.push({ id: b.id, marker });
  }
  return found;
}

/**
 * The manual report to adopt: a plain heading "Verification Report — <date>" that runs to the end of
 * the page, is small, uses only report-like block types and says it is the one-time manual publication.
 * Anything else is not touched and stops the run.
 */
function findLegacy(blocks, managedIds) {
  const at = blocks.findIndex((b) => b.type === "heading_2" && !b.heading_2?.is_toggleable && /^Verification Report\b/.test(plain(b.heading_2?.rich_text)));
  if (at < 0) return { state: "none" };
  const end = blocks.findIndex((b, i) => i > at && managedIds.has(b.id)); // the region stops where a managed report starts
  const region = blocks.slice(at, end < 0 ? undefined : end);
  const says = region.some((b) => b.type === "paragraph" && /one-time manual publication/i.test(plain(b.paragraph?.rich_text)));
  const shaped = region.length <= LIMITS.maxLegacyBlocks && region.every((b) => LEGACY_TYPES.has(b.type));
  // Every heading is one of the manual report's own, and the region ends with its closing note: anything a person added after it is not adopted.
  const headings = region.filter((b) => b.type === "heading_2" || b.type === "heading_3").slice(1).map((b) => plain(b[b.type].rich_text));
  const known = headings.every((h) => LEGACY_HEADINGS.has(h));
  const last = region[region.length - 1];
  const closed = last.type === "paragraph" && plain(last.paragraph?.rich_text).startsWith("MET_RECORDED means");
  return says && shaped && known && closed && ADOPT_MANUAL_REPORT ? { state: "adopt", ids: region.map((b) => b.id) } : { state: "unexpected" };
}

/**
 * Publish one report. `confirmCurrent` is the last check before any write: the caller re-reads the
 * pull request and answers whether this report is still about its current head and state.
 * @returns {{ result: "written" | "skipped", reason: string, requests: number }}
 */
export async function publishReport(ctx, { report, confirmCurrent, expectedBotId = EXPECTED_WRITER_BOT_USER_ID, pageIds = WRITABLE_CRS }) {
  if (!Object.hasOwn(pageIds, report.key)) throw new WriteFailure("cr-not-enabled");
  const pageId = pageIds[report.key];
  await checkIdentity(ctx, expectedBotId);
  await checkNoAccess(ctx, [PAGES.find((p) => p.label === "cr-007").id, NEGATIVE_CONTROL_PAGE_ID]);

  const { blocks, complete } = await listChildren(ctx, pageId, { all: true });
  if (!complete) throw new WriteFailure("page-too-long");
  const managed = await findManaged(ctx, blocks, report.key);

  // Two slots that are never mixed: the delivered report (merged) and the report of one open pull request (pending change).
  const delivered = (m) => m.marker.state === "MERGED";
  const order = (m) => `${m.marker.merged ?? ""}|${m.marker.gen}`; // delivered reports: merge order first
  const newestOf = (list) => list.reduce((a, b) => (a === undefined || order(b) > order(a) ? b : a), undefined);
  const mine = report.pr.state === "MERGED" ? delivered : (m) => !delivered(m);
  const inSlot = managed.filter(mine);
  const newest = newestOf(inSlot);
  const sameRequest = newestOf(managed.filter((m) => m.marker.pr === report.pr.number)); // for the merge rule: what was published about this very pull request

  const adjusted = applyPrevious(report, sameRequest?.marker);
  const { block, digest } = renderBlock(adjusted);
  const ours = { pr: adjusted.pr.number, sha: adjusted.pr.headSha, state: adjusted.pr.state, merged: adjusted.pr.mergedAt, gen: adjusted.generatedAt, digest };
  // A late "open" event for a pull request that is already delivered cannot bring back a pending report.
  if (ours.state !== "MERGED" && managed.some((m) => delivered(m) && m.marker.pr === ours.pr)) return { result: "skipped", reason: "older-event", requests: ctx.requests };
  const decision = shouldWrite(newest?.marker, ours);
  if (!decision.write) return { result: "skipped", reason: decision.reason, requests: ctx.requests };

  // The manual report is the delivered picture: only a delivered report replaces it. A pending report is appended after it and leaves it alone.
  const legacy = ours.state === "MERGED" && !managed.some(delivered) ? findLegacy(blocks, new Set(managed.map((m) => m.id))) : { state: "none" };
  if (legacy.state === "unexpected") throw new WriteFailure("legacy-report-unexpected");

  if (!(await confirmCurrent(adjusted))) return { result: "skipped", reason: "superseded", requests: ctx.requests };

  const anchor = newest ?? (ours.state === "MERGED" ? sameRequest : managed.find(delivered)); // keep the place of the report it replaces
  const body = { children: [block], ...(anchor ? { after: anchor.id } : {}) };
  const appended = ok(await send(ctx, "PATCH", `/v1/blocks/${pageId}/children`, body), "append-failed");
  if (!isObject(appended) || !Array.isArray(appended.results)) throw new WriteFailure("bad-shape");
  // Only after the new report exists: remove what it replaces. A failed delete leaves two reports in a slot; the next run keeps the newest and removes the others.
  const stale = [...inSlot.map((m) => m.id), ...(ours.state === "MERGED" ? managed.filter((m) => !delivered(m) && m.marker.pr === ours.pr).map((m) => m.id) : []), ...(legacy.state === "adopt" ? legacy.ids : [])];
  for (const id of new Set(stale)) {
    const r = await send(ctx, "DELETE", `/v1/blocks/${id}`);
    if (r.status !== 200) throw new WriteFailure("delete-failed");
  }
  return { result: "written", reason: decision.reason, requests: ctx.requests };
}

/**
 * A pull request closed without a merge: its pending report is removed. Only a pending (IN_REVIEW)
 * block of exactly that pull request is deleted; the delivered report and the manual report stay.
 * `confirmClosed` re-reads the pull request just before the delete.
 * @returns {{ result: "retired" | "skipped", reason: string, requests: number }}
 */
export async function retirePending(ctx, { key, pr, confirmClosed, expectedBotId = EXPECTED_WRITER_BOT_USER_ID, pageIds = WRITABLE_CRS }) {
  if (!Object.hasOwn(pageIds, key) || !Number.isInteger(pr)) throw new WriteFailure("cr-not-enabled");
  await checkIdentity(ctx, expectedBotId);
  await checkNoAccess(ctx, [PAGES.find((p) => p.label === "cr-007").id, NEGATIVE_CONTROL_PAGE_ID]);
  const { blocks, complete } = await listChildren(ctx, pageIds[key], { all: true });
  if (!complete) throw new WriteFailure("page-too-long");
  const pending = (await findManaged(ctx, blocks, key)).filter((m) => m.marker.state === "IN_REVIEW" && m.marker.pr === pr);
  if (pending.length === 0) return { result: "skipped", reason: "no-pending-report", requests: ctx.requests };
  if (!(await confirmClosed())) return { result: "skipped", reason: "superseded", requests: ctx.requests };
  for (const m of pending) {
    const r = await send(ctx, "DELETE", `/v1/blocks/${m.id}`);
    if (r.status !== 200) throw new WriteFailure("delete-failed");
  }
  return { result: "retired", reason: "closed-unmerged", requests: ctx.requests };
}
