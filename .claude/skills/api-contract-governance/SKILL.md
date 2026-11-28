---
name: api-contract-governance
description: "Contract-first API governance for GM Healthcare HRM: compatibility of changes to contracts/openapi.yaml and Spring endpoints (paths, parameters, request and response schemas, status and error codes, security), response-body compatibility with the generated Angular client and the mock, deprecation and removal path, and the contract version step. Use when the contract, controllers, ProblemDetail mapping, serialization or response mapping change, or before tagging a contract version. Skip internal refactors with an identical contract."
metadata:
  version: 1.0.0
  adapted-from: dev-digest breaking-change, response-schema, deprecation-policy, semver-discipline (merged)
---

# API contract governance

Consumers: the generated Angular client (`apps/web`), the contract mock, Playwright fixtures and demo scripts. In P0 they ship together with the API, but every change is still classified so mock and live stay aligned.

## 1. Collect evidence

Diff `contracts/openapi.yaml` against the base (`git diff <base> -- contracts/openapi.yaml`); when an OpenAPI diff tool is configured in `docs/sdd-profile.md`, run it and quote its result. For code-only changes, map each changed controller, mapper or exception handler to its operation and compare behavior with the contract. Read `info.version` before and after.

## 2. Classify each change

| Class | Examples | Version step |
| --- | --- | --- |
| Breaking | Remove or rename a path, method, parameter, property or enum value; change a type or format; make an optional request field required or add a required one; remove or make optional a response property clients rely on; change status codes, approved error `code` values (`SHIFT_VERSION_CONFLICT`…) or replay semantics (200 vs 201); tighten validation or security (new CSRF/session condition) without a coordinated client change | major (pre-1.0: minor with a breaking note); blocking until the owner approves |
| Compatible | Optional request field, response property clients ignore, new operation, enum value with documented client fallback, new error code for a new condition | minor |
| Editorial | Descriptions, examples, non-behavioral fixes | patch |
| Internal | Refactor with an identical contract | none |

The first approved complete contract for all 15 operations is a natural `1.0.0` candidate (owner decision).

## 3. Response-body checks

1. Every response validates against the operation's schema (contract test or example validation).
2. Required properties always present; optional ones omitted or `null` consistently with the schema. Jackson `NON_NULL` vs explicit null is a contract decision.
3. Instants are ISO-8601 UTC (`date-time`); Berlin-local dates are `date`; durations are integer minutes (`plannedMinutes`).
4. Candidate lists keep the approved deterministic order (name, then ID).
5. No JPA entities, internal IDs, snapshot fingerprints or other departments' details (BR-001, API design section 10.3).
6. ProblemDetail bodies carry `type`, `title`, `status`, `code` and a safe `detail`, with codes from the approved set.
7. Mock fixtures are regenerated or updated from the same examples.

## 4. Deprecation and removal

1. **Mark** `deprecated: true` with the replacement and planned removal version in the description; optional `Deprecation` and `Sunset` headers for operations.
2. **Coexist**: the replacement exists and is tested first; the old shape is served by an adapter in the `web` layer, not in domain code.
3. **Migrate**: regenerate the Angular client and the mock, move all in-repo usages, record a changelog entry.
4. **Remove** only in a major step (pre-1.0: minor with an explicit note) after owner approval. Security fixes may remove behavior immediately, with the reason recorded.

## Report

Per finding: operation (`METHOD /path`), contract `path:line`, code `path:line` when relevant, old vs new shape, consumer impact, class, required action (regenerate client, update mock, deprecate, version step). Close with the old and new `info.version`, the required step and a verdict (matches / too small / too large).
