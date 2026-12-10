# Brief: SPEC-05 slice, verification and review

- Plan: `docs/plans/2026-12-09-assignment-confirmation.md` (Scope, Decisions, Steps, Review routing)
- Evidence: `docs/plans/2026-12-09-assignment-confirmation.evidence.md` (checks, AC status, S14, deviations, ledger F1–F5)
- Spec: `specs/2026-12-07-assignment-confirmation.md` (SPEC-05); SPEC-01 `specs/2026-11-28-data-model.md` (criteria listed under plan S3–S5)
- ADRs: `docs/adr/0002-transactional-scheduling-consistency.md` (sections 2–8, 11, 12), `docs/adr/0011-post-write-cache-update.md`
- Code: `services/core-api/src/{main,test}/java/de/gmhealthcare/hrm/{audit,scheduling,access,shared,workforce}/`; `apps/web/src/app/features/coverage/` (new: `confirm/`, `ui/`), `apps/web/src/app/shared/{api,layout}/`; `contracts/{openapi.yaml,mock,test,fixtures}`; `apps/web/scripts/coverage/`
- Branch `spec/assignment-confirmation`; the diff is against `main`, including uncommitted W5 changes.
- Diffs, outside the repository: `/private/tmp/claude-501/s/806195759154/scratchpad/review/` (`core-main.diff`, `core-test.diff`, `contract.diff`, `web.diff`, `stat.txt`, surefire summaries)
- Visual gate images: captures in `/private/tmp/claude-501/s/806195759154/scratchpad/s14/shots/` (three recaptured after fixes); frames in `/private/tmp/claude-501/s/806195759154/scratchpad/claude-0/a/00000000-0000-0000-0000-000000000000/scratchpad/artifact-files/73eea13a-d250-4f17-88ad-49d15733351e/` (names by asset id, table in `docs/design-frames.md`)
