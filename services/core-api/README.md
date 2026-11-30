# Core API scaffold

Java 25 / Spring Boot 4 API with PostgreSQL 19, Flyway and a separate runtime database role. All demo users and staffing records are synthetic. The four `/api/v1/auth/*` operations are live; scheduling and optimization operations are still contract/mock only.

From the repository root, with Java 25, Maven 3.9.11, Docker and Node 24:

```sh
docker compose config --quiet
docker compose up -d postgres
mvn -f services/core-api/pom.xml verify
cd services/core-api && node scripts/check-uuids.mjs
```

Start the normal API with `mvn -f services/core-api/pom.xml spring-boot:run`. For synthetic demo data, start the isolated database with `docker compose --profile demo up -d postgres-demo`, then run `mvn -f services/core-api/pom.xml spring-boot:run -Dspring-boot.run.profiles=demo`. The demo profile applies `db/seed/V004__synthetic_demo_week.sql` after the common schema migrations. Database ports and synthetic passwords are shown in `.env.example`; never commit a local `.env`.

The database owner applies Flyway migrations. The app connects as `hrm_runtime`, whose grants are limited in V003. Migrations are forward only. Never delete either named Compose volume.
