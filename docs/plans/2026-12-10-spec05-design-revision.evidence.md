# Evidence: SPEC-05 design revision of 2026-12-10 and SPEC-02 R4

Plan: `docs/plans/2026-12-10-spec05-design-revision.md` · Phase: implement (W1 done)
Verify round: 0/2 · Review round: 0/3 · Extra instructions: single agent, commit and push per wave (D1)

## Environment

- Claude Code (Sonnet 5.5) · OS: macOS (Darwin 27.2.0)
- Runtimes used: Node 24.15.0; Playwright Chromium headless shell 1234

## Checks run

| # | Command | Exit | Mode | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `npm --prefix apps/web run typecheck` | 0 | static | Node 24 | W1 |
| 2 | `npm --prefix apps/web run lint` | 0 | static | Node 24 | W1 |
| 3 | `npm --prefix apps/web test -- --watch=false` | 0 | unit | Node 24 | W1: 30 files, 414 tests |
| 4 | `npm --prefix apps/web run build`; `run build:mock` | 0 | static | Node 24 | W1 |
| 5 | `test:browser-mock` (`HRM_MOCK_URL` on 4211) | 0 | browser-mock | Chromium 1234 | W1 |
| 6 | `test:browser-mock-a11y` (same server) | 0 | browser-mock | Chromium 1234 | W1: 57 axe scans, no violation |
| 7 | `test:browser-mock-errors` (dev server on 4201) | 0 | browser-mock | Chromium 1234 | W1: all four refusals, title, text and the AC-60 box values |

## Skipped or owed

| Check | Reason | Owner slice |
| --- | --- | --- |
| `test:browser-live` (updated sign-in texts) | Planned for S4 on a fresh demo stack | this slice, S4 |

## AC status

| AC | Verdict | Mode | Evidence |
| --- | --- | --- | --- |
| SPEC-02-AC-60, -61, -63 | met | browser-mock, unit | checks 3, 7; `apps/web/src/app/features/auth/sign-in.spec.ts` "a refused or failed sign-in" |
| SPEC-02-AC-62 | met | unit | check 3, same block; also asserted after "Retry" in check 7 |

## Log

- 2026-12-10 W1 (S1): `icon.ts` and `inline-message.ts` moved to `apps/web/src/app/shared/ui/`; the four sign-in refusals use `app-inline-message`.

## Review ledger

| F# | Source | Sev | `file:line` | Summary | Status | Round |
| --- | --- | --- | --- | --- | --- | --- |
