/**
 * AI-TRACE / KAN-3, step S3: normalization v1 and the fingerprint of one requirement section.
 *
 * Pure code over a simplified block tree `{ type, text, children }`; no network, no file system,
 * no environment. The reader (ai-trace-notion-content.mjs) turns Notion blocks into that tree and
 * the verifier compares the result with the pin kept in Git.
 *
 * Normalization v1 (`norm=v1`, pinned with the fingerprint; a change of any rule here is a new
 * version, never an edit):
 *  - supported block types: paragraph, heading_1/2/3, bulleted_list_item, numbered_list_item,
 *    quote, callout; any other type is reported as unsupported and never hashed;
 *  - text is the concatenation of the plain text of a block (annotations, colors, links, block
 *    ids and timestamps are not part of it, so formatting and re-segmenting keep the hash);
 *  - Unicode NFC; no-break space becomes a space; zero-width characters are removed; every run of
 *    whitespace (a line break inside a block included) becomes one space; the result is trimmed;
 *  - one line per block with a type prefix, nested items indented two spaces per level; blocks
 *    with no text are dropped; lines are joined with "\n";
 *  - the fingerprint is SHA-256 of the UTF-8 bytes; the pilot prints and pins the first 16 hex
 *    characters (64 bits): a drift detector, not protection against deliberate substitution and
 *    not a confidentiality control.
 */
import { createHash } from "node:crypto";

export const NORM_VERSION = "v1";
export const SECTION_TYPES = new Set(["paragraph", "heading_1", "heading_2", "heading_3", "bulleted_list_item", "numbered_list_item", "quote", "callout"]);
const PREFIX = { paragraph: "", heading_1: "# ", heading_2: "## ", heading_3: "### ", bulleted_list_item: "- ", numbered_list_item: "1. ", quote: "> ", callout: "!> " };
const ZERO_WIDTH = /[\u200b\u200c\u200d\u2060\ufeff]/g;

const base = (raw) => String(raw).normalize("NFC").replaceAll("\u00a0", " ").replace(ZERO_WIDTH, "");

/** One line of text: NFC, no-break and zero-width characters handled, whitespace collapsed. */
export const cleanLine = (raw) => base(raw).replace(/\s+/g, " ").trim();

/** The lines of a text that keeps its line breaks (used to read numbered questions). */
export const cleanLines = (raw) => base(raw).split(/\r?\n/).map((line) => line.replace(/[ \t\f\v]+/g, " ").trim());

/**
 * @param {{ type: string, text: string, children?: object[] }[]} nodes
 * @returns {{ state: "ok", lines: string[], hash16: string } | { state: "empty" } | { state: "unsupported", type: string }}
 */
export function normalizeSection(nodes) {
  const lines = [];
  let unsupported;
  const walk = (list, depth) => {
    for (const node of list) {
      if (unsupported) return;
      if (!SECTION_TYPES.has(node.type)) {
        unsupported = node.type;
        return;
      }
      const text = cleanLine(node.text);
      if (text !== "") lines.push("  ".repeat(depth) + PREFIX[node.type] + text);
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(nodes, 0);
  if (unsupported) return { state: "unsupported", type: unsupported };
  if (lines.length === 0) return { state: "empty" }; // content is judged without the service prefixes
  const hash16 = createHash("sha256").update(lines.join("\n"), "utf8").digest("hex").slice(0, 16);
  return { state: "ok", lines, hash16 };
}

/**
 * The number of open questions of a draft CR: lines that start with "N." inside paragraph blocks
 * (one block may hold many lines), numbered 1..N in order. Any irregular case returns a reason and
 * never a guessed number.
 * @returns {{ count: number } | { reason: "FORMAT_UNSUPPORTED" | "NO_ITEMS" | "NUMBERING_IRREGULAR" | "NUMBER_OUT_OF_RANGE" }}
 */
export function countQuestions(nodes) {
  const numbers = [];
  for (const node of nodes) {
    if (node.children?.length) return { reason: "FORMAT_UNSUPPORTED" };
    if (node.type.startsWith("heading_")) continue;
    if (node.type !== "paragraph") return { reason: "FORMAT_UNSUPPORTED" };
    for (const line of cleanLines(node.text)) {
      const m = /^(\d{1,4})\.\s+\S/.exec(line);
      if (m) numbers.push(Number(m[1]));
    }
  }
  if (numbers.length === 0) return { reason: "NO_ITEMS" };
  if (numbers.length > 99 || numbers.some((n) => n > 99)) return { reason: "NUMBER_OUT_OF_RANGE" };
  return numbers.every((n, i) => n === i + 1) ? { count: numbers.length } : { reason: "NUMBERING_IRREGULAR" };
}
