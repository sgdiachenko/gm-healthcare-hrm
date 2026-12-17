# Plan: AI-TRACE-02 — read-only Notion requirements integration and deterministic verification (pilots: CR-006 Assignment Removal, CR-007 Delete Employee)

Slug: `2026-12-17-ai-trace-notion-read` · Type: design (CI and harness; no product code) · Status: **plan approved by the owner 2026-12-17; S0 done 2026-12-17; S2 (the access probe) **verified 2026-12-17** (PR #26 merged `810cc4a`, hosted run 50039796982 passed); S3 planned below and waits for the owner's approval; S3 and S4 not started** · Jira: KAN-3 (child of KAN-1) · Draft CR: CR-007 in Notion
Baseline: the folder in the "Approved baseline" row of `docs/sdd-profile.md` (the verifier reads it; this slice does not change it) · API design sections: n/a

Sources: Jira KAN-1 (epic), KAN-2 (Done); Notion "AI-TRACE-01 — Implementation Playbook & Delivery Log" (sections 8, 11-13), "AI Enablement & Developer Experience" (AI-BROWNFIELD-01), CR-006 page; `docs/plans/2026-12-16-ai-trace-ci-smoke.md` (D1-D11, H1-H9); `docs/harness/delivery.md` Phase 4 and 6; `docs/plans/ac-map.md`; `docs/product/change-requests.md`.

## What exists and what does not (read 2026-12-17)

| Piece | State |
| --- | --- |
| Hosted Claude Code smoke, environment `ai-trace` (main only), no-artifact rule, failure-only diagnostic | done, run 50026217475 passed |
| Secret `NOTION_API_TOKEN` in `ai-trace` | exists; authenticated from a hosted runner in run 50039796982 (S2 verified); its value was never read by the agent |
| Notion Reader integration "GM HWM — AI-TRACE Reader" | Read content only; page access for Feature Specification v0.2, CR-006 and CR-007; S2 read the metadata of all three from a runner and matched the pinned bot id. Absence of access to anything else is **not** independently verified (see S2 result) |
| Independent verification | local only: `plan-verifier` agent, `docs/plans/ac-map.md`, `eval:static`; no hosted verifier, no Notion-to-Git comparison |
| Evidence report | none; per-slice `*.evidence.md` and `*.verification.md` are hand-assembled |
| **Delete Employee as a requirement** | **does not exist as an approved requirement** (owner-approved draft CR-007 created 2026-12-17, discovery only): no FR/BR/AC in v0.2.4, no contract operation (`/departments/{id}/employees` is `GET` only), no code, no Feature Board card, no CR. v0.2.4 states "employee directory is read-only" and "no employee-management CRUD" for the original slice. The Notion harness page (AI-BROWNFIELD-01) says to start with it "only if compatible with current work" and "do not assume deletion semantics" |
| CR-006 (assignment removal) | approved 2026-12-14, FR-008, BR-013, AC-023-029 in v0.2.4; all seven rows `not started` in `ac-map.md`; implementation is PR #22 (open, not on `main`); the Notion CR holds approved prose, the AC rows live in Git |

State re-read on 2026-12-17 (after the owner's approval, not from the earlier snapshot): `origin/main` = `8d238c7`; PR #22 is **OPEN**, not draft, head `9379f48`, base `main`, checks `contract`, `core-api`, `static`, `web` all SUCCESS, last updated 2026-12-16; `docs/sdd-profile.md` "Approved baseline" row = `docs/product/v0.2.4/`; `docs/plans/ac-map.md` rows AC-023 to AC-029 are all `not started` on `main`; CR-006 is approved (2026-12-14) with implementation pending. These values change the day PR #22 merges, so S5 re-reads them instead of trusting this table.

Consequence: a Delete Employee run can only end in "no approved requirement". That is a valid outcome of the pipeline but cannot show requirement-to-test verification. The plan therefore runs one pipeline on two scenarios (D2).

## Scope

- In scope: a trusted manual hosted job that (1) reads one Notion page through a read-only integration, (2) compares what it read with what Git pins, (3) verifies the Git side deterministically against the approved baseline, the AC map and the recorded evidence mode, (4) writes a sanitized evidence report to the job summary. Requirements → Independent Verification → Evidence Report, end to end, on the hosted runner.
- Out of scope: any Notion or Jira write, webhooks, automatic post-merge trigger, AI semantic analysis (a later slice), approval workflow, the Delete Employee implementation itself, any change to an approved requirement or snapshot, PR #22.
- Rows in scope: AC-023-029 / FR-008 / BR-013 as the **read-only subject** of scenario 1 (reported, never changed); Delete Employee (CR-007) has no FR, BR or AC and gets none from this slice. No Claude token and no LLM inference: Deterministic First, AI Where Necessary; semantic analysis is the next slice.

## Decisions (proposed; owner approves D1-D3)

- D1 The reader is a zero-dependency script (`fetch` of Node 24, one fixed host `api.notion.com`, pinned `Notion-Version`), run in its own workflow with **only** `NOTION_API_TOKEN`. It does not receive the Claude token, and the Claude job does not receive the Notion token (least privilege; two secrets, two jobs). Rejected: reusing the smoke workflow (it would hand both secrets to one job); the Notion MCP server (needs a model and a wider scope); a webhook service (hosting, auth, cost).
- D2 (approved) **One pipeline, two scenarios, not two systems.** Scenario 1, CR-006 / Assignment Removal: a real approved requirement; shows Requirements → Implementation → Tests → Evidence; every stage gets real data and the honest result today is "source matches Git, rows not started on `main`, PR #22 open". Scenario 2, Delete Employee (CR-007, Draft): a real potential feature, not only a synthetic test; shows Missing Requirements → Open Questions → Human Decision Required; the pipeline reports that no approved requirement exists, lists the open decisions as counts and ids, assigns no FR, BR or AC and gives no verdict. The Delete Employee implementation and its verification are a later slice after an approved CR.
- D3 Where the pin lives: the existing CR entry in `docs/product/change-requests.md` already has a "Notion page and revision" field. Fill it for CR-006 (page id, `last_edited_time`, 12-hex prefix of the SHA-256 of the normalized approved-behavior section). No new registry file, no parallel config system. The page ids the reader may fetch come from that field, never from data returned by Notion.
- D4 The report is the job summary only (public repository: ids, class names, numbers, 12-hex hashes; **no Notion prose, titles of private pages, or error bodies**). No artifact upload, no `show_full_output`, no debug. Publishing to Notion waits for a separately scoped write integration (not configured, not approved).
- D5 **Two separate results.** *Execution status*: did the workflow run to the end and produce a report (success or failure of the job). *Business verification verdict*: per requirement, what the evidence supports. Finding a missing, unapproved or ambiguous requirement is a **successful execution** with a non-passing verdict; it is never a PASS as a confirmed implementation. Verdict classes (fixed list, tested): per source `SOURCE_MATCH`, `SOURCE_CHANGED_AFTER_APPROVAL`, `SOURCE_DRAFT`, `SOURCE_UNREACHABLE` (numeric code only); per requirement or AC `NOT_STARTED`, `PARTIAL (owed mode)`, `MET`, `NOT_MAPPED`, `ID_NOT_IN_BASELINE`, `NO_APPROVED_REQUIREMENT`, `OPEN_QUESTIONS (count)`. Rules: a merge is not verification; a test that exists is not a test that ran and passed; mock evidence is not api-live evidence; the hosted job reaches `static` mode only, so PostgreSQL-integration, authorization and concurrency rows stay `PARTIAL (owed api-live)`; green CI is never "verified". A changed source is drift to review, not a defect.
- D6 The verifier is a pure function over text (profile row, AC map rows, CR entry, reader result) with fixtures. It is independent of the reader and of the author of the report: the closing review uses `plan-verifier` and `security-reviewer` as in KAN-2.
- D7 No Claude token and no model call in this slice; the job receives `NOTION_API_TOKEN` only. Rejected: a semantic comparison now (needs the Claude token in the same environment and a credible prompt-injection story for private Notion text), left for the next slice.
- D8 Maintenance items, not scope: the Jira workflow gives the `Done` status the category "In Progress" and `Ready for QA` the category "Done" (administrative nuance, the workflow is not changed here); the Atlassian MCP V1 endpoint (H11) was migrated to V2 on 2026-12-17, as a separate maintenance operation (evidence #23 of the KAN-2 plan); the category mismatch stays a note, not work in KAN-3.
- ADR tasks: none expected; if D3 changes the CR template, note it in `change-requests.md`, not an ADR.

## Owned paths

- `evals/scripts/ai-trace-notion-read.mjs` — new in S2 (the probe; grows into the reader in S3); `evals/scripts/ai-trace-verify.mjs`, `evals/scripts/ai-trace-report.mjs` (or one module if small) — S3, not started
- `.github/workflows/ai-trace-notion-probe.yml` — new in S2, manual dispatch with no inputs, `main` only, fixed `environment: ai-trace`; the requirements workflow of S4 is separate and not started
- `evals/src/ai-trace-notion-probe.test.ts` — S2: workflow guard, request shape, result classes, canary leaks, token handling, capability surface; the verifier matrix and seeded negatives come in S3
- `docs/product/change-requests.md` — CR-007 Draft row and entry (done 2026-12-17); in S2/S5 fill the "Notion page and revision" pin for CR-006 and CR-007 (no wording change to an approved requirement)
- `docs/sdd-profile.md` (Paths row), this plan and its evidence file, root `INSIGHTS.md`

## Steps

Acceptance criteria are the Jira KAN-3 list AC1-AC9 (Jira is the source; not copied here). Mapping: S2 → AC1, AC6, AC7; S3 → AC2-AC5, AC7; S4 → AC6; S5 → AC8; S6 → AC9.

### S0 — Owner prerequisites (no code, before S2)
Minimal permissions, no token value is ever read, pasted or printed.
1. **Check the integration's capabilities.** Notion → Settings → Connections (or `notion.so/profile/integrations`) → the internal integration "GM HWM — AI-TRACE Reader" → Capabilities: only **Read content** is on; Insert content, Update content, Read comments, Insert comments and user information stay off. Change nothing else.
2. **Connect it to the CR-006 page only.** Open "CR-006 — Remove a confirmed assignment" → `•••` (top right) → **Connections** → search "GM HWM — AI-TRACE Reader" → select it → confirm. The page has no child pages; a connection also covers child pages, so connect leaf pages, never a parent such as a teamspace or "Product Management".
3. **Connect it to the CR-007 draft page only.** Open "CR-007 — Delete an employee (discovery draft)" (row of the Change Requests database; do **not** connect the database or the Feature Board) → `•••` → Connections → the same integration → confirm.
4. **Check the access list.** In the integration's **Access** tab (or Settings → Connections → the integration → access) the list should show the pages from the playbook (Feature Specification v0.2, the original connection), CR-006 and CR-007, nothing wider. Remove anything you do not want a hosted job to read.
5. **Secret.** GitHub → Settings → Environments → `ai-trace` → the secret `NOTION_API_TOKEN` is the Reader integration's token. If you are not sure it is, re-create it from the integration's "Internal Integration Secret" by pasting it into the GitHub UI only (never into chat, files or a terminal history), then delete nothing else. Do not add a repository-level secret.
6. **Approve this plan** (review the open decisions in "Risks and open questions"). I then create nothing in Notion beyond what is already there.
- **Done 2026-12-17 (owner report, no value shared):** the Reader has only Read content (update, insert, comments and agents off, confirmed on a screenshot); page access is saved for Feature Specification v0.2, CR-006 and CR-007, no parent pages or databases; GitHub Environment `ai-trace` allows `main` only, the administrator bypass is unchecked, no Environment variables, `CLAUDE_CODE_OAUTH_TOKEN` and `NOTION_API_TOKEN` exist (the latter last updated two days earlier). The token was not re-created and its value not checked; whether it belongs to this integration is unverified until the S2 run.
- evidence: manual (owner)

### S1 — Draft the Delete Employee change request (done 2026-12-17, Notion)
- files: Notion CR page `https://app.notion.com/p/439f4f9ac80e81b095bcee460ad130e7` (status Draft, 15 open questions); the Draft row and entry for CR-007 in `docs/product/change-requests.md`. No FR, BR or AC, no snapshot, no contract or code change.
- done: the questions cover delete versus deactivate versus archive, future and historical assignments, insert-only history, audit trail, privacy, retention, authorization, impact preview, explicit confirmation, concurrency and reversibility; GDPR and German-law questions are marked as needing separate research, with no legal conclusion; the page says it does not change the approved baseline or authorize implementation.
- evidence: manual (the page); the owner decides the answers

### S2 — Notion access probe (refined by the owner 2026-12-17; **verified 2026-12-17**)
- files: `evals/scripts/ai-trace-notion-read.mjs`, `.github/workflows/ai-trace-notion-probe.yml`, `evals/src/ai-trace-notion-probe.test.ts`, `.github/workflows/harness-static.yml` (trigger path), `docs/sdd-profile.md` row
- goal: confirm authentication, the integration's identity, page-level access and safe execution of Notion API requests on a GitHub-hosted runner. Nothing about content.
- scope (owner's refinement): `GET /v1/pages/{id}` for exactly three pages (Feature Specification v0.2, CR-006, CR-007) and `GET /v1/users/me` for the bot identity. **No blocks, no pagination, no content normalization, no hashing, no semantic analysis**; a hash of metadata is not content integrity, the content hash arrives in S3.
- output (allowlist): page ids from the constant list, status classes (`200`, `400`, `401`, `403`, `404`, `409`, `429`, `500`, `502`, `503`, `504`, else `other`, plus fixed error words `timeout`, `redirect`, `network`, `too-large`, `bad-json`, `bad-content-type`, `bad-shape`), a `last_edited_time` that passed a strict timestamp check, and an identity status `match`, `mismatch`, `unverified` or `unavailable`. No name, workspace, title, property, header or body.
- identity (owner decision 2026-12-17: a condition of success): the expected bot user id is a constant in the script; the probe never prints the id it receives. `match` is the only identity result that can succeed; `mismatch`, `unavailable` (for example `users/me` refused with the minimal capabilities) and `unverified` (no pin) all fail the run, with the status code as the safe diagnostic. Permissions are not widened. The id was read once, locally, by the owner (Q7) on 2026-12-17 and pinned in `EXPECTED_BOT_USER_ID`; whether the pinned value is the right one is proven only by the hosted run (a wrong pin gives `identity=mismatch` and a failed run).
- hardening: pinned `Notion-Version` (2022-06-28), `AbortSignal.timeout` of 10 s, response body capped at 1 MiB, `redirect: "error"` plus a host check on the response URL, error bodies never read, thrown errors reduced to a fixed class, strict token pattern (a quoted, spaced, newline-terminated or Bearer-prefixed token sends no request), no retries, no Claude token, one secret in one step.
- exit: 0 only when all three pages answer 200 with a valid timestamp **and** `identity=match`; 1 otherwise (an access or identity problem is the finding this probe exists to show; the class line says which).
- done-when: unit and static tests pass; canary leak tests, a capability guard and targeted mutation checks (evidence file) prove the guarantees; independent `security-reviewer`; then, after the owner merges, one manual dispatch on `main` and a full log review (S5-style).
- evidence: unit + mutation (static); manual (runner) owed until the dispatch

### S2 result (verified 2026-12-17)
- Run `https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50039796982`: manual dispatch on `main`, merge commit `810cc4a3f7d71b25f4fcda4bca7f8f86c24d5c5c` (PR #26), fixed environment `ai-trace`, no inputs; job success, 7 steps successful, 0 artifacts. The probe printed `page=feature-spec-v0.2 http=200`, `page=cr-006 http=200`, `page=cr-007 http=200`, `identity=match http=200` and `result=ok pages_ok=3 pages=3 identity=match`; `NOTION_API_TOKEN` is masked. The owner cross-checked it independently through a GitHub connector.
- Full log reviewed for leaks (evidence #10): 0 matches for token patterns, no bot id, no name, workspace, title, property or page text; the only Notion-derived values are the three page ids (already public in Git), status codes, three timestamps and the identity word. The job summary could **not** be read independently: the API exposes no job summary (check-run output and annotations are empty), so it is covered by the same validated values and tests, and the owner can look at the Summary tab once.
- What it proves: the token authenticates from a GitHub-hosted runner; the Reader can read the metadata of the three agreed pages; `users/me` works with Read content only and returns the pinned bot; the log carries nothing but allowlisted values.
- What it does **not** prove: that the integration has no access to other resources. The probe only asked for the three named pages and never tried another one. The authoritative scope is the integration's Access list in Notion (checked by the owner on 2026-12-17); an independent spot check is proposed in S3 as a negative control (Q17).
- Observation O1: the probe reported `last_edited_time` 2026-12-17T10:26Z for CR-006 and CR-007 and 2026-12-15 for the Feature Specification page. The CR-006 text I read on 2026-12-17 matches the text of 2026-12-14, so the new timestamp most likely comes from connecting the integration in S0 (hypothesis from three data points, not proven). `last_edited_time` is therefore **not** a drift signal; S3 uses a content hash.
- Open and unchanged: R9 (archived pages, decided in S3), R10 (public `last_edited_time`, accepted for the pilot), H1 and H2 (reviewer on `ai-trace`, CODEOWNERS), hosted run of the diagnostic-style paths (timeouts, 429) is covered by unit tests only.

### S3 — Notion content reader and deterministic requirements verifier (PROPOSED 2026-12-17; not approved; nothing implemented)

**Goal.** The smallest path to a first business-facing Verification Report: read the *approved statement* of CR-006 from Notion, prove it is unchanged against a pin in Git, combine it with the approval status, the AC map and the recorded evidence modes, and report CR-007 honestly as "no approved requirement, N open questions". No Claude token, no LLM, no new Notion permission, no private text in any public log.

**State re-read on 2026-12-17 after the S2 run** (not from the earlier snapshot): `origin/main` `810cc4a`; PR #22 **OPEN**, not draft, head `9379f48`, `contract`, `core-api`, `static` and `web` SUCCESS, last updated 2026-12-16; "Approved baseline" row `docs/product/v0.2.4/`; AC-023 to AC-029 all `not started` in `docs/plans/ac-map.md`; CR register in Git: CR-006 "Approved 2026-12-14; implementation pending", CR-007 "Draft"; the Notion text of CR-006 is the approved text of 2026-12-14 (status line, Reason, Current behavior, Approved behavior, Technical decisions, Research note, Impact); CR-007 is Draft with 15 numbered open questions. These values change when PR #22 merges, so every run re-reads them from `main` and the report never queries PR state (that would need a wider token permission).

**Five separate dimensions** (the report never collapses them into one word):

| Dimension | Values | Comes from |
| --- | --- | --- |
| Source integrity | `SOURCE_MATCH`, `SOURCE_CHANGED`, `SOURCE_NOT_PINNED`, `SOURCE_ARCHIVED`, `SOURCE_UNSUPPORTED` | hash of the approved statement in Notion against the pin in Git |
| Approval status | `APPROVED`, `DRAFT`, `UNKNOWN`, `CONFLICT` | the leading `Status:` keyword of the Notion page, cross-checked with the CR register in Git |
| Implementation status (per AC) | `NOT_STARTED`, `PARTIAL`, `MET_RECORDED`, `NOT_MAPPED`, `ID_NOT_IN_BASELINE` | `docs/plans/ac-map.md` on `main`, IDs from the baseline folder named in the profile |
| Evidence mode (per AC) | required (U, M, L) against reached | the AC map columns |
| Verification verdict | `NO_APPROVED_REQUIREMENT`, `SOURCE_NOT_VERIFIED`, then per AC the implementation status or `EVIDENCE_INCONSISTENT` | derived by the rules below |

Execution status is separate again: the job is red only when the run itself could not complete (a page unreachable, 429 not recovered, a malformed or oversized response, a timeout, an identity that does not match). Any business verdict, including drift and "no approved requirement", leaves the job green and is shown in the report. Whether some verdict should ever block a merge is a later gate slice.

**Verdict rules (first match wins, deterministic).**
1. Approval is not `APPROVED` → `NO_APPROVED_REQUIREMENT` (CR-007 today). A pin is not accepted for a Draft.
2. Source integrity is not `SOURCE_MATCH` → `SOURCE_NOT_VERIFIED`, naming the integrity value.
3. Per AC: not in the baseline → `ID_NOT_IN_BASELINE`; no AC-map row → `NOT_MAPPED`; `not started` → `NOT_STARTED`; `partial` → `PARTIAL` with the owed mode; `met` with mode reached at least the required mode → `MET_RECORDED`; `met` with a lower mode reached → `EVIDENCE_INCONSISTENT`.
4. The vocabulary has **no PASS**. `MET_RECORDED` means the AC map and its evidence file record it; the hosted job does not re-run product tests (they need PostgreSQL and a browser), so a merge is not verification, an existing test is not a passing test, and mock evidence is not api-live evidence. The hosted runner reaches `static` mode only.

**What part of the Notion requirements is hashed and compared.** Only the blocks under the heading **"Approved behavior"** of the CR page (the normative business statement), up to the next heading of the same or a higher level. Not hashed: the title, page properties, the `Status:` paragraph (parsed separately, keyword only), Reason, Current behavior, Technical decisions, Research note, Impact. Reason: the hash must move when the approved intent moves and stay still when context is edited. The AC rows stay in Git (`docs/product/v0.2.4/`, stable IDs AC-023 to AC-029) and remain the engineering truth: the hash proves that the Notion statement is the one the owner pinned, **not** that the AC rows match its prose; that reconciliation stays a human step (R3). The Feature Specification v0.2 page is not read beyond its S2 access check: it is stale against v0.2.4 by design and is out of scope.

**Normalization v1** (versioned, deterministic, documented in the script header and pinned as `norm=v1`): supported blocks `paragraph`, `heading_1/2/3`, `bulleted_list_item`, `numbered_list_item`, `quote`, `callout`; text is the concatenation of each block's `plain_text` pieces (annotations, colors, links, block ids and timestamps are ignored, so formatting or re-segmenting does not change the hash); Unicode NFC; non-breaking and zero-width spaces mapped or removed; whitespace runs collapsed; one line per block with a type prefix (`#`, `##`, `###`, `-`, `1.`); nested items indented two spaces per level; lines joined with `\n`; SHA-256 of the UTF-8 bytes. Any other block type inside the section (table, toggle, code, embed, synced block, child page or database, unsupported) gives `SOURCE_UNSUPPORTED` with the fixed type word, and the reader never follows a child page or database. A rule change bumps `norm=` and needs a new pin.

**Bounded block reading.** `GET /v1/blocks/{id}/children` with `page_size=100`; pagination follows `next_cursor` for at most 5 pages (500 blocks) per page; nesting depth at most 3 and only for list items; at most 30 requests per run; at least 350 ms between requests (Notion allows about 3 per second on average); one retry on 429 honoring `Retry-After` capped at 10 s, otherwise an execution failure; 120 s overall timeout; the S2 limits stay (pinned `Notion-Version`, 10 s per request, 1 MiB per response, `redirect: "error"`, error bodies never read). A cursor or a block id that came from Notion is validated (cursor `^[A-Za-z0-9_=-]{1,200}$`, id a lowercase UUID) and used only inside the path or query of the fixed origin, so Notion data cannot choose a host or a path outside `/v1/blocks/{uuid}/children` and `/v1/pages/{uuid}`.

**Archived and trashed pages (R9, proposed rule).** A page object with `archived: true` or `in_trash: true` gives `SOURCE_ARCHIVED`: no blocks are read, approval is `UNKNOWN`, the verdict is `SOURCE_NOT_VERIFIED`, and it can never match. A 404 or 403 on a block request after a 200 on the page is an execution failure, not a verdict. S3 checks on the first hosted run that the pinned `Notion-Version` 2022-06-28 returns these fields (R8).

**Approval status rule.** The first block's text must start with `Status:`; the next word, case-insensitively, `Approved` → `APPROVED`, `Draft` → `DRAFT`, anything else → `UNKNOWN`. It is compared with the CR register row in Git (`Approved…` or `Verified…` against `Draft`); a disagreement is `CONFLICT` and is never read as approved. Nothing else from that paragraph is used or printed. The structured `Status` property of the CR register in Notion would be cleaner but needs the Reader connected to another page, which is a wider permission and is not proposed.

**Pin (human in the loop, trust on first use).** Machine-readable line in the existing CR entry of `docs/product/change-requests.md`, next to the "Notion page and revision" field: `- Notion pin: page=<uuid> section="Approved behavior" norm=v1 sha256_16=<16 hex> pinned=<date> by=<role>`. The first hosted run prints `SOURCE_NOT_PINNED` and the first 16 hex characters of the section hash (a hash of a long private statement; a section shorter than 200 normalized characters is refused so a short text cannot be guessed from its hash). The owner reads the section in Notion, confirms it is the approved text, and a docs-only PR adds the pin. The next run shows `SOURCE_MATCH`. The first pin is only as trustworthy as that human check (R16).

**Report (job summary, public repository).** One block per CR with the five dimensions as a table, a fixed-phrase "next step" and a short legend: for CR-006 the AC IDs with `NOT_STARTED` and required mode; for CR-007 `NO_APPROVED_REQUIREMENT`, "Human decision required" and the count of open questions (the number of numbered items under the heading that starts with "Open questions"; no text). Allowed values only: CR and AC IDs (public in Git), fixed words, numbers, the 16-hex prefix, the evidence file path. No Notion prose, titles, mentions, comments or error bodies. Publishing the report to Notion needs a separately scoped write integration and H1 first, so it is not in this slice.

**Reuse, not a parallel system.** The probe in `evals/scripts/ai-trace-notion-read.mjs` grows into the reader (same fixed origin, same hardening, same output guard); the verifier and the report renderer are one pure module `evals/scripts/ai-trace-verify.mjs` over text inputs (profile row, baseline folder, AC map, CR register, reader result); the pin lives in the existing CR entry; evidence stays in `ac-map.md` and the per-slice evidence files; the workflow reuses the KAN-2 and S2 pattern. The guard test of S2 ("no blocks, no pagination, no hashing, no `crypto`") is **replaced deliberately** by an allowlist for exactly: `GET /v1/pages/{uuid}`, `GET /v1/users/me`, `GET /v1/blocks/{uuid}/children?page_size=100[&start_cursor=…]`, `createHash("sha256")`, `String.prototype.normalize("NFC")`, reading the repository files named above, and the bounds. Everything else stays forbidden.

**Acceptance criteria (S3 and S4; KAN-3 AC1 to AC9 remain the umbrella).**
- S3-AC1 The reader fetches blocks only for the named pages, with all bounds above, pagination, validated cursors and ids, and no recursion into child pages or databases.
- S3-AC2 Normalization v1 is deterministic and covered by golden fixtures: formatting, re-segmenting and whitespace changes keep the hash; a one-word change moves it; an unsupported block gives `SOURCE_UNSUPPORTED`.
- S3-AC3 Only the "Approved behavior" section is hashed; the pin is read from the CR entry; an unpinned CR is `SOURCE_NOT_PINNED`; a Draft can never be pinned.
- S3-AC4 `archived` and `in_trash` give `SOURCE_ARCHIVED` and never match.
- S3-AC5 Approval comes from the fixed keyword and the Git register; a disagreement is `CONFLICT`; CR-007 is `NO_APPROVED_REQUIREMENT`.
- S3-AC6 The verifier reports the five dimensions separately; the vocabulary has no PASS; `MET_RECORDED` needs recorded evidence at the required mode; seeded negatives (stale hash, draft, missing mapping, ID absent from the baseline, row in a stale folder, archived, unsupported block, conflict) run on an isolated synthetic fixture directory and never edit an approved file.
- S3-AC7 The report goes to the job summary with allowlisted values only; canary tests plant text in every Notion block field, mention, rich-text annotation and error body and prove nothing reaches output; an unsafe row is replaced by fixed words.
- S3-AC8 The S2 constraints hold (minimal permissions, one secret in one step, fixed origin, no redirects, no artifacts, no Claude token, pinned actions, fixed `environment: ai-trace`, main only); the capability guard is updated by the allowlist above; targeted mutation checks cover each new guard; independent `security-reviewer` and `plan-verifier`; `pr-self-review`.
- S4-AC1 Hosted run 1: CR-006 `SOURCE_NOT_PINNED` with the hash prefix and `NOT_STARTED` for AC-023 to AC-029; CR-007 `NO_APPROVED_REQUIREMENT` with the open-question count. Hosted run 2 after the pin: CR-006 `SOURCE_MATCH`. Full log and summary read for leaks. Optional negative control (Q17).

**Minimal path to the first business-facing report.**
1. PR-S3 (reader extension, normalization, hash, verifier, report renderer; pure code with fixtures and tests; no workflow change). Review, merge.
2. PR-S4 (`.github/workflows/ai-trace-requirements.yml`, CLI wiring, docs). Review, merge. Hosted run 1 produces the first report: CR-007 complete and honest, CR-006 `SOURCE_NOT_PINNED` with the hash prefix and the AC table.
3. Docs-only pin PR after the owner confirms the Notion text. Hosted run 2 produces the first complete report. After PR #22 merges and the AC map moves, the same report changes: that is the live requirements-to-implementation demonstration.
S3 and S4 could be one PR to save a round trip, at the price of a larger security review (Q15).

**Optional negative control (Q17).** One further `GET /v1/pages/{uuid}` for a page the owner knows is **not** shared with the Reader (for example a parent page), expecting `404`; a `200` would be reported as an execution failure ("access wider than agreed"). It is a spot check, not proof that nothing else is reachable; the Access list in Notion stays the authority.

**Questions for the owner (answers needed before S3 starts).**
- Q8 Pin length: 16 hex characters (64 bits) instead of the 12 of D3? Recommended.
- Q9 Approval status from the leading `Status:` keyword plus the Git register (recommended), or connect the Reader to the Notion CR register row (wider access, not recommended)?
- Q10 Hash only the "Approved behavior" section of CR-006 (recommended), or also "Current behavior"?
- Q11 Archived and trashed pages: `SOURCE_ARCHIVED`, never a match, approval `UNKNOWN`. Confirm?
- Q12 Job exit: red only for execution failures; business verdicts never fail the job in this slice. Confirm?
- Q13 Keep `Notion-Version` 2022-06-28 for blocks, and verify the `archived` / `in_trash` fields on the first hosted run?
- Q14 Report location: job summary only for now; Notion publication in a later slice with its own write integration and H1. Confirm?
- Q15 One PR for S3 and S4, or two (recommended: two)?
- Q16 Private requirement text will be processed in memory on a GitHub-hosted runner of a public repository, never stored or printed. Acceptable for this synthetic pilot?
- Q17 Add the negative control, and which page is known to be unshared?

### S4 — Workflow and wiring (not started)
- files: `.github/workflows/ai-trace-requirements.yml` (new), CLI wiring in the reader, `harness-static.yml` trigger path, profile row; done-when: `workflow_dispatch` only, no inputs, `main` only, fixed `environment: ai-trace`, `contents: read`, checkout of `/docs/` and `/evals/scripts/` only, SHA-pinned actions, only `NOTION_API_TOKEN`, no `continue-on-error`, no artifact, no Claude step; static guard as for S2; failure leaves the job red and prints the class only; evidence: static.

### S5 — Hosted runs and log review (not started)
- re-read PR #22, the AC map, the baseline row and the CR status first; dispatch on `main` after merge (run 1, then run 2 after the pin); read the whole log and the summary; record run URLs and merge SHAs; stop on exposure and rotate the secret. evidence: manual (runner).

### S6 — Independent review and close (not started)
- `plan-verifier` (rows AC-023 to AC-029 as reported subject, plan steps), `security-reviewer`, `pr-self-review`; docs: plan, evidence, `INSIGHTS.md`, profile row; Notion playbook entry; Jira KAN-3 comment and transition (KAN-3 closes only when its AC1 to AC9 are met).

## Checks

| Check | Module | Command (from profile) | Mode | Runs in this slice |
| --- | --- | --- | --- | --- |
| Typecheck | harness | `npm --prefix evals run typecheck` | static | yes |
| Static evals | harness | `npm --prefix evals run eval:static` (no model calls, no network) | static | yes |
| Workflow on a runner | — | `workflow_dispatch` on `main` after merge | manual | owed until S5 |

## Review routing

| Role | Applies | Reason / brief focus |
| --- | --- | --- |
| plan-verifier | yes | Reported rows AC-023-029 must not be given a verdict above their mode; plan steps |
| domain-transaction-reviewer | n/a | No scheduling rule, persistence or transaction |
| architecture-reviewer | n/a | No contract or product module change |
| security-reviewer | yes | New secret consumer and outbound host; no prose in a public log; capability guard |
| /code-review | n/a | Harness scripts only; covered by the self-review `security` lane |

## Owed checks

| AC | Missing mode | Owner slice | Reason |
| --- | --- | --- | --- |
| Notion API read on a runner | manual (runner) | S2 | done: run 50039796982 (metadata of three pages, bot identity); blocks and content are owed to S5 |
| Delete Employee against an approved requirement | all | slice after this one | needs an approved CR, snapshot, spec and implementation first |

## Documentation and Notion impact

- Technical docs updated in this slice: plan, evidence, `INSIGHTS.md`, `docs/sdd-profile.md` row, the CR-006 pin in `change-requests.md`. Approved snapshots, contract, ADRs, `ac-map.md`: not changed (the verifier reports them, it does not edit them).
- Notion impact: a draft CR page (S1) and a playbook entry after each observed run; no change to an approved requirement.

## Risks and open questions

- R1 The Reader token's real scope is unknown; the first API call may answer 401/403/404. S0 and the S5 class handle it; do not widen the integration to "make it work" without the owner.
- R2 Public logs: a Notion page holds private business text. Only ids, class names, numbers and 12-hex hashes may print; a hash of short prose could confirm a guess, so only long normalized sections are hashed and the prefix is truncated.
- R3 CR-006 Notion text is prose, not AC rows; the pin covers the approved-behavior section only. Reconciling Notion AC wording with the Git rows is a human step; the report must not "fix" either side.
- R4 PR #22 is open: CR-006 rows will report `NOT_STARTED` on `main`. That is correct, and it changes when #22 merges.
- R5 Delete Employee touches insert-only assignments and the audit trail; its impact map belongs to the later brownfield slice, not here. Do not assume semantics.
- R6 H1 (required reviewer on `ai-trace`) and H2 (CODEOWNERS) from KAN-2 stay open; this slice adds a second secret consumer in the same environment, so decide H1 before any Notion **write** slice.
- Q1-Q4 (answered 2026-12-17): D2 approved with the two named scenarios; CR-007 draft in Notion approved and created; read-only Reader access to the CR-006 and CR-007 pages approved (steps in S0); Jira KAN-3 created under KAN-1.
- Q5 (answered 2026-12-17) The S2 probe runs first and on its own, before S3 and S4; no blocks are read in it.
- Q6 (answered 2026-12-17) CR-007 stays `Draft` with all open questions. KAN-3 does not decide the semantics of Delete Employee; a Product Discovery session (impact analysis, alternatives, Product Owner decisions) follows the first successful end-to-end run. The draft is the real unapproved-requirement scenario for Requirements Ambiguity and Assumption Governance.
- Q7 (answered 2026-12-17) Option (c): the owner reads the bot id once, locally, outside the repository, with a one-off read-only `GET /v1/users/me` whose script reads the token from stdin only and prints only the validated UUID. The token never goes into chat, arguments, shell history, repository files or Claude Code logs, and is not kept. Pin location (chosen, applied 2026-12-17 after the owner supplied the UUID; the value is an identifier, not a credential): the `EXPECTED_BOT_USER_ID` constant in `evals/scripts/ai-trace-notion-read.mjs`, reviewed in a PR and covered by tests; a bot user id is an identifier, not a credential (it cannot authenticate), comparable to the Notion page ids this repository already publishes in 16 documents; the alternative, a GitHub Environment variable, keeps it out of Git but removes review and tests. Identity verification is then a condition of success (see S2). The environment selector input is removed: the workflow uses the fixed `environment: ai-trace`.
- R7 `GET /v1/users/me` may be refused for an integration without user-information capabilities. The probe then fails with `identity=unavailable` and the status code, and the work **stops**: no capability is widened without the owner. The local one-off call in Q7 shows the same refusal before the merge.
- R8 The pinned `Notion-Version` 2022-06-28 is an older stable version; the probe reads only `object`, `id` and `last_edited_time`, which it shares with newer versions. S3 re-checks the choice before it reads content.
- R9 A page in the Notion trash or archive may still answer 200 (`archived` / `in_trash`); the probe only proves access and does not report that state (it is outside the owner's output allowlist). S3 decides how an archived source is reported before it pins a page.
- R10 The job summary and log are public in this repository: they show the three page ids (already public in Git) and the `last_edited_time` of private pages, an accepted owner requirement. The environment selector input was removed (owner decision 2026-12-17): the environment is fixed (`environment: ai-trace`). R10 itself (the public `last_edited_time`) is accepted for the pilot; R9 (archived pages) stays for S3; H1 and H2 stay open.
- R11 Normalization drift: Notion may split or merge rich-text segments or change block types when the owner edits; the hash could move without a change of meaning (a false alarm) or fail to move (a missed change inside an unsupported block). Mitigation: `plain_text` concatenation, golden fixtures, `SOURCE_UNSUPPORTED` for anything not understood, a versioned rule.
- R12 `last_edited_time` is not a drift signal (O1); the content hash is.
- R13 A hash prefix in a public log or in Git could confirm a guess for a short text; a section under 200 normalized characters is refused for pinning.
- R14 Notion rate limits (about 3 requests per second on average): the reader spaces requests, retries a 429 once, and fails the run otherwise.
- R15 Notion data now feeds URLs (cursors, block ids): both are validated and confined to the fixed origin and two path shapes.
- R16 The first pin is trust on first use: it is as good as the owner's reading of the Notion text.
- R17 `MET_RECORDED` is a recorded verdict, not a re-run; the hosted runner reaches `static` mode only.
- R18 The report does not know PR #22's state (no extra token permission); it will change when the AC map on `main` changes.
- R19 The hash proves the Notion statement is unchanged; it does not prove the Git AC rows match its prose (R3).
- R20 Private requirement text passes through a hosted runner's memory (Q16).
- R21 The S2 result does not prove that the integration cannot reach other resources; the Access list is the authority, a negative control is a spot check (Q17).
