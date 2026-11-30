# 0005. Executable module boundary checks

Status: Proposed · Date: 2026-11-30 · Deciders: owner
Sources: [slice 3 plan](../plans/2026-11-30-shared-foundation-scaffold.md) S5, [slice 1 plan](../plans/2026-11-28-foundation-data-model.md) D8, [SDD profile](../sdd-profile.md), `spring-backend-architecture` Enforcement.

## Context

The core API is a modular monolith. Workforce, scheduling, optimization, access and audit should remain separate contexts. Domain classes must not depend on Spring, JPA or servlet types. The foundation needs an executable boundary check before the scheduling modules are built.

## Decision

Use ArchUnit 1.5.1 in JUnit tests. It supports the selected Java 25 runtime and works without making Spring Modulith a runtime dependency. `ArchitectureTest` checks that production `..domain..` packages do not depend on Spring/JPA/servlet packages and that top-level contexts have no dependency cycles. A deliberate test-only domain class with a Spring dependency is the failing negative control. The production domain rule allows an empty match while the scaffold has no domain package; it becomes active when one is added.

The foundation also enforces that `access.web` does not depend on `access.persistence`, with a failing negative control. Cross-context imports through another context's `api` package remain a convention reviewed with each new context. Add an executable rule for that direction when the first cross-context call appears. The foundation tests do not claim to enforce that cross-context rule yet.

## Consequences and verification

- ArchUnit adds one test-scope dependency and no production framework.
- Run `mvn -f services/core-api/pom.xml -Dtest=ArchitectureTest test` from the repository root. The test fails if the negative-control fixture is assessed as compliant.
- The first domain package and first cross-context import require a review of rule coverage. Keep this ADR `Proposed` until owner acceptance.

ArchUnit version and Java support: [official release](https://github.com/TNG/ArchUnit/releases/tag/v1.5.1), [official getting started](https://www.archunit.org/getting-started).
