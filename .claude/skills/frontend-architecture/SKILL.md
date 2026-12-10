---
name: frontend-architecture
description: Angular architecture for apps/web in GM Healthcare HRM — where new code goes, which folder may import which, and where server state, UI state and business logic live (generated OpenAPI client, TanStack Query, signals, RxJS). Use when adding or moving a component, routed page, dialog, query, mutation, service, model, constant, guard, interceptor or route, or when reviewing frontend structure. Placement and layering only; Angular API usage is angular-developer, tests are angular-testing.
metadata:
  version: 1.0.0
  adapted-from: engineering-paved-path 2.0.0 frontend-architecture (Angular); dev-digest frontend-architecture (React/Next)
---

# Frontend architecture (apps/web)

Answers three questions only: where does this file go, is this import allowed, and should this component be split. Placement matrix: `references/placement-matrix.md`. Project rules (`AGENTS.md`, `apps/web/AGENTS.md` once it exists, ADRs, `docs/sdd-profile.md`, lint boundaries) win over this skill. Rules apply to new code.

## Dependency direction (CRITICAL)

`app shell → features → shared → api` (generated client).

- `api/generated/**` is produced from `contracts/openapi.yaml`; never edited by hand, imported only by `shared/api/**` adapters and feature query/mutation files.
- `shared/**` imports only `shared/**`, `api/**` and libraries — never a feature.
- `features/<feature>/**` imports `shared/**` and `api/**`, never another feature's internals.
- Delete test: removing a feature folder breaks only the routes that load it.

## HRM state rules

1. **Server state is TanStack Query.** Every read of server data is a query with a key factory in the feature (`<feature>-queries.ts`); every write is a mutation. No server data copied into signals or services.
2. **No optimistic roster updates.** Nothing is shown before the server verified it. After a verified write the cache may take the verified values at once, then the affected keys (shift, coverage, candidates, workload) are refetched; after a 409 refetch only (API design section 11; ADR-0011, SPEC-05-AC-152).
3. **Frozen intent.** The confirmation dialog captures `expectedShiftVersion` and `assignmentId` when opened; a background refetch never replaces them silently (API design section 4).
4. **Unknown outcome is a state.** A timeout or network loss on a mutation leads to a reconcile flow (GET by ID, refresh), not a retry with a new ID (AC-017).
5. **UI state is signals.** Selection, dialog state, filters: private writable signals in a feature controller, exposed read-only; view state derived with `computed`.
6. **RxJS for orchestration only** (polling optimization status until a terminal state, cancellation on navigation); stop polling on terminal states (OPT-AC-02).
7. **Mock mode is visible.** The mock adapter is selected by configuration and the shell shows the mode (AC-022); features never branch on mock vs live.
8. **Components present.** No HTTP, no eligibility or scheduling rules in components; the server is authoritative for eligibility. Client-side rules exist only for display (formatting Berlin time, planned hours).

## Splitting components

Split when a component has more than one responsibility, a long or nested template (about 150+ lines), a `@for` item with its own logic, or a part worth testing alone. Container pages inject controllers and queries; presentational components use `input()`, `output()`, `model()` only.

## Review checklist

1. Any import against the direction above or into another feature? (blocking)
2. Server data held outside TanStack Query, or an optimistic write?
3. Version and identity frozen at confirmation; unknown outcome handled?
4. Loading, empty, error, stale-conflict and unknown-outcome states present for each server interaction?
5. Business rule or `HttpClient` call in a component; logic driven by `effect`?
6. Spec beside every logic-bearing unit; lint and boundary checks pass (commands in `docs/sdd-profile.md`)?
