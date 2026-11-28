# Architecture decision records

One file per decision: `NNNN-<kebab-slug>.md`, numbered in order. An ADR is required when a plan adds a dependency or changes the state, data-flow, caching, persistence or transaction approach.

Status: `Proposed` until the owner accepts it, then `Accepted`; a later decision marks it `Superseded by NNNN`. Never rewrite an accepted ADR; supersede it.

## Template

```markdown
# NNNN. <Title>

Status: Proposed · Date: <YYYY-MM-DD> · Deciders: <owner>
Requirements: <FR/BR/AC IDs> · Sources: <API design sections, docs>

## Context
## Decision
## Consequences
## Alternatives considered
## Verification
<checks and evidence mode that will show the decision holds>
```

## Planned for the foundation

- Contract-first delivery
- Transactional scheduling consistency (lock order, revisions, replay)
- Async optimization (bounded executor, detached snapshot, immutable proposal, versioned apply)
