# Architecture overview

Engineering decisions for the foundation. Approved requirements are in `docs/product/v0.2.3/` (feature specification, business rules) and `docs/product/v0.2.2/` (product scope); contract decisions in [API design v0.2](api-design-v0.2.md), section 11 first. The Angular and Spring applications, PostgreSQL migrations, a separate synthetic demo seed, four live auth operations and five live shift coverage reads exist. Assignment writes and optimization are future slices ([ADR-0008](../adr/0008-shift-coverage-read-side.md)).

Business context (vision, discovery, roadmap, product rationale) is owned in Notion: [project hub](https://app.notion.com/p/423f4f9ac80e81a9a371dd069264284a), [Architecture Lab](https://app.notion.com/p/41ff4f9ac80e814397d4dc26252174de), [shift planning case](https://app.notion.com/p/423f4f9ac80e8106b9fed4cd49c816c8), [competitor research](https://app.notion.com/p/423f4f9ac80e81b68961f872a0c68897), [documentation governance](https://app.notion.com/p/424f4f9ac80e81b495ebc574b2427248). Notion is private; links are for the owner and authorized readers.

## Stack and structure

| Area | Decision | Status |
| --- | --- | --- |
| Repository | Polyglot monorepo: `apps/web`, `services/core-api`, `contracts/`, `docs/`; Angular CLI, no Nx, no SSR; no P0 BFF | scaffold implemented |
| Frontend | Angular standalone SPA, Tailwind shell, TanStack Query and Angular Material/CDK; the shift coverage week grid is native. FullCalendar Standard, Material Table and Chart.js are not added | shift coverage read side implemented |
| API | OpenAPI (`contracts/openapi.yaml`) is the source of truth; typed Angular client generated from it; contract-compatible mock for tests and fallback | [ADR-0001](../adr/0001-contract-first-delivery.md) (Accepted); toolchain [ADR-0004](../adr/0004-contract-toolchain.md) (Proposed) |
| Backend | Java 25 / Spring Boot 4.0.10 modular monolith, JDBC access foundation, Spring Data JPA and Flyway; hand-written controllers with OpenAPI response validation after [ADR-0004](../adr/0004-contract-toolchain.md) decision 8 spike | Workforce and Scheduling reads implemented; writes and Optimization owed |
| Database | PostgreSQL `19.0-alpine3.23` in Compose and Testcontainers; Flyway 11.14.1 warns that 19 is newer than its verified version 18 | migrations and seed verified on 19 |
| Security | Spring Security session authentication, HttpOnly cookie, CSRF, same-origin proxy, DB-backed role and department snapshot, hashed synthetic demo passwords | auth and coverage read scope implemented; write and optimization scope owed |
| Runtime | macOS development, Linux containers via Compose; no cloud or Kubernetes | decided |
| Tests | Vitest, Playwright (mock and live labelled), JUnit, Testcontainers PostgreSQL integration | decided; commands set at scaffold |
| Consistency | Short READ COMMITTED transactions, deterministic row locks, revisions and exact replay (API design section 11) | [ADR-0002](../adr/0002-transactional-scheduling-consistency.md) (Accepted) |
| Optimization | Embedded Timefold Solver Community Edition (Apache 2.0) inside Spring Boot; bounded asynchronous job on a detached snapshot; immutable proposal; explicit versioned apply; never auto-apply; enterprise features and the managed scheduling API are out of scope | [ADR-0003](../adr/0003-async-optimization.md) (Proposed) |

## Delivery order (P0)

1. Foundation: data model review, executable OpenAPI for all 15 operations, scaffold, pinned dependencies and checks. Worktrees only after the shared foundation is committed.
2. Manual shift coverage: coverage and planned hours, gap → eligible candidates with exclusion reasons → one confirmed assignment, with server revalidation, 409 recovery, unknown-outcome reconciliation and query invalidation. Prefer the live Spring Boot/PostgreSQL path; a contract-compatible mock keeps the frontend moving and is always labelled.
3. Minimal Timefold optimization on synthetic data (108 employees, 96 of them in ICU, 3 departments, 7 days; CR-002): hard rules as constraints, minimize uncovered slots then balance planned workload; comparison UI, manager approval, transactional apply and audit.
4. English walkthrough backed by recorded checks.

## Frontend trade-offs

| Decision | Default | Why |
| --- | --- | --- |
| State | Signals for UI state, TanStack Query for server state | No stale copies of employee or shift data |
| Search | Local filtering for the small synthetic dataset; debounced server filtering if data grows | Simplicity vs consistency |
| Fault isolation | Per independently usable widget | Avoid UI fragmentation |
| Shift write | Backend-enforced checks with versions | Integrity beyond the frontend |
| AI | Only for bounded multi-step natural-language workflows | Buttons are simpler for predictable CRUD |
| Observability | Angular ErrorHandler plus safe context; no personal data | Reproducible without leaking data |

## AI in the product (P1, after verified P0)

Not part of P0 and not implemented. Direction: Spring AI in Spring Boot with allow-listed, typed, read-only tools that call authorized domain services; the model never touches the database or writes; any assignment goes through the same human confirmation and server revalidation. UI path: controlled tool rendering with registered Angular components first, then a small declarative A2UI catalog (4–6 components). Integration candidate: CopilotKit Angular with AG-UI against a Spring AI adapter, optionally via a thin Node.js Copilot Runtime for A2UI middleware; compatibility of adapters and event shapes is **open** until a spike proves it. Design notes and references: [AI-UI-01 in Notion](https://app.notion.com/p/41ff4f9ac80e81b1aa02fb419453a83e).

## Definition of done for the demo

- Runnable staffing workflow on synthetic data with explicit live or mock status.
- Coverage gap → eligible employee → confirmed assignment → refreshed coverage and workload.
- With the live backend: verified 401/403/404, 409, concurrent assignment and persistence; mock evidence never presented as security or concurrency proof.
- Build, typecheck, lint, Vitest, one Playwright scenario, JUnit and integration tests for the real API.
- Contract, README, ADRs, reproducible run, short English walkthrough.
- Timefold returns a scored, valid proposal for a synthetic week, reports unfilled or infeasible cases, and applies only after explicit review with stale, conflict and permission checks.
