/**
 * AI-TRACE-01 report slice: the pure core of the automatic Verification Report.
 *
 * No network, no file system, no environment, no model. It turns the result of the existing
 * deterministic verifier (ai-trace-verify.mjs) plus facts about one pull request into one report
 * object and into Notion blocks. Everything that came from a pull request (its description, the
 * AC map, the evidence file, file names) is untrusted text: it is parsed with fixed patterns,
 * cut to a length and written only as plain text, never as markup, a link or a command.
 *
 * Vocabulary (no PASS, as in the verifier):
 *  - Delivery Status      IN_REVIEW | MERGED
 *  - Verification Status  NOT_VERIFIED | STALE | PARTIAL | RECORDED_MET
 *    RECORDED_MET means the delivery process recorded evidence at the required mode; AI-TRACE
 *    never re-runs product tests, so nothing here is "independently confirmed".
 *  - A merge never raises the Verification Status (see mergeCannotPromote).
 *  - Evidence is CURRENT only when the evidence file names the revision the checks ran against and
 *    nothing but the slice's own records changed since (see judgeFreshness).
 *
 * The report key is the CR id; the head SHA is a changing attribute (see parseMarker, shouldWrite).
 */
import { createHash } from "node:crypto";

export const REPORT_SCHEMA = "ai-trace-report/v1";
export const REPO = "sgdiachenko/gm-healthcare-hrm";
export const REPO_URL = `https://github.com/${REPO}`;
/** MVP: one CR may be written. CR-007 stays read-only. Page ids are constants, never read from a PR. */
export const WRITABLE_CRS = { "CR-006": "431f4f9a-c80e-8100-bcaa-f32bb5318907" };

export const DELIVERY = ["IN_REVIEW", "MERGED"];
export const VERIFICATION = ["NOT_VERIFIED", "STALE", "PARTIAL", "RECORDED_MET"];
const RANK = { NOT_VERIFIED: 0, STALE: 1, PARTIAL: 2, RECORDED_MET: 3 };

const SHA = /^[0-9a-f]{40}$/;
const EVIDENCE_PATH = /^docs\/plans\/[a-z0-9][a-z0-9-]{0,80}\.evidence\.md$/;
export const AC_MAP_PATH = "docs/plans/ac-map.md";
export const isEvidencePath = (path) => typeof path === "string" && EVIDENCE_PATH.test(path);

// ---------------------------------------------------------------------------------------------
// Parsing untrusted pull request text
// ---------------------------------------------------------------------------------------------

/** Plain text from untrusted input: links reduced to their label, control characters and markup characters removed, cut to `max`. */
export function clean(value, max = 300) {
  const text = String(value ?? "")
    .normalize("NFC")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069`<>]/g, " ")
    .replace(/https?:\/\/\S+/gi, "(link removed)")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

/** The CR named by the one line `Verification-CR: CR-006` of a pull request description. */
export function parseVerificationCr(body) {
  const ids = [...String(body ?? "").matchAll(/^Verification-CR:[ \t]*(CR-\d{3})[ \t]*\r?$/gm)].map((m) => m[1]);
  if (ids.length === 0) return { state: "none" };
  if (new Set(ids).size > 1) return { state: "ambiguous" };
  return Object.hasOwn(WRITABLE_CRS, ids[0]) ? { state: "ok", id: ids[0] } : { state: "not-enabled", id: ids[0] };
}

/** The one `Evidence revision: <40 hex>` line of an evidence file. */
export function parseEvidenceRevision(text) {
  const found = [...String(text ?? "").matchAll(/^Evidence revision:[ \t]*([0-9a-f]{40})[ \t]*\r?$/gm)].map((m) => m[1]);
  return found.length === 1 ? found[0] : undefined;
}

/** The evidence file of a pull request: exactly one added or changed file of the allowed shape. */
export function pickEvidenceFile(prFiles) {
  const hits = prFiles.filter((f) => f.status !== "removed" && isEvidencePath(f.filename));
  return hits.length === 1 ? { state: "ok", path: hits[0].filename } : { state: hits.length === 0 ? "missing" : "ambiguous" };
}

// ---------------------------------------------------------------------------------------------
// Freshness: is the recorded evidence confirmed for this revision?
// ---------------------------------------------------------------------------------------------

const printable = (p) => (/^[A-Za-z0-9._/-]{1,200}$/.test(p) ? p : "(unprintable path)");

/** Files whose change after the evidence revision does not change what the evidence is about: the slice's own records (evidence, verification and the archive of agent replies, none of them read as input of a verdict) and the AC map. Everything else (code, contract, specs, requirements, plans) makes the evidence stale. */
export function neutralPaths(evidencePath) {
  return new Set([evidencePath, evidencePath.replace(/\.evidence\.md$/, ".verification.md"), evidencePath.replace(/\.evidence\.md$/, ".reports.md"), AC_MAP_PATH]);
}

/**
 * @param {{ evidencePath: string, evidenceText: string, headSha: string, changedSinceRevision?: {filename: string, previous_filename?: string}[] | undefined, integrationDiffers?: string[] }} input
 * `changedSinceRevision` is the file list of the comparison revision...head, or undefined when the comparison failed.
 */
/** Changes on the base branch since the pull request branched that could affect the checked scenarios: everything except retros and insight logs. */
export function relevantDrift(files) {
  return files.filter((p) => !/^docs\/retros\//.test(p) && !/(^|\/)INSIGHTS\.md$/.test(p));
}

export function judgeFreshness({ evidencePath, evidenceText, headSha, changedSinceRevision, integrationDiffers = [], baseDrift }) {
  const revision = parseEvidenceRevision(evidenceText);
  if (revision === undefined) return { value: "NOT_RECORDED", reasons: ["EVIDENCE_REVISION_NOT_RECORDED"] };
  const reasons = [];
  if (revision !== headSha) {
    if (changedSinceRevision === undefined) reasons.push("REVISION_NOT_COMPARABLE");
    else {
      const neutral = neutralPaths(evidencePath);
      const outside = [...new Set(changedSinceRevision.flatMap((f) => [f.filename, f.previous_filename]).filter((p) => typeof p === "string" && !neutral.has(p)))];
      if (outside.length > 0) reasons.push(`CHANGED_AFTER_EVIDENCE: ${outside.slice(0, 5).map(printable).join(", ")}${outside.length > 5 ? ` and ${outside.length - 5} more` : ""}`);
    }
  }
  if (integrationDiffers.length > 0) reasons.push(`INTEGRATED_DIFFERS: ${integrationDiffers.slice(0, 5).map(printable).join(", ")}${integrationDiffers.length > 5 ? ` and ${integrationDiffers.length - 5} more` : ""}`);
  // After a merge: the base branch moved since the branch was cut. Compatibility with those changes is not confirmed by evidence recorded before them.
  if (baseDrift?.unknown) reasons.push("BASE_DRIFT_UNKNOWN");
  else if (baseDrift && baseDrift.files.length > 0) reasons.push(`BASE_CHANGED_UNCONFIRMED: ${baseDrift.files.slice(0, 5).map(printable).join(", ")}${baseDrift.files.length > 5 ? ` and ${baseDrift.files.length - 5} more` : ""}`);
  return reasons.length === 0 ? { value: "CURRENT", revision, reasons } : { value: "STALE", revision, reasons };
}

/** After a merge: every file the pull request changed must have the same blob in the merge commit. `tree` is a path -> blob sha map of the merge commit. */
export function integrationDiffers(prFiles, tree) {
  return prFiles.filter((f) => (f.status === "removed" ? tree.has(f.filename) : tree.get(f.filename) !== f.sha)).map((f) => f.filename);
}

// ---------------------------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------------------------

/** A merge adds no evidence: for the same head, the status cannot rise above what was already published. */
export function mergeCannotPromote({ computed, state, headSha, previous }) {
  if (state !== "MERGED" || !previous || previous.sha !== headSha || !(previous.status in RANK)) return computed;
  return RANK[previous.status] < RANK[computed] ? previous.status : computed;
}

/** The status of the report that is already published for the same head caps this one after a merge. */
export function applyPrevious(report, previous) {
  const verification = mergeCannotPromote({ computed: report.verification, state: report.pr.state, headSha: report.pr.headSha, previous });
  return verification === report.verification ? report : { ...report, verification, outstanding: [...report.outstanding, `Verification Status kept at ${verification}: a merge adds no evidence.`] };
}

export function deriveVerification({ execution, verdict, freshness, acs }) {
  if (execution !== "COMPLETED" || verdict !== "AC_STATUS_REPORTED" || !acs || acs.length === 0) return "NOT_VERIFIED";
  if (freshness.value !== "CURRENT") return "STALE";
  return acs.every((a) => a.status === "MET_RECORDED") ? "RECORDED_MET" : "PARTIAL";
}

/**
 * The report object. Inputs are already-validated facts; free text is cleaned here.
 * @param {object} i
 */
export function buildReport(i) {
  const cr = i.cr; // one entry of the verifier result: { id, approval, integrity, verdict, verdictReason?, acs? }
  const owed = i.owed ?? new Map();
  const acs = (cr.acs ?? []).map((a) => ({
    id: a.id,
    status: a.status,
    required: a.required,
    reached: a.reached,
    note: a.status === "MET_RECORDED" ? "" : clean(a.reason ? `${a.reason}. ${owed.get(a.id) ?? ""}` : owed.get(a.id) ?? "", 400),
  }));
  const computed = deriveVerification({ execution: i.execution, verdict: cr.verdict, freshness: i.freshness, acs });
  const verification = mergeCannotPromote({ computed, state: i.pr.state, headSha: i.pr.headSha, previous: i.previous });
  const counts = { total: acs.length, metRecorded: acs.filter((a) => a.status === "MET_RECORDED").length, partial: acs.filter((a) => a.status === "PARTIAL").length };
  const outstanding = [];
  if (i.evidenceState && i.evidenceState !== "ok") outstanding.push(`Evidence file: ${i.evidenceState === "missing" ? "the pull request has no evidence file (docs/plans/<slug>.evidence.md)" : "the pull request has more than one evidence file"}.`);
  if (verification === "STALE") outstanding.push(i.freshness.value === "NOT_RECORDED" ? "Record the revision the checks ran against in the evidence file (line `Evidence revision: <sha>`)." : `Confirm the evidence for revision ${i.pr.headSha.slice(0, 12)}: re-run the affected checks, update the evidence file and record its revision.`);
  if (verification === "STALE" && i.pr.state === "MERGED" && i.freshness.reasons.some((x) => x.startsWith("BASE_"))) outstanding.push("Confirm that the checked scenarios still hold on the integrated base: re-run the affected checks on main and record the result.");
  if (cr.verdict !== "AC_STATUS_REPORTED") outstanding.push(`Verification did not complete: ${cr.verdict}${cr.verdictReason ? ` (${cr.verdictReason})` : ""}.`);
  for (const a of acs) if (a.status !== "MET_RECORDED") outstanding.push(`${a.id} (${a.status}): ${a.note || "no owed check is recorded in the AC map"}`);
  return {
    schema: REPORT_SCHEMA,
    key: cr.id,
    pr: { number: i.pr.number, state: i.pr.state, headSha: i.pr.headSha, mergeSha: i.pr.mergeSha, mergedAt: i.pr.mergedAt },
    generatedAt: i.generatedAt,
    runUrl: i.runUrl,
    evidencePath: i.evidencePath,
    baseline: i.baseline,
    execution: i.execution,
    approval: cr.approval,
    integrity: cr.integrity,
    verdict: cr.verdict,
    verdictReason: cr.verdictReason,
    delivery: i.pr.state,
    freshness: { value: i.freshness.value, revision: i.freshness.revision, reasons: i.freshness.reasons.map((r) => clean(r, 300)) },
    verification,
    counts,
    acs,
    outstanding: outstanding.map((o) => clean(o, 500)),
  };
}

// ---------------------------------------------------------------------------------------------
// Notion blocks
// ---------------------------------------------------------------------------------------------

const rt = (content, { bold, color, link, code } = {}) => ({
  type: "text",
  text: { content: String(content).slice(0, 1900), ...(link ? { link: { url: link } } : {}) },
  annotations: { ...(bold ? { bold: true } : {}), ...(code ? { code: true } : {}), ...(color ? { color } : {}) },
});
const para = (parts, color) => ({ object: "block", type: "paragraph", paragraph: { rich_text: parts, ...(color ? { color } : {}) } });
const h3 = (text) => ({ object: "block", type: "heading_3", heading_3: { rich_text: [rt(text)] } });
const bullet = (parts) => ({ object: "block", type: "bulleted_list_item", bulleted_list_item: { rich_text: parts } });
const table = (rows, widths) => ({
  object: "block",
  type: "table",
  table: { table_width: widths, has_column_header: true, has_row_header: false, children: rows.map((cells) => ({ object: "block", type: "table_row", table_row: { cells: cells.map((c) => (Array.isArray(c) ? c : [rt(c)])) } })) },
});
const STATUS_COLOR = { MET_RECORDED: "green", PARTIAL: "orange", RECORDED_MET: "green", STALE: "red", NOT_VERIFIED: "red", MERGED: "green", CURRENT: "green" };
const statusRt = (value) => rt(value, { color: STATUS_COLOR[value] ?? "default" });

/** Two slots on the CR page: the delivered (merged) report and, separately, the report of one open pull request. They are never mixed. */
export const HEADING = "Verification Report";
export const HEADING_PENDING = "Verification Report — pending change";
export const headingFor = (state) => (state === "MERGED" ? HEADING : HEADING_PENDING);

export function headline(r) {
  const { total, metRecorded, partial } = r.counts;
  if (r.verification === "RECORDED_MET") return `All ${total} acceptance criteria met (recorded) — not independently confirmed`;
  if (r.verification === "PARTIAL") return `Partially verified — ${metRecorded} of ${total} acceptance criteria met (recorded); ${partial} partial${total - metRecorded - partial > 0 ? `; ${total - metRecorded - partial} other` : ""}`;
  if (r.verification === "STALE") return `Evidence not confirmed for revision ${r.pr.headSha.slice(0, 12)} — the results below are what was recorded, not current`;
  return `Not verified — ${r.verdict}${r.verdictReason ? ` (${r.verdictReason})` : ""}`;
}

/** The managed block: a toggle heading whose first child is the machine-readable marker. Returns { block, digest }. */
export function renderBlock(r) {
  const prUrl = `${REPO_URL}/pull/${r.pr.number}`;
  const body = [];
  if (r.pr.state !== "MERGED") body.push(para([rt(`Pending change: pull request #${r.pr.number}, not merged. The delivered state of this change request, shown separately on this page, is not changed by it.`, { bold: true })]));
  body.push({ object: "block", type: "callout", callout: { rich_text: [rt(headline(r), { bold: true })], icon: { type: "emoji", emoji: "📋" }, color: r.verification === "RECORDED_MET" || r.verification === "PARTIAL" ? "yellow_background" : "red_background" } });
  body.push(para([rt("Automatic report from existing engineering evidence (no model call). It does not change business approval or requirements.", { color: "gray" })]));
  body.push(
    table(
      [
        ["Item", "Result"],
        ["Business approval", [statusRt(r.approval)]],
        ["Source integrity", [statusRt(r.integrity)]],
        ["Delivery Status", [statusRt(r.delivery)]],
        ["Verification Status", [statusRt(r.verification)]],
        ["Evidence revision claimed in the evidence file", [statusRt(r.freshness.value), rt(r.freshness.revision ? ` — claimed ${r.freshness.revision.slice(0, 12)}, head ${r.pr.headSha.slice(0, 12)}` : ` — head ${r.pr.headSha.slice(0, 12)}`)]],
        ["Recorded evidence", `${r.counts.metRecorded} MET_RECORDED / ${r.counts.partial} PARTIAL of ${r.counts.total}`],
        ["Independently confirmed", "None. AI-TRACE does not re-run product tests."],
        ["Verification baseline", r.baseline ?? "unknown"],
        ["Report execution", `${r.execution} (observation mode)`],
      ],
      2,
    ),
  );
  if (r.freshness.reasons.length > 0) body.push(...r.freshness.reasons.map((x) => bullet([rt(`Freshness: ${x}`)])));
  if (r.acs.length > 0) {
    body.push(h3("Acceptance criteria and evidence"));
    body.push(table([["AC", "Recorded result", "Remaining work"], ...r.acs.map((a) => [a.id, [statusRt(a.status)], a.note || "—"])], 3));
  }
  body.push(h3("Outstanding actions"));
  body.push(...(r.outstanding.length > 0 ? r.outstanding.map((o) => bullet([rt(o)])) : [bullet([rt("None recorded.")])]));
  body.push(h3("Evidence and limitations"));
  // An open pull request carries a provisional merge commit from GitHub: only a real merge links to the merge commit.
  const sha = r.pr.state === "MERGED" ? r.pr.mergeSha : r.pr.headSha;
  body.push(bullet([rt("Pull request #" + r.pr.number, { link: prUrl })]));
  if (r.evidencePath) body.push(bullet([rt("Engineering evidence", { link: `${REPO_URL}/blob/${sha}/${r.evidencePath}` })]));
  body.push(bullet([rt("Acceptance criteria map", { link: `${REPO_URL}/blob/${sha}/${AC_MAP_PATH}` })]));
  const runLink = r.runUrl ? bullet([rt("AI-TRACE report run (last change of this report)", { link: r.runUrl })]) : undefined;
  body.push(para([rt("MET_RECORDED means the delivery process recorded evidence at the required mode. SOURCE_MATCH confirms the pinned normalized Notion statement, not semantic equivalence to every Git acceptance criterion. The evidence revision is what the evidence file states; AI-TRACE does not prove it. A merge does not raise the Verification Status.", { color: "gray" })]));

  // The digest covers what the evidence says, not the run that wrote it: a new run with unchanged evidence is not a change.
  const digest = createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 16);
  if (runLink) body.splice(body.length - 1, 0, runLink); // before the closing note
  const marker = formatMarker({ key: r.key, pr: r.pr.number, sha: r.pr.headSha, state: r.pr.state, merged: r.pr.mergedAt, status: r.verification, gen: r.generatedAt, digest });
  const block = { object: "block", type: "heading_2", heading_2: { rich_text: [rt(headingFor(r.pr.state))], is_toggleable: true, children: [para([rt(marker, { color: "gray" })]), ...body] } };
  return { block, digest, marker };
}

// ---------------------------------------------------------------------------------------------
// Marker: the stable key and the guard against stale events
// ---------------------------------------------------------------------------------------------

const MARKER = /^ai-trace-report\/v1 key=(CR-\d{3}) pr=(\d{1,6}) sha=([0-9a-f]{40}) state=(IN_REVIEW|MERGED) merged=(none|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z) status=(NOT_VERIFIED|STALE|PARTIAL|RECORDED_MET) gen=(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z) digest=([0-9a-f]{16})$/;

export function formatMarker({ key, pr, sha, state, merged, status, gen, digest }) {
  if ((state === "MERGED") !== (merged !== undefined)) throw new Error("marker-invalid"); // a merge time exactly for a merged report
  const text = `ai-trace-report/v1 key=${key} pr=${pr} sha=${sha} state=${state} merged=${merged ?? "none"} status=${status} gen=${gen} digest=${digest}`;
  if (!MARKER.test(text)) throw new Error("marker-invalid");
  return text;
}

export function parseMarker(text) {
  const m = MARKER.exec(String(text ?? "").trim());
  return m ? { key: m[1], pr: Number(m[2]), sha: m[3], state: m[4], merged: m[5] === "none" ? undefined : m[5], status: m[6], gen: m[7], digest: m[8] } : undefined;
}

/**
 * Should this run replace the report of ITS OWN slot (delivered or pending) that is on the page? Same key (CR id) always; a stale or
 * repeated event never overwrites a newer result and an identical result is not written again.
 * @returns {{ write: boolean, reason: string }}
 */
export function shouldWrite(existing, ours) {
  if (!existing) return { write: true, reason: "no-report" };
  if (existing.pr === ours.pr) {
    if (existing.state === "MERGED" && ours.state !== "MERGED") return { write: false, reason: "older-event" };
    if (existing.gen > ours.gen) return { write: false, reason: "older-event" };
    if (existing.sha === ours.sha && existing.state === ours.state && existing.digest === ours.digest) return { write: false, reason: "unchanged" };
    return { write: true, reason: "update" };
  }
  if (existing.state === "MERGED" && ours.state === "MERGED") return ours.merged > existing.merged ? { write: true, reason: "newer-merge" } : { write: false, reason: "older-merge" }; // delivered slot: the actual merge order decides, never the time a run happened to generate its report
  return ours.pr > existing.pr ? { write: true, reason: "newer-pull-request" } : { write: false, reason: "older-pull-request" };
}

// ---------------------------------------------------------------------------------------------
// The report crosses a job boundary: validate it again before it is rendered or written
// ---------------------------------------------------------------------------------------------

const AC_STATUS = ["NOT_STARTED", "PARTIAL", "MET_RECORDED", "NOT_MAPPED", "ID_NOT_IN_BASELINE", "EVIDENCE_INCONSISTENT"];
const WORD = /^[A-Z][A-Z0-9_]{1,40}$/;
const TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Returns a rebuilt report from validated fields only, or undefined. Free text is cleaned again. */
export function validateReport(raw) {
  try {
    if (!isObj(raw) || raw.schema !== REPORT_SCHEMA || !Object.hasOwn(WRITABLE_CRS, raw.key) || !isObj(raw.pr) || !isObj(raw.freshness) || !isObj(raw.counts)) return undefined;
    const pr = raw.pr;
    if (!Number.isInteger(pr.number) || pr.number < 1 || pr.number > 999_999 || !SHA.test(pr.headSha) || !DELIVERY.includes(pr.state) || (pr.mergeSha !== undefined && !SHA.test(pr.mergeSha))) return undefined;
    if ((pr.state === "MERGED") !== (pr.mergedAt !== undefined) || (pr.mergedAt !== undefined && !TS.test(pr.mergedAt))) return undefined;
    if (!TS.test(raw.generatedAt) || !VERIFICATION.includes(raw.verification) || raw.delivery !== pr.state || !["COMPLETED", "FAILED"].includes(raw.execution)) return undefined;
    if (!["APPROVED", "DRAFT", "UNKNOWN", "CONFLICT"].includes(raw.approval) || !WORD.test(raw.integrity) || !WORD.test(raw.verdict) || (raw.verdictReason !== undefined && !WORD.test(raw.verdictReason))) return undefined;
    if (!["CURRENT", "STALE", "NOT_RECORDED"].includes(raw.freshness.value) || (raw.freshness.revision !== undefined && !SHA.test(raw.freshness.revision)) || !Array.isArray(raw.freshness.reasons) || raw.freshness.reasons.length > 5) return undefined;
    if (raw.evidencePath !== undefined && !isEvidencePath(raw.evidencePath)) return undefined;
    if (raw.runUrl !== undefined && !new RegExp(`^${REPO_URL.replace(/[.]/g, "\\.")}/actions/runs/\\d{1,15}$`).test(raw.runUrl)) return undefined;
    if (raw.baseline !== undefined && !/^v\d+(?:\.\d+)*$/.test(raw.baseline)) return undefined;
    if (!Array.isArray(raw.acs) || raw.acs.length > 60 || !Array.isArray(raw.outstanding) || raw.outstanding.length > 80) return undefined;
    const acs = raw.acs.map((a) => {
      if (!isObj(a) || !/^AC-\d{3}$/.test(a.id) || !AC_STATUS.includes(a.status) || !/^[-UML]$/.test(a.required) || !/^[-UML]$/.test(a.reached)) throw new Error("ac");
      return { id: a.id, status: a.status, required: a.required, reached: a.reached, note: clean(a.note, 400) };
    });
    const counts = { total: acs.length, metRecorded: acs.filter((a) => a.status === "MET_RECORDED").length, partial: acs.filter((a) => a.status === "PARTIAL").length };
    return {
      schema: REPORT_SCHEMA,
      key: raw.key,
      pr: { number: pr.number, state: pr.state, headSha: pr.headSha, mergeSha: pr.mergeSha, mergedAt: pr.mergedAt },
      generatedAt: raw.generatedAt,
      runUrl: raw.runUrl,
      evidencePath: raw.evidencePath,
      baseline: raw.baseline,
      execution: raw.execution,
      approval: raw.approval,
      integrity: raw.integrity,
      verdict: raw.verdict,
      verdictReason: raw.verdictReason,
      delivery: pr.state,
      freshness: { value: raw.freshness.value, revision: raw.freshness.revision, reasons: raw.freshness.reasons.map((r) => clean(r, 300)) },
      verification: raw.verification,
      counts,
      acs,
      outstanding: raw.outstanding.map((o) => clean(o, 500)),
    };
  } catch {
    return undefined;
  }
}
