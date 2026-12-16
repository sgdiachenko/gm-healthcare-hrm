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

## Index

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-contract-first-delivery.md) | Contract-first delivery | Accepted |
| [0002](0002-transactional-scheduling-consistency.md) | Transactional scheduling consistency | Accepted |
| [0003](0003-async-optimization.md) | Async optimization | Proposed |
| [0004](0004-contract-toolchain.md) | Contract toolchain | Proposed |
| [0005](0005-module-boundary-check.md) | Executable module boundary checks | Proposed |
| [0006](0006-frontend-auth-session.md) | Frontend authentication session ownership | Proposed |
| [0007](0007-authenticated-app-shell.md) | Authenticated application shell | Accepted (two bullets superseded in part by 0009) |
| [0008](0008-shift-coverage-read-side.md) | Shift coverage read side | Accepted |
| [0009](0009-shell-and-sign-in-revisions.md) | Shell and sign-in revisions | Accepted |
| [0010](0010-keep-the-last-read-week-on-screen.md) | Keep the last read week on screen while the next one loads | Accepted |
| [0011](0011-post-write-cache-update.md) | Post-write cache update and refetch after a confirmed assignment | Proposed |
| [0012](0012-assignment-removal-active-flag.md) | Assignment removal by active-flag columns with partial uniqueness and overlap guards | Accepted |
