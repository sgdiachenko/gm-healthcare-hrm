/**
 * AI-TRACE / KAN-3, step S3: the bounded content reader for the Notion Reader integration.
 *
 * This is a separate module on purpose. The S2 probe (ai-trace-notion-read.mjs, run by
 * ai-trace-notion-probe.yml) stays metadata-only: it never reads blocks, never paginates and
 * never hashes. Only the constants and the identity check are imported from it; the capability
 * rules of the two modules are guarded separately (evals/src/ai-trace-requirements.test.ts).
 *
 * What it does: GET /v1/pages/{uuid}, GET /v1/blocks/{uuid}/children, plus the identity check and
 * a negative access control. It reads only what a scenario needs: the status paragraph and one
 * named section, and it stops paginating when that section ends. One API response can hold blocks
 * outside the section; they pass through memory and are dropped, and this module does not claim
 * otherwise. Nothing is written anywhere and nothing is printed: every failure is a fixed class.
 *
 * Hashing is never done here. A section is returned only as a tree of `{ type, text, children }`
 * with a state; a section that was not read completely and unambiguously has no tree to hash.
 */
import { EXPECTED_BOT_USER_ID, MAX_BYTES, NOTION_ORIGIN, NOTION_VERSION, STATUSES, TIMEOUT_MS, probeIdentity } from "./ai-trace-notion-read.mjs";

export const LIMITS = {
  pageSize: 100,
  maxPagesPerList: 5,
  maxDepth: 3,
  maxRequests: 30,
  spacingMs: 350,
  retryAfterCapSeconds: 10,
  totalMs: 120_000,
};

/**
 * The page used as a negative access control: CR-005, an existing sibling page that is NOT shared
 * with the Reader, confirmed by the owner on 2026-12-17 (an identifier, not a credential; the
 * owner checks in Notion that it exists and has no direct or inherited Reader access). An empty
 * value would fail the run closed. A 404 is expected; a 200 means access wider than agreed.
 */
export const NEGATIVE_CONTROL_PAGE_ID = "431f4f9a-c80e-8140-8854-c861dfa3e53e";

const TOKEN = /^[A-Za-z0-9_.-]{20,300}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CURSOR = /^[A-Za-z0-9_=-]{1,200}$/;
const TYPE_WORD = /^[a-z0-9_]{1,40}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const LIST_ITEMS = new Set(["bulleted_list_item", "numbered_list_item"]);
const SUPPORTED = new Set(["paragraph", "heading_1", "heading_2", "heading_3", "bulleted_list_item", "numbered_list_item", "quote", "callout"]);
const HEADING_LEVEL = { heading_1: 1, heading_2: 2, heading_3: 3 };
/** Block types that may be named in a report; any other type word from Notion is reported as "other". */
const KNOWN_TYPES = new Set(["table", "table_row", "toggle", "code", "embed", "synced_block", "child_page", "child_database", "divider", "image", "video", "file", "pdf", "audio", "bookmark", "equation", "table_of_contents", "breadcrumb", "column_list", "column", "link_preview", "link_to_page", "template", "to_do", "unsupported"]);
const typeWord = (type) => (KNOWN_TYPES.has(type) ? type : "other");

/** A failure of the run itself. The message is always one fixed word, never Notion data. */
export class ReadFailure extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const httpClass = (status) => `http-${STATUSES.includes(status) ? status : "other"}`;

function thrownKind(error) {
  const name = error && typeof error === "object" ? error.name : "";
  if (name === "TimeoutError" || name === "AbortError") return "timeout";
  const cause = error && typeof error === "object" && error.cause && typeof error.cause === "object" ? error.cause.message : "";
  return typeof cause === "string" && /redirect/i.test(cause) ? "redirect" : "network";
}

/** A request context: the fake or real fetch, the token and the budget counters of one run. */
export function createContext({ fetchImpl, token, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => Date.now() }) {
  if (typeof token !== "string" || !TOKEN.test(token)) throw new ReadFailure("token-malformed");
  return { fetchImpl, token, sleep, now, requests: 0, startedAt: now(), lastAt: undefined };
}

async function readBounded(response) {
  const reader = response.body ? response.body.getReader() : undefined;
  if (!reader) return { text: "" };
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => {});
      return { tooLarge: true };
    }
    chunks.push(value);
  }
  return { text: Buffer.concat(chunks).toString("utf8") };
}

async function rawGet(ctx, path, readBody) {
  let response;
  try {
    response = await ctx.fetchImpl(NOTION_ORIGIN + path, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Authorization: `Bearer ${ctx.token}`, "Notion-Version": NOTION_VERSION, Accept: "application/json" },
    });
  } catch (error) {
    throw new ReadFailure(thrownKind(error));
  }
  try {
    if (typeof response.url === "string" && response.url !== "" && !response.url.startsWith(NOTION_ORIGIN + "/")) {
      await response.body?.cancel().catch(() => {});
      throw new ReadFailure("redirect");
    }
    if (response.status !== 200 || !readBody) {
      const retry = response.status === 429 ? /^\d{1,3}$/.exec(response.headers.get("retry-after") ?? "")?.[0] : undefined;
      await response.body?.cancel().catch(() => {}); // an error body, and a body nobody asked for, is never read
      return { status: response.status, retryAfter: retry === undefined ? LIMITS.retryAfterCapSeconds : Math.min(Number(retry), LIMITS.retryAfterCapSeconds) };
    }
    if (!(response.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) throw new ReadFailure("bad-content-type");
    const body = await readBounded(response);
    if (body.tooLarge) throw new ReadFailure("too-large");
    return { status: 200, json: JSON.parse(body.text) };
  } catch (error) {
    if (error instanceof ReadFailure) throw error;
    throw new ReadFailure(error instanceof SyntaxError ? "bad-json" : thrownKind(error));
  }
}

/** One paced, budgeted GET; a 429 is retried once, honoring Retry-After capped at 10 s. */
async function request(ctx, path, readBody = true) {
  const attempt = async () => {
    if (ctx.requests >= LIMITS.maxRequests) throw new ReadFailure("request-budget");
    if (ctx.now() - ctx.startedAt > LIMITS.totalMs) throw new ReadFailure("deadline");
    const wait = ctx.lastAt === undefined ? 0 : LIMITS.spacingMs - (ctx.now() - ctx.lastAt);
    if (wait > 0) await ctx.sleep(wait);
    ctx.requests += 1;
    ctx.lastAt = ctx.now();
    return rawGet(ctx, path, readBody);
  };
  let result = await attempt();
  if (result.status === 429) {
    await ctx.sleep(result.retryAfter * 1000);
    result = await attempt();
    if (result.status === 429) throw new ReadFailure("rate-limited");
  }
  return result;
}

/** The bot identity must match the pinned id before anything else is read. */
export async function checkIdentity(ctx, expected = EXPECTED_BOT_USER_ID) {
  if (ctx.requests >= LIMITS.maxRequests) throw new ReadFailure("request-budget");
  if (ctx.now() - ctx.startedAt > LIMITS.totalMs) throw new ReadFailure("deadline");
  ctx.requests += 1;
  ctx.lastAt = ctx.now();
  const identity = await probeIdentity(ctx.fetchImpl, ctx.token, expected);
  if (identity.identity !== "match") throw new ReadFailure(`identity-${identity.identity}`);
  return "match";
}

/**
 * The negative control: one GET to a page the owner knows is not shared with the Reader. Only the
 * status is looked at; the body of an answer is never read. 404 is the expected answer; a 200
 * means the access is wider than agreed. It is a spot check, not proof about every other resource.
 */
export async function checkNegativeControl(ctx, controlId) {
  if (typeof controlId !== "string" || !UUID.test(controlId)) throw new ReadFailure("control-missing");
  const r = await request(ctx, `/v1/pages/${controlId}`, false);
  if (r.status === 404) return "EXPECTED_404";
  throw new ReadFailure(r.status === 200 ? "control-wider-access" : "control-unexpected");
}

/**
 * Page metadata: the archived state (fail closed) and the last edit time. `archived` and
 * `in_trash` are each a boolean or absent; any true means archived, neither present is a failure
 * of the run (the page cannot be shown to be live), a non-boolean value is a malformed answer.
 */
export async function readPageMeta(ctx, page) {
  const r = await request(ctx, `/v1/pages/${page.id}`);
  if (r.status !== 200) throw new ReadFailure(httpClass(r.status));
  const json = r.json;
  if (!isObject(json) || json.object !== "page" || json.id !== page.id) throw new ReadFailure("bad-shape");
  const time = typeof json.last_edited_time === "string" && TIMESTAMP.test(json.last_edited_time) ? Date.parse(json.last_edited_time) : NaN;
  if (!Number.isFinite(time)) throw new ReadFailure("bad-shape");
  const flags = ["archived", "in_trash"].map((key) => {
    if (!(key in json)) return undefined;
    if (typeof json[key] !== "boolean") throw new ReadFailure("bad-shape");
    return json[key];
  });
  if (flags.every((flag) => flag === undefined)) throw new ReadFailure("archived-fields-missing");
  const fields = flags[0] !== undefined && flags[1] !== undefined ? "both" : flags[0] !== undefined ? "archived_only" : "in_trash_only";
  return { archived: flags.some((flag) => flag === true), fields, observed: json.last_edited_time };
}

async function fetchList(ctx, parentId, cursor) {
  if (!UUID.test(parentId) || (cursor !== undefined && !CURSOR.test(cursor))) throw new ReadFailure("bad-shape");
  const query = `page_size=${LIMITS.pageSize}${cursor === undefined ? "" : `&start_cursor=${cursor}`}`;
  const r = await request(ctx, `/v1/blocks/${parentId}/children?${query}`);
  if (r.status !== 200) throw new ReadFailure(httpClass(r.status));
  const json = r.json;
  if (!isObject(json) || json.object !== "list" || !Array.isArray(json.results) || json.results.length > LIMITS.pageSize || typeof json.has_more !== "boolean") throw new ReadFailure("bad-shape");
  if (json.has_more && !(typeof json.next_cursor === "string" && CURSOR.test(json.next_cursor))) throw new ReadFailure("bad-shape");
  for (const b of json.results) {
    if (!isObject(b) || b.object !== "block" || typeof b.id !== "string" || !UUID.test(b.id) || typeof b.type !== "string" || !TYPE_WORD.test(b.type) || typeof b.has_children !== "boolean") throw new ReadFailure("bad-shape");
  }
  return { blocks: json.results, hasMore: json.has_more, next: json.has_more ? json.next_cursor : undefined };
}

/** A lazy, capped stream of the children of one parent; it reports `limited` instead of silently stopping. */
export function blockStream(ctx, parentId) {
  const s = { limited: false, buf: [], cursor: undefined, pages: 0, more: true, seen: new Set() };
  s.next = async () => {
    while (s.buf.length === 0) {
      if (!s.more) return undefined;
      if (s.pages >= LIMITS.maxPagesPerList) {
        s.limited = true;
        return undefined;
      }
      const list = await fetchList(ctx, parentId, s.cursor);
      for (const b of list.blocks) {
        if (s.seen.has(b.id)) throw new ReadFailure("inconsistent-read"); // a block listed twice: the page changed between two requests
        s.seen.add(b.id);
      }
      s.pages += 1;
      s.buf = list.blocks;
      s.more = list.hasMore;
      s.cursor = list.next;
    }
    return s.buf.shift();
  };
  return s;
}

/** The plain text of a block's rich text, or undefined when the shape is not the expected one. */
function textOf(block) {
  const payload = block[block.type];
  if (!isObject(payload) || !Array.isArray(payload.rich_text)) return undefined;
  let text = "";
  for (const piece of payload.rich_text) {
    if (!isObject(piece) || typeof piece.plain_text !== "string") return undefined;
    text += piece.plain_text;
  }
  return text;
}

/** The status paragraph is the first block; only its text is returned, to be parsed by the verifier. */
export async function readFirstText(stream) {
  const first = await stream.next();
  if (first === undefined || first.type !== "paragraph") return undefined;
  return textOf(first);
}

function headingOf(block) {
  const level = HEADING_LEVEL[block.type];
  if (level === undefined) return undefined;
  const text = textOf(block);
  if (text === undefined) throw new ReadFailure("bad-shape"); // the structure of the page cannot be located
  return { level, text };
}

async function readChildren(ctx, block, depth) {
  const stream = blockStream(ctx, block.id);
  const nodes = [];
  for (let b = await stream.next(); b !== undefined; b = await stream.next()) {
    const node = await toNode(ctx, b, depth);
    if (node.state !== "ok") return node;
    nodes.push(node.node);
  }
  return stream.limited ? { state: "incomplete" } : { state: "ok", nodes };
}

/** One block inside the wanted section: supported type, well-formed text, children only for list items. */
async function toNode(ctx, block, depth) {
  if (!SUPPORTED.has(block.type)) return { state: "unsupported", type: typeWord(block.type) };
  const text = textOf(block);
  if (text === undefined) return { state: "malformed" };
  const node = { type: block.type, text, children: [] };
  if (!block.has_children) return { state: "ok", node };
  if (!LIST_ITEMS.has(block.type)) return { state: "unsupported", type: "nested_children" };
  if (depth + 1 > LIMITS.maxDepth) return { state: "incomplete" };
  const children = await readChildren(ctx, block, depth + 1);
  if (children.state !== "ok") return children;
  node.children = children.nodes;
  return { state: "ok", node };
}

/**
 * Reads one section from the stream: from the heading that matches to the next heading of the
 * same or a higher level, then stops. States: ok (the complete section), missing, ambiguous
 * (the section is closed by another heading with the same name), incomplete (a pagination or
 * depth limit ended the read before the section did), unsupported, malformed.
 * @param {{ name: string, match: "exact" | "prefix" }} wanted
 */
export async function collectSection(ctx, stream, wanted) {
  const matches = (text) => {
    const clean = text.normalize("NFC").replace(/\s+/g, " ").trim();
    return wanted.match === "exact" ? clean === wanted.name : clean.startsWith(wanted.name);
  };
  let level;
  const nodes = [];
  for (let block = await stream.next(); block !== undefined; block = await stream.next()) {
    const heading = headingOf(block);
    if (level === undefined) {
      if (heading && matches(heading.text)) {
        if (block.has_children) return { state: "unsupported", type: "nested_children" }; // a toggle heading hides its body from this read
        level = heading.level;
      }
      continue;
    }
    if (heading && heading.level <= level) return matches(heading.text) ? { state: "ambiguous" } : { state: "ok", nodes };
    const node = await toNode(ctx, block, 0);
    if (node.state !== "ok") return node;
    nodes.push(node.node);
  }
  if (stream.limited) return { state: "incomplete" };
  return level === undefined ? { state: "missing" } : { state: "ok", nodes };
}
