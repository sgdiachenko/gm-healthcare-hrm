---
name: hrm-delivery
description: Plan, implement, verify, review or resume one GM Healthcare HRM slice (design or code) against the approved v0.2 FR/BR/AC IDs, with evidence modes and risk-based review. The single orchestrator for this repository.
disable-model-invocation: true
argument-hint: "<slice slug | plan path> [--from plan|implement|checks|verify|review|close] [extra instructions]"
---

# /hrm-delivery

Arguments: `$ARGUMENTS`

Read `docs/sdd-profile.md` and `docs/harness/delivery.md`, then execute the shared phases for the supplied slice and resume phase. Keep the owner approval gate and evidence requirements in the shared workflow. Claude Code invokes this entry point as `/hrm-delivery`.
