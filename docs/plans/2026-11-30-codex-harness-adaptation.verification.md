# Verification: Claude Code and Codex harness parity

Round: 2/2 · Scope: design harness; no FR/BR/AC/OPT verdicts.

| Step | Verdict | Evidence |
| --- | --- | --- |
| S1 | met (static) | One phase body in `docs/harness/delivery.md`; both entry points link to it; required npm command exits 0/0. |
| S2 | met (static) | All 15 Codex skill links resolve to the canonical Claude folders; required exits 0/0. |
| S3 | met (static) | Three shared reviewer checklists with two native entry points each; Codex read-only limitation documented; required exits 0/0. |
| S4 | met (static) | Codex hook invokes the one gate script; manual check and CI limits documented; harmless allow/deny payloads and required exits 0/0. |
| S5 | met for planned static and available smoke criteria | Cross-client static checks pass (95 tests at S5); typecheck exit 0; Codex discovery and reviewer delegation observed. |
| S6 review fixes | met (static; scoped deviation) | Five WARNINGs closed in delta reviews; gate payloads pass; required exits 0/0 twice (96 tests). |

All changed paths are in the approved plan's owned scope. No protected product, spec or OpenAPI file changed.

Runtime gaps: Claude CLI was not logged in, so Claude activation and model-backed evals could not run. Codex hook interception and a full specialist/code-review lane on a code slice are untested. There is no GitHub Actions PR run or branch-protection result. These do not exceed the plan's static done-when; they remain owed to the first applicable slice or PR.
