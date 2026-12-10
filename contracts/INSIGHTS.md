# Insights — contracts

Append-only log of verified, non-obvious findings for `contracts/` (OpenAPI contract, generated client, mock, contract tests). Format and rules: `.claude/skills/engineering-insights/SKILL.md`.

Maintenance: append-only. Entries are agent drafts reviewed by a person in Git. Review monthly for stale or contradicting entries; delete or rewrite only in a separate reviewed commit, never during capture.

## Entry template

### YYYY-MM-DD — short title
- **Context:** what task or symptom led here
- **Finding:** what was non-obvious
- **Evidence:** file, command or test that shows it
- **Action:** what to do or avoid next time

## What Works

### 2026-12-10 — A static receipt makes every mock write look like someone else's
- **Context:** first browser run of the confirmation flow against the mock build (SPEC-05 W4).
- **Finding:** the client generates a new `assignmentId` per confirmation and treats a receipt with other IDs as an unknown outcome, so the example receipt of `confirmAssignment` could never be accepted. Contract tests that post the example's own ID did not show it.
- **Evidence:** `test/mock.test.ts` "answers a confirmation with the identity of that command" failed before `commandIdentity` in `mock/handlers.ts`.
- **Action:** for an operation whose response must echo a client-chosen ID, echo it in the mock and test it with an ID that is not the example's.

### 2026-11-29 — `ignore-scripts=true` is safe for the pinned toolchain
- **Context:** slice 2 toolchain spike (T-A) and the `contracts/` install with `.npmrc` `ignore-scripts=true`.
- **Finding:** of the installed packages, only `esbuild` declares an install script (`postinstall`). It is not needed: npm installs the platform binary package (for example `@esbuild/darwin-arm64`) as an optional dependency, and every script runs without the postinstall.
- **Evidence:** slice 2 evidence rows #2 (spike install, script list) and #15 (`npm --prefix contracts run check` exit 0 with `ignore-scripts=true`).
- **Action:** keep `ignore-scripts=true`. When adding a dependency, list packages with install scripts and check that the module still works without them before pinning.

### 2026-11-29 — `fsevents` also declares an install script (correction to the entry above)
- **Context:** security review round 1 of slice 2 (ledger F22).
- **Finding:** the lockfile marks two packages with `hasInstallScript`: `esbuild` 0.28.2 and `fsevents` 2.3.3. `fsevents` is an optional, macOS-only dependency. Its script does nothing while `ignore-scripts=true` is set, and the module works without it.
- **Evidence:** `contracts/package-lock.json` (`node_modules/esbuild`, `node_modules/fsevents`); evidence row #26 (`run check` exit 0 with `ignore-scripts=true`).
- **Action:** when listing install scripts, search the lockfile for `hasInstallScript` rather than relying on install output from one platform.

### 2026-11-29 — Claude Code loads `contracts/CLAUDE.md` when files in `contracts/` are read
- **Context:** S4 load check for module instructions in slice 2.
- **Finding:** reading files under `contracts/` in a session loaded `contracts/CLAUDE.md`, which imports `@AGENTS.md`, so both files arrived as a system reminder. Nobody tested whether a nested `AGENTS.md` without the `CLAUDE.md` fallback would load.
- **Evidence:** slice 2 evidence row #27 (manual, Claude Code CLI).
- **Action:** keep `contracts/CLAUDE.md` with `@AGENTS.md`. Do not remove it unless a separate check shows that the nested `AGENTS.md` loads by itself.

### 2026-12-04 — A whole Example Object can live in a generated file
- **Context:** slice shift coverage read, S2: 96-entry examples generated from one dataset.
- **Finding:** Redocly CLI 2.84.0 lints and bundles `components.examples.<Name>: { $ref: ./examples/icu/<Name>.json }` where the file holds `summary` and `value`; the bundle inlines it under the same component name, so the mock, the tests and orval see no difference. Node 24.15.0 runs the generator's `.ts` files directly (type stripping), so no new dependency is needed.
- **Evidence:** `openapi.yaml` `components.examples`; `package.json` `fixtures`; `npm --prefix contracts run check` exit 0 with 380 tests.
- **Action:** reference the whole Example Object, not a `$ref` inside `value`; keep generator code in erasable TypeScript syntax with `.ts` import suffixes.

## What Doesn't Work

### 2026-11-29 — Redocly example validation fails on closed schemas with `if/then/else` that use `properties`
- **Context:** review round 1 of slice 2 added conditionals to closed schemas (`Candidate` eligible ↔ `reasonCodes`, `Problem` code ↔ `reasonCodes`). The first `npm --prefix contracts run lint` afterwards exited 1 with 84 errors.
- **Finding:** Redocly CLI 2.84.0 handles `additionalProperties: false` together with an `if/then/else` whose branches contain `properties` as unevaluated properties, so it rejects examples that are valid under JSON Schema 2020-12. A conditional whose branches use only `required` (as on `Problem`) lints, but `no-required-schema-properties-undefined` then reports false positives for `then.required` and `else.not.required`, because the rule does not look at the parent schema's `properties`.
- **Evidence:** slice 2 evidence row #23; `openapi.yaml` `Problem` (`if`/`then`/`else` with `required` only); `.redocly.lint-ignore.yaml` (two `no-required-schema-properties-undefined` entries); `test/support/checks.ts` `checkFixture` (the dropped `Candidate` coupling).
- **Action:** do not put conditionals with `properties` on closed schemas. Enforce cross-field couplings in the tests (Ajv or a check function), and keep any `required`-only conditional with its justified lint ignores.

### 2026-11-29 — orval 8.50.0 zod output ignores `if/then/else`
- **Context:** review round 1 of slice 2 (F10, F28); the `Problem` schema couples `reasonCodes` to `CANDIDATE_INELIGIBLE`.
- **Finding:** the generated `Problem` zod object has `reasonCodes` as a plain optional member, with no refinement. The conditional is dropped silently, so zod accepts `reasonCodes` on any code and a `CANDIDATE_INELIGIBLE` without them.
- **Evidence:** `generated/zod/hrm-api.zod.ts` (`export const Problem`, no `refine`); `test/mock.test.ts` "F10: Problem schema couples reasonCodes…" (Ajv test with negative controls); evidence row #26.
- **Action:** do not rely on generated zod for conditional rules. Keep the Ajv test, and add a hand-written check in the web adapter if the client needs the rule at runtime.

## Codebase Patterns

## Tool & Library Notes

### 2026-11-29 — Redocly example rules do not validate header examples
- **Context:** S1 negative control with a `Retry-After` header example `zero` (schema: integer).
- **Finding:** Redocly CLI 2.84.0 with `no-invalid-media-type-examples`, `no-invalid-schema-examples` and `no-invalid-parameter-examples` set to `error` still exits 0: header examples are not checked.
- **Evidence:** slice 2 evidence row #5; `test/support/checks.ts` `checkExamples` validates header examples with Ajv; its negative control in `test/contract.test.ts` breaks `components.headers.RetryAfter.example`.
- **Action:** do not rely on `npm run lint` for header examples; keep the Ajv check and its negative control.

### 2026-11-29 — orval 8.50.0 needs the spec base URL and three zod overrides
- **Context:** S1 spike, orval Angular client and zod targets.
- **Finding:** without `baseUrl: { getBaseUrlFromSpecification: true }` the generated client paths lose the `/api/v1` server prefix. The zod target needs `override.zod` with `version: 4`, `generateEachHttpStatus: true` and `generateReusableSchemas: true` to produce a reusable `Problem` schema per error status. Generated zod objects stay non-strict, which plan D10 wants over the closed contract schemas. `prettier` is not an orval 8 option.
- **Evidence:** slice 2 evidence rows #6 and #12; `orval.config.ts`.
- **Action:** keep these options when editing `orval.config.ts`; check the generated paths and per-status schemas after an orval upgrade.

### 2026-11-29 — MSW 3 renamed `onUnhandledRequest`; Node handlers need a host wildcard
- **Context:** S1 spike mock test failed with `ECONNREFUSED`; later `npm run typecheck` failed on the listen options.
- **Finding:** MSW 3.0.8 renamed the `listen` option `onUnhandledRequest` to `onUnhandledFrame`. In plain JavaScript the old key is silently ignored, so unhandled requests bypass to the network instead of failing. In Node (`setupServer`), a relative handler path such as `/api/v1/...` does not match an absolute request URL; handlers need a host wildcard, `*/api/v1/...`.
- **Evidence:** slice 2 evidence rows #9 and #13; `test/mock.test.ts` (`server.listen({ onUnhandledFrame: 'error' })`); `mock/handlers.ts` (`*${BASE}…` URL in `createHandlers`).
- **Action:** use `onUnhandledFrame: 'error'` in every MSW server or worker; build handler URLs with the `*` prefix; keep the mock code under `tsc` so renamed options fail the typecheck.

### 2026-11-29 — Tool configs are outside the typecheck scope
- **Context:** first `npm run typecheck` exited 2.
- **Finding:** with `skipLibCheck: false`, including `orval.config.ts` pulls orval's own declaration files, which fail strict checking. The typecheck scope is therefore `generated/**`, `mock/**` and `test/**` only.
- **Evidence:** slice 2 evidence row #12; `tsconfig.json` `include`.
- **Action:** do not add `orval.config.ts` or `vitest.config.ts` to `tsconfig.json`; keep `skipLibCheck: false` for the generated client and the mock.

### 2026-11-29 — `npm audit signatures` works with `audit=false` in `.npmrc`
- **Context:** security review round 1 of slice 2 (F21, F40): `.npmrc` sets `audit=false` and `fund=false`, and no supply-chain check ran.
- **Finding:** `audit=false` turns off only the vulnerability audit during `npm install` and `npm ci`. The explicit `npm audit signatures` command still runs, and it verifies registry signatures and attestations for the locked tree.
- **Evidence:** slice 2 evidence row #25 (`npm --prefix contracts audit signatures`, exit 0 on npm 11.15.0: 182 verified registry signatures, 71 verified attestations); `.github/workflows/contract.yml` step `npm audit signatures` after `npm ci`.
- **Action:** keep `audit=false` for quiet installs and keep the `npm audit signatures` CI step. A vulnerability audit, if wanted, needs its own explicit step.

## Recurring Errors & Fixes

## Session Notes

- **2026-11-29** · slice 2: `contracts/` scaffolded (T-A toolchain, ADR-0004 Proposed); `npm --prefix contracts run check` exit 0 with 138 tests on Node 24.15.0 (evidence row #15).
- **2026-11-29** · slice 2 review round 1: orval reads `dist/openapi.json` (byte-identical output, #24); mock sequences, `network-error`, `origin`, `x-hrm-problem-headers`; zod parse of every body; `run check` exit 0 with 294 tests (#26).

## Open Questions
