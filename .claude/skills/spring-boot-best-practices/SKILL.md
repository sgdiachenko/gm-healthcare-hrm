---
name: spring-boot-best-practices
description: Spring Boot practices for services/core-api in GM Healthcare HRM — contract-first controllers from contracts/openapi.yaml, Bean Validation, RFC 9457 ProblemDetail errors with approved error codes, typed configuration, Spring Security session plus CSRF, Spring Data JPA usage, bounded async executor for Timefold, and tests (JUnit 5, @WebMvcTest, @SpringBootTest with Testcontainers). Use when writing, reviewing or debugging backend code or its tests. Checks the installed Spring Boot and Java versions first. Structure is spring-backend-architecture; SQL, locking and migrations are hrm-postgres.
metadata:
  version: 1.0.0
  adapted-from: engineering-paved-path 2.0.0 nestjs-best-practices; dev-digest fastify-best-practices and zod (validation role)
---

# Spring Boot practices (services/core-api)

Check versions in the build file before applying a rule; record them in `docs/sdd-profile.md` Stack versions.

## HTTP and contract

1. Contract first: `contracts/openapi.yaml` is the source. Controllers either implement interfaces generated from it or are hand-written and checked by response-conformance tests; slice 3 chooses (ADR-0004). The contract changes first; code follows.
2. Validation with Jakarta Bean Validation on the request types; reject unknown or invalid input with 400 ProblemDetail. Domain revalidation still happens in the use case (BR-009).
3. Errors as `ProblemDetail` with `type: about:blank`, a stable `code` from the contract's `ProblemCode` enum and a server-generated `traceId`, and no `instance` member (the contract's `Problem` is closed; SPEC-01 response mapping, AC-410, AC-413); one `@RestControllerAdvice` maps domain exceptions. Cross-scope and unknown resources return the one static 404 `RESOURCE_NOT_FOUND`; unmapped failures return the static 500 `INTERNAL_ERROR`.
4. Status codes follow the contract: 201 new assignment, 200 exact replay, 202 accepted job, 409 conflicts, 503 `OPTIMIZATION_CAPACITY_EXHAUSTED` with `Retry-After` (SPEC-01-AC-400, AC-401) and 503 `SERVICE_TEMPORARILY_UNAVAILABLE` without it (DM-22). Every response sends `Cache-Control: no-store` (SPEC-01-AC-361).

## Security

5. Session authentication with Spring Security; CSRF token (cookie-to-header for the SPA) on every state-changing request; no JWT in localStorage.
6. Department/role scope from the authenticated principal, applied in the use case and the repository query.
7. No real personal data in logs, errors or audit; log IDs, not names.

## Configuration and time

8. `@ConfigurationProperties` records with validation for policy values (`minimumRestHours`, `weeklyPlannedHoursLimit`), solver budget, executor size, retention.
9. `Instant` for persisted instants, `ZoneId.of("Europe/Berlin")` only for calendar logic; inject a `Clock` for tests.

## Persistence and transactions

10. Spring Data JPA repositories; locking queries and transaction boundaries follow `hrm-postgres`. Open Session In View off (`spring.jpa.open-in-view=false`).

## Async optimization

11. Bounded asynchronous work: a permit (semaphore) is the only bound and decides overload (503 with no job row); the `ThreadPoolTaskExecutor` queue holds at least the permit count so the executor never rejects while a permit is held. Submit after commit; release the permit on rollback, task end or failed submission. Jobs persist state; on startup mark abandoned `QUEUED`/`RUNNING` jobs `FAILED`. Timefold runs with a termination budget outside any transaction (SPEC-01 DM-10, ADR-0003).
    - The permit count is derived (worker threads + queue capacity); no permit-count property exists. One validated Optimization properties type binds the rest and fails startup on inconsistent values (SPEC-01 DM-20, OD-14).
    - Restart marking completes before the scheduled writers start, before HTTP serves requests and before the executor accepts a task; `ApplicationRunner` and `ApplicationReadyEvent` run too late (SPEC-01 DM-23, ADR-0003 section 9).
    - The three scheduled writers (queue timeout, execution timeout, retention cleanup) use fixed-delay triggers on a task scheduler with at least 3 threads, not the default single thread (SPEC-01 DM-26), and lock job rows with `FOR UPDATE SKIP LOCKED` (AC-380, `hrm-postgres`).

## Tests

12. Domain rules: plain JUnit 5 with parameterized cases named after BR/AC IDs (Berlin DST and week-boundary cases included).
13. Web layer: `@WebMvcTest` for status codes, ProblemDetail codes, validation and CSRF rejection.
14. Integration: `@SpringBootTest` with Testcontainers PostgreSQL (`@ServiceConnection`), Flyway migrations applied; concurrency tests per `hrm-postgres/references/concurrency-tests.md`.
15. Never mock the database in a test that claims transaction, locking or authorization evidence.
