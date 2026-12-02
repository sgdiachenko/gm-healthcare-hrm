# Severity — normalization and the blocking set

Levels: `CRITICAL` (blocks), `WARNING`, `SUGGESTION`. A false block is worse than a missed warning.

## Mapping

A skill's own `CRITICAL` stays `CRITICAL` only with full evidence; skills without a severity scale produce `WARNING` at most. `security` findings are `CRITICAL` only with HIGH confidence (traced exploit path).

## The blocking set

1. A skill's own CRITICAL with evidence (for example a domain class importing Spring or JPA, a controller touching a repository, an import across feature boundaries).
2. `security` HIGH confidence: missing department scope on a read or write, missing CSRF on a state change, cross-scope existence leak, personal data in logs.
3. Project invariants (below).
4. A failing check from `docs/sdd-profile.md` for a touched module (non-zero exit, output quoted). Skipped checks are not failures.

## Project invariants

- An applied Flyway migration edited or renamed (`git diff --name-status` shows `M`/`R` on an existing `V*__*.sql`).
- `.env` or a secret committed.
- An approved v0.2 row ID changed or removed in `docs/product/v0.2/` or `docs/product/v0.2.1/`.
- A hand edit under the generated client directory.
- Mock mode presented without disclosure (AC-022).

## CI invariants

Checked for every change under `.github/**`:

- `permissions` is set explicitly and grants the least needed (`contents: read` unless a job writes).
- No secrets are exposed to untrusted code: no `pull_request_target` checking out PR code, no secrets in `run:` lines or logs, fork PRs get no secrets.
- Third-party actions come from trusted publishers and are pinned to a major version or a commit SHA; no `@main` or `@master`.
- Job runtimes match `docs/sdd-profile.md` Stack versions (for example `node-version`).
- `.gitignore` keeps `.env*`, `node_modules/`, build output and `.claude/pr-self-review/` out of commits.

A broken invariant that exposes secrets or grants write access to untrusted code is `CRITICAL`; a version or pinning drift is `WARNING`.

## Evidence rule

`CRITICAL` needs `file:line`, the quoted changed line and the named rule. Missing any → downgrade to `WARNING`.

## Never flagged

Pre-existing code on untouched lines, formatting enforced by tools, preference without a rule, generated files.
