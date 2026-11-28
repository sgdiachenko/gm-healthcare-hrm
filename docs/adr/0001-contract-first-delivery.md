# 0001. Contract-first delivery

Status: Proposed · Date: 2026-11-28 · Deciders: owner
Requirements: AC-022, OPT-AC-07 (design intent only) · Sources: [API design v0.2](../architecture/api-design-v0.2.md) sections 1–7 and 11, [architecture overview](../architecture/overview.md), [SDD profile](../sdd-profile.md), [api-contract-governance skill](../../.claude/skills/api-contract-governance/SKILL.md), [SPEC-01 Data Model](../../specs/2026-11-28-data-model.md)

Nothing in this ADR is implemented. `contracts/openapi.yaml`, `apps/web/` and `services/core-api/` do not exist yet; the contract is authored in slice 2.

## Context

- The approved API design selects OpenAPI 3.1 and a contract-first approach: the typed Angular client, the Spring Boot implementation and a contract-compatible mock are built against the same specification, and CI validates the OpenAPI document, generated-client compilation and request/response conformance ([API design](../architecture/api-design-v0.2.md) section 1).
- The API design page records design rationale only. The canonical executable contract will be `contracts/openapi.yaml` in Git, not a second authoritative contract on that page ([API design](../architecture/api-design-v0.2.md), preamble).
- The contract covers the 15 operations under `/api/v1` with session cookie and CSRF, scoped authorization and RFC 9457 problem responses ([API design](../architecture/api-design-v0.2.md) sections 2, 5 and 11).
- The architecture overview lists the contract approach as "pending ADR (contract-first)" ([overview](../architecture/overview.md), Stack and structure).
- The frontend may run against a mock to keep moving, and the mock is always labelled ([overview](../architecture/overview.md), Delivery order). AC-022 requires the live or mock mode to be disclosed and forbids the mock from claiming durable persistence, security or concurrency guarantees ([feature specification v0.2](../product/v0.2/feature-specification-v0.2.md), AC-022).
- OPT-AC-07 requires that the OpenAPI document validates, the Angular client compiles and mock and live behavior conform to the shared approved contract ([feature specification v0.2](../product/v0.2/feature-specification-v0.2.md), OPT-AC-07).
- The generator, its exact version and a runtime validator are not chosen. The API design asks for a compatibility check before choosing them ([API design](../architecture/api-design-v0.2.md) sections 1 and 3); the profile records the generator as `TBD` ([SDD profile](../sdd-profile.md), Stack versions), and the slice 1 plan assigns the generator ADR to slice 2 (plan decision D8).

## Decision

1. **Single source.** OpenAPI 3.1 `contracts/openapi.yaml` is the single source for:
   - the generated typed Angular client in `apps/web/`;
   - the Spring Boot API in `services/core-api/`, either through server interfaces generated from the contract or through conformance checks against it (the choice is made in slice 2);
   - the contract-compatible mock, which is always labelled as mock (AC-022).
2. **Contract first, code follows.** A change to an operation, schema, status code, error `code` or security condition is made in `contracts/openapi.yaml` first and classified with the [api-contract-governance skill](../../.claude/skills/api-contract-governance/SKILL.md) (breaking, compatible, editorial, internal; `info.version` step). The client, server and mock follow that change in the same slice. Approved error codes and identities keep their names (`SHIFT_VERSION_CONFLICT`, `ASSIGNMENT_ID_REUSED`, `PROPOSAL_STALE`, `assignmentId`, `optimizationId`, `expectedShiftVersion`, `expectedProposalVersion`).
3. **Contract before parallel work.** The contract for all 15 operations is authored, validated and used to generate the client before work splits into parallel worktrees ([API design](../architecture/api-design-v0.2.md) section 11, gate 3; [SDD profile](../sdd-profile.md), Working in parallel).
4. **Open for slice 2.** The Angular client generator, its exact version and the runtime validator for critical incoming DTOs are not decided here. Slice 2 chooses them after a compatibility check; the generator ADR belongs to slice 2 (slice 1 plan, decision D8). Generated TypeScript types give compile-time guarantees only; critical incoming DTOs are validated at runtime, and commands and domain rules are validated server-side ([API design](../architecture/api-design-v0.2.md) section 3).
5. **Constraints from SPEC-01 on the contract.** [SPEC-01](../../specs/2026-11-28-data-model.md) stores values; slice 2 fixes their contract names:
   - OQ-7 (open for slice 2): the ineligible-candidate 409 code; the response for an unknown or other-department `employeeId`; the unknown-ID 404 body; whether `PROPOSAL_STALE` carries a safe category; the expired-result response; contract names of `failure_code`; the 401 login-failure and 503 lock-timeout codes; job role vs user role schemas, `shiftVersion` and `proposalVersion` formats, null vs omitted for optional status fields, and the `shiftType` and `failureCode` enums.
   - DM-15: in manual confirmation the version check runs before the capacity check, so the last-slot loser gets `SHIFT_VERSION_CONFLICT`.
   - DM-19: an apply assignment-ID collision answers 409 `PROPOSAL_STALE`.
   - SPEC-01-AC-248 and SPEC-01-AC-249: a 400 problem `detail` names the invalid field and never contains the submitted value.
   - Enumerations exposed by the contract are pinned with the OpenAPI enums in slice 2.

```mermaid
flowchart LR
  spec["contracts/openapi.yaml<br/>OpenAPI 3.1"]
  client["Generated Angular client<br/>apps/web"]
  server["Spring Boot API<br/>services/core-api"]
  mock["Contract-compatible mock<br/>(labelled mock)"]
  spec -->|generate| client
  spec -->|"generated interfaces or<br/>conformance checks (slice 2)"| server
  spec -->|"conforms to"| mock
```

*Design / Planned.* One source, three consumers. None of these artifacts exists yet. Sources: [API design](../architecture/api-design-v0.2.md) sections 1 and 11; [overview](../architecture/overview.md), Stack and structure.

## Consequences

- Frontend and backend can proceed in parallel worktrees against one specification, which reduces coordination risk ([API design](../architecture/api-design-v0.2.md) sections 1 and 8).
- The mock and the live API are checked against the same contract, including failure responses. Contract examples are synthetic and are not test evidence ([API design](../architecture/api-design-v0.2.md) section 7).
- The contract does not prove domain behavior. AC-003 domain validation, AC-014–016 database concurrency and replay, AC-021 audit and AC-022 mock disclosure need other checks ([API design](../architecture/api-design-v0.2.md) section 7). The mock establishes neither database integrity nor security, Timefold correctness or concurrency ([API design](../architecture/api-design-v0.2.md) sections 7, 10.6 and 11).
- Upfront cost: slice 2 must write complete schemas, errors, headers, security and examples for all 15 operations before parallel work starts ([API design](../architecture/api-design-v0.2.md) section 11, gate 3).
- Risk: generator compatibility with the chosen Angular version is unverified; slice 2 may need to change tools before the contract is usable.
- Every contract change carries a compatibility class and a version step, and the client and mock are regenerated or updated from the same examples ([api-contract-governance skill](../../.claude/skills/api-contract-governance/SKILL.md), sections 2 and 3).

## Alternatives considered

- **Code-first** (Spring annotations as the source, OpenAPI generated from the server). The API design calls code-first viable and selects contract-first because it reduces coordination risk for independent worktrees ([API design](../architecture/api-design-v0.2.md) section 1).

## Verification

Evidence mode: `contract` (OpenAPI validity, examples, generated client compiles, mock conforms to the contract; [SDD profile](../sdd-profile.md), Evidence modes).

Planned checks for slice 2: validate and lint `contracts/openapi.yaml`, validate examples, generate and compile the Angular client, and check mock and live responses against the contract, including failure responses ([API design](../architecture/api-design-v0.2.md) section 7). Commands are `TBD` in the [SDD profile](../sdd-profile.md) contract row until slice 2 sets them.

Owed, not covered by this ADR:

| AC | Owed check | Owner slice |
| --- | --- | --- |
| OPT-AC-07 | `contract` checks above; JUnit/Timefold fixtures, Playwright, and solve duration and coverage delta from a measured run | slice 2 (`contract` part); other parts not yet assigned |
| AC-022 | Mode disclosure in the UI, checked by review (`M UI / review`) | slice 2 (`contract` part); UI part not yet assigned |

Until these checks run, AC-022 and OPT-AC-07 stay `not started` in [the acceptance map](../plans/ac-map.md).
