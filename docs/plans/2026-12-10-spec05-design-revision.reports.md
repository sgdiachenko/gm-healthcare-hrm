# Reviewer hand-backs: SPEC-05 design revision of 2026-12-10 and SPEC-02 R4

## architecture-reviewer, round 1, 2026-12-10

Narrow architecture review of the SPEC-05 design revision slice (D2, D3). No CRITICAL findings; one WARNING and one SUGGESTION. I edited no files and ran no checks.

| ID | Severity | path:line | Constraint / AC | Consequence | Verification of fix |
| --- | --- | --- | --- | --- | --- |
| F1 | WARNING | `apps/web/src/app/features/auth/sign-in.html:18` (also lines 24-26); `apps/web/src/app/shared/ui/inline-message.ts:14,35` | SPEC-02-AC-60; API of the newly shared component | The new caller passes `title="..."` as a static attribute. Angular sets the input and also leaves the attribute on the host element, so the whole `role=alert` box gets a native browser tooltip repeating the heading, and a screen reader may announce the title twice. Inferred from Angular's static-attribute behavior; not observed in a browser. The fix fits best in the shared component (host `'[attr.title]': 'null'`), so later callers cannot repeat it. Binding `[title]` at each call site also works. | In `browser-mock-errors.mjs` `refusal()` (or `sign-in.spec.ts`), assert that the `app-inline-message` host has no `title` attribute. It should fail before the fix. |
| F2 | SUGGESTION | `apps/web/src/app/features/coverage/confirm/confirm-card.ts:110-111` | D3 boundary (`confirm/` and `ui/`) | `reveal()` finds its surroundings through `.entry` (a CSS class owned by `ui/candidate-list.ts`) and `[role=tabpanel]` (owned by `shift-details.ts`). No import crosses the boundary, but renaming either one silently stops the AC-161 scroll, and unit tests would not notice. A short comment at `.entry` in `candidate-list.ts`, or a dedicated data attribute, would make the contract visible. | The AC-161 check in `scripts/coverage/confirm.mjs` stays green. |

**Confirmed**

- D2: `icon.ts` and `inline-message.ts` are in `shared/ui/` and import only Angular and each other. All importers found by search point at the new path; no re-export shim and no leftover reference to the old paths or `confirm-preview`. `features/auth` takes the message from `shared/`, not from coverage. `apps/web/AGENTS.md:21` records the new folder.
- D3: nothing under `features/coverage/ui/` imports `confirm/`. `candidate-list.ts` takes a typed `TemplateRef<{ $implicit: PersonView }>` and stays presentational; `shift-details.ts` does the wiring. The outlet sits inside `.entry` and outside the `<label>` (AC-91). The `ng-template` is declared outside the `@if`, so its reference is stable.
- State and data flow: the card gets the live `offer()` as an input. The copy held in its `linkedSignal` is display-only for the closing animation (D4), and `confirm.open()` still reads `offer()` at click time, so intent freezing is unchanged. `refreshing()` covers placeholder data only, so a same-key refetch does not by itself collapse the card.
- No contract, query or dependency change seen in the diff. Spring, contract-governance and DDD checks: n/a for this slice.

**GAP**

- GAP: rendering, animation, focus order, scroll behavior and the F1 tooltip were not verified in a browser; the main session's check results were not reviewed.
- GAP: the `shared/**` must-not-import-features direction has no lint rule in `apps/web/eslint.config.mjs` (it predates this slice); it was checked here by search only.

## /code-review medium db3d322..HEAD, round 1, 2026-12-10

I reviewed `db3d322..HEAD` inline across the four angles. These are unverified candidates from reading the code; I ran no tests or browser checks.

```json
[
  {"file": "apps/web/src/app/features/coverage/shift-details.ts", "line": 92, "severity": "important", "summary": "With two notifications on screen, or one that wraps because of a long name, the last candidate card's actions cannot be scrolled out from under them. `.body.room` adds a fixed 112 px whatever the height of the notification stack, and the old measured offset (`Notifications.floor`) was removed. Fix: set the padding from the measured height of the notification region plus its offset, and extend the AC-144 browser check to two notifications and a 60-character name.", "failure_scenario": "A warning notification (which stays until closed) plus a success notification reach about 24 + 66 + 8 + 66 = 164 px above the viewport bottom. The user picks the last candidate and Tabs to 'Review assignment'. The list is already at its maximum scroll with only 112 px of room, so `scrollIntoView` cannot move the button clear and the focused control stays hidden (SPEC-05-AC-144, WCAG 2.4.11)."},
  {"file": "apps/web/src/app/features/coverage/confirm/confirm-card.ts", "line": 94, "severity": "nit", "summary": "The candidate list can animate and jump to the chosen card when the user made no new choice. `ConfirmCard` treats every new instance with an intent as a fresh opening, so it animates from zero and then calls `reveal()`, which scrolls the panel. Fix: if the intent is already present on first render, open without a transition and without scrolling, or confirm that this is wanted.", "failure_scenario": "Choose a candidate far down the list, switch to 'Assigned' and back to 'Candidates'. The card is recreated, replays its 200 ms opening and smooth-scrolls the list down to itself, although AC-161 describes the scroll for a card the user has just chosen."},
  {"file": "apps/web/src/app/features/auth/sign-in.css", "line": 7, "severity": "nit", "summary": "The 'Retry' button in the service-unavailable message uses 13/18 text, which is outside the sign-in type scale. The `.refusal button` rule sets it, and the R4 deviation from SPEC-02-AC-52 covers only the text of the shared message. Fix: use 14/20 or 12/16, or record the button in the deviation.", "failure_scenario": "A session check returns 503. The Retry button renders at 13px/18px, while SPEC-02-AC-52 allows only 12/16, 14/20, 16/24 and 20/28."},
  {"file": "apps/web/src/app/features/auth/sign-in.ts", "line": 8, "severity": "nit", "summary": "The production build now exceeds its initial bundle warning budget. The eagerly loaded sign-in page imports `InlineMessage` and with it the whole `Icon` set, giving 594.05 kB against 590 kB in `angular.json` (recorded in `apps/web/INSIGHTS.md`). Fix: trim what sign-in pulls into the initial chunk, or raise the budget deliberately.", "failure_scenario": "`npm --prefix apps/web run build` prints a budget warning on every run, so a later real size regression is easy to miss."},
  {"file": "apps/web/scripts/coverage/confirm.mjs", "line": 342, "severity": "nit", "summary": "The AC-161 browser check does not test that scrolling the card into view leaves focus where it was. It stores `window.__focus` and never reads it. Fix: after the wait, assert that `document.activeElement === window.__focus`.", "failure_scenario": "A change makes `reveal()` focus the card or a button, for example by using `focus()` to scroll. The AC-161 check still passes."}
]
```

## plan-verifier, round 1, 2026-12-10

Verdict: not complete. I found no broken behavior in scope; the gaps are missing checks and unfinished closeout. I ran no commands, so check results are those recorded in the evidence file.

Open rows (all other in-scope SPEC-05 rows, SPEC-02-AC-60 to -63, and steps S1-S3 are met):

- S4: unmet. The two sign-in failure boards were not compared, `confirm-1280-review-zero-balance` was not captured, comparison was at 1x only (done-when says 1x and 2x), and the routed reviews have no recorded result.
- SPEC-05-AC-144: partial. Both browser checks scroll by script before focusing (apps/web/scripts/coverage/confirm.mjs:619 and :632), so neither proves the page scrolls a focused action out from under a notification. Owed: focus a card action lying entirely under a notification, with no scripted scroll. The 112 px scroll room is also checked with one short notification only.
- SPEC-05-AC-161: partial. "Without moving focus" is not asserted (confirm.mjs:340-342 stores `window.__focus` and never reads it), and the card-taller-than-region case is not tested.
- SPEC-05-AC-158: partial. No check that the AC-161 scroll happens without animation under reduced motion.
- SPEC-05-AC-86: partial. No assertion for "same baseline" or for the value wrapping 2 px below the label.
- SPEC-05-AC-143: not verified (owner walkthrough owed).
- V1 (17 confirm frames) and V2 (two sign-in boards): not verified, because no mockup images or app screenshots were supplied to me for this UI slice.

Notes for the evidence file: it records AC-144, -158, -161 and AC-84–88 as met despite the gaps above, and its "Skipped or owed" table omits the S4 parity gaps. The AC-144 row cites check 13, which covers notification offset and shadow, not focus. No changed files fall outside the plan's owned paths; the `confirm-window.ts` inert-opener change is not in any step's file list but is logged.

## general-purpose reviewer, commits f7d8fef, 4b23e40, aa6d49d, b39b18b, 2026-12-10

Read-only review of f7d8fef, 4b23e40, aa6d49d and b39b18b against the current code. Nothing was edited, built, run or committed. No CRITICAL issues: one WARNING and one SUGGESTION.

**1. WARNING: a shift that disappears under an open review window is dropped without any message** — `apps/web/src/app/features/coverage/coverage-controller.ts:320-321` (with `confirm/confirm-controller.ts:117-135`). Scenario: the manager has the window in `review`. A background refetch returns a week without that shift. `dropShift` removes `shift` from the URL and returns early because `confirmOpen()` is true, on the assumption that "the window says it itself". It does not: SPEC-05-AC-73 freezes the window content. On Cancel nothing is announced either. The same happens when closing from `not-found`, `unverified`, `failure` or `no-access`. Fix: remember the dropped shift and, on close, add the warning unless the window already said it (`gone`, `unavailable`).

**2. SUGGESTION: the sign-in button can stay on "Signing in…" for good if the post-login navigation fails** — `apps/web/src/app/features/auth/sign-in.ts:30`, `:84-85`. If `navigateByUrl` rejects after a successful login (for example a lazy chunk fails to load after a redeploy), the button stays disabled and no error is shown. Fix: catch it and offer a retry or reload.

**Checked, no defect found:** `auth-session.ts` error reset moved to success changes no session, epoch or CSRF behaviour; double submit is guarded; the navigation lock is released by every outcome; notifications do not leak between principals.

**Not read:** specs beyond the criteria found by search; test files; `sign-in.css`; most of `shift-details.ts`; contract, backend and mock code.

