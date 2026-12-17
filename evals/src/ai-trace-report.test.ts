/**
 * Gate for AI-TRACE-01 (report slice): the automatic Verification Report. Synthetic fixtures only:
 * no network, no credential, no model. A fake GitHub, a fake Notion (stateful, for the writer) and
 * the workflow files as text.
 */

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { describe, expect, test } from "vitest";
import { REPO_ROOT } from "./artifacts/paths.js";

/* eslint-disable @typescript-eslint/no-explicit-any */
const load = (name: string) => import(pathToFileURL(join(REPO_ROOT, "evals/scripts", name)).href) as Promise<any>;
const readSrc = (p: string) => readFileSync(join(REPO_ROOT, p), "utf8");
const codeOf = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const rep: any = await load("ai-trace-report.mjs");
const gh: any = await load("ai-trace-github.mjs");
const wr: any = await load("ai-trace-notion-write.mjs");
const probe: any = await load("ai-trace-notion-read.mjs");
const norm: any = await load("ai-trace-normalize.mjs");

const CR6 = probe.PAGES.find((p: any) => p.label === "cr-006").id as string;
const CR7 = probe.PAGES.find((p: any) => p.label === "cr-007").id as string;
const H = "a".repeat(40);
const R = "b".repeat(40); // an evidence revision
const M = "c".repeat(40); // a merge commit
const P = "d".repeat(40); // the base branch tip before the merge
const EVIDENCE = "docs/plans/2026-12-20-demo-slice.evidence.md";
const GH_TOKEN = "ghs_0123456789abcdefghijklmnopqrstuvwxyz";
const NOTION_TOKEN = "ntn_0123456789abcdefghijklmnopqrstuvwxyz";
const CANARY = "canary-leak-report-31";

// ---------------------------------------------------------------------------------------------
// Pure rules
// ---------------------------------------------------------------------------------------------

describe("pull request text is parsed with fixed patterns only", () => {
  test("Verification-CR: one exact line, allowlisted", () => {
    expect(rep.parseVerificationCr("Intro\nVerification-CR: CR-006\n")).toEqual({ state: "ok", id: "CR-006" });
    expect(rep.parseVerificationCr("Verification-CR: CR-006\r\n")).toEqual({ state: "ok", id: "CR-006" });
    expect(rep.parseVerificationCr("no marker")).toEqual({ state: "none" });
    expect(rep.parseVerificationCr("Verification-CR: CR-007")).toEqual({ state: "not-enabled", id: "CR-007" });
    expect(rep.parseVerificationCr("Verification-CR: CR-006\nVerification-CR: CR-007")).toEqual({ state: "ambiguous" });
    for (const bad of ["see Verification-CR: CR-006", "Verification-CR: CR-006 and CR-007", "Verification-CR: CR-0066", "> Verification-CR: CR-006", "Verification-CR: ../CR-006"]) {
      expect(rep.parseVerificationCr(bad).state, bad).toBe("none");
    }
  });
  test("only CR-006 can be written; the page id is a constant", () => {
    expect(Object.keys(rep.WRITABLE_CRS)).toEqual(["CR-006"]);
    expect(rep.WRITABLE_CRS["CR-006"]).toBe(CR6);
    expect(Object.values(rep.WRITABLE_CRS)).not.toContain(CR7);
  });
  test("the evidence file is exactly one file of the allowed shape; the revision is one exact line", () => {
    const f = (filename: string, status = "added") => ({ filename, status });
    expect(rep.pickEvidenceFile([f("a.ts"), f(EVIDENCE)])).toEqual({ state: "ok", path: EVIDENCE });
    expect(rep.pickEvidenceFile([f("a.ts")]).state).toBe("missing");
    expect(rep.pickEvidenceFile([f(EVIDENCE, "removed")]).state).toBe("missing");
    expect(rep.pickEvidenceFile([f(EVIDENCE), f("docs/plans/other.evidence.md")]).state).toBe("ambiguous");
    for (const evil of ["../../etc/passwd.evidence.md", "docs/plans/../x.evidence.md", "docs/plans/A.evidence.md", "docs/plans/x.evidence.md.exe", "docs/plans/sub/x.evidence.md"]) expect(rep.pickEvidenceFile([f(evil)]).state, evil).toBe("missing");
    expect(rep.parseEvidenceRevision(`x\nEvidence revision: ${R}\n`)).toBe(R);
    expect(rep.parseEvidenceRevision(`Evidence revision: ${R}\nEvidence revision: ${H}`)).toBeUndefined();
    expect(rep.parseEvidenceRevision(`Evidence revision: ${R.slice(0, 39)}`)).toBeUndefined();
    expect(rep.parseEvidenceRevision(`see Evidence revision: ${R}`)).toBeUndefined();
  });
  test("clean() reduces untrusted text to plain, bounded text", () => {
    expect(rep.clean("[VoiceOver walkthrough](https://evil.test/x) owed `rm -rf` <b>x</b>")).toBe("VoiceOver walkthrough owed rm -rf b x /b");
    expect(rep.clean("a\u202eb\u0000c\n\td")).toBe("a b c d");
    expect(rep.clean("x".repeat(500), 50).length).toBe(50);
  });
});

describe("freshness: evidence is current only for the revision it names", () => {
  const base = { evidencePath: EVIDENCE, headSha: H };
  const text = (rev: string) => `# Evidence\nEvidence revision: ${rev}\n`;
  const files = (...names: string[]) => names.map((filename) => ({ filename }));
  test("the head is the evidence revision", () => {
    expect(rep.judgeFreshness({ ...base, evidenceText: text(H) })).toMatchObject({ value: "CURRENT", revision: H });
  });
  test("recording the revision creates the next revision: a commit that changes only the slice's records keeps it current", () => {
    const sibling = EVIDENCE.replace(".evidence.md", ".verification.md");
    expect(rep.judgeFreshness({ ...base, evidenceText: text(R), changedSinceRevision: files(EVIDENCE) }).value).toBe("CURRENT");
    expect(rep.judgeFreshness({ ...base, evidenceText: text(R), changedSinceRevision: files(EVIDENCE, sibling, "docs/plans/ac-map.md") }).value).toBe("CURRENT");
  });
  test("the slice's own reports.md archive is neutral; another slice's reports.md, the plan and the spec are not", () => {
    const own = EVIDENCE.replace(".evidence.md", ".reports.md");
    expect(rep.judgeFreshness({ ...base, evidenceText: text(R), changedSinceRevision: files(EVIDENCE, own) }).value).toBe("CURRENT");
    for (const path of ["docs/plans/other-slice.reports.md", EVIDENCE.replace(".evidence.md", ".md"), "specs/2026-12-14-assignment-removal.md", "services/core-api/src/main/A.java"]) {
      const out = rep.judgeFreshness({ ...base, evidenceText: text(R), changedSinceRevision: files(EVIDENCE, own, path) });
      expect(out.value, path).toBe("STALE");
      expect(out.reasons[0]).toContain(path);
    }
  });
  test("anything else after the revision makes it stale, including docs: requirements, specs, plans, the contract, code, workflows", () => {
    for (const path of ["docs/product/v0.2.4/feature-spec.md", "specs/2026-12-14-assignment-removal.md", "docs/plans/2026-12-20-demo-slice.md", "docs/plans/other.evidence.md", "contracts/openapi.yaml", "services/core-api/src/main/A.java", ".github/workflows/x.yml"]) {
      const out = rep.judgeFreshness({ ...base, evidenceText: text(R), changedSinceRevision: files(EVIDENCE, path) });
      expect(out.value, path).toBe("STALE");
      expect(out.reasons[0]).toContain(path);
    }
    expect(rep.judgeFreshness({ ...base, evidenceText: text(R), changedSinceRevision: [{ filename: EVIDENCE, previous_filename: "contracts/openapi.yaml" }] }).value).toBe("STALE"); // a rename out of a protected path
  });
  test("a missing revision, a revision that cannot be compared and a differing merged tree are never current", () => {
    expect(rep.judgeFreshness({ ...base, evidenceText: "# none" })).toMatchObject({ value: "NOT_RECORDED" });
    expect(rep.judgeFreshness({ ...base, evidenceText: text(R), changedSinceRevision: undefined })).toMatchObject({ value: "STALE", reasons: ["REVISION_NOT_COMPARABLE"] });
    expect(rep.judgeFreshness({ ...base, evidenceText: text(H), integrationDiffers: ["a.ts"] }).value).toBe("STALE");
  });
  test("integration check: every file of the pull request must be the same blob in the merge commit", () => {
    const pr = [{ filename: "a.ts", status: "modified", sha: "1" }, { filename: "b.ts", status: "added", sha: "2" }, { filename: "gone.ts", status: "removed", sha: "3" }];
    expect(rep.integrationDiffers(pr, new Map([["a.ts", "1"], ["b.ts", "2"]]))).toEqual([]);
    expect(rep.integrationDiffers(pr, new Map([["a.ts", "9"], ["b.ts", "2"], ["gone.ts", "3"]]))).toEqual(["a.ts", "gone.ts"]);
  });
});

const crResult = (acs: any[], over: any = {}) => ({ id: "CR-006", approval: "APPROVED", integrity: "SOURCE_MATCH", verdict: "AC_STATUS_REPORTED", acs, ...over });
const ac = (n: number, status: string, over: any = {}) => ({ id: `AC-${String(n).padStart(3, "0")}`, status, required: "L", reached: "L", ...over });
const SEVEN = [ac(23, "PARTIAL"), ac(24, "MET_RECORDED"), ac(25, "MET_RECORDED"), ac(26, "MET_RECORDED"), ac(27, "MET_RECORDED"), ac(28, "PARTIAL"), ac(29, "MET_RECORDED")];
const MERGED_PR = { number: 22, state: "MERGED", headSha: H, mergeSha: M, mergedAt: "2026-12-18T09:00:00Z" };
const build = (over: any = {}) =>
  rep.buildReport({
    cr: crResult(SEVEN),
    execution: "COMPLETED",
    pr: { number: 22, state: "IN_REVIEW", headSha: H },
    freshness: { value: "CURRENT", revision: H, reasons: [] },
    owed: new Map([["AC-023", "VoiceOver walkthrough [owed](https://evil.test) not run"], ["AC-028", "Timefold slice"]]),
    evidencePath: EVIDENCE,
    baseline: "v0.2.4",
    generatedAt: "2026-12-18T10:00:00Z",
    runUrl: "https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/123",
    ...over,
  });

describe("statuses: recorded is not confirmed, stale is not current, a merge does not promote", () => {
  test("PARTIAL with its reasons, counts and outstanding actions", () => {
    const r = build();
    expect(r).toMatchObject({ verification: "PARTIAL", delivery: "IN_REVIEW", approval: "APPROVED", integrity: "SOURCE_MATCH", counts: { total: 7, metRecorded: 5, partial: 2 } });
    expect(rep.headline(r)).toBe("Partially verified — 5 of 7 acceptance criteria met (recorded); 2 partial");
    expect(r.outstanding.join("\n")).toContain("AC-023 (PARTIAL): VoiceOver walkthrough owed not run");
    expect(r.outstanding.join("\n")).not.toContain("evil.test");
  });
  test("all recorded is RECORDED_MET and still says it is not independently confirmed", () => {
    const r = build({ cr: crResult(SEVEN.map((a) => ac(Number(a.id.slice(3)), "MET_RECORDED"))) });
    expect(r.verification).toBe("RECORDED_MET");
    expect(rep.headline(r)).toContain("not independently confirmed");
  });
  test("stale or unrecorded evidence is STALE whatever the AC rows say, with the action to confirm it", () => {
    for (const freshness of [{ value: "STALE", revision: R, reasons: ["CHANGED_AFTER_EVIDENCE: a.ts"] }, { value: "NOT_RECORDED", reasons: ["EVIDENCE_REVISION_NOT_RECORDED"] }]) {
      const r = build({ freshness });
      expect(r.verification).toBe("STALE");
      expect(rep.headline(r)).toContain("not confirmed");
      expect(r.outstanding[0]).toMatch(/Evidence revision|Confirm the evidence/);
    }
  });
  test("anything but a completed AC_STATUS_REPORTED is NOT_VERIFIED", () => {
    for (const cr of [crResult([], { verdict: "SOURCE_NOT_VERIFIED", verdictReason: "SOURCE_NOT_PINNED", integrity: "SOURCE_NOT_PINNED" }), crResult([], { verdict: "NO_APPROVED_REQUIREMENT", approval: "DRAFT" }), crResult([])]) {
      expect(build({ cr }).verification).toBe("NOT_VERIFIED");
    }
    expect(build({ execution: "FAILED", cr: { id: "CR-006", approval: "UNKNOWN", integrity: "NOT_EVALUATED", verdict: "VERIFICATION_NOT_COMPLETED" } }).verification).toBe("NOT_VERIFIED");
  });
  test("a merge never raises the status of the same head; a different head is not capped", () => {
    const merged = build({ pr: { number: 22, state: "MERGED", headSha: H, mergeSha: M, mergedAt: "2026-12-18T09:00:00Z" }, cr: crResult(SEVEN.map((a) => ac(Number(a.id.slice(3)), "MET_RECORDED"))) });
    expect(merged.verification).toBe("RECORDED_MET");
    expect(rep.applyPrevious(merged, { sha: H, status: "PARTIAL" }).verification).toBe("PARTIAL");
    expect(rep.applyPrevious(merged, { sha: H, status: "STALE" }).verification).toBe("STALE");
    expect(rep.applyPrevious(merged, { sha: R, status: "PARTIAL" }).verification).toBe("RECORDED_MET");
    expect(rep.applyPrevious(build(), { sha: H, status: "NOT_VERIFIED" }).verification).toBe("PARTIAL"); // only a merge is capped
  });
  test("the vocabulary has no PASS and the report never claims independent confirmation", () => {
    const text = JSON.stringify(rep.renderBlock(build()).block);
    expect(text).not.toMatch(/\bPASS(ED)?\b/);
    expect(text).toContain("Independently confirmed");
    expect(text).toContain("None. AI-TRACE does not re-run product tests.");
  });
});

describe("the stable key is the CR id; stale and repeated events do not overwrite a newer result", () => {
  const ours = { pr: 22, sha: H, state: "IN_REVIEW", gen: "2026-12-18T10:00:00Z", digest: "0123456789abcdef" };
  const merged = (pr: number, at: string) => ({ pr, state: "MERGED", merged: at });
  test("marker round trip and strict parse", () => {
    const m = rep.renderBlock(build()).marker;
    expect(rep.parseMarker(m)).toMatchObject({ key: "CR-006", pr: 22, sha: H, state: "IN_REVIEW", status: "PARTIAL" });
    for (const bad of [m + " x", m.replace("CR-006", "CR-6"), m.replace("PARTIAL", "PASS"), "ai-trace-report/v2 " + m.slice(20), ""]) expect(rep.parseMarker(bad), bad).toBeUndefined();
  });
  test("decision matrix", () => {
    const ex = (o: object) => ({ key: "CR-006", status: "PARTIAL", ...ours, ...o });
    expect(rep.shouldWrite(undefined, ours)).toEqual({ write: true, reason: "no-report" });
    expect(rep.shouldWrite(ex({}), ours)).toEqual({ write: false, reason: "unchanged" });
    expect(rep.shouldWrite(ex({ sha: R }), ours).write).toBe(true); // a new head updates the same report
    expect(rep.shouldWrite(ex({ digest: "f".repeat(16) }), ours).write).toBe(true);
    expect(rep.shouldWrite(ex({ gen: "2026-12-18T11:00:00Z", sha: R }), ours)).toEqual({ write: false, reason: "older-event" });
    expect(rep.shouldWrite(ex({ state: "MERGED", merged: "2026-12-18T00:00:00Z" }), ours)).toEqual({ write: false, reason: "older-event" }); // a late event cannot undo a merge
    expect(rep.shouldWrite(ex({ pr: 30 }), ours)).toEqual({ write: false, reason: "older-pull-request" });
    expect(rep.shouldWrite(ex({ pr: 10 }), ours)).toEqual({ write: true, reason: "newer-pull-request" });
    // Delivered slot: the actual merge order decides, whatever the numbers or the time a report was generated.
    expect(rep.shouldWrite(ex({ ...merged(10, "2026-12-17T00:00:00Z") }), { ...ours, ...merged(22, "2026-12-18T00:00:00Z") })).toEqual({ write: true, reason: "newer-merge" });
    expect(rep.shouldWrite(ex({ ...merged(30, "2026-12-19T00:00:00Z"), gen: "2026-12-17T00:00:00Z" }), { ...ours, ...merged(22, "2026-12-18T00:00:00Z") })).toEqual({ write: false, reason: "older-merge" }); // a late run of an older merge, generated later, does not win
  });
  test("the digest ignores the generation time, so a repeated run is not a change", () => {
    expect(rep.renderBlock(build()).digest).toBe(rep.renderBlock(build({ generatedAt: "2026-12-19T00:00:00Z" })).digest);
    expect(rep.renderBlock(build()).digest).not.toBe(rep.renderBlock(build({ pr: { number: 22, state: "IN_REVIEW", headSha: R } })).digest);
  });
});

describe("targeted: idempotency across runs, closed without merge, shared concurrency, delivered order", () => {
  test("1. the digest ignores the run link: a new workflow run with unchanged evidence writes nothing", async () => {
    const a = rep.renderBlock(build({ runUrl: "https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/1" }));
    const b = rep.renderBlock(build({ runUrl: "https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/2", generatedAt: "2026-12-19T00:00:00Z" }));
    expect(a.digest).toBe(b.digest);
    expect(JSON.stringify(b.block)).toContain("actions/runs/2"); // the link is still on the page, before the closing note
    expect(rep.renderBlock(build({ runUrl: undefined })).digest).toBe(a.digest);
    const n = notion([...PAGE_BODY()]);
    await publish(n, build({ runUrl: "https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/1" }));
    n.calls.length = 0;
    expect(await publish(n, build({ runUrl: "https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/2", generatedAt: "2026-12-18T10:30:00Z" }))).toMatchObject({ result: "skipped", reason: "unchanged" });
    expect(n.writes()).toEqual([]);
  });

  test("2. a pull request closed without a merge retires only its own pending report", async () => {
    const n = notion([...PAGE_BODY()]);
    await publish(n, build({ pr: MERGED_PR })); // delivered, PR 22
    await publish(n, build({ generatedAt: "2026-12-19T10:00:00Z", pr: { number: 30, state: "IN_REVIEW", headSha: R } })); // pending, PR 30
    expect(managed(n)).toHaveLength(2);
    const retire = (o: any = {}) => wr.retirePending(ctxFor(n), { key: "CR-006", pr: 30, confirmClosed: async () => true, expectedBotId: BOT, ...o });
    expect(await retire({ pr: 99 })).toMatchObject({ result: "skipped", reason: "no-pending-report" });
    expect(await retire({ pr: 22 })).toMatchObject({ result: "skipped", reason: "no-pending-report" }); // a delivered report is never retired
    expect(await retire({ confirmClosed: async () => false })).toMatchObject({ result: "skipped", reason: "superseded" }); // reopened in the meantime
    expect(managed(n)).toHaveLength(2);
    expect(await retire()).toMatchObject({ result: "retired" });
    expect(managed(n).map((b) => b.heading_2.rich_text[0].plain_text)).toEqual(["Verification Report"]);
    expect(await retire()).toMatchObject({ result: "skipped", reason: "no-pending-report" });
    await expect(retire({ key: "CR-007" })).rejects.toMatchObject({ kind: "cr-not-enabled" });
  });
  test("2. collection asks for the retirement of a closed-unmerged pull request, only when it names an enabled CR", async () => {
    expect((await collect({ closed: true })).out).toEqual({ publish: false, reason: "closed-unmerged", retire: { key: "CR-006", pr: 22 } });
    expect((await collect({ closed: true, body: "no marker" })).out).toEqual({ publish: false, reason: "closed-unmerged" });
    expect((await collect({ closed: true, body: "Verification-CR: CR-007" })).out).toEqual({ publish: false, reason: "closed-unmerged" });
  });

  test("3. one concurrency group serializes every run that touches the shared CR report", () => {
    const wf = parseYaml(wfText("ai-trace-report.yml")) as any;
    expect(wf.concurrency).toEqual({ group: "ai-trace-report", "cancel-in-progress": false });
    expect(JSON.stringify(wf.concurrency)).not.toContain("${{");
  });

  test("4. the delivered report follows the actual merge order, not the time a run generated its report", async () => {
    const n = notion([...PAGE_BODY()]);
    const merge = (number: number, mergedAt: string, generatedAt: string, headSha: string) => build({ generatedAt, pr: { number, state: "MERGED", headSha, mergeSha: M, mergedAt } });
    await publish(n, merge(30, "2026-12-19T10:00:00Z", "2026-12-19T10:05:00Z", R)); // merged second, reported first
    const marker = () => rep.parseMarker(n.kids.get(managed(n)[0].id)![0].paragraph.rich_text[0].plain_text);
    n.calls.length = 0;
    // The run for PR 22, merged EARLIER (and with a lower number), arrives late and generates its report later: it must not win.
    expect(await publish(n, merge(22, "2026-12-18T09:00:00Z", "2026-12-19T12:00:00Z", H))).toMatchObject({ result: "skipped", reason: "older-merge" });
    expect(n.writes()).toEqual([]);
    expect(marker()).toMatchObject({ pr: 30, merged: "2026-12-19T10:00:00Z" });
    // The reverse order is accepted: a later merge replaces the delivered report.
    expect(await publish(n, merge(31, "2026-12-20T09:00:00Z", "2026-12-20T09:05:00Z", H))).toMatchObject({ result: "written", reason: "newer-merge" });
    expect(managed(n)).toHaveLength(1);
    expect(marker()).toMatchObject({ pr: 31 });
  });
  test("4. the merge time comes from the pull request and a merged report without one is refused", async () => {
    expect((await collect({ merged: true })).out.report.pr.mergedAt).toBe("2026-12-18T09:00:00Z");
    expect(() => rep.formatMarker({ key: "CR-006", pr: 22, sha: H, state: "MERGED", status: "PARTIAL", gen: "2026-12-18T10:00:00Z", digest: "0123456789abcdef" })).toThrow();
    expect(rep.validateReport({ ...JSON.parse(JSON.stringify(build({ pr: MERGED_PR }))), pr: { number: 22, state: "MERGED", headSha: H, mergeSha: M } })).toBeUndefined();
  });
});

describe("evidence links point at the reviewed head while in review and at the merge commit once merged", () => {
  const links = (r: any) => (JSON.stringify(rep.renderBlock(r).block).match(/https:\/\/github\.com\/[^"]+\/blob\/[0-9a-f]{40}\//g) ?? []).map((l) => l.match(/blob\/([0-9a-f]{40})/)![1]);
  test("an open pull request is linked at its head even when GitHub reports a provisional merge commit", () => {
    const l = links(build({ pr: { number: 22, state: "IN_REVIEW", headSha: H, mergeSha: M } }));
    expect(l.length).toBe(2);
    expect(new Set(l)).toEqual(new Set([H]));
  });
  test("a merged pull request is linked at the actual merge commit", () => {
    expect(new Set(links(build({ pr: MERGED_PR })))).toEqual(new Set([M]));
  });
});

describe("the pull request is found by its head commit when the event carries none", () => {
  const pull = (o: any = {}) => ({ number: 22, head: { sha: H, repo: { full_name: "sgdiachenko/gm-healthcare-hrm" } }, base: { ref: "main" }, ...o });
  const empty = (o: PrOptions = {}) => collect(o, { prNumber: "" });
  test("exactly one pull request of this repository with this head and base main is resolved, then read again", async () => {
    const { out, g } = await empty();
    expect(out).toMatchObject({ publish: true, report: { key: "CR-006", pr: { number: 22 } } });
    expect(g.calls.some((c: any) => c.url.includes(`/commits/${H}/pulls`))).toBe(true);
    expect(g.calls.every((c: any) => c.method === "GET")).toBe(true);
    expect((await collect({}, { prNumber: undefined })).out.publish).toBe(true);
  });
  test("a number given by the event is used as it is: no lookup", async () => {
    const { g } = await collect();
    expect(g.calls.some((c: any) => c.url.includes("/pulls?per_page"))).toBe(false);
  });
  test("no match, a fork, another head, another base and several matches resolve nothing", async () => {
    const reason = async (pulls: any[]) => (await empty({ pulls })).out;
    expect(await reason([])).toEqual({ publish: false, reason: "pr-not-resolved" });
    expect(await reason([pull({ head: { sha: H, repo: { full_name: "evil/fork" } } })])).toEqual({ publish: false, reason: "pr-not-resolved" });
    expect(await reason([pull({ head: { sha: R, repo: { full_name: "sgdiachenko/gm-healthcare-hrm" } } })])).toEqual({ publish: false, reason: "pr-not-resolved" });
    expect(await reason([pull({ base: { ref: "dev" } })])).toEqual({ publish: false, reason: "pr-not-resolved" });
    expect(await reason([pull({ number: "22" }), pull({ head: null })])).toEqual({ publish: false, reason: "pr-not-resolved" }); // malformed entries are not matches
    expect(await reason([pull(), pull({ number: 23 })])).toEqual({ publish: false, reason: "pr-ambiguous" });
    expect((await reason([pull(), pull({ number: 23, base: { ref: "dev" } })]))).toMatchObject({ publish: true }); // the other one does not match, so the answer is unique
  });
  test("a pull request closed without a merge is found by its branch, in any state, and its pending report is retired", async () => {
    const byBranch = (o: PrOptions = {}, branch: any = "feature/x") => collect({ pulls: [], closed: true, ...o }, { prNumber: "", eventHeadBranch: branch });
    const { out, g } = await byBranch({ branchPulls: [pull()] });
    expect(out).toEqual({ publish: false, reason: "closed-unmerged", retire: { key: "CR-006", pr: 22 } });
    const lookup = g.calls.find((c: any) => c.url.includes("/pulls?state=all&head="));
    expect(lookup.url).toBe("https://api.github.com/repos/sgdiachenko/gm-healthcare-hrm/pulls?state=all&head=sgdiachenko%3Afeature%2Fx&per_page=100");
    expect(g.calls.every((c: any) => c.method === "GET")).toBe(true);
    // the same exact matching as for the commit lookup
    expect((await byBranch({ branchPulls: [] })).out).toEqual({ publish: false, reason: "pr-not-resolved" });
    expect((await byBranch({ branchPulls: [pull({ head: { sha: R, repo: { full_name: "sgdiachenko/gm-healthcare-hrm" } } })] })).out).toEqual({ publish: false, reason: "pr-not-resolved" });
    expect((await byBranch({ branchPulls: [pull({ head: { sha: H, repo: { full_name: "evil/fork" } } })] })).out).toEqual({ publish: false, reason: "pr-not-resolved" });
    expect((await byBranch({ branchPulls: [pull({ base: { ref: "dev" } })] })).out).toEqual({ publish: false, reason: "pr-not-resolved" });
    expect((await byBranch({ branchPulls: [pull(), pull({ number: 23 })] })).out).toEqual({ publish: false, reason: "pr-ambiguous" });
  });
  test("the branch name is only used in a plain shape; a commit match makes the branch lookup unnecessary", async () => {
    for (const bad of [undefined, "", "a b", "x?y=1", "a/../b", "x&head=evil:main", "a\nb", "a".repeat(201)]) {
      const { out, g } = await collect({ pulls: [], closed: true, branchPulls: [pull()] }, { prNumber: "", eventHeadBranch: bad });
      expect(out).toEqual({ publish: false, reason: "pr-not-resolved" });
      expect(g.calls.some((c: any) => c.url.includes("state=all"))).toBe(false);
    }
    const { g } = await collect({ branchPulls: [pull()] }, { prNumber: "", eventHeadBranch: "feature/x" });
    expect(g.calls.some((c: any) => c.url.includes("state=all"))).toBe(false);
  });
  test("a resolved number still goes through every check of the pull request itself", async () => {
    expect((await empty({ draft: true })).out).toEqual({ publish: false, reason: "draft" });
    expect((await empty({ body: "nothing" })).out).toEqual({ publish: false, reason: "cr-none" });
  });
  test("garbage is not a missing number; a missing number needs a valid head sha", async () => {
    expect((await collect({}, { prNumber: "22; rm -rf" })).out).toEqual({ publish: false, reason: "input-invalid" });
    expect((await collect({}, { prNumber: "", eventHeadSha: "nope" })).out).toEqual({ publish: false, reason: "input-invalid" });
  });
});

describe("the report crossing the job boundary is validated again", () => {
  const raw = () => JSON.parse(JSON.stringify(build()));
  test("a clean report round-trips", () => {
    expect(rep.validateReport(raw())).toEqual(JSON.parse(JSON.stringify(build())));
  });
  test("tampering is rejected: another CR, bad sha or url, unknown status, extra shape", () => {
    const mutate = (fn: (r: any) => void) => {
      const r = raw();
      fn(r);
      return rep.validateReport(r);
    };
    expect(mutate((r) => (r.key = "CR-007"))).toBeUndefined();
    expect(mutate((r) => (r.pr.headSha = "zz"))).toBeUndefined();
    expect(mutate((r) => (r.runUrl = "https://evil.test/x"))).toBeUndefined();
    expect(mutate((r) => (r.verification = "PASS"))).toBeUndefined();
    expect(mutate((r) => (r.acs[0].status = "PASS"))).toBeUndefined();
    expect(mutate((r) => (r.evidencePath = "../x.evidence.md"))).toBeUndefined();
    expect(mutate((r) => (r.delivery = "MERGED"))).toBeUndefined();
    expect(rep.validateReport(undefined)).toBeUndefined();
    expect(rep.validateReport({})).toBeUndefined();
    const noisy = mutate((r) => ((r.acs[0].note = "[x](https://evil.test) `y`"), (r.extra = "ignored")));
    expect(noisy.acs[0].note).toBe("x y");
    expect(noisy.extra).toBeUndefined();
  });
});

describe("Notion blocks stay inside the API limits and carry only plain text", () => {
  test("shape", () => {
    const { block } = rep.renderBlock(build());
    expect(block.heading_2.is_toggleable).toBe(true);
    const kids = block.heading_2.children;
    expect(kids.length).toBeLessThanOrEqual(100);
    expect(kids[0].type).toBe("paragraph"); // the marker is the first child
    const walk = (b: any, depth: number): void => {
      expect(depth).toBeLessThanOrEqual(3);
      for (const part of b[b.type].rich_text ?? []) expect(part.text.content.length).toBeLessThanOrEqual(2000);
      for (const child of b[b.type].children ?? []) walk(child, depth + 1);
    };
    walk(block, 0);
    const links = JSON.stringify(block).match(/"url":"[^"]+"/g) ?? [];
    for (const l of links) expect(l).toMatch(/^"url":"https:\/\/github\.com\/sgdiachenko\/gm-healthcare-hrm\//);
  });
});

// ---------------------------------------------------------------------------------------------
// The writer against a stateful fake Notion
// ---------------------------------------------------------------------------------------------

const BOT = "11111111-1111-4111-8111-111111111111";
let seq = 1;
const nid = () => `00000000-0000-4000-8000-${String(seq++).padStart(12, "0")}`;
const parts = (t: string) => [{ type: "text", plain_text: t, text: { content: t } }];
const mk = (type: string, t: string, extra: any = {}) => ({ object: "block", id: nid(), type, has_children: false, [type]: { rich_text: parts(t), ...extra } });
const LEGACY = () => [
  mk("heading_2", "Verification Report — 17 December 2026"),
  mk("callout", "Partially verified"),
  mk("paragraph", "Publication: one-time manual publication by ChatGPT from existing engineering evidence."),
  mk("heading_3", "Outstanding actions"),
  mk("bulleted_list_item", "AC-023: complete the owed walkthrough"),
  mk("paragraph", "MET_RECORDED means the delivery process recorded evidence."),
];
const PAGE_BODY = () => [mk("paragraph", "Status: Approved by the product owner on 2026-12-14."), mk("heading_2", "Approved behavior"), mk("paragraph", "A manager may remove one person.")];

function notion(initial: any[], o: { bot?: string; cr7?: number; control?: number } = {}) {
  const top: any[] = initial;
  const kids = new Map<string, any[]>();
  const calls: { method: string; path: string; body?: any }[] = [];
  const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
  const list = (items: any[]) => json({ object: "list", results: items, has_more: false, next_cursor: null });
  const impl = (async (url: string, init: RequestInit) => {
    const path = url.replace("https://api.notion.com", "");
    const method = init.method ?? "GET";
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    if (path === "/v1/users/me") return json({ object: "user", type: "bot", id: o.bot ?? BOT });
    let m = /^\/v1\/pages\/([0-9a-f-]{36})$/.exec(path);
    if (m) return m[1] === CR7 ? (o.cr7 === 200 ? json({ object: "page", id: CR7 }) : new Response(CANARY, { status: 404 })) : o.control === 200 ? json({ object: "page" }) : new Response(CANARY, { status: 404 });
    m = /^\/v1\/blocks\/([0-9a-f-]{36})\/children\?page_size=100/.exec(path);
    if (m && method === "GET") return list(m[1] === CR6 ? top : (kids.get(m[1]) ?? []));
    m = /^\/v1\/blocks\/([0-9a-f-]{36})\/children$/.exec(path);
    if (m && method === "PATCH") {
      expect(m[1]).toBe(CR6);
      const made = body.children.map((b: any) => {
        const id = nid();
        const inner = b[b.type];
        const stored = { object: "block", id, type: b.type, has_children: (inner.children ?? []).length > 0, [b.type]: { rich_text: inner.rich_text.map((t: any) => ({ ...t, plain_text: t.text.content })), is_toggleable: inner.is_toggleable } };
        kids.set(id, (inner.children ?? []).map((c: any) => ({ object: "block", id: nid(), type: c.type, has_children: false, [c.type]: { rich_text: (c[c.type].rich_text ?? []).map((t: any) => ({ ...t, plain_text: t.text.content })) } })));
        return stored;
      });
      const at = body.after ? top.findIndex((b) => b.id === body.after) + 1 : top.length;
      top.splice(at, 0, ...made);
      return json({ object: "list", results: made });
    }
    m = /^\/v1\/blocks\/([0-9a-f-]{36})$/.exec(path);
    if (m && method === "DELETE") {
      const i = top.findIndex((b) => b.id === m![1]);
      expect(i, "only a top-level block of the page may be deleted").toBeGreaterThanOrEqual(0);
      top.splice(i, 1);
      return json({ object: "block", archived: true });
    }
    return new Response(CANARY, { status: 404 });
  }) as unknown as typeof fetch;
  return { top, calls, impl, kids, writes: () => calls.filter((c) => c.method !== "GET") };
}
const ctxFor = (n: ReturnType<typeof notion>) => wr.createWriteContext({ fetchImpl: n.impl, token: NOTION_TOKEN, sleep: async () => {} });
const publish = (n: ReturnType<typeof notion>, report: any, extra: any = {}) => wr.publishReport(ctxFor(n), { report, confirmCurrent: async () => true, expectedBotId: BOT, ...extra });
const managed = (n: ReturnType<typeof notion>) => n.top.filter((b) => b.type === "heading_2" && b.heading_2.is_toggleable);
const texts = (n: ReturnType<typeof notion>) => n.top.map((b) => b[b.type].rich_text.map((t: any) => t.plain_text).join(""));

describe("writer: one managed report per CR, in place of the manual one", () => {
  test("the first delivered report adopts the manual report: it is replaced, not duplicated, and nothing else on the page changes", async () => {
    const n = notion([...PAGE_BODY(), ...LEGACY()]);
    const before = texts(n).slice(0, 3);
    expect(await publish(n, build({ pr: MERGED_PR }))).toMatchObject({ result: "written", reason: "no-report" });
    expect(managed(n)).toHaveLength(1);
    expect(texts(n).slice(0, 3)).toEqual(before); // status paragraph and Approved behavior untouched
    expect(texts(n)).toHaveLength(4);
    expect(texts(n).join("\n")).not.toContain("one-time manual publication");
    expect(n.writes().map((c) => c.method)).toEqual(["PATCH", "DELETE", "DELETE", "DELETE", "DELETE", "DELETE", "DELETE"]); // the new report exists before the old one goes
  });
  test("the same report again writes nothing; a new head updates the same block in place", async () => {
    const n = notion([...PAGE_BODY()]);
    await publish(n, build());
    const first = managed(n)[0].id;
    n.calls.length = 0;
    expect(await publish(n, build({ generatedAt: "2026-12-18T10:05:00Z" }))).toMatchObject({ result: "skipped", reason: "unchanged" });
    expect(n.writes()).toEqual([]);
    expect(await publish(n, build({ generatedAt: "2026-12-18T11:00:00Z", pr: { number: 22, state: "IN_REVIEW", headSha: R }, freshness: { value: "STALE", revision: H, reasons: ["CHANGED_AFTER_EVIDENCE: a.ts"] } }))).toMatchObject({ result: "written", reason: "update" });
    expect(managed(n)).toHaveLength(1);
    expect(managed(n)[0].id).not.toBe(first);
    expect(rep.parseMarker(n.kids.get(managed(n)[0].id)![0].paragraph.rich_text[0].plain_text)).toMatchObject({ key: "CR-006", sha: R, status: "STALE" });
    expect(n.writes()[0].body.after).toBe(first); // the report keeps its place
  });
  test("an older event cannot overwrite a newer result, and a late open event cannot undo a merge", async () => {
    const n = notion([...PAGE_BODY()]);
    await publish(n, build({ generatedAt: "2026-12-18T12:00:00Z", pr: { number: 22, state: "MERGED", headSha: H, mergeSha: M, mergedAt: "2026-12-18T09:00:00Z" } }));
    n.calls.length = 0;
    expect(await publish(n, build({ generatedAt: "2026-12-18T10:00:00Z" }))).toMatchObject({ result: "skipped", reason: "older-event" });
    expect(await publish(n, build({ generatedAt: "2026-12-18T13:00:00Z", pr: { number: 22, state: "IN_REVIEW", headSha: H } }))).toMatchObject({ result: "skipped", reason: "older-event" });
    expect(n.writes()).toEqual([]);
  });
  test("a merge cannot raise the published status", async () => {
    const n = notion([...PAGE_BODY()]);
    await publish(n, build({ generatedAt: "2026-12-18T10:00:00Z" })); // PARTIAL
    const allMet = crResult(SEVEN.map((a) => ac(Number(a.id.slice(3)), "MET_RECORDED")));
    await publish(n, build({ generatedAt: "2026-12-18T11:00:00Z", cr: allMet, pr: { number: 22, state: "MERGED", headSha: H, mergeSha: M, mergedAt: "2026-12-18T09:00:00Z" } }));
    expect(rep.parseMarker(n.kids.get(managed(n)[0].id)![0].paragraph.rich_text[0].plain_text)).toMatchObject({ state: "MERGED", status: "PARTIAL" });
  });
  test("a report superseded before the write is not written", async () => {
    const n = notion([...PAGE_BODY()]);
    expect(await publish(n, build(), { confirmCurrent: async () => false })).toMatchObject({ result: "skipped", reason: "superseded" });
    expect(n.writes()).toEqual([]);
  });
  test("two managed reports left by a failed delete are reduced to the newest on the next run", async () => {
    const n = notion([...PAGE_BODY()]);
    await publish(n, build({ generatedAt: "2026-12-18T10:00:00Z" }));
    const old = managed(n)[0];
    const dup = { ...old, id: nid() };
    n.kids.set(dup.id, [{ ...n.kids.get(old.id)![0], paragraph: { rich_text: parts(rep.renderBlock(build({ generatedAt: "2026-12-18T09:00:00Z" })).marker) } }]);
    n.top.push(dup);
    await publish(n, build({ generatedAt: "2026-12-18T11:00:00Z", pr: { number: 22, state: "IN_REVIEW", headSha: R }, freshness: { value: "STALE", revision: H, reasons: ["x"] } }));
    expect(managed(n)).toHaveLength(1);
  });
});

describe("writer: it fails closed before any write", () => {
  const writesOf = async (n: ReturnType<typeof notion>, extra: any = {}) => {
    const out = await publish(n, build(), extra).then(() => "written", (e: any) => e.kind as string);
    return { out, writes: n.writes() };
  };
  test("an unpinned or different bot is refused", async () => {
    expect(await writesOf(notion([...PAGE_BODY()]), { expectedBotId: "" })).toEqual({ out: "identity-unverified", writes: [] });
    expect(await writesOf(notion([...PAGE_BODY()], { bot: "22222222-2222-4222-8222-222222222222" }))).toEqual({ out: "identity-mismatch", writes: [] });
  });
  test("access to CR-007 or to the control page is wider than agreed", async () => {
    expect(await writesOf(notion([...PAGE_BODY()], { cr7: 200 }))).toEqual({ out: "control-wider-access", writes: [] });
    expect(await writesOf(notion([...PAGE_BODY()], { control: 200 }))).toEqual({ out: "control-wider-access", writes: [] });
  });
  test("a manual report that is not the one expected is never deleted", async () => {
    for (const legacy of [[...LEGACY(), mk("code", "x")], [mk("heading_2", "Verification Report — x"), mk("paragraph", "A person wrote this section."), mk("callout", "x")], [...LEGACY(), mk("heading_2", "Another section")].slice(0, 5).concat(Array.from({ length: 40 }, () => mk("paragraph", "x")))]) {
      expect(await writesOf(notion([...PAGE_BODY(), ...legacy]), { report: build({ pr: MERGED_PR }) })).toEqual({ out: "legacy-report-unexpected", writes: [] });
    }
  });
  test("a pending change never touches the delivered state: the manual report stays, the pending report is appended after it", async () => {
    const n = notion([...PAGE_BODY(), ...LEGACY()]);
    const legacyIds = n.top.slice(3).map((b) => b.id);
    expect(await publish(n, build())).toMatchObject({ result: "written" });
    expect(n.top.slice(3, 3 + legacyIds.length).map((b) => b.id)).toEqual(legacyIds);
    expect(n.writes().map((c) => c.method)).toEqual(["PATCH"]);
    expect(texts(n).at(-1)).toBe("Verification Report — pending change");
    expect(n.kids.get(managed(n)[0].id)!.flatMap((b: any) => b[b.type].rich_text.map((t: any) => t.plain_text)).join(" ")).toContain("not merged");
    // Its merge then replaces the manual report as the delivered state, and the pending block goes.
    expect((await publish(n, build({ generatedAt: "2026-12-18T11:00:00Z", pr: MERGED_PR }))).result).toBe("written");
    expect(managed(n)).toHaveLength(1);
    expect(texts(n).at(-1)).toBe("Verification Report");
    expect(texts(n)).toHaveLength(4);
  });
  test("after a merged report, the next pull request gets its own pending report and the delivered one is untouched until that one merges", async () => {
    const n = notion([...PAGE_BODY()]);
    await publish(n, build({ pr: MERGED_PR }));
    const delivered = managed(n)[0].id;
    n.calls.length = 0;
    const next = (o: any = {}) => build({ generatedAt: "2026-12-19T10:00:00Z", pr: { number: 30, state: "IN_REVIEW", headSha: R }, ...o });
    expect(await publish(n, next())).toMatchObject({ result: "written", reason: "no-report" });
    expect(managed(n).map((b) => b.heading_2.rich_text[0].plain_text)).toEqual(["Verification Report", "Verification Report — pending change"]);
    expect(managed(n)[0].id).toBe(delivered);
    expect(n.writes().map((c) => c.method)).toEqual(["PATCH"]); // nothing deleted
    const marker = (b: any) => rep.parseMarker(n.kids.get(b.id)![0].paragraph.rich_text[0].plain_text);
    expect(marker(managed(n)[0])).toMatchObject({ pr: 22, state: "MERGED" });
    expect(marker(managed(n)[1])).toMatchObject({ pr: 30, state: "IN_REVIEW" });
    expect((await publish(n, next({ generatedAt: "2026-12-19T11:00:00Z", pr: { number: 30, state: "MERGED", headSha: R, mergeSha: M, mergedAt: "2026-12-19T10:30:00Z" } }))).result).toBe("written");
    expect(managed(n)).toHaveLength(1);
    expect(marker(managed(n)[0])).toMatchObject({ pr: 30, state: "MERGED" });
  });
  test("text a person added after the manual report is not adopted or deleted", async () => {
    for (const extra of [[mk("paragraph", "Owner note after the report.")], [mk("heading_3", "My own notes"), mk("paragraph", "MET_RECORDED means mine.")]]) {
      const n = notion([...PAGE_BODY(), ...LEGACY(), ...extra]);
      const before = texts(n);
      expect(await writesOf(n, { report: build({ pr: MERGED_PR }) })).toEqual({ out: "legacy-report-unexpected", writes: [] });
      expect(texts(n)).toEqual(before);
    }
  });
  test("CR-007 is not writable, whatever the report says", async () => {
    const n = notion([...PAGE_BODY()]);
    await expect(publish(n, { ...build(), key: "CR-007" })).rejects.toMatchObject({ kind: "cr-not-enabled" });
    expect(n.calls).toEqual([]);
  });
  test("a malformed token is refused before any request; errors and bodies never leave as text", async () => {
    expect(() => wr.createWriteContext({ fetchImpl: (async () => new Response("")) as any, token: `"${NOTION_TOKEN}"` })).toThrow();
    const failing = (async () => new Response(CANARY, { status: 500 })) as unknown as typeof fetch;
    const out = await wr.publishReport(wr.createWriteContext({ fetchImpl: failing, token: NOTION_TOKEN, sleep: async () => {} }), { report: build(), confirmCurrent: async () => true, expectedBotId: BOT }).catch((e: any) => e);
    expect(JSON.stringify([out.kind, out.message])).not.toContain(CANARY);
  });
});

// ---------------------------------------------------------------------------------------------
// Collection from a fake GitHub and a fake Notion Reader
// ---------------------------------------------------------------------------------------------

const b64 = (t: string) => Buffer.from(t, "utf8").toString("base64");
const block = (type: string, t: string) => ({ object: "block", id: nid(), type, has_children: false, [type]: { rich_text: [{ type: "text", plain_text: t, annotations: {} }] } });
const APPROVED = [block("paragraph", "A manager may remove one person from a future shift."), block("bulleted_list_item", "A reason category is required.")];
const textOf = (b: any) => ({ type: b.type, text: b[b.type].rich_text.map((p: any) => p.plain_text).join(""), children: [] });
const HASH = norm.normalizeSection(APPROVED.map(textOf)).hash16 as string;
const CR_BLOCKS = [block("paragraph", "Status: Approved by the product owner."), block("heading_2", "Approved behavior"), ...APPROVED, block("heading_2", "Impact")];
const readerNotion = () =>
  (async (url: string) => {
    const path = url.replace("https://api.notion.com", "");
    const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
    if (path === "/v1/users/me") return json({ object: "user", type: "bot", id: probe.EXPECTED_BOT_USER_ID });
    if (path === `/v1/pages/${CR6}`) return json({ object: "page", id: CR6, last_edited_time: "2026-12-15T10:33:00.000Z", archived: false, in_trash: false });
    if (path.startsWith(`/v1/blocks/${CR6}/children`)) return json({ object: "list", results: CR_BLOCKS, has_more: false, next_cursor: null });
    return new Response(null, { status: 404 });
  }) as unknown as typeof fetch;

const AC_MAP_PR = [
  "| AC | Requirements | Required mode | Slice | Verdict | Mode reached | Owed check / owner |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  ...[24, 25, 26, 27, 29].map((n) => `| AC-0${n} | FR-008 | L | removal | met | api-live | — |`),
  "| AC-023 | FR-008 | M UI / L | removal | partial | api-live | VoiceOver walkthrough not run |",
  "| AC-028 | FR-008 | L | removal | partial | design only | Timefold slice |",
].join("\n");

function repoRoot() {
  const root = mkdtempSync(join(tmpdir(), "ai-trace-report-"));
  const w = (rel: string, text: string) => {
    mkdirSync(join(root, rel, ".."), { recursive: true });
    writeFileSync(join(root, rel), text);
  };
  w("docs/sdd-profile.md", "| Approved baseline | `docs/product/v0.2.4/` (synthetic) |\n");
  w("docs/product/v0.2.4/spec.md", [23, 24, 25, 26, 27, 28, 29].map((n) => `| AC-0${n} | Given something |`).join("\n"));
  w("docs/product/change-requests.md", ["| CR | Title | Impacted IDs | Status | Snapshot |", "| --- | --- | --- | --- | --- |", "| CR-006 | Remove | FR-008, AC-023–029 | Approved 2026-12-14 | v0.2.4 |", "", "### CR-006 — Remove", `- Notion pin: page=${CR6} section="Approved behavior" norm=v1 sha256_16=${HASH} observed=2026-12-15T10:33:00.000Z pinned=2026-12-17 by=product_owner`].join("\n"));
  return root;
}

type PrOptions = { pulls?: any[]; branchPulls?: any[]; closed?: boolean; drift?: any; body?: string; draft?: boolean; merged?: boolean; fork?: boolean; base?: string; files?: any[]; evidenceText?: string; compare?: any; tree?: any[]; acMap?: string };
function github(o: PrOptions = {}) {
  const calls: { url: string; method: string }[] = [];
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
  const files = o.files ?? [{ filename: "services/core-api/A.java", status: "modified", sha: "s1" }, { filename: EVIDENCE, status: "added", sha: "s2" }];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method ?? "GET" });
    expect((init.headers as any).Authorization).toBe(`Bearer ${GH_TOKEN}`);
    const path = url.replace("https://api.github.com", "");
    if (path === "/repos/sgdiachenko/gm-healthcare-hrm/pulls/22")
      return json({ number: 22, state: o.merged || o.closed ? "closed" : "open", draft: o.draft ?? false, merged: o.merged ?? false, head: { sha: H, repo: { full_name: o.fork ? "evil/fork" : "sgdiachenko/gm-healthcare-hrm" } }, base: { ref: o.base ?? "main" }, merge_commit_sha: o.merged ? M : null, merged_at: o.merged ? "2026-12-18T09:00:00Z" : null, body: o.body ?? "Verification-CR: CR-006" });
    if (path.startsWith("/repos/sgdiachenko/gm-healthcare-hrm/pulls/22/files")) return json(files);
    if (path === `/repos/sgdiachenko/gm-healthcare-hrm/contents/docs/plans/ac-map.md?ref=${o.merged ? M : H}`) return json({ type: "file", encoding: "base64", content: b64(o.acMap ?? AC_MAP_PR) });
    if (path === `/repos/sgdiachenko/gm-healthcare-hrm/contents/${EVIDENCE}?ref=${o.merged ? M : H}`) return json({ type: "file", encoding: "base64", content: b64(o.evidenceText ?? `# Evidence\nEvidence revision: ${H}\n`) });
    if (path === `/repos/sgdiachenko/gm-healthcare-hrm/compare/${R}...${H}?per_page=100`) return o.compare ? json(o.compare) : new Response(null, { status: 404 });
    if (path === `/repos/sgdiachenko/gm-healthcare-hrm/commits/${H}/pulls?per_page=100`) return json(o.pulls ?? [{ number: 22, head: { sha: H, repo: { full_name: "sgdiachenko/gm-healthcare-hrm" } }, base: { ref: "main" } }]);
    if (path.startsWith("/repos/sgdiachenko/gm-healthcare-hrm/pulls?state=all&head=")) return json(o.branchPulls ?? []);
    if (path === `/repos/sgdiachenko/gm-healthcare-hrm/commits/${M}`) return json({ parents: [{ sha: P }] });
    if (path === `/repos/sgdiachenko/gm-healthcare-hrm/compare/${H}...${P}?per_page=100`) return json(o.drift ?? { status: "diverged", files: [] });
    if (path === `/repos/sgdiachenko/gm-healthcare-hrm/git/trees/${M}?recursive=1`) return json({ truncated: false, tree: o.tree ?? files.filter((f) => f.status !== "removed").map((f) => ({ type: "blob", path: f.filename, sha: f.sha })) });
    return new Response(CANARY, { status: 500 });
  }) as unknown as typeof fetch;
  return { calls, impl };
}
const collect = (o: PrOptions = {}, extra: any = {}) => {
  const g = github(o);
  return gh.collectReport({ fetchImpl: g.impl, githubToken: GH_TOKEN, notionFetch: readerNotion(), notionToken: NOTION_TOKEN, prNumber: "22", eventHeadSha: H, root: repoRoot(), now: () => new Date("2026-12-18T10:00:00.123Z"), ...extra }).then((out: any) => ({ out, g }));
};

describe("collection: a pull request read as data, the existing verifier, one report", () => {
  test("a ready pull request with current evidence: PARTIAL with reasons, in review, from the PR's AC map", async () => {
    const { out, g } = await collect();
    expect(out).toMatchObject({ publish: true });
    expect(out.report).toMatchObject({ key: "CR-006", delivery: "IN_REVIEW", approval: "APPROVED", integrity: "SOURCE_MATCH", verification: "PARTIAL", freshness: { value: "CURRENT" }, counts: { total: 7, metRecorded: 5, partial: 2 }, baseline: "v0.2.4", generatedAt: "2026-12-18T10:00:00Z" });
    expect(out.report.outstanding.join("\n")).toContain("AC-023 (PARTIAL): VoiceOver walkthrough not run");
    expect(rep.validateReport(out.report)).toBeDefined();
    expect(g.calls.every((c: any) => c.method === "GET" && c.url.startsWith("https://api.github.com/repos/sgdiachenko/gm-healthcare-hrm/"))).toBe(true);
  });
  test("a new commit: evidence of an older revision with code changed after it is STALE, not current", async () => {
    const compare = { status: "ahead", files: [{ filename: "services/core-api/A.java" }, { filename: EVIDENCE }] };
    const { out } = await collect({ evidenceText: `Evidence revision: ${R}\n`, compare });
    expect(out.report).toMatchObject({ verification: "STALE", freshness: { value: "STALE", revision: R } });
    expect(out.report.freshness.reasons[0]).toContain("services/core-api/A.java");
  });
  test("a new commit that only records the evidence stays current; a diverged or unreadable comparison is stale", async () => {
    const only = { status: "ahead", files: [{ filename: EVIDENCE }, { filename: "docs/plans/ac-map.md" }] };
    expect((await collect({ evidenceText: `Evidence revision: ${R}\n`, compare: only })).out.report.freshness.value).toBe("CURRENT");
    expect((await collect({ evidenceText: `Evidence revision: ${R}\n`, compare: { ...only, status: "diverged" } })).out.report.freshness.value).toBe("STALE");
    expect((await collect({ evidenceText: `Evidence revision: ${R}\n` })).out.report.freshness.reasons).toEqual(["REVISION_NOT_COMPARABLE"]);
  });
  test("no recorded revision, no evidence file, two evidence files", async () => {
    expect((await collect({ evidenceText: "# nothing" })).out.report).toMatchObject({ verification: "STALE", freshness: { value: "NOT_RECORDED" } });
    const none = (await collect({ files: [{ filename: "a.ts", status: "added", sha: "1" }] })).out.report;
    expect(none.verification).toBe("STALE");
    expect(none.outstanding.join("\n")).toContain("no evidence file");
    expect((await collect({ files: [{ filename: EVIDENCE, status: "added", sha: "1" }, { filename: "docs/plans/x.evidence.md", status: "added", sha: "2" }] })).out.report.outstanding.join("\n")).toContain("more than one evidence file");
  });
  test("merged: delivery is MERGED and the evidence is checked against the integrated tree", async () => {
    const same = (await collect({ merged: true })).out.report;
    expect(same).toMatchObject({ delivery: "MERGED", verification: "PARTIAL", freshness: { value: "CURRENT" }, pr: { mergeSha: M } });
    const differs = (await collect({ merged: true, tree: [{ type: "blob", path: "services/core-api/A.java", sha: "other" }, { type: "blob", path: EVIDENCE, sha: "s2" }] })).out.report;
    expect(differs).toMatchObject({ delivery: "MERGED", verification: "STALE", freshness: { value: "STALE" } });
    expect(differs.freshness.reasons[0]).toContain("INTEGRATED_DIFFERS: services/core-api/A.java");
  });
  test("after a merge, changes on the base branch since the branch was cut make the evidence stale unless compatibility is confirmed", async () => {
    const drift = (files: string[]) => ({ status: "diverged", files: files.map((filename) => ({ filename })) });
    const stale = (await collect({ merged: true, drift: drift(["services/core-api/Other.java", "docs/retros/x.md"]) })).out.report;
    expect(stale).toMatchObject({ delivery: "MERGED", verification: "STALE", freshness: { value: "STALE" } });
    expect(stale.freshness.reasons).toEqual(["BASE_CHANGED_UNCONFIRMED: services/core-api/Other.java"]);
    expect(stale.outstanding.join("\n")).toContain("still hold on the integrated base");
    expect((await collect({ merged: true, drift: drift(["docs/retros/x.md", "services/core-api/INSIGHTS.md"]) })).out.report.freshness.value).toBe("CURRENT"); // only non-behavioral files moved
    expect((await collect({ merged: true, drift: drift([]) })).out.report.freshness.value).toBe("CURRENT"); // the branch was up to date
    const big = drift(Array.from({ length: 100 }, (_, i) => `docs/retros/${i}.md`));
    expect((await collect({ merged: true, drift: big })).out.report.freshness.reasons).toEqual(["BASE_DRIFT_UNKNOWN"]); // a full page cannot be judged
    expect((await collect({})).out.report.freshness.value).toBe("CURRENT"); // before the merge the base is not part of the question
  });
  test("nothing is published for a draft, a fork, another base, no CR line, an unlisted CR or an ambiguous one", async () => {
    const reason = async (o: PrOptions) => (await collect(o)).out;
    expect(await reason({ draft: true })).toEqual({ publish: false, reason: "draft" });
    expect(await reason({ fork: true })).toEqual({ publish: false, reason: "fork" });
    expect(await reason({ base: "dev" })).toEqual({ publish: false, reason: "base-not-main" });
    expect(await reason({ body: "nothing" })).toEqual({ publish: false, reason: "cr-none" });
    expect(await reason({ body: "Verification-CR: CR-007" })).toEqual({ publish: false, reason: "cr-not-enabled" });
    expect(await reason({ body: "Verification-CR: CR-006\nVerification-CR: CR-007" })).toEqual({ publish: false, reason: "cr-ambiguous" });
  });
  test("an event about another revision than the current head is dropped (a newer run handles it)", async () => {
    expect((await collect({}, { eventHeadSha: R })).out).toEqual({ publish: false, reason: "event-stale" });
    expect((await collect({}, { eventHeadSha: undefined })).out).toEqual({ publish: false, reason: "event-stale" });
  });
  test("the GitHub token format is not guessed: a long token with dots and dashes is used, a header-breaking one is refused", async () => {
    const real = "ghs_" + "aB3-x.Y_".repeat(20);
    const g = github({ draft: true });
    const ok = await gh.collectReport({ fetchImpl: ((u: string, i: any) => g.impl(u, { ...i, headers: { ...i.headers, Authorization: `Bearer ${GH_TOKEN}` } })) as any, githubToken: real, notionFetch: readerNotion(), notionToken: NOTION_TOKEN, prNumber: "22", eventHeadSha: H, root: repoRoot() });
    expect(ok).toEqual({ publish: false, reason: "draft" }); // a draft is a successful skip, not an invalid input
    for (const bad of ["", "short", `${real}\nX-Evil: 1`, `${real} x`, `${real}"`.replace('"', "\u0007")]) {
      expect((await collect({}, { githubToken: bad })).out, JSON.stringify(bad)).toEqual({ publish: false, reason: "input-invalid" });
    }
  });
  test("a bad input or a GitHub failure is a fixed reason, never a body", async () => {
    expect((await collect({}, { prNumber: "22; rm -rf" })).out).toEqual({ publish: false, reason: "input-invalid" });
    expect((await collect({}, { githubToken: "x" })).out).toEqual({ publish: false, reason: "input-invalid" });
    const failing = (async () => new Response(CANARY, { status: 500 })) as unknown as typeof fetch;
    const out = await gh.collectReport({ fetchImpl: failing, githubToken: GH_TOKEN, notionFetch: readerNotion(), notionToken: NOTION_TOKEN, prNumber: "22", eventHeadSha: H, root: repoRoot() });
    expect(out).toEqual({ publish: false, reason: "github-http-5xx" });
  });
  test("a source that no longer matches its pin is not verified, whatever the evidence says", async () => {
    const changed = (async (url: string, init: any) => {
      const r = await readerNotion()(url, init);
      return String(url).includes("/children") ? new Response(JSON.stringify({ object: "list", results: [CR_BLOCKS[0], CR_BLOCKS[1], block("paragraph", "A different statement."), CR_BLOCKS[4]], has_more: false, next_cursor: null }), { status: 200, headers: { "content-type": "application/json" } }) : r;
    }) as unknown as typeof fetch;
    const g = github();
    const out = await gh.collectReport({ fetchImpl: g.impl, githubToken: GH_TOKEN, notionFetch: changed, notionToken: NOTION_TOKEN, prNumber: "22", eventHeadSha: H, root: repoRoot() });
    expect(out.report).toMatchObject({ integrity: "SOURCE_CHANGED", verification: "NOT_VERIFIED", verdict: "SOURCE_NOT_VERIFIED" });
  });
  test("the page id never comes from the pull request: a body naming a page is ignored", async () => {
    const { out } = await collect({ body: `Verification-CR: CR-006\nnotion page ${CR7}` });
    expect(out.publish).toBe(true);
    expect(JSON.stringify(out.report)).not.toContain(CR7);
  });
});

// ---------------------------------------------------------------------------------------------
// Static guards: workflows, capability surface
// ---------------------------------------------------------------------------------------------

type Step = { name?: string; uses?: string; run?: string; env?: Record<string, string>; with?: Record<string, unknown> };
const parseYaml = (matter as unknown as { engines: { yaml: { parse(s: string): unknown } } }).engines.yaml.parse;
const wfText = (name: string) => readSrc(`.github/workflows/${name}`);
const noComments = (t: string) => t.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");

describe("workflows: untrusted pull request, trusted code, separated secrets", () => {
  const signal = parseYaml(wfText("ai-trace-pr-event.yml")) as any;
  const report = parseYaml(wfText("ai-trace-report.yml")) as any;
  const reportCode = noComments(wfText("ai-trace-report.yml"));

  test("the pull request signal has no permission, no secret, no checkout and no expression", () => {
    expect(Object.keys(signal.on)).toEqual(["pull_request"]);
    expect(signal.on.pull_request.types).toEqual(["opened", "reopened", "ready_for_review", "synchronize", "edited", "closed"]);
    expect(signal.permissions).toEqual({});
    const code = noComments(wfText("ai-trace-pr-event.yml"));
    expect(code).not.toMatch(/secrets\.|actions\/checkout|\$\{\{|environment/);
  });
  test("the report workflow starts from workflow_run only, never pull_request_target, and only for same-repository pull requests", () => {
    expect(Object.keys(report.on)).toEqual(["workflow_run"]);
    expect(report.on.workflow_run).toEqual({ workflows: ["ai-trace-pr-event"], types: ["completed"] });
    expect(reportCode).not.toMatch(/pull_request_target|issue_comment|workflow_dispatch/);
    const condition = report.jobs.verify.if as string;
    expect(condition).toContain("github.event.workflow_run.event == 'pull_request'");
    expect(condition).toContain("github.event.workflow_run.conclusion == 'success'");
    expect(condition).toContain("github.event.workflow_run.head_repository.full_name == github.repository");
  });
  test("no pull request value is checked out, interpolated into a script or used as a ref", () => {
    for (const job of Object.values<any>(report.jobs)) {
      for (const s of job.steps as Step[]) {
        expect(s.run ?? "", s.name).not.toContain("${{");
        if (s.uses?.startsWith("actions/checkout@")) {
          expect(s.with?.["persist-credentials"]).toBe(false);
          expect(s.with).not.toHaveProperty("ref");
          expect(s.with).not.toHaveProperty("repository");
        }
      }
    }
    expect(reportCode).not.toMatch(/head_ref|github\.event\.pull_request|\.head\.|pull_requests\[0\]\.(head|title|body)/);
    // the branch name is read as data only: an env value of the collect step, never in a script, ref or checkout
    expect(reportCode.match(/head_branch/g)?.length).toBe(1);
    expect(reportCode).toMatch(/^\s+HEAD_BRANCH: \$\{\{ github\.event\.workflow_run\.head_branch \}\}$/m);
    expect([...reportCode.matchAll(/github\.event\.workflow_run\.[a-z_.\[\]0-9]+/g)].map((m) => m[0]).sort()).toEqual(
      ["github.event.workflow_run.conclusion", "github.event.workflow_run.event", "github.event.workflow_run.head_branch", "github.event.workflow_run.head_repository.full_name", "github.event.workflow_run.head_sha", "github.event.workflow_run.pull_requests[0].number"].sort(),
    );
  });
  test("two jobs, two environments, each with only its own Notion token; nothing writes to GitHub", () => {
    expect(Object.keys(report.jobs)).toEqual(["verify", "publish"]);
    expect(report.jobs.verify.environment).toBe("ai-trace");
    expect(report.jobs.publish.environment).toBe("ai-trace-writer");
    const verify = noComments(JSON.stringify(report.jobs.verify));
    const publish = noComments(JSON.stringify(report.jobs.publish));
    expect(verify).toContain("secrets.NOTION_API_TOKEN");
    expect(verify).not.toContain("NOTION_WRITER_TOKEN");
    expect(publish).toContain("secrets.NOTION_WRITER_TOKEN");
    expect(publish).not.toContain("NOTION_API_TOKEN");
    expect(reportCode.match(/secrets\.[A-Z_]+/g)!.sort()).toEqual(["secrets.GITHUB_TOKEN", "secrets.GITHUB_TOKEN", "secrets.NOTION_API_TOKEN", "secrets.NOTION_WRITER_TOKEN"]);
    expect(report.permissions).toEqual({ contents: "read" });
    for (const job of Object.values<any>(report.jobs)) expect(job.permissions).toEqual({ contents: "read", "pull-requests": "read" });
    expect(reportCode).not.toMatch(/:\s*write|id-token|CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC|claude-code-action|upload-artifact|continue-on-error|ACTIONS_STEP_DEBUG/);
  });
  test("actions are pinned by SHA, nothing is installed, each script step is one node command", () => {
    const steps = Object.values<any>(report.jobs).flatMap((j) => j.steps as Step[]);
    for (const s of steps.filter((x) => x.uses)) expect(s.uses).toMatch(/^actions\/(checkout|setup-node)@[0-9a-f]{40}$/);
    expect(reportCode).not.toMatch(/\bnpm\b|\byarn\b|\bpnpm\b|\bpip\b|\bcurl\b|\bwget\b/);
    expect(steps.map((s) => s.run).filter(Boolean)).toEqual(["node evals/scripts/ai-trace-report-collect.mjs", "node evals/scripts/ai-trace-report-publish.mjs"]);
    expect(report.concurrency).toEqual({ group: "ai-trace-report", "cancel-in-progress": false }); // one group for the shared CR report, not per pull request
  });
  test("the publish job gets the report as data through its environment", () => {
    const step = report.jobs.publish.steps.find((s: Step) => s.run);
    expect(step.env.REPORT_JSON).toBe("${{ needs.verify.outputs.report }}");
    expect(Object.keys(step.env).sort()).toEqual(["GITHUB_TOKEN", "NOTION_WRITER_TOKEN", "REPORT_JSON", "RETIRE_JSON"]);
    expect(Object.keys(report.jobs.verify.steps.find((s: Step) => s.run).env).sort()).toEqual(["GITHUB_TOKEN", "HEAD_BRANCH", "HEAD_SHA", "NOTION_API_TOKEN", "PR_NUMBER"]);
  });
  test("harness-static runs when these workflows change", () => {
    const text = wfText("harness-static.yml");
    expect(text).toContain('".github/workflows/ai-trace-pr-event.yml"');
    expect(text).toContain('".github/workflows/ai-trace-report.yml"');
  });
});

describe("capability surface: one writer, GET-only readers, no execution, no model", () => {
  const dir = join(REPO_ROOT, "evals/scripts");
  const scripts = readdirSync(dir).filter((f) => f.startsWith("ai-trace-") && f.endsWith(".mjs"));
  test("only the writer module sends PATCH or DELETE or a body", () => {
    for (const f of scripts) {
      const code = codeOf(readFileSync(join(dir, f), "utf8"));
      if (f === "ai-trace-notion-write.mjs") continue;
      expect(code, f).not.toMatch(/["']PATCH["']|["']DELETE["']|["']POST["']|["']PUT["']/);
    }
    const w = codeOf(readSrc("evals/scripts/ai-trace-notion-write.mjs"));
    expect([...w.matchAll(/\["(GET|PATCH|DELETE|POST|PUT)", \//g)].map((m) => m[1])).toEqual(["GET", "GET", "GET", "PATCH", "DELETE"]);
  });
  test("the report modules never execute, spawn, evaluate or import anything dynamic", () => {
    for (const f of ["ai-trace-report.mjs", "ai-trace-github.mjs", "ai-trace-notion-write.mjs", "ai-trace-report-collect.mjs", "ai-trace-report-publish.mjs"]) {
      const code = codeOf(readSrc(`evals/scripts/${f}`));
      expect(code, f).not.toMatch(/child_process|\beval\(|new Function|import\(|node:http|node:net|writeFile|process\.argv\.slice|console\.(error|warn)|\.stack\b|error\.message/);
      expect(code, f).not.toMatch(/anthropic|claude|openai/i);
    }
  });
  test("each entry reads only its own environment variables", () => {
    const vars = (f: string) => [...new Set([...codeOf(readSrc(`evals/scripts/${f}`)).matchAll(/process\.env\.([A-Z_]+)/g)].map((m) => m[1]))].sort();
    expect(vars("ai-trace-report-collect.mjs")).toEqual(["GITHUB_OUTPUT", "GITHUB_RUN_ID", "GITHUB_TOKEN", "HEAD_BRANCH", "HEAD_SHA", "NOTION_API_TOKEN", "PR_NUMBER"]);
    expect(vars("ai-trace-report-publish.mjs")).toEqual(["GITHUB_TOKEN", "NOTION_WRITER_TOKEN", "REPORT_JSON", "RETIRE_JSON"]);
  });
  test("the GitHub reader has one fixed origin, GET only, and reads only the AC map and evidence files", () => {
    const code = codeOf(readSrc("evals/scripts/ai-trace-github.mjs"));
    expect(code).toContain('GITHUB_ORIGIN = "https://api.github.com"');
    expect(code).toContain('method: "GET"');
    expect(code).toContain('redirect: "error"');
    expect(code.match(/method:/g)).toHaveLength(1);
    expect(code).toContain("path === AC_MAP_PATH || isEvidencePath(path)");
  });
  test("the Writer bot id is pinned and differs from the Reader's", () => {
    expect(wr.EXPECTED_WRITER_BOT_USER_ID).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(wr.EXPECTED_WRITER_BOT_USER_ID).not.toBe(probe.EXPECTED_BOT_USER_ID);
  });
});
