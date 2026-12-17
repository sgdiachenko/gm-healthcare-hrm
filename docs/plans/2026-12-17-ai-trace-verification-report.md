# AI-TRACE-01: automatic Verification Report (plan and evidence)

Goal: a BA/PO sees the verification result of a pull request in Notion **before merge**, while they can still influence the integration decision. No new verifier, no model call, no parallel evidence system: the existing deterministic verifier and the existing engineering evidence feed one report.

## Decisions

- **Trigger.** `pull_request_target` is blocked by default in public repositories since 2026-12-02 unless an Actions event policy allows it; that policy is an owner setting and is not changed here. An unprivileged `pull_request` workflow (`ai-trace-pr-event.yml`, no permissions) signals; `ai-trace-report.yml` runs on `workflow_run` from the default branch. Same-repository, non-draft pull requests only.
- **Pull request as data.** Nothing of the PR is checked out or run. Its number comes from the event; state, head, description, files, AC map and evidence are read through the GitHub REST API (GET, one fixed origin) and parsed with fixed patterns. The page that may be written is a constant (CR-006 only; CR-007 stays read-only and the Writer must get 404 on it).
- **PR to CR.** The description has the line `Verification-CR: CR-006`; anything else is ignored.
- **Trust anchors stay on `main`:** the pin, the CR register, the baseline and the verifier code. The PR supplies only the recorded evidence (AC map, evidence file).
- **Freshness.** The evidence file carries `Evidence revision: <sha>`. Evidence is CURRENT when that is the head, or when only the slice's own records (its evidence file, its verification file, `docs/plans/ac-map.md`) changed after it; this covers the commit that records the SHA. Any other change, including requirements, specs, plans, the contract and code, makes it STALE. A missing or incomparable revision is never current.
- **Statuses.** Delivery: `IN_REVIEW`, `MERGED`. Verification: `NOT_VERIFIED`, `STALE`, `PARTIAL`, `RECORDED_MET`. Recorded evidence is reported separately from independently confirmed results (none: AI-TRACE does not re-run product tests). A merge adds no evidence and never raises the status; if a PR file differs in the merge commit the evidence is STALE (`INTEGRATED_DIFFERS`).
- **One report per CR.** The key is the CR id; the head SHA is a changing attribute. The report is one toggle block with a machine-readable marker. A repeated run writes nothing (same digest); an older event, or an open event after a merge, never overwrites a newer result; the new block is created before the old one is removed, and a leftover duplicate is removed on the next run.
- **Two jobs, two integrations.** `verify` (environment `ai-trace`, Reader) and `publish` (environment `ai-trace-writer`, Writer) exchange one validated JSON report. The first run replaces the manual report of 2026-12-17 (strict conditions in `findLegacy`; Notion keeps the deleted blocks in trash).

## Two slots, and base drift (owner decision 2026-12-17)

The CR page holds at most two managed blocks that are never mixed: **Verification Report** (delivered, the merged pull request) and **Verification Report — pending change** (one open pull request, with a note that it does not change the delivered state). A pending report never touches or deletes the delivered one (nor the manual report); when its pull request merges it becomes the delivered report and the pending block is removed. The manual report is replaced only by a delivered report. After a merge, evidence is also STALE when the base branch changed since the branch was cut, in any file except `docs/retros/` and `INSIGHTS.md` files (`BASE_CHANGED_UNCONFIRMED`), or when that cannot be judged (`BASE_DRIFT_UNKNOWN`); an up-to-date branch is unaffected.

## Follow-up after the independent check of PR #31 (owner, 2026-12-17)

1. The digest covers what the evidence says, not the run link, so a new workflow run with unchanged evidence writes nothing. 2. A pull request closed without a merge retires its own pending report (`retirePending`: only an `IN_REVIEW` block of that PR, re-checked closed just before the delete; the delivered and manual reports stay). 3. One concurrency group `ai-trace-report` serializes every run, because all runs touch the shared CR report; GitHub keeps one pending run per group, so a dropped run is repaired by the next event of that pull request. 4. The delivered slot follows the actual merge order (`merged_at` of the pull request, stored in the marker), not the time a run generated its report: a late run of an older merge is skipped (`older-merge`).

## Security review (independent `security-reviewer`, 2026-12-17)

No CRITICAL or HIGH finding. Fixed: adoption of the manual report now needs its known headings and its closing note (M1); an open pull request never replaces a merged report (M2; see the two slots below); concurrency per pull request (M4); an event whose head is not the current head is dropped (M5); wording says the revision is *claimed* by the evidence file (M6); compare uses 100 per page and refuses a full page (L1); publish re-checks that the PR is still open (L3); plain URLs are removed from untrusted notes (L4); a failure to collect is a red run, expected skips are green.

Accepted and recorded: (M3) a skipped or failed run leaves the previous report on the page, visible as a red run, not rewritten; (M6) a write-access author can claim a revision and record MET in the AC map, so `RECORDED_MET` and `CURRENT` mean recorded and claimed, never confirmed; (L2) base drift on files the PR did not touch is not detected after a squash merge; (L5) event spam is bounded by the request budget and unchanged-report suppression.

## Owner prerequisites (not done by this change)

1. Done 2026-12-17: Notion Writer integration (Read, Update, Insert content only; CR-006 only; comments, user information and agent capabilities off); its bot id is pinned in `EXPECTED_WRITER_BOT_USER_ID`.
2. Done 2026-12-17: environment `ai-trace-writer` (deployment branch `main` only, administrator bypass off, no required reviewer yet), `NOTION_WRITER_TOKEN` as an environment secret only.
3. A PR that names `Verification-CR: CR-006` and records `Evidence revision:` is needed for the first hosted run; it needs the workflows on `main`.

## Evidence

| Check | Result | Mode |
| --- | --- | --- |
| `npm --prefix evals run typecheck` | exit 0 | static |
| `npm --prefix evals run eval:static` (431 tests, 64 new in `ai-trace-report.test.ts`) | exit 0 | static, fixture |
| Mutation spot checks (docs neutral, merge promotes, older event overwrites, no same-repository guard) | each caught by a test | static |
| Hosted: pre-merge publication ([run 50098532588](https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50098532588)) | PASS | hosted |
| Hosted: idempotency, `unchanged` ([run 50121700327](https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50121700327)) | PASS | hosted |
| Hosted: close without merge, pending report retired ([run 50126668724](https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50126668724)) | PASS | hosted |
| Hosted: post-merge publication, PR #36, merge commit 126ff6627caa81fa80518d05747258f5be56ecfc ([run 50131896373](https://github.com/sgdiachenko/gm-healthcare-hrm/actions/runs/50131896373)) | PASS: Notion shows MERGED / STALE, 5 MET_RECORDED, 2 PARTIAL, one delivered report, no pending report, approved requirements unchanged (checked independently by the owner's reviewer) | hosted |
| Hosted: CURRENT → STALE after a new commit; pre-merge evidence links at the reviewed head | not run: moved to the next real product slice | owed |
