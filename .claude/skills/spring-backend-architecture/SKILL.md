---
name: spring-backend-architecture
description: Layering, module boundaries and dependency direction for services/core-api, the Spring Boot modular monolith of GM Healthcare HRM (onion / ports-and-adapters, DDD-lite). Use when adding or changing a package, controller, application service, domain rule, repository, JPA entity, Timefold model, configuration or cross-module call, or when reviewing backend structure and imports. Structure only; Spring API usage is spring-boot-best-practices, SQL and transactions are hrm-postgres.
metadata:
  version: 1.0.0
  adapted-from: dev-digest onion-architecture (Fastify); engineering-paved-path 2.0.0 nestjs-backend-architecture
---

# Spring backend architecture (services/core-api)

Two questions only: which layer and module does this code belong to, and is this import allowed. Layer map and enforcement: `references/layer-map.md`. Accepted ADRs and `services/core-api/AGENTS.md` (once it exists) win. Rules apply to new code.

## Modules (by bounded context, see ddd-conventions)

`workforce`, `scheduling`, `optimization`, `access`, `audit`, plus `shared` (time, errors, IDs). Each is a top-level package under the application root package. A module exposes an `api` package (application services, commands, read models); everything else is internal.

## Layers inside a module

```
web          @RestController, request/response mapping to contract DTOs (ADR-0004), exception → ProblemDetail
  ↓
application  use cases: @Transactional command handlers, authorization checks, orchestration, audit
  ↓
domain       framework-free rules and value objects (eligibility, overlap, rest, weekly limit, capacity, Berlin week)
  ↑
persistence  JPA entities, Spring Data repositories, locking queries, Flyway-backed schema (adapters implementing domain-facing ports where needed)
```

## Rules (severity for reviewers)

1. **CRITICAL — direction.** `domain` imports no Spring, JPA, Jackson, HTTP or Timefold types. `web` never touches repositories or entities. Another module is reached only through its `api` package.
2. **CRITICAL — one write path.** Manual confirmation and optimization apply call the same Scheduling domain rules and locking protocol (API design section 11); no second implementation of a hard rule.
3. **CRITICAL — authorization in application.** Department scope is enforced in the use case and in the query, not only in controllers or the UI.
4. **WARNING — entity leakage.** Controllers return contract DTOs (shaped by `contracts/openapi.yaml`), never JPA entities.
5. **WARNING — solver isolation.** Timefold planning classes live in `optimization` and receive a detached snapshot; they never hold JPA entities or run inside a transaction.
6. **WARNING — configuration.** Policy values (minimum rest, weekly limit, solver budget) come from typed `@ConfigurationProperties`, validated at startup.
7. **SUGGESTION — no ceremony.** No port, mapper or repository interface added for symmetry; add one for a real second implementation or test seam.

## Enforcement

The foundation uses ArchUnit tests for domain purity, context cycles and the access web-to-persistence boundary (ADR-0005, Proposed). Cross-context imports through another context's `api` package remain a reviewer-checked convention until the first production cross-context call; add an executable rule then.

## Checklist

- Imports respect the direction; cross-module calls use `api` packages.
- Hard rules are domain functions shared by every write path, with BR-tagged unit tests.
- Scope checks in use case and query; contract DTOs at the edge.
- Solver sees only snapshots; policies come from validated configuration.
