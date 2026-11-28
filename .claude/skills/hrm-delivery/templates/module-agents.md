# <module> — AGENTS.md

<!-- Template for a new module (apps/web, services/core-api, contracts, e2e). Keep it under ~60 lines.
     Facts only from the scaffold: build files, scripts, CI. Delete these comments. -->

<One sentence: what this module is and who consumes it.>

## Stack
- <framework and version, language version, key libraries with versions as pinned in the build file>

## Commands (verified)
- build: `<command>` · test: `<command>` · lint/typecheck: `<command>`
- integration or browser checks: `<command>` (runtime needed: <PostgreSQL via Testcontainers | browser | none>)

## Map
- `<path>/` — <what lives there>

## Conventions (non-default only)
- <rule> — source: <skill, ADR or spec>

## Do not touch
- <path or contract> — <why, verified in this repository>

## Read when…
- Changing structure or imports: `<architecture skill>`.
- Writing tests: `<testing skill>`.
- Before changing this module: `INSIGHTS.md` here; record new findings with `/engineering-insights`.
- Feature or technical specs for this module: `specs/` here (create when the first spec lands).
