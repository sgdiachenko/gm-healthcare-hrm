/**
 * AI-TRACE / KAN-3, step S3: the deterministic requirements verifier and the report renderers.
 *
 * Pure code over text inputs (the Git files named by the profile) and over what the reader
 * observed in Notion. No network, no file system, no environment, no model. It never edits an
 * approved file and never updates a pin.
 *
 * Observation Mode: the result and the report say what the evidence supports; no verdict blocks
 * delivery. The execution status of the run and the verification verdict of each CR are separate
 * facts and are never merged into one word. The vocabulary has no PASS: a draft, an unconfirmed
 * or an unverified requirement can never be reported as a confirmed implementation; a merge is not
 * verification; an existing test is not a passing test; mock evidence is not api-live evidence.
 *
 * Verdict rules for one CR (first match wins):
 *  0. the page is archived or trashed                  -> SOURCE_NOT_VERIFIED (SOURCE_ARCHIVED)
 *  1. approval DRAFT (Notion and Git both say Draft)   -> NO_APPROVED_REQUIREMENT
 *  2. approval UNKNOWN or CONFLICT                     -> APPROVAL_NOT_VERIFIED (with the reason)
 *  3. source integrity is not SOURCE_MATCH             -> SOURCE_NOT_VERIFIED (naming the value)
 *  4. otherwise                                        -> AC_STATUS_REPORTED, one status per AC
 * Source integrity is NOT_EVALUATED whenever the hash was not computed (rules 0 to 2).
 */

export const SCHEMA = "ai-trace-requirements/v1";

export const APPROVALS = ["APPROVED", "DRAFT", "UNKNOWN", "CONFLICT"];
export const INTEGRITY = ["SOURCE_MATCH", "SOURCE_CHANGED", "SOURCE_NOT_PINNED", "SOURCE_ARCHIVED", "SOURCE_UNSUPPORTED", "NOT_EVALUATED"];
export const VERDICTS = ["NO_APPROVED_REQUIREMENT", "APPROVAL_NOT_VERIFIED", "SOURCE_NOT_VERIFIED", "AC_STATUS_REPORTED", "VERIFICATION_NOT_COMPLETED"];
export const AC_STATUSES = ["NOT_STARTED", "PARTIAL", "MET_RECORDED", "NOT_MAPPED", "ID_NOT_IN_BASELINE", "EVIDENCE_INCONSISTENT"];
export const GIT_STATUSES = ["NOT_STARTED", "PARTIAL", "MET", "UNRECOGNIZED", "NOT_MAPPED", "ID_NOT_IN_BASELINE"];
export const QUESTIONS_UNAVAILABLE = "QUESTION_COUNT_UNAVAILABLE";

const RANK = { U: 1, M: 2, L: 3 };
const LETTER = ["-", "U", "M", "L"];

// ---------------------------------------------------------------------------------------------
// Git inputs
// ---------------------------------------------------------------------------------------------

/** The baseline folder named by the "Approved baseline" row of the profile, or undefined. */
export function parseBaselineFolder(profileText) {
  const m = /^\|\s*Approved baseline\s*\|\s*`(docs\/product\/v\d+(?:\.\d+)*\/)`/m.exec(profileText);
  return m ? m[1] : undefined;
}

/** The AC ids defined by the baseline: table rows that start with an AC id. */
export function parseBaselineAcIds(texts) {
  const ids = new Set();
  for (const text of texts) for (const m of text.matchAll(/^\|\s*(AC-\d{3})\s*\|/gm)) ids.add(m[1]);
  return ids;
}

/** Highest of the U / M / L letters that start a segment of the "Required mode" cell. */
export function requiredRank(cell) {
  let best = 0;
  for (const segment of cell.split("/")) {
    const m = /^\s*([UML])\b/.exec(segment);
    if (m) best = Math.max(best, RANK[m[1]]);
  }
  return best;
}

/** The evidence level named by the "Mode reached" cell: live > mock > unit/static. */
const UNSETTLED = /\b(owed|pending|not (?:yet )?(?:live|run|reached))\b/i;

/** True when the cell talks about evidence that is owed or not yet reached; such a cell never counts as reached evidence. */
export const reachedIsUnsettled = (cell) => UNSETTLED.test(cell);

export function reachedRank(cell) {
  const text = cell.toLowerCase();
  if (/(api|browser)-live|\blive\b/.test(text)) return 3;
  if (/\bmock\b|browser-mock/.test(text)) return 2;
  if (/\bunit\b|\bstatic\b|\bdomain\b/.test(text)) return 1;
  return 0;
}

const statusOf = (cell) => {
  const text = cell.trim().toLowerCase();
  if (/^met\b/.test(text)) return "met";
  if (/^not started\b/.test(text)) return "not_started";
  if (/^partial\b/.test(text)) return "partial";
  return "unrecognized";
};

/** Rows of docs/plans/ac-map.md by AC id. */
export function parseAcMap(text) {
  const rows = new Map();
  for (const line of text.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 8 || !/^AC-\d{3}$/.test(cells[1])) continue;
    rows.set(cells[1], { status: statusOf(cells[5]), required: requiredRank(cells[3]), reached: reachedRank(cells[6]), unsettled: reachedIsUnsettled(cells[6]) });
  }
  return rows;
}

/** The "Owed check / owner" cell of each AC row, as written (untrusted text: the report sanitizes it before use). */
export function parseAcOwed(text) {
  const owed = new Map();
  for (const line of text.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length >= 8 && /^AC-\d{3}$/.test(cells[1])) owed.set(cells[1], cells[7]);
  }
  return owed;
}

const gitClassOf = (status) => (/^(approved|verified|implementation)\b/i.test(status) ? "approved" : /^draft\b/i.test(status) ? "draft" : "unknown");

function expandAcIds(cell) {
  const ids = [];
  for (const m of cell.matchAll(/AC-(\d{3})(?:\s*[–-]\s*(\d{3}))?/g)) {
    const from = Number(m[1]);
    const to = m[2] === undefined ? from : Number(m[2]);
    if (to < from || to - from > 99) continue;
    for (let n = from; n <= to; n += 1) ids.push(`AC-${String(n).padStart(3, "0")}`);
  }
  return ids;
}

const PIN_LINE = /^- Notion pin: (.+)$/gm;
const PIN = /^page=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}) section="Approved behavior" norm=(v\d{1,2}) sha256_16=([0-9a-f]{16}) observed=(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z) pinned=(\d{4}-\d{2}-\d{2}) by=([a-z_-]{1,30})$/;

/**
 * The CR register of docs/product/change-requests.md: status class, listed AC ids and the pin of
 * each CR. A pin is machine-readable and human-approved; this code only reads it.
 * @returns {Map<string, { gitClass: "approved" | "draft" | "unknown", acIds: string[], pin: undefined | { malformed: true } | { page: string, norm: string, hash16: string, observed: string } }>}
 */
export function parseCrRegister(text) {
  const crs = new Map();
  for (const line of text.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 6 || !/^CR-\d{3}$/.test(cells[1])) continue;
    crs.set(cells[1], { gitClass: gitClassOf(cells[4]), acIds: expandAcIds(cells[3]), pin: undefined });
  }
  const parts = text.split(/^### (CR-\d{3})\b.*$/m);
  for (let i = 1; i < parts.length; i += 2) {
    const entry = crs.get(parts[i]);
    if (!entry) continue;
    const pins = [...parts[i + 1].matchAll(PIN_LINE)].map((m) => m[1].trim());
    if (pins.length === 0) continue;
    const m = pins.length === 1 ? PIN.exec(pins[0]) : null;
    entry.pin = m ? { page: m[1], norm: m[2], hash16: m[3], observed: m[4] } : { malformed: true };
  }
  return crs;
}

// ---------------------------------------------------------------------------------------------
// Approval and integrity
// ---------------------------------------------------------------------------------------------

/** The leading "Status:" keyword of the first Notion paragraph; nothing else of it is used. */
export function statusKeyword(firstText) {
  if (typeof firstText !== "string") return "missing";
  const m = /^Status:\s*([A-Za-z]+)(.?)/.exec(firstText.normalize("NFC").replace(/\s+/g, " ").trim());
  if (!m) return "missing";
  if (m[2] !== "" && !/[\s.,;:]/.test(m[2])) return "unrecognized"; // a keyword ends at a space or punctuation, not at a suffix such as "-ish"
  const word = m[1].toLowerCase();
  return word === "approved" || word === "draft" ? word : "unrecognized";
}

/** Approval from the Notion keyword and the Git register. UNKNOWN and CONFLICT are never APPROVED. */
export function deriveApproval(keyword, git) {
  if (!git) return { value: "UNKNOWN", reason: "GIT_ROW_MISSING" };
  if (keyword === "missing") return { value: "UNKNOWN", reason: "STATUS_MISSING" };
  if (keyword === "unrecognized") return { value: "UNKNOWN", reason: "STATUS_UNRECOGNIZED" };
  if (git.gitClass === "unknown") return { value: "UNKNOWN", reason: "GIT_STATUS_UNRECOGNIZED" };
  if (keyword === "approved" && git.gitClass === "approved") return { value: "APPROVED" };
  if (keyword === "draft" && git.gitClass === "draft") return { value: "DRAFT" };
  return { value: "CONFLICT", reason: "NOTION_GIT_DISAGREE" };
}

const SECTION_REASON = { missing: "SECTION_MISSING", ambiguous: "SECTION_AMBIGUOUS", incomplete: "SECTION_INCOMPLETE", unsupported: "BLOCK_UNSUPPORTED", malformed: "BLOCK_MALFORMED", empty: "SECTION_EMPTY", changed: "REVISION_CHANGED" };

/**
 * Source integrity of an APPROVED CR: the observed fingerprint against the pin in Git. The pin is
 * trust on first use and describes one observed fingerprint (and the revision timestamp seen with
 * it); nothing here ever rewrites it.
 * @param {{ state: string, hash16?: string, type?: string }} section
 */
export function judgeIntegrity(section, pin, pageId) {
  if (section.state !== "ok") return { value: "SOURCE_UNSUPPORTED", reason: SECTION_REASON[section.state] ?? "SECTION_MISSING", unsupportedType: section.type };
  if (pin === undefined) return { value: "SOURCE_NOT_PINNED", reason: "NOT_PINNED" };
  if ("malformed" in pin) return { value: "SOURCE_NOT_PINNED", reason: "PIN_MALFORMED" };
  if (pin.page !== pageId) return { value: "SOURCE_NOT_PINNED", reason: "PIN_PAGE_MISMATCH" };
  if (pin.norm !== "v1") return { value: "SOURCE_UNSUPPORTED", reason: "NORM_VERSION" };
  return pin.hash16 === section.hash16 ? { value: "SOURCE_MATCH" } : { value: "SOURCE_CHANGED", reason: "HASH_DIFFERS" };
}

// ---------------------------------------------------------------------------------------------
// Acceptance criteria
// ---------------------------------------------------------------------------------------------

/** The Git-recorded status of one AC, with the modes; never a verdict on its own. */
export function recordedAc(id, acMap, baselineIds) {
  if (!baselineIds.has(id)) return { id, git: "ID_NOT_IN_BASELINE", required: "-", reached: "-" };
  const row = acMap.get(id);
  if (!row) return { id, git: "NOT_MAPPED", required: "-", reached: "-" };
  const git = { met: "MET", not_started: "NOT_STARTED", partial: "PARTIAL", unrecognized: "UNRECOGNIZED" }[row.status];
  return { id, git, required: LETTER[row.required], reached: LETTER[row.reached] };
}

/** The per-AC implementation status, only for an APPROVED CR whose source matches its pin. */
export function judgeAc(id, acMap, baselineIds) {
  const rec = recordedAc(id, acMap, baselineIds);
  const base = { id, required: rec.required, reached: rec.reached };
  if (rec.git === "ID_NOT_IN_BASELINE" || rec.git === "NOT_MAPPED" || rec.git === "NOT_STARTED" || rec.git === "PARTIAL") return { ...base, status: rec.git };
  if (rec.git === "UNRECOGNIZED") return { ...base, status: "EVIDENCE_INCONSISTENT", reason: "STATUS_UNRECOGNIZED" };
  const row = acMap.get(id);
  if (row.required === 0) return { ...base, status: "EVIDENCE_INCONSISTENT", reason: "REQUIRED_MODE_UNKNOWN" };
  if (row.unsettled) return { ...base, status: "EVIDENCE_INCONSISTENT", reason: "MODE_CELL_UNSETTLED" };
  return row.reached >= row.required ? { ...base, status: "MET_RECORDED" } : { ...base, status: "EVIDENCE_INCONSISTENT", reason: "MODE_BELOW_REQUIRED" };
}

// ---------------------------------------------------------------------------------------------
// One CR
// ---------------------------------------------------------------------------------------------

/**
 * @param {object} input
 * @param {string} input.id CR id
 * @param {string} input.pageId Notion page id the pin must name
 * @param {object | undefined} input.git the CR register entry
 * @param {object} input.source what the reader observed: { archived, observed, keyword, section?, questions? }
 * @param {Map<string, object>} input.acMap
 * @param {Set<string>} input.baselineIds
 */
export function judgeCr({ id, pageId, git, source, acMap, baselineIds }) {
  const cr = { id, approval: "UNKNOWN", integrity: "NOT_EVALUATED" };
  if (source.archived) {
    return { ...cr, integrity: "SOURCE_ARCHIVED", integrityReason: "ARCHIVED", verdict: "SOURCE_NOT_VERIFIED", verdictReason: "SOURCE_ARCHIVED" };
  }
  const approval = deriveApproval(source.keyword, git);
  cr.approval = approval.value;
  if (approval.reason) cr.approvalReason = approval.reason;
  if (approval.value === "DRAFT") {
    cr.verdict = "NO_APPROVED_REQUIREMENT";
    if (git.pin !== undefined) cr.verdictReason = "PIN_IGNORED_FOR_DRAFT"; // a draft can never be pinned
    cr.questions = source.questions ?? { reason: "SECTION_MISSING" };
    return cr;
  }
  if (approval.value !== "APPROVED") return { ...cr, verdict: "APPROVAL_NOT_VERIFIED", verdictReason: approval.reason };

  const integrity = judgeIntegrity(source.section ?? { state: "missing" }, git.pin, pageId);
  cr.integrity = integrity.value;
  if (integrity.reason) cr.integrityReason = integrity.reason;
  if (integrity.unsupportedType) cr.unsupportedType = integrity.unsupportedType;
  if (source.section?.hash16 && (integrity.value === "SOURCE_NOT_PINNED" || integrity.value === "SOURCE_CHANGED")) {
    cr.hash16 = source.section.hash16; // the observed fingerprint, so a human can review and pin it
    cr.observed = source.observed;
  }
  if (integrity.value !== "SOURCE_MATCH") {
    // The Git-recorded rows are shown, labelled as not verified against the Notion source.
    return { ...cr, verdict: "SOURCE_NOT_VERIFIED", verdictReason: integrity.value, acBasis: "GIT_RECORDED_UNVERIFIED", acs: git.acIds.map((a) => recordedAc(a, acMap, baselineIds)) };
  }
  const noAcs = git.acIds.length === 0 ? { verdictReason: "NO_AC_LISTED" } : {}; // an empty table must not read as a confirmed one
  return { ...cr, ...noAcs, verdict: "AC_STATUS_REPORTED", acBasis: "VERIFIED_AGAINST_SOURCE", acs: git.acIds.map((a) => judgeAc(a, acMap, baselineIds)) };
}

/**
 * The whole result: the execution status of the run, and one verdict per CR. When the run failed
 * no verdict is reported at all, so partial work never looks like a completed verification.
 */
export function buildResult({ mode, execution, failure, requests, identity, control, archivedFields, crs }) {
  const run = { execution, mode, requests };
  if (identity) run.identity = identity;
  if (control) run.control = control;
  if (archivedFields) run.archivedFields = archivedFields;
  if (execution === "FAILED") {
    run.failure = failure;
    return { schema: SCHEMA, run, crs: crs.map((c) => ({ id: c.id, verdict: "VERIFICATION_NOT_COMPLETED" })) };
  }
  return { schema: SCHEMA, run, crs };
}

// ---------------------------------------------------------------------------------------------
// Output: one projection through one allowlist feeds both the summary and the log line
// ---------------------------------------------------------------------------------------------

export const UNSAFE = "UNSAFE_VALUE";
const SHAPES = {
  word: /^[A-Z][A-Z0-9_]{1,40}$/,
  lower: /^[a-z][a-z0-9_-]{1,40}$/,
  cr: /^CR-\d{3}$/,
  ac: /^AC-\d{3}$/,
  mode: /^[-UML]$/,
  hash: /^[0-9a-f]{16}$/,
  ts: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/,
  count: /^\d{1,4}$/,
};
const pick = (value, shape, allowed) => {
  const text = String(value);
  return SHAPES[shape].test(text) && (allowed === undefined || allowed.includes(text)) ? text : UNSAFE;
};

/** Every value that can reach a public log or the job summary passes through here. */
export function project(result) {
  const run = result.run;
  const out = {
    exec: pick(run.execution, "word", ["COMPLETED", "FAILED"]),
    mode: pick(run.mode, "lower", ["fixture", "live"]),
    requests: pick(run.requests, "count"),
    crs: [],
  };
  if (run.failure !== undefined) out.failure = pick(run.failure, "lower");
  if (run.identity !== undefined) out.identity = pick(run.identity, "lower");
  if (run.control !== undefined) out.control = pick(run.control, "word");
  if (run.archivedFields !== undefined) out.archivedFields = pick(run.archivedFields, "lower");
  for (const c of result.crs) {
    const p = { id: pick(c.id, "cr"), verdict: pick(c.verdict, "word", VERDICTS) };
    if (c.approval !== undefined) p.approval = pick(c.approval, "word", APPROVALS);
    if (c.approvalReason !== undefined) p.approvalReason = pick(c.approvalReason, "word");
    if (c.integrity !== undefined) p.integrity = pick(c.integrity, "word", INTEGRITY);
    if (c.integrityReason !== undefined) p.integrityReason = pick(c.integrityReason, "word");
    if (c.unsupportedType !== undefined) p.unsupportedType = pick(c.unsupportedType, "lower");
    if (c.verdictReason !== undefined) p.verdictReason = pick(c.verdictReason, "word");
    if (c.hash16 !== undefined) p.hash16 = pick(c.hash16, "hash");
    if (c.observed !== undefined) p.observed = pick(c.observed, "ts");
    if (c.questions !== undefined) {
      p.questions = "count" in c.questions ? pick(c.questions.count, "count") : QUESTIONS_UNAVAILABLE;
      if ("reason" in c.questions) p.questionsReason = pick(c.questions.reason, "word");
    }
    if (c.acBasis !== undefined) {
      p.acBasis = pick(c.acBasis, "word");
      p.acs = (c.acs ?? []).map((a) => ({
        id: pick(a.id, "ac"),
        status: pick(a.status ?? a.git, "word", c.acBasis === "VERIFIED_AGAINST_SOURCE" ? AC_STATUSES : GIT_STATUSES),
        required: pick(a.required, "mode"),
        reached: pick(a.reached, "mode"),
      }));
    }
    out.crs.push(p);
  }
  return out;
}

const hasUnsafe = (value) => JSON.stringify(value).includes(UNSAFE);

/** The one machine-readable log line: safe alphabet only, no "::", one line. */
export function renderLogLine(result) {
  const p = project(result);
  const head = [`v=1`, `exec=${p.exec}`, `mode=${p.mode}`, `requests=${p.requests}`];
  if (p.failure) head.push(`failure=${p.failure}`);
  if (p.identity) head.push(`identity=${p.identity}`);
  if (p.control) head.push(`control=${p.control}`);
  if (p.archivedFields) head.push(`archived_fields=${p.archivedFields}`);
  const parts = [head.join(" ")];
  for (const c of p.crs) {
    const f = [`cr=${c.id}`];
    for (const [k, v] of [["approval", c.approval], ["approval_reason", c.approvalReason], ["integrity", c.integrity], ["integrity_reason", c.integrityReason], ["unsupported_type", c.unsupportedType], ["verdict", c.verdict], ["verdict_reason", c.verdictReason], ["hash16", c.hash16], ["observed", c.observed], ["questions", c.questions], ["questions_reason", c.questionsReason], ["ac_basis", c.acBasis]]) {
      if (v !== undefined) f.push(`${k}=${v}`);
    }
    if (c.acs) f.push(`acs=${c.acs.map((a) => `${a.id}/${a.status}/${a.required}/${a.reached}`).join(",")}`);
    parts.push(f.join(" "));
  }
  const line = `ai-trace-requirements: ${parts.join(" ; ")}`;
  return /^[A-Za-z0-9_=.,;:/ -]+$/.test(line) && !line.includes("::") && !hasUnsafe(p) ? line : "ai-trace-requirements: unsafe-output";
}

/** The job summary (Markdown), from the same projection as the log line. */
export function renderSummary(result) {
  const p = project(result);
  if (hasUnsafe(p)) return "### AI-TRACE requirements verification\n\nunsafe-output\n";
  const out = ["### AI-TRACE requirements verification (observation mode)", ""];
  if (p.exec === "FAILED") {
    const details = [`mode ${p.mode}`, `requests ${p.requests}`, p.identity && `identity ${p.identity}`, p.control && `control ${p.control}`, p.archivedFields && `archived fields ${p.archivedFields}`].filter(Boolean);
    out.push(`Execution: FAILED (${p.failure}). Verification: not completed. No verdict is reported.`, `Run details: ${details.join(", ")}.`, "");
  } else {
    const extras = [`mode ${p.mode}`, `requests ${p.requests}`, p.identity && `identity ${p.identity}`, p.control && `control ${p.control}`, p.archivedFields && `archived fields ${p.archivedFields}`].filter(Boolean);
    out.push(`Execution: COMPLETED (${extras.join(", ")}). Verification verdicts are reported per requirement below; in observation mode none of them blocks delivery.`, "");
  }
  for (const c of p.crs) {
    out.push(`#### ${c.id}`, "");
    if (c.verdict === "VERIFICATION_NOT_COMPLETED") {
      out.push(`- Verification verdict: ${c.verdict}`, "");
      continue;
    }
    out.push(`- Approval: ${c.approval}${c.approvalReason ? ` (${c.approvalReason})` : ""}`);
    out.push(`- Source integrity: ${c.integrity}${c.integrityReason ? ` (${c.integrityReason})` : ""}${c.unsupportedType ? ` [block type ${c.unsupportedType}]` : ""}`);
    if (c.hash16) out.push(`- Observed fingerprint (16 hex): ${c.hash16}; observed revision time ${c.observed}. A human reviews the Notion text before it is pinned in Git; nothing here updates a pin.`);
    if (c.questions !== undefined) out.push(`- Open questions: ${c.questions}${c.questionsReason ? ` (${c.questionsReason})` : ""}`);
    out.push(`- Verification verdict: ${c.verdict}${c.verdictReason ? ` (${c.verdictReason})` : ""}`);
    if (c.acs) {
      out.push("", c.acBasis === "GIT_RECORDED_UNVERIFIED" ? "Git-recorded acceptance criteria (not verified against the Notion source):" : "Acceptance criteria (the Notion source matches its pin; MET_RECORDED means recorded in Git, not re-run):", "", "| AC | Status | Required mode | Reached mode |", "| --- | --- | --- | --- |");
      for (const a of c.acs) out.push(`| ${a.id} | ${a.status} | ${a.required} | ${a.reached} |`);
    }
    out.push("");
  }
  return out.join("\n");
}

const AC_BASIS_PHRASE = { GIT_RECORDED_UNVERIFIED: "not verified against the Notion source", VERIFIED_AGAINST_SOURCE: "the Notion source matches its pin" };

/** Every fact of the projection must appear in both outputs; returns the facts that do not. */
export function checkConsistency(result, summary, logLine) {
  const p = project(result);
  const missing = [];
  const need = (where, text, value, label) => {
    if (value !== undefined && !text.includes(String(value))) missing.push(`${where}:${label}`);
  };
  for (const [label, value] of [["exec", p.exec], ["mode", p.mode], ["requests", p.requests], ["failure", p.failure], ["identity", p.identity], ["control", p.control], ["archived_fields", p.archivedFields]]) {
    need("log", logLine, value === undefined ? undefined : `${label}=${value}`, label);
    need("summary", summary, value, label);
  }
  for (const c of p.crs) {
    const segment = logLine.split(" ; ").find((s) => s.startsWith(`cr=${c.id} `)) ?? "";
    const block = summary.split("#### ").find((s) => s.startsWith(c.id)) ?? "";
    for (const [label, key, value] of [["verdict", "verdict", c.verdict], ["approval", "approval", c.approval], ["approval_reason", "approval_reason", c.approvalReason], ["integrity", "integrity", c.integrity], ["integrity_reason", "integrity_reason", c.integrityReason], ["unsupported_type", "unsupported_type", c.unsupportedType], ["verdict_reason", "verdict_reason", c.verdictReason], ["hash16", "hash16", c.hash16], ["observed", "observed", c.observed], ["questions", "questions", c.questions], ["questions_reason", "questions_reason", c.questionsReason], ["ac_basis", "ac_basis", c.acBasis]]) {
      need("log", segment, value === undefined ? undefined : `${key}=${value}`, `${c.id}.${label}`);
      const inSummary = value === undefined ? undefined : key === "ac_basis" ? AC_BASIS_PHRASE[value] : key.endsWith("_reason") ? `(${value})` : key === "unsupported_type" ? `[block type ${value}]` : value; // exact phrases: a reason must not be satisfied by a substring of another word
      need("summary", block, inSummary, `${c.id}.${label}`);
    }
    for (const a of c.acs ?? []) {
      need("log", segment, `${a.id}/${a.status}/${a.required}/${a.reached}`, `${c.id}.${a.id}`);
      need("summary", block, `| ${a.id} | ${a.status} | ${a.required} | ${a.reached} |`, `${c.id}.${a.id}`);
    }
  }
  return missing;
}
