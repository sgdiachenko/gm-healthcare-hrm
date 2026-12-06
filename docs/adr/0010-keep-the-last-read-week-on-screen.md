# 0010. Keep the last read week on screen while the next one loads

Status: Accepted · Date: 2026-12-06 · Deciders: owner
Requirements: FR-003, FR-007; SPEC-04 revision 12 (AC-370–AC-373) · Sources: owner review of PR #14, 2026-12-06; [ADR-0008](0008-shift-coverage-read-side.md) decision 6

## Context

Changing the week or department emptied the calendar, summary and panel into grey blocks until the new reads answered, so the whole page seemed to reload. The owner asked that the skeleton appear only on the first display. ADR-0008 and AC-49 forbid showing data of a selection that is no longer selected, and the two reads (shifts and workload) answer separately.

## Decision

- TanStack Query keeps the previous result of the same user as placeholder data for the shifts and workload reads (never another user's; `keepOwnPrevious` checks the key).
- The controller holds one **frame**: the last week whose shifts and workload were both read. While either new read is still a placeholder, the views read the frame (`shownShifts`, `shownWorkload`, `shownWeek`, `shownEmployees`), so shifts and workload of one week never mix. A failed read of the new selection ends the frame at once.
- Everything that decides on the selection itself reads the fresh data only: URL shift resolution, version checks, the automatic refetches (AC-85, AC-293).
- While a frame is shown for a new selection, the calendar is covered by a semi-transparent layer with a spinner, the summary and panel are dimmed, and all are inert and `aria-busy`, so nothing of the kept week can be selected.
- Placeholder data is read only inside the frame (`ownShifts`, `ownWorkload`): when one of the two reads fails, the frame ends and the views show only data of the selected week or their own loading and failure states.
- Reads of a selection that was left are cancelled (the query function passes the abort signal to the HTTP request), and a week that was left before it was shown is dropped from the cache; a week that was shown stays cached (AC-379).
- A week that is already cached shows at once, with its own background refetch; the kept frame is then that week.

## Consequences

- The data shown can be the previous week for the time of one read, under the new week label. This is a deliberate step back from "never show another selection's data" (AC-102), limited by the dimming and the inert state, and recorded as SPEC-04 revision 12.
- The team hours panel keeps the previous department's list in the same way; its directory read has no placeholder of its own.
- A new view of week data must read the `shown*` values; reading the query results directly would mix weeks.

## Alternatives considered

- **A skeleton of the same shape.** Never shows old data, but the content still disappears and returns.
- **Placeholder data without a frame.** Shifts of the new week could meet the workload of the old one (wrong marks, the AC-293 refetch firing by accident).

## Verification

`unit`: the frame, dimming and inert state, failure replacing the frame, URL shift not resolved against the kept week, placeholder scoped to the user. `browser-mock`: AC-370–AC-372 in `acceptance.mjs`.
