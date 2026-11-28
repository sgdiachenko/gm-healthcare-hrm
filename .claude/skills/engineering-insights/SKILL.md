---
name: engineering-insights
description: "Reads and appends to INSIGHTS.md, the append-only log of verified, non-obvious GM Healthcare HRM findings. Use at the start of a task to load prior findings for the module being touched (root, services/core-api, apps/web, contracts); after a non-trivial fix, a dead end, a confirmed tool or library quirk or a surprising convention; at the end of substantive work; and when the user runs /engineering-insights. Not for trivial edits, renames, formatting, facts visible in the code or docs, or rules that must always hold (those belong in AGENTS.md)."
---

# Engineering insights

1. **Where.** One `INSIGHTS.md` per real module scope: root `INSIGHTS.md` (harness, docs, cross-module), and `services/core-api/`, `apps/web/`, `contracts/` once those modules exist (create the file from the root file's header and sections with its first entry). Read only the files of modules the task touches; in a long file, search the task's terms and read matching entries.
2. **Qualifies only if** a reader of the code would not see it, it is confirmed (command, test or `path:line`, not a first failed attempt), and it is not already in `AGENTS.md`, `docs/` or the file. Test: would a future session act differently because of it? Otherwise write nothing and say so.
3. **When.** Capture as you go once a fix or finding is confirmed; at wrap-up of substantive work (roughly 30+ minutes with a real problem, decision or discovery) add the entries plus one dated line in Session Notes. Trivial edits produce nothing.
4. **How.** Re-read the file, show the exact proposed text and section once, then append using the file's entry template: date and title, Context, Finding, Evidence, Action. The entry must be actionable without the chat.
5. **Append only.** Never rewrite or delete existing entries. A duplicate is not added; a contradiction gets a dated correction note directly under the old entry. Cleanup and consolidation are a separate, reviewed commit.
6. **Never record** secrets, `.env` values, real personal data or guesses; an agent's own summary is not evidence. Entries are drafts for human review in Git.
7. **Read-only callers** (planners, reviewers, verifiers) only propose candidates in their reports; the main session decides and writes.
8. **No hook yet.** Activation by description is not guaranteed; check manually. A future capture hook must use `Stop` or `SessionEnd` (not `PostToolUse`) and guard with `stop_hook_active`.

Sections, in this order: What Works · What Doesn't Work (with the reason) · Codebase Patterns · Tool & Library Notes · Recurring Errors & Fixes · Session Notes · Open Questions.

Maintenance: review monthly, and when entries become hard to scan or contradict each other; split by domain when a file grows (sources suggest 30 to 200+ entries; no number is authoritative). Research base and source statuses: `references/research.md`.
