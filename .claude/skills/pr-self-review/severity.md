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
- An approved v0.2 row ID changed or removed in `docs/product/v0.2/`.
- A hand edit under the generated client directory.
- Mock mode presented without disclosure (AC-022).

## Evidence rule

`CRITICAL` needs `file:line`, the quoted changed line and the named rule. Missing any → downgrade to `WARNING`.

## Never flagged

Pre-existing code on untouched lines, formatting enforced by tools, preference without a rule, generated files.
