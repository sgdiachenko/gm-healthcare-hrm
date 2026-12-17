# Brief: SPEC-06 frames for controlled assignment removal (CR-006)

For a design chat on the private canvas (GM HWM). It draws the frames named in SPEC-06. Nothing here is code. The owner agreed the behavior of SPEC-06 pass 1 on 2026-12-15; pass 2 (presentation criteria) starts after these frames are frozen.

## Sources

- Behavior and states: `specs/2026-12-14-assignment-removal.md` (SPEC-06, status draft). Read "Technical acceptance criteria", "Window states" and "Frames to be drawn" first.
- Pattern to follow: the SPEC-05 candidate card (accordion panel, one open at a time). Frames and decisions: `docs/design-frames.md` section "Assignment confirmation design frames (SPEC-05 ...)" and `docs/plans/2026-12-10-spec05-design-revision.brief.md` (D1 to D10).
- Components: the "Controls" board (the "Which button" rule) and the "Feedback" board (window, inline messages, notifications) on the canvas Components page.
- Existing Assigned tab frames: `coverage-1280-assigned`, `coverage-1024-assigned`, `coverage-over-assigned` (asset ids in `docs/design-frames.md`).
- Frames are canvas assets, not files in Git. Read them by asset id with the artifact tools into a temporary folder outside the repository.

## Owner decisions that shape the frames

- R6: removal is an accordion impact panel on an Assigned entry, not a single button opening a modal. The panel shows, before and after: assigned / required, staffing gap, and the employee's planned hours for the Berlin week in which the shift starts (hours "after" are a labelled projection). Only a button in the panel opens the confirmation window. One panel is open at a time (collapse about 150 ms, then open about 200 ms).
- Escape closes the window, not the panel. The panel closes by itself when its entry disappears, the shift starts by the client clock, the week or department changes, or the width falls below 600; one polite announcement.
- The window keeps the table with the department week group and the "Updated" tags after a conflict (SPEC-05 pattern).
- No removal action in the mobile view (below 600 CSS px).
- Reason category: three values (unavailable, mistaken assignment, other), never free text, no medical details. Two modes: required (every department until CR-008 is approved) and optional (CR-008, draft). Draw required first; the optional frame is conditional.
- Do not claim the employee was informed (notification of the employee is out of scope).
- Open for you to decide while drawing: which button kind is the destructive confirming action (OQ-14; say whether the Controls board needs a Danger kind) and the labels of the three reasons and any hint under "other" (OQ-16). Record the decision on a note under the board.

## Frames to draw (names from SPEC-06; names only, no pixel values in the spec yet)

Assigned tab and panel:
- `remove-1280-assigned-row`: every entry collapsed, a removal trigger in each, including an over-limit person and a long name.
- `remove-1280-panel-open`, `remove-1280-panel-open-last` (last person before the empty state), `remove-1280-panel-open-over-limit`.
- `remove-1024-panel-open`, `remove-768-panel-open` (drawer, 600 to 1279).
- `remove-1280-panel-focus`: focus indicators and the notification not covering a focused action.
- `remove-1280-assigned-empty`, `remove-1280-success`.

Window:
- `remove-1280-review` (required mode, none selected), `remove-1280-review-optional` (conditional on CR-008), `remove-1280-review-reason-missing`, `remove-1280-review-sunday-night`.
- `remove-1024-review`, `remove-768-review`, `remove-640-review-long-names` (640 x 400 at 200 % zoom, 60-character name).

States:
- `remove-1280-sending`, `remove-1280-unknown-checking` (with the slow notice), `remove-1280-unknown-notfound`.
- `remove-1280-conflict-changed`, `remove-768-conflict-changed` (drawer with the second scrim), `remove-1280-already-removed`, `remove-1280-shift-started`, `remove-1280-not-available`, `remove-1280-figures-not-updated`.
- `remove-1280-failure-support-ref`, `remove-1280-failure-no-access`.

Not drawn, specified by criteria: the unverified state, conflict updating, the panel animation, widths 600, 890, 1440, 1920, the mobile view, a phone held landscape.

## Rules for the drawing

- Follow the existing boards: same type scale, colours, control heights (32 px from 600 CSS px, 40 px below), message look from the Feedback board. Match frames exactly; report any difference by frame and place.
- Render every board at 1x and 2x and check there are no wrapped single-line texts before handing over.
- Use synthetic names only.
- Add a note under each board with the decisions taken on it. When done, give the owner the frame names and the canvas version; the main session lists them in `docs/design-frames.md` with asset ids and checksums.

## After the frames

1. Main session: add the frames to `docs/design-frames.md`.
2. `spec-creator` writes pass 2 of SPEC-06 (measurable presentation criteria from the frozen frames); one final owner approval of the whole spec.
3. Then the implementation plan (`implementation-planner`), owner approval, and the rest of `docs/harness/delivery.md`.
