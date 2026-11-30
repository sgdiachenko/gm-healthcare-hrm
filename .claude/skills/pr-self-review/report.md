# Report — the contract between the skill and the gate

The skill writes; [`assets/gate.sh`](assets/gate.sh) reads. Two files per
branch, in `.claude/pr-self-review/` (git-ignored — a report describes one
machine's working tree and must never travel in a commit):

```
.claude/pr-self-review/<branch-slug>.json   # the gate reads this
.claude/pr-self-review/<branch-slug>.md     # the human reads this
```

`<branch-slug>` is the branch name with `/` replaced by `__`. Never guess it:

```sh
.claude/skills/pr-self-review/assets/gate.sh report-path
```

## JSON shape

Field names are `snake_case`, like every other wire format in this repo.

```json
{
  "fingerprint": "c0afc5ea…",
  "created_at": "2026-09-17T18:40:00Z",
  "branch": "feature__shift-coverage",
  "base_sha": "0567b6c6…",
  "verdict": "request_changes",
  "lanes": ["project-invariants", "backend", "frontend"],
  "skills_loaded": ["spring-backend-architecture", "spring-boot-best-practices", "frontend-architecture"],
  "unmapped_skills": [],
  "checks": [
    { "name": "contract-lint", "command": "<contract lint command from docs/sdd-profile.md>", "exit_code": 0 },
    { "name": "core-api-test", "command": "<core-api test command from docs/sdd-profile.md>", "exit_code": 1 }
  ],
  "findings": [
    {
      "severity": "CRITICAL",
      "file": "services/core-api/src/main/java/<root>/scheduling/web/ShiftAssignmentController.java",
      "line": 12,
      "skill": "spring-backend-architecture",
      "rule": "web-never-touches-repositories",
      "summary": "controller calls ShiftRepository directly",
      "evidence": "private final ShiftRepository shiftRepository;",
      "fix": "call ConfirmAssignmentUseCase from the scheduling api package"
    }
  ]
}
```

### Fields the gate depends on

Three, and only three — keep them exact or the gate fails open or shut for the
wrong reason:

- **`fingerprint`** — identity of the reviewed working tree. Always taken from
  `gate.sh fingerprint`, never computed by hand: the gate recomputes it with
  the same function and refuses the PR when the two differ. It covers `HEAD`,
  the index/worktree diff, and the content of untracked files.
- **`findings[].severity`** — the gate counts `CRITICAL`. See
  [severity.md](severity.md).
- **`findings[].file` / `.line` / `.skill` / `.summary`** — rendered into the
  denial message, so they must read as an instruction to a person who cannot
  see the report.

`verdict` is for humans and future CI: `approve` (nothing above
`SUGGESTION`), `comment` (warnings only), `request_changes` (any `CRITICAL`) —
a `lower_snake_case` vocabulary.

### Write order

Compute the fingerprint **last**, after every check has run and every file is
in its final state, then write the JSON. A fingerprint taken before the last
edit describes a tree that no longer exists, and the gate will correctly call
the report stale.

Writing the report does not itself change the fingerprint —
`.claude/pr-self-review/` is git-ignored, so it is invisible to
`git status`/`git diff`. That is why the ignore entry is not optional.

## Markdown shape

Same data, ordered for reading: verdict line, then a findings table sorted
`CRITICAL` → `WARNING` → `SUGGESTION`, then the checks that ran, then the
lanes and the skills each one loaded. Keep it short enough to read in the
terminal — it is the file the denial message points at.

## Overrides

A deliberate bypass (`PR_SELF_REVIEW_OVERRIDE=1 gh pr create …`) is allowed by
the gate. When a branch report exists, the gate stamps it with `overridden_at`
and `overridden_findings`; never delete those keys on a later write. Without a
report, the hook states that it could not record the bypass, so the operator
must review it manually.
