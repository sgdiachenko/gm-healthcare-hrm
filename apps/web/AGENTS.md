# apps/web — AGENTS.md

Angular standalone SPA for GM Healthcare HRM. It consumes the generated client in `contracts/` and serves a visibly labelled mock build for frontend development.

## Stack
- Angular 22.3.0, TypeScript 6.0.3, Node 24, Tailwind 4.1.12, MSW 3.0.8, Playwright 1.65.1; exact pins in `package.json` and verified builds.

## Commands
- Install: `npm --prefix apps/web ci` after `npm --prefix contracts ci`.
- Live build: `npm --prefix contracts run bundle && npm --prefix contracts run generate && npm --prefix apps/web run build`.
- Mock build: same contract preparation, then `npm --prefix apps/web run build:mock`.
- Tests: `npm --prefix apps/web test -- --watch=false`; with `start:mock` running, `npm --prefix apps/web run test:browser-mock`.

## Map
- `src/app/` — app shell; `shared/api/` adapts the generated client.
- `src/mock/` — browser MSW startup, only in the mock build.
- `src/environments/` — build-selected mock/live mode.
- `public/mockServiceWorker.js` — MSW 3.0.8 browser worker.

## Conventions
- Generated code comes from `contracts/openapi.yaml`; never edit `contracts/generated/` or the ignored `src/app/shared/api/generated/` copy. Builds/tests run `scripts/sync-contract.mjs` so the client uses the web app's Angular runtime. — ADR-0001/0004
- Server data belongs in feature TanStack Query files; signals hold UI state. — `frontend-architecture`
- No optimistic assignment state or silent retry with a new identity. — API design §4/11
- Mock responses and UI state are labelled; mock evidence cannot prove authorization or persistence. — AC-022

## Do not touch
- `contracts/generated/` and `contracts/dist/` — build outputs; regenerate through contract scripts.

## Read when…
- Structure or data flow: `frontend-architecture`; Angular implementation: `angular-developer`; tests: `angular-testing`; contract changes: `api-contract-governance`.
- Before changes: `INSIGHTS.md` here.
