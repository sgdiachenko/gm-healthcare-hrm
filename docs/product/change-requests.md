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
