---
name: pr-self-review
description: Reviews all open local changes in GM Healthcare HRM before a pull request exists, by routing this repository's own skills at the files in the diff, running the profile's checks for touched modules, and writing the report that the PR gate reads (CRITICAL blocks gh pr create/merge/ready). Use before opening or merging a PR, when asked for a self-review or pre-PR check, and whenever the gate has denied a command. Not a bug hunt (/code-review), not a cleanup (/simplify), not the slice verification (plan-verifier).
metadata:
  version: 1.0.0
  adapted-from: dev-digest pr-self-review; gate script adapted for both hosts
---

# PR self-review

Two questions only: which of our skills apply to the changed files, and does anything block the merge. This skill holds no code rules; it routes to skills ([routing.md](routing.md)), normalizes severity ([severity.md](severity.md)) and writes the report ([report.md](report.md)).

## Triggering

- Manually: `/pr-self-review` in Claude Code, `$pr-self-review` in Codex. Run `bash .claude/skills/pr-self-review/assets/gate.sh check` before a PR command in either host.
- Local hooks: `.claude/settings.json` and `.codex/hooks.json` both register a `PreToolUse` hook on Bash that runs the same `assets/gate.sh hook`. Codex requires project and hook trust before its hook runs. The gate denies only `gh pr create`, `gh pr merge` and `gh pr ready` when this branch has no report matching the working tree or the report holds a `CRITICAL`. Everything else passes. Deliberate bypass: prefix a single PR command with `PR_SELF_REVIEW_OVERRIDE=1`; the hook records it in the branch report when one exists and otherwise states that no report was updated. The gate needs `jq`. The hook reads the working tree before it runs a command, so refresh the report in one call and run `gh pr merge` (or `create`, `ready`) in a separate call; a report refresh chained to the PR command is denied as stale. Local hooks cannot block GitHub merges outside their host; branch protection and CI are the server-side gates.
- CI: `harness-static.yml` runs static harness checks. The branch review reports are gitignored and fingerprint a local working tree, so CI cannot use `gate.sh check` on a fresh checkout as evidence that a local self-review occurred.

## Steps

1. **Collect** committed, staged, unstaged and untracked changes:
   ```sh
   G=.claude/skills/pr-self-review/assets/gate.sh; BASE="$("$G" base)"
   { git diff --name-only "$BASE"...HEAD; git diff --name-only HEAD; git ls-files --others --exclude-standard; } | sort -u
   ```
   Review changed lines only (`git diff "$BASE"...HEAD -- <path>`, `git diff HEAD -- <path>`).
2. **Route** each file to lanes and load only those skills ([routing.md](routing.md)). Run the coverage invariant: every skill directory appears in the routing table or in "skills with no lane".
3. **Invariants first** ([severity.md](severity.md#project-invariants), and [CI invariants](severity.md#ci-invariants) when `.github/**` changed): no edited applied Flyway migration, no `.env` or secrets, approved FR/BR/AC IDs unchanged in any earlier snapshot folder under `docs/product/v0.2*/`, generated client not hand-edited, mock mode disclosed.
4. **Review lanes** in routing order. Each finding: `file:line`, quoted changed line, skill and rule.
5. **Run checks** for touched modules exactly as `docs/sdd-profile.md` lists them (`TBD` → record `skipped (no command in profile)`). Never pipe a check; redirect and record the exit code. PostgreSQL integration checks run only when Docker is available; otherwise `skipped (no Docker)`, never "passed".
6. **Write the report** to `"$G" report-path` (`.json` + `.md`), computing `"$G" fingerprint` last. Print: findings table (CRITICAL first), checks with exit codes, the governance checklist (requirements reviewed; contract, technical docs and tests updated or N/A with reason; ADR needed?; Notion impact assessed?), verdict. Confirm with `"$G" check`. The fingerprint includes `HEAD`: after a commit of exactly the reviewed tree (clean `git status`, no edit since the review), recompute the fingerprint, add "re-stamped after commit <sha>" to the `.md` report and run `check` again; findings stay as reviewed. Any other change needs a new review.
7. **Record** a non-obvious lesson via `engineering-insights` only if the review surfaced one.

## Rules

Diff-scoped; evidence or downgrade; never edit code during the review; never edit a report to pass the gate.
