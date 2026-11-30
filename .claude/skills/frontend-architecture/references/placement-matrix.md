# Placement matrix (apps/web/src/app)

Folder names are the target layout; confirm against the scaffold and record deviations in `apps/web/AGENTS.md`.

| Need | Put it | Example |
| --- | --- | --- |
| Generated OpenAPI client | `api/generated/` (orval output from `contracts/`, not edited; consumption decided in the web slice, ADR-0004) | `api/generated/hrm-api.ts` |
| Live/mock adapter selection, HTTP interceptors (CSRF, session) | `shared/api/` | `shared/api/csrf-interceptor.ts` |
| Query keys, queries, mutations for one feature | `features/<feature>/<feature>-queries.ts` | `features/shift-coverage/shift-coverage-queries.ts` |
| Routed page (container) | `features/<feature>/<page>/` | `features/shift-coverage/coverage-board/coverage-board.ts` |
| Presentational component | beside its parent in the feature | `features/shift-coverage/candidate-row/` |
| Dialog with frozen command | its own folder with its data type | `features/shift-coverage/confirm-assignment-dialog/` |
| Feature controller (UI state, actions) | `features/<feature>/<name>-controller.ts` | `features/shift-coverage/candidate-panel-controller.ts` |
| Display-only pure helpers (Berlin time, hours) | `shared/time/` once two features use them | `shared/time/format-berlin-interval.ts` |
| Generic UI (Material wrappers, empty/error states, mode banner) | `shared/ui/<name>/` | `shared/ui/mode-banner/` |
| Calendar views (FullCalendar), charts (Chart.js) | the owning feature; wrapper in `shared/ui/` only when generic | `features/workload/workload-chart/` |
| Optimization polling | `features/optimization/optimization-queries.ts` (query with refetch interval stopping on terminal state) | — |
| Routes | `app.routes.ts` with lazy `loadComponent`; `<feature>.routes.ts` when a feature has several routes | — |
| Mock fixtures | `shared/api/mock/` built from contract examples | `shared/api/mock/fixtures/icu-night-shift.ts` |

Features for P0: `shift-coverage` (gaps, candidates, confirmation), `workload`, `optimization`, `session` (login, department selection).
