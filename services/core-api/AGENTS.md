# services/core-api — AGENTS.md

Spring Boot modular monolith for authoritative scheduling and access control. It implements `contracts/openapi.yaml` on PostgreSQL.

## Stack
- Java 25, Spring Boot 4.0.10, PostgreSQL 19.0, Maven 3.9.11; tested with local Java/Maven and Testcontainers PostgreSQL 19.

## Commands
- From the repository root: `mvn -f services/core-api/pom.xml verify`; from this module: `node scripts/check-uuids.mjs`.
- `docker compose config --quiet` validates Compose syntax; never remove either named database volume.

## Map
- `src/main/java/de/gmhealthcare/hrm/` — top-level `workforce`, `scheduling`, `optimization`, `access`, `audit`, `shared` bounded contexts as they are implemented.
- `src/main/resources/db/migration/` — forward-only Flyway schema migrations; demo seeds live in a separate location.
- `src/test/` — unit and Testcontainers PostgreSQL integration tests.
- `docker-init/` — first-start local/demo role initialization.

## Conventions
- Another context is reached only through its `api` package; domain code imports no Spring/JPA/HTTP. — `spring-backend-architecture`
- One short `READ COMMITTED` transaction per write, ordered `FOR NO KEY UPDATE` locks, authoritative re-read and atomic audit/receipt. — ADR-0002, `hrm-postgres`
- Runtime role is separate from Flyway owner; Hibernate `ddl-auto=validate`; no applied migration is edited. — SPEC-01 DM-12, `hrm-postgres`
- Closed `Problem` has no `instance`; optional members are omitted, never `null`. — ADR-0004, SPEC-01 AC-410/413
- Synthetic records only; no names or exception text in logs. — `security`

## Do not touch
- Existing applied Flyway migrations — add a forward migration.
- `hrm-pgdata` and `hrm-demo-pgdata` volumes — preserve local data.

## Read when…
- Structure: `spring-backend-architecture`; code: `spring-boot-best-practices`; database: `hrm-postgres`; security: `security`; contract: `api-contract-governance`.
- Before changes: `INSIGHTS.md` here.
