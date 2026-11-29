# Workflow retro ledger

One row per `/workflow-retro` run, newest last, so SDD workflow runs can be compared over time. Append only: a correction is a new row citing the old one. Numbers come from Claude Code transcripts; USD is an estimate at API list prices, not a bill (subscription: N/A). Method: `.claude/skills/workflow-retro/SKILL.md`. Detailed reports: `docs/retros/<YYYY-MM-DD>-<slug>.md`.

| Date | Session | Workflow | Agents | Input | Output | Cache read | Cache write | Est. USD | Wall s | Retry s | Peak parallel | Quality | Report | Note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-11-29 | c3758510 + 03818b61 | /hrm-delivery design slice: foundation-data-model (SPEC-01 rev 3.4, ADR-0001–0003) | 33/33 (29 slice) | 12807k in-new (input + cache write) | 2414k | 256708k | incl. in Input | 113.31 | 82080 | 0 | 3 | PR #2; self-review approve; 13 WARNING found only in extra round | [report](2026-11-29-foundation-data-model.md) | First retro, baseline. Lesson: partial reviewer reading of a 1.6k-line spec kept rounds open; doc-writer worktree from main repeated |
