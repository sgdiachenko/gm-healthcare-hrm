# Review hand-backs: Claude Code and Codex harness parity

## Architecture reviewer · round 1 · 2026-11-30

F1 · **WARNING** · `.codex/agents/architecture-reviewer.toml:4`, `.codex/agents/security-reviewer.toml:4` · Claude preloads specialist skills that Codex entries do not instruct reviewers to read. Detailed contract, architecture, and security checks may diverge. Verify with explicit shared skill-loading instructions and a fresh Codex reviewer trace.

F2 · **WARNING** · `docs/harness/delivery.md:31` · Codex uses `/review` only “where available,” with no fallback for the code-review duty required by `docs/sdd-profile.md:81`. Define an independent fallback and exercise it in a Codex code slice.

GAP · `docs/plans/2026-11-30-codex-harness-adaptation.evidence.md:30` · Fresh client discovery and reviewer execution remain unverified. Static tests confirm file references and symlinks, not runtime behavior.

No files changed.

## Security reviewer · round 1 · 2026-11-30

| ID | Severity | Path:line | Boundary and consequence | Defensive assertion |
| --- | --- | --- | --- | --- |
| F1 | WARNING | `.claude/skills/pr-self-review/assets/gate.sh:135` | Any argument containing `PR_SELF_REVIEW_OVERRIDE=1` bypasses the local gate. A payload with `gh pr create --title PR_SELF_REVIEW_OVERRIDE=1` was allowed without an override environment variable or report, contrary to the deliberate-prefix claim in `SKILL.md:16`. | Assert that argument text cannot bypass; accept only an actual override assignment. |
| F2 | WARNING | `.claude/skills/pr-self-review/assets/gate.sh:181` | When no report exists, the override leaves no audit record, yet the hook claims it was recorded (`gate.sh:213`; `SKILL.md:16`). A harmless override payload confirmed this behavior. | Assert an override without a report is described accurately or recorded durably. |
| F3 | WARNING | `.github/workflows/harness-static.yml:4` | The PR path filter omits the workflow’s own path. A workflow-only change can skip its static check. | Include `.github/workflows/harness-static.yml` in the trigger and verify the path in the static test. |

The documentation correctly distinguishes the local hook from CI: `harness-static` runs static checks and does not verify that a local self-review occurred. Both hook configurations point to the same script.

**GAP:** No fresh Codex session verified hook trust or interception. No GitHub Actions run or branch-protection configuration was inspected. Product API checks are not applicable to this harness change.

## Architecture reviewer · round 2 · 2026-11-30

F1 **closed**: Shared reviewer instructions now load the skills listed in Claude role frontmatter through Codex skill links.

F2 **closed**: Codex has an independent code-review fallback; the slice stays open with a GAP if no reviewer is available.

No new finding. Fresh client execution remains an unverified GAP.

## Security reviewer · round 2 · 2026-11-30

F1, F2, and F3 are **closed**. Harmless hook payloads confirmed that argument text no longer bypasses the gate and that an override without a report is described accurately. The CI workflow now includes its own path in the PR trigger, with a static assertion. No new finding in the reviewed fixes; no files edited.

## Plan verifier · round 1 · 2026-11-30

# Verification: Claude Code and Codex harness parity
Round: 1/2. Scope: design harness; no FR/BR/AC/OPT verdicts.

| Step | Verdict | Evidence |
| --- | --- | --- |
| S1 | met (static) | `docs/harness/delivery.md:1–5,31,67`; `AGENTS.md` and `.claude/skills/hrm-delivery/SKILL.md` point to one phase body. Evidence records npm ci 0 and eval:static 0. |
| S2 | met (static) | `.agents/skills/` contains 15 links, one per `.claude/skills/` directory; `evals/src/harness-docs.test.ts:101–109` asserts target identity. Evidence records both exits 0. |
| S3 | met (static) | `docs/harness/reviewers/{architecture,security,domain-transaction}.md` each has one checklist; matching `.claude/agents/*.md` and `.codex/agents/*.toml` point to it. `docs/sdd-profile.md:85` states Codex inherited-sandbox limitation. Evidence records both exits 0. |
| S4 | met for planned structural/payload conditions (static) | `.codex/hooks.json` invokes canonical `gate.sh`; `.claude/skills/pr-self-review/SKILL.md:15–17` documents manual command, trust and CI limit. Evidence records JSON parse and allow/block payloads plus both exits 0. End-to-end Codex hook interception remains a documented runtime GAP. |
| S5 | partial until evidence saved | `evals/src/harness-docs.test.ts:101–135,179–200` covers links, roles, hook and CI. At snapshot, `.evidence.md` lacks S5 npm exit codes, typecheck and smoke results/gaps; add actual results before closing. |
| S6 (review fixes, unplanned but within owned paths) | partial until evidence saved | `gate.sh` now accurately reports absent override stamp and narrows inline override; `.github/workflows/harness-static.yml:9` includes its own path; `.claude/skills/README.md` no longer claims unchanged gate. Record S6 required npm pair and direct payload results. |

No changed paths outside the plan's owned paths observed. The approved plan did not include S6; document it as a security-review fix. No product baseline or contract files changed. Claude CLI smoke was blocked by login and Codex hook interception/role invocation were not demonstrated in this verifier's evidence snapshot; record as GAP, not passed. No files edited.

## Plan verifier · round 2 · 2026-11-30

Verification round 2 (English handback): S1 met (static); S2 met (static); S3 met (static); S4 met for planned config/manual-payload criteria (static); S5 met for planned static and available smoke criteria; S6 review fixes met (static, scoped deviation). `.evidence.md` now records npm ci and eval:static exit 0 after S1–S5 and twice after S6; final static tier 96 tests, typecheck 0. Direct harmless gate payloads, Codex read-only discovery and one successful `architecture-reviewer` delegation are recorded. `.reports.md` shows architecture and security delta reviews closing F1–F5. No changed paths outside owned paths; no protected product/spec/OpenAPI diff. Remaining GAPs: Claude CLI was not logged in, so Claude activation and model-backed evals were unavailable; Codex hook trust/interception and a full specialist/code-review lane on a real code slice are untested; GitHub Actions/branch protection have no PR run. These gaps do not exceed the plan’s static done-when. No edits.
