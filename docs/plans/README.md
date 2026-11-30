# Plans and evidence

Each slice run by `/hrm-delivery` keeps its files here, named by date and slug:

| File | Written by | Content |
| --- | --- | --- |
| `<YYYY-MM-DD>-<slug>.md` | main session | Approved plan (template: `.claude/skills/hrm-delivery/templates/plan.md`) |
| `<YYYY-MM-DD>-<slug>.brief.md` | main session | Paths every agent needs; only when agents run |
| `<YYYY-MM-DD>-<slug>.evidence.md` | main session | Phase state, checks with exit codes and evidence modes, AC status, review ledger |
| `<YYYY-MM-DD>-<slug>.verification.md` | `plan-verifier` | Requirement-to-evidence matrix |
| `<YYYY-MM-DD>-<slug>.reports.md` | main session | Verbatim independent verifier and reviewer hand-backs |

`ac-map.md` tracks all 29 approved acceptance criteria across slices, with the evidence mode reached and any owed check.
