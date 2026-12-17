# Plan: AI-TRACE-02 — read-only Notion requirements integration and deterministic verification (pilots: CR-006 Assignment Removal, CR-007 Delete Employee)

Slug: `2026-12-17-ai-trace-notion-read` · Type: design (CI and harness; no product code) · Status: **plan approved by the owner 2026-12-17; S0 done 2026-12-17; S2 (the access probe) implemented with the bot id pinned in PR #26, not yet run on a runner; S3 and S4 not started** · Jira: KAN-3 (child of KAN-1) · Draft CR: CR-007 in Notion
Baseline: the folder in the "Approved baseline" row of `docs/sdd-profile.md` (the verifier reads it; this slice does not change it) · API design sections: n/a

Sources: Jira KAN-1 (epic), KAN-2 (Done); Notion "AI-TRACE-01 — Implementation Playbook & Delivery Log" (sections 8, 11-13), "AI Enablement & Developer Experience" (AI-BROWNFIELD-01), CR-006 page; `docs/plans/2026-12-16-ai-trace-ci-smoke.md` (D1-D11, H1-H9); `docs/harness/delivery.md` Phase 4 and 6; `docs/plans/ac-map.md`; `docs/product/change-requests.md`.

## What exists and what does not (read 2026-12-17)

| Piece | State |
| --- | --- |
| Hosted Claude Code smoke, environment `ai-trace` (main only), no-artifact rule, failure-only diagnostic | done, run 50026217475 passed |
| Secret `NOTION_API_TOKEN` in `ai-trace` | exists by name (owner's screenshot, `gh api` metadata); **value never used, no Notion API call has ever been made** |
| Notion Reader integration "GM HWM — AI-TRACE Reader" | created per the playbook; connected to the Feature Specification v0.2 page only; access to the CR-006 page not verified |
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

### S2 — Notion access probe (refined by the owner 2026-12-17; implemented, not yet run on a runner)
- files: `evals/scripts/ai-trace-notion-read.mjs`, `.github/workflows/ai-trace-notion-probe.yml`, `evals/src/ai-trace-notion-probe.test.ts`, `.github/workflows/harness-static.yml` (trigger path), `docs/sdd-profile.md` row
- goal: confirm authentication, the integration's identity, page-level access and safe execution of Notion API requests on a GitHub-hosted runner. Nothing about content.
- scope (owner's refinement): `GET /v1/pages/{id}` for exactly three pages (Feature Specification v0.2, CR-006, CR-007) and `GET /v1/users/me` for the bot identity. **No blocks, no pagination, no content normalization, no hashing, no semantic analysis**; a hash of metadata is not content integrity, the content hash arrives in S3.
- output (allowlist): page ids from the constant list, status classes (`200`, `400`, `401`, `403`, `404`, `409`, `429`, `500`, `502`, `503`, `504`, else `other`, plus fixed error words `timeout`, `redirect`, `network`, `too-large`, `bad-json`, `bad-content-type`, `bad-shape`), a `last_edited_time` that passed a strict timestamp check, and an identity status `match`, `mismatch`, `unverified` or `unavailable`. No name, workspace, title, property, header or body.
- identity (owner decision 2026-12-17: a condition of success): the expected bot user id is a constant in the script; the probe never prints the id it receives. `match` is the only identity result that can succeed; `mismatch`, `unavailable` (for example `users/me` refused with the minimal capabilities) and `unverified` (no pin) all fail the run, with the status code as the safe diagnostic. Permissions are not widened. The id was read once, locally, by the owner (Q7) on 2026-12-17 and pinned in `EXPECTED_BOT_USER_ID`; whether the pinned value is the right one is proven only by the hosted run (a wrong pin gives `identity=mismatch` and a failed run).
- hardening: pinned `Notion-Version` (2022-06-28), `AbortSignal.timeout` of 10 s, response body capped at 1 MiB, `redirect: "error"` plus a host check on the response URL, error bodies never read, thrown errors reduced to a fixed class, strict token pattern (a quoted, spaced, newline-terminated or Bearer-prefixed token sends no request), no retries, no Claude token, one secret in one step.
- exit: 0 only when all three pages answer 200 with a valid timestamp **and** `identity=match`; 1 otherwise (an access or identity problem is the finding this probe exists to show; the class line says which).
- done-when: unit and static tests pass; canary leak tests, a capability guard and targeted mutation checks (evidence file) prove the guarantees; independent `security-reviewer`; then, after the owner merges, one manual dispatch on `main` and a full log review (S5-style).
- evidence: unit + mutation (static); manual (runner) owed until the dispatch

### S3 — Verifier and report
- files: `evals/scripts/ai-trace-verify.mjs`, `ai-trace-report.mjs`, tests
- covers: D5, D6
- done-when: matrix tests for every class; seeded negatives on an **isolated synthetic fixture directory** (stale hash, draft, missing mapping, ID absent from the baseline, row in a stale folder), never by editing an approved file; the baseline folder is read from the profile row, never hard-coded; summary text passes an allowlist guard like `formatLine`.
- evidence: unit + mutation

### S4 — Workflow
- files: `.github/workflows/ai-trace-requirements.yml`
- done-when: `workflow_dispatch` only, `main` only, `environment: ai-trace`, `contents: read`, SHA-pinned actions, only `NOTION_API_TOKEN`, no `continue-on-error`, no artifact, no Claude step; static guard as for the smoke workflow; failure leaves the job red and prints the class only.
- evidence: static

### S5 — First hosted run and log review
- runbook as KAN-2: first re-read PR #22, the AC map, the baseline row and the CR-006 Notion status (they may have changed), then dispatch on `main` after merge, read the whole log, check for token patterns and Notion text, record run URL and merge SHA. First run is allowed to end in `SOURCE_UNREACHABLE`; that is a real result to record, and the class says whether it is a connection (403/404) or a token (401) problem.
- evidence: manual (runner)

### S6 — Independent review and close
- `plan-verifier` (rows: AC-023-029 as reported subject, plan steps), `security-reviewer` (third-party host, token handling, log content), `pr-self-review`; docs: plan, evidence, `INSIGHTS.md`, profile row; Notion playbook entry; Jira KAN-3 comment and transition. Hosted diagnostics for the new job reuse the KAN-2 rule: classes and numbers only.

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
| Notion API read on a runner | manual (runner) | S5 | never performed; the playbook marks it unverified |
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
