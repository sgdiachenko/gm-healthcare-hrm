# Change requests

Approved requirement snapshots in `docs/product/` are never silently overwritten. A change to approved behavior is recorded here, decided in Notion (the business source of truth), and lands as a new snapshot revision. Editorial revisions that change no requirement are noted in the snapshot header instead.

Lifecycle: Draft → Review → Approved (new baseline) → Implementation → Verified.

## Template

```markdown
### CR-NNN — <title>
- Author / role:
- Reason:
- Current behavior (approved IDs and text):
- Proposed behavior:
- Impacted FR / BR / AC and contract operations:
- Decision: pending | approved (date, by) | rejected
- Notion page and revision:
- New snapshot: `docs/product/v<x.y>/…` · Spec / PR / test evidence:
```

## Register

| CR | Title | Impacted IDs | Status | Snapshot |
| --- | --- | --- | --- | --- |
| CR-001 | Mode disclosure required only for Mock | AC-022, FR-007 | Verified 2026-12-03 (PR #10) | v0.2.1 |

## Entries

### CR-001 — Mode disclosure required only for Mock
- Author / role: Product owner (drafted with Claude during UI-SHELL-01).
- Reason: A visible "Live" label adds noise to the product UI and gives the user nothing to act on. Mock mode is the only state that can mislead, so it is the state that needs a label. The UI-SHELL-01 designs omit any Live indicator, in the shell and on sign-in.
- Current behavior (approved IDs and text): AC-022 — "Given live or mock mode, when demonstrating, then mode is clearly disclosed; mock never claims durable persistence, security or concurrency guarantees." FR-007 — "Mock mode must be clearly identified and cannot claim server authorization". SPEC-02-AC-1 and AC-31 apply this to the sign-in view and to live pages by disclosing the live mode in visible text.
- Proposed behavior: Mock mode is always disclosed in visible text by a short pill reading "Mock data"; the full disclosure ("Simulated data. Does not prove persistence or authorization.") is in its tooltip and accessible name. Live mode shows no mode label. The absence of the Mock label is how a user recognizes Live. Mock still never claims durable persistence, security or concurrency guarantees.
- Impacted FR / BR / AC and contract operations: AC-022 (reword the "live or mock" clause); FR-007 (unchanged in substance); SPEC-02-AC-1 and SPEC-02-AC-31 (revised by the same change); SPEC-03-AC-16..19. No contract operations. Verification: `apps/web/scripts/browser-live-auth.mjs` line 29 asserts "Live API mode" and must assert its absence.
- Decision: approved (2026-12-02, by the product owner in the UI-SHELL-01 working session). The approved v0.2 snapshots are not edited; snapshot issued 2026-12-02 as `docs/product/v0.2.1/feature-specification-v0.2.1.md` (baseline v0.2.1). Verified 2026-12-03 after PR #10 merged: `test:browser-live` against the rebuilt demo stack asserts no mode indicator on sign-in or in the shell in Live (run locally before the merge; CI runs the browser-mock, accessibility and intercepted-error scripts), the unit specs cover both modes through `API_MODE`, and the Mock pill is covered by the browser-mock scripts. The manual contrast review of the Mock pill (SPEC-03-AC-37) is owed separately and does not gate this change request.
- Notion page and revision: private draft page "CR-001 — Mode disclosure required only for Mock" (https://app.notion.com/p/42af4f9ac80e81bcbf3ef811a1af67e6), marked approved 2026-12-02.
- New snapshot: `docs/product/v0.2.1/feature-specification-v0.2.1.md` · Spec: `specs/2026-12-02-application-shell.md` (SPEC-03, approved 2026-12-02, OQ-1 resolved)
