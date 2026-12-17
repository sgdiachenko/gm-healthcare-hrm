#!/usr/bin/env node
/**
 * AI-TRACE-02 / KAN-3, step S2: a read-access probe for the Notion Reader integration. It answers
 * only "can the integration authenticate, is it the expected bot, and can it read these three
 * pages", from a GitHub-hosted runner. It reads page *metadata* (`GET /v1/pages/{id}`) and the
 * bot identity (`GET /v1/users/me`). It never reads blocks, never paginates, never normalizes or
 * hashes content, and sends nothing to Notion but those GET requests.
 *
 * Safety rules (guarded by evals/src/ai-trace-notion-probe.test.ts):
 *  - one fixed origin; page ids come from the constant list below, never from Notion data;
 *  - the token is read from NOTION_API_TOKEN only, must look like a token, and goes only in the
 *    Authorization header of those requests;
 *  - a pinned Notion-Version, a request timeout, a bounded response size and `redirect: "error"`,
 *    so the token cannot be sent to another host;
 *  - error responses are not read at all; a thrown error is turned into a fixed class and never
 *    printed;
 *  - every printed value is a page id from the list, a status code from an allowlist, a fixed
 *    word, or a last_edited_time that passed a strict timestamp check. No title, name, workspace,
 *    property, header or body text can reach the log or the job summary.
 *
 * CLI:  NOTION_API_TOKEN=<secret> node evals/scripts/ai-trace-notion-read.mjs
 * Exit: 0 only when all three pages answered 200 with a valid timestamp AND the identity is a
 *       match against the pinned bot user id. A mismatch, an unavailable identity, or a missing
 *       pin ("unverified") is a failure: the probe exists to prove who is reading.
 */
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const NOTION_ORIGIN = "https://api.notion.com";
/** Pinned: a newer default must never change the response shape under the probe. */
export const NOTION_VERSION = "2022-06-28";
export const TIMEOUT_MS = 10_000;
export const MAX_BYTES = 1024 * 1024;

/** The three agreed pages. Labels and ids are fixed here (public in Git), not read from Notion. */
export const PAGES = [
  { label: "feature-spec-v0.2", id: "424f4f9a-c80e-817f-914c-ea2324ef4136" },
  { label: "cr-006", id: "431f4f9a-c80e-8100-bcaa-f32bb5318907" },
  { label: "cr-007", id: "439f4f9a-c80e-81b0-95bc-ee460ad130e7" },
];

/**
 * The Reader integration's bot user id (a UUID, not a credential), read once by the owner with a
 * one-off local GET /v1/users/me (2026-12-17) and pinned here so that a change is reviewed. Empty
 * would mean "unverified", which fails the run; the probe never prints the id it receives. A new
 * integration has a new id and must be re-pinned; rotating the token keeps the id.
 */
export const EXPECTED_BOT_USER_ID = "437f4f9a-c80e-816a-850f-00279cf9afd9";

export const STATUSES = [200, 400, 401, 403, 404, 409, 429, 500, 502, 503, 504];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const TOKEN = /^[A-Za-z0-9_.-]{20,300}$/;

const pickStatus = (status) => (STATUSES.includes(status) ? String(status) : "other");

/** A thrown error becomes one fixed word. Its message is never kept: it can quote a URL or header. */
function classifyThrown(error) {
  const name = error && typeof error === "object" ? error.name : "";
  if (name === "TimeoutError" || name === "AbortError") return "timeout";
  const cause = error && typeof error === "object" && error.cause && typeof error.cause === "object" ? error.cause.message : "";
  if (typeof cause === "string" && /redirect/i.test(cause)) return "redirect";
  return "network";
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

/** One GET to the fixed origin. Returns { status } for a non-200, { status: 200, json } or { error }. */
async function get(fetchImpl, token, path) {
  let response;
  try {
    response = await fetchImpl(NOTION_ORIGIN + path, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Authorization: `Bearer ${token}`, "Notion-Version": NOTION_VERSION, Accept: "application/json" },
    });
  } catch (error) {
    return { error: classifyThrown(error) };
  }
  try {
    if (typeof response.url === "string" && response.url !== "" && !response.url.startsWith(NOTION_ORIGIN + "/")) {
      await response.body?.cancel().catch(() => {});
      return { error: "redirect" };
    }
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {}); // an error body is never read
      return { status: response.status };
    }
    const type = response.headers.get("content-type") ?? "";
    if (!type.toLowerCase().startsWith("application/json")) return { error: "bad-content-type" };
    const body = await readBounded(response);
    if (body.tooLarge) return { error: "too-large" };
    return { status: 200, json: JSON.parse(body.text) };
  } catch (error) {
    return { error: error instanceof SyntaxError ? "bad-json" : classifyThrown(error) };
  }
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const sameId = (a, b) => typeof a === "string" && a.replaceAll("-", "").toLowerCase() === b.replaceAll("-", "");

function validTimestamp(value) {
  if (typeof value !== "string" || !TIMESTAMP.test(value)) return undefined;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return undefined;
  const year = new Date(time).getUTCFullYear();
  return year >= 2020 && year <= 2100 ? value : undefined;
}

/** @returns {Promise<{ label: string, id: string, http?: string, error?: string, last_edited?: string }>} */
export async function probePage(fetchImpl, token, page) {
  const base = { label: page.label, id: page.id };
  const r = await get(fetchImpl, token, `/v1/pages/${page.id}`);
  if (r.error) return { ...base, error: r.error };
  if (r.status !== 200) return { ...base, http: pickStatus(r.status) };
  const json = r.json;
  if (!isObject(json) || json.object !== "page" || !sameId(json.id, page.id)) return { ...base, http: "200", error: "bad-shape" };
  return { ...base, http: "200", last_edited: validTimestamp(json.last_edited_time) ?? "invalid" };
}

/** The bot behind the token. Only a match, a mismatch or "unverified" leaves this function. */
export async function probeIdentity(fetchImpl, token, expectedBotUserId = EXPECTED_BOT_USER_ID) {
  const r = await get(fetchImpl, token, "/v1/users/me");
  if (r.error) return { identity: "unavailable", error: r.error };
  if (r.status !== 200) return { identity: "unavailable", http: pickStatus(r.status) };
  const json = r.json;
  if (!isObject(json) || json.object !== "user" || json.type !== "bot" || typeof json.id !== "string" || !UUID.test(json.id)) {
    return { identity: "unavailable", http: "200", error: "bad-shape" };
  }
  if (expectedBotUserId === "") return { identity: "unverified", http: "200" };
  return { identity: json.id === expectedBotUserId ? "match" : "mismatch", http: "200" };
}

const TIMESTAMP_IN_LINE = /(?<=^|\s)last_edited=\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z(?=\s|$)/g;
const SAFE_BODY = /^[a-z0-9_=. -]+$/;
const PREFIX = "ai-trace-notion-probe: ";
const UNSAFE = PREFIX + "unsafe-output";

/** One log line of `key=value` pairs from a safe alphabet (no colon, so no workflow command); a validated timestamp is the only exception. */
export function formatLine(fields) {
  const body = Object.entries(fields).map(([k, v]) => `${k}=${v}`).join(" ");
  return SAFE_BODY.test(body.replace(TIMESTAMP_IN_LINE, "last_edited=ts")) ? PREFIX + body : UNSAFE;
}

/**
 * @param {string | undefined} token value of NOTION_API_TOKEN
 * @param {typeof fetch} fetchImpl
 * @param {{ expectedBotUserId?: string, pages?: typeof PAGES }} [options]
 */
export async function probe(token, fetchImpl, options = {}) {
  const pages = options.pages ?? PAGES;
  if (token === undefined || token === "") return { code: 1, lines: [formatLine({ result: "failed", reason: "token-missing" })], rows: [] };
  if (!TOKEN.test(token)) return { code: 1, lines: [formatLine({ result: "failed", reason: "token-malformed" })], rows: [] };

  const identity = await probeIdentity(fetchImpl, token, options.expectedBotUserId ?? EXPECTED_BOT_USER_ID);
  const results = [];
  for (const page of pages) results.push(await probePage(fetchImpl, token, page));

  const rows = [];
  const lines = [];
  for (const r of results) {
    const fields = { page: r.label, id: r.id };
    if (r.http) fields.http = r.http;
    if (r.error) fields.error = r.error;
    if (r.last_edited) fields.last_edited = r.last_edited;
    const line = formatLine(fields);
    lines.push(line);
    rows.push(line === UNSAFE ? { page: "unsafe", id: "unsafe", error: "unsafe-output" } : fields); // the table gets the same guard as the log
  }
  const idFields = { identity: identity.identity };
  if (identity.http) idFields.http = identity.http;
  if (identity.error) idFields.error = identity.error;
  lines.push(formatLine(idFields));

  const ok = results.filter((r) => r.http === "200" && !r.error && r.last_edited !== "invalid").length;
  const failed = results.length === 0 || ok !== results.length || identity.identity !== "match"; // identity is a condition of success; zero pages checked is not a success
  lines.push(formatLine({ result: failed ? "failed" : "ok", pages_ok: ok, pages: results.length, identity: identity.identity }));
  return { code: failed ? 1 : 0, lines, rows, identity };
}

async function main() {
  let outcome;
  try {
    outcome = await probe(process.env.NOTION_API_TOKEN, fetch);
  } catch {
    outcome = { code: 1, lines: [formatLine({ result: "failed", reason: "unexpected" })], rows: [] };
  }
  for (const line of outcome.lines) console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try {
      const table = outcome.rows.map((f) => `| ${f.page} | \`${f.id}\` | ${[f.http, f.error].filter(Boolean).join(" ")} | ${f.last_edited ?? "-"} |`).join("\n");
      const text = outcome.lines.map((l) => (l === UNSAFE ? "unsafe-output" : l.replace(PREFIX, ""))).join("\n");
      appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `### AI-TRACE Notion read probe\n\nStatus classes only: no page title, content or integration detail is read or printed.\n\n| Page | Id | Status | Last edited |\n| --- | --- | --- | --- |\n${table}\n\n\`\`\`\n${text}\n\`\`\`\n`,
      );
    } catch {
      // The summary is a convenience; the log lines above are already printed.
    }
  }
  process.exitCode = outcome.code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
