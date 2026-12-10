# Brief: SPEC-05 design revision of 2026-12-10 and a shared message component

The owner made these decisions in chat on 2026-12-10 while reviewing the built SPEC-05 panel and the canvas frames. The frames are redrawn; SPEC-05, the plan and most of the code do not follow them yet. Branch `spec/assignment-confirmation` (PR #17, draft): the work belongs to the same pull request.

## Sources

- Frames: `docs/design-frames.md`, section "Assignment confirmation design frames (SPEC-05 …)", 17 captures (canvas version `1796909305-da2f`). Decisions are on the notes under each board on the canvas page "SPEC-05 · Confirmation"; the note under `confirm-1280-panel-preview` describes the card.
- Components page of the canvas: "Controls" board (the "Which button" rule, all button kinds) and "Feedback" board (window with 32 px buttons, inline messages, notifications).
- Login page of the canvas: `Login-1280-wrong-credentials` and `Login-mobile-wrong-credentials`, with a note.
- Specs: `specs/2026-12-07-assignment-confirmation.md` (SPEC-05), `specs/2026-12-02-application-shell.md` (SPEC-03 R2 control heights), `specs/2026-11-30-authentication-sign-in.md` (SPEC-02).
- Plan and evidence of the slice: `docs/plans/2026-12-09-assignment-confirmation.md`, `.evidence.md`.

## Owner decisions

- **D1 Card instead of the pinned block.** Choosing a candidate opens that candidate's card (an accordion driven by the radio choice). No separate expand control; the list stays one radio group with one Tab stop; one card is open at a time. The "If confirmed" block pinned to the bottom of the panel is removed.
- **D2 Card content.** Below the hours row, a divider and one line aligned with the name: "If confirmed, this shift" (12/16, #526176) and the value, for example "2 / 3 → 3 / 3" (14/20, weight 600, tabular numerals). No staffing gap and no week hours or balance: the card row already shows the hours. The window keeps the full Before and After table.
- **D3 Card actions.** One row under that line: "Clear choice" (text with icon) first, "Review assignment" (primary, no name) second; each takes half the width and its label is centred. "Clear choice" keeps its behaviour (`selectCandidate(null)`, focus to the entry that was chosen).
- **D4 Switching.** The previous card collapses (about 150 ms), then the new one opens (about 200 ms); the border and the radio mark change at once. No animation under `prefers-reduced-motion`; fast arrow keys interrupt it and only the last choice opens; an opened part below the visible edge is scrolled into view.
- **D5 Notifications.** With no pinned block, notifications always stand at the bottom right (the "above the block" rule of SPEC-05-AC-129, ledger F5, no longer applies). A notification may cover a card near the bottom; SPEC-05-AC-144 covers keyboard focus.
- **D6 Button height.** Every button is 32 px high from 600 CSS px and 40 px below, as SPEC-03 R2 says for controls: the panel actions, the window footer actions and the window close X. This replaces the 44 × 44 of SPEC-05-AC-76 (WCAG 2.2 SC 2.5.8, 24 × 24, is still met).
- **D7 Sign-in failure.** One generic message above the fields (SPEC-02-AC-23), in the look of D10: title "Sign-in failed", text "Check your username and password, then try again.". Username and password stay in the fields after a failure, so the user can check what was typed. The sign-in page keeps the SPEC-02 R2 sizes (field 54, button 50, reveal 38 px): it may differ from the inner pages. Done in code on 2026-12-10 (commit b39b18b, `apps/web/src/app/features/auth/`) as one coloured sentence above the fields, with the other refusal messages of the form moved to the same place; D10 replaces that look.
- **D8 One message component.** Error messages use one Angular component on sign-in and on the inner pages. The existing `apps/web/src/app/features/coverage/ui/inline-message.ts` (tones, title, text, projected content) is the candidate; it has to move to shared UI so the auth feature may import it (see the `frontend-architecture` skill). Sign-in uses it as D10 says.
- **D9 Button kinds.** Use the "Which button" rule of the Controls board: Primary, Secondary, Outlined primary, Text with icon, Icon only outlined, Icon only without outline. In a window footer the dismissing action is always Secondary.
- **D10 Sign-in message look (owner, 2026-12-10; was OQ-A).** Sign-in uses the inner-page error message of the Feedback board: an 18 px icon, a title (14/20, #172334) and a text (13/18, #334256), border #F5C2BD, background #FEF3F2, radius 8 px; for a wrong username or password the title is "Sign-in failed" and the text "Check your username and password, then try again.". The canvas shows it on `Login-1280-wrong-credentials`, `Login-mobile-wrong-credentials` and in the error state of `Login-1280` and `Login-mobile`. The other sign-in refusals (expired security token, access denied, service unavailable) take the same component; their titles and texts are for the SPEC-02 note to settle.

## Found and not fixed

- **F-A** The notification region (`app-notification-region`) has `overflow: hidden` for its own scrolling and so clips the card's shadow; the frames show the shadow.

## Work owed, in order

1. SPEC-05 revision with `spec-creator`, approved by the owner: SPEC-05-AC-35 and AC-84–AC-90 (card instead of block, copy, layout, sizes), AC-76 (32 px), AC-82 (panel action wording), AC-129 (notification position), AC-139 (where a name appears), new criteria for D4, and the mockup traceability (17 frames, including `confirm-1280-shift-not-available` for SPEC-04-AC-119). A SPEC-02 note for D7 and D10 (copy of every sign-in refusal as title and text).
2. A plan for this revision (a new wave of the SPEC-05 plan or its own plan file), approved by the owner.
3. Code in `apps/web`: the card expansion and its animation; removal of the pinned `ConfirmPreview` block and of the notification floor it measures; 32 px buttons in the panel and the window; F-A; the shared message component (D8) and its use on sign-in (D10); tests, including the 44 px assertions in `apps/web/scripts/coverage/confirm.mjs` and the copy checks.
4. Checks from `docs/sdd-profile.md` for `apps/web`, the browser-mock scripts, and a side-by-side comparison with the frames.

## Environment

- Port 4200 is taken by a Docker container on this machine: start the mock build on another port and pass `HRM_MOCK_URL` (for example `http://127.0.0.1:4210/`).
- Playwright scripts need `PLAYWRIGHT_CHROMIUM_EXECUTABLE` set to the installed headless shell (root `INSIGHTS.md`, 2026-12-09).
- Frames are canvas assets, not files in the repository: read them by asset id from `docs/design-frames.md`.

## Starting it in a new chat

Switch the model with `/model sonnet`, then run:

`/hrm-delivery 2026-12-10-spec05-design-revision Read docs/plans/2026-12-10-spec05-design-revision.brief.md first. Start with the SPEC-05 revision.`
