# Spec: Shift coverage, read side

Spec ID: SPEC-04 · Status: approved 2026-12-04 by the owner (revision 7, with the clarifications listed below); revision 8 of 2026-12-05 on the owner's instruction (AC-280 and AC-282 amended, AC-366 added); revision 9 of 2026-12-05 on the owner's instruction (AC-38 replaced by AC-367 and AC-368); revision 10 of 2026-12-05 on the owner's instruction (AC-145: one month name for a week within one month); revision 11 of 2026-12-05 on the owner's instruction (AC-161 replaced by AC-369, AC-76 amended); revision 12 of 2026-12-06 on the owner's instruction after the review of PR #14 (AC-37 retired with the `/home` page; AC-102, AC-224, AC-290, AC-338 and AC-339 amended; AC-370–AC-376 added) · Supersedes: none; revision 13 of 2026-12-10 on the owner's decision (AC-119 and AC-80 changed)
Covers approved IDs: FR-002, FR-003, FR-004, FR-006, FR-007; BR-001–BR-011; AC-001 (department selection), AC-002, AC-003 (domain part), AC-004–AC-010, AC-018 (reads), AC-019, AC-020 (calendar, candidates, dashboard), AC-022 (these views); OPT-FR-01 (synthetic seed target only; product scope v0.2.2, CR-002). BR and AC wording is the v0.2.3 baseline (`docs/product/v0.2.3/`: BR-007, BR-010 and AC-019 reworded by CR-003).

Revision note (2026-12-15, CR-006 assignment removal; drafted by `spec-creator` as the SPEC-04 note that [SPEC-06](2026-12-14-assignment-removal.md) "Owed follow-ups to approved sources" names; awaiting the owner's approval; no criterion of this spec changes its ID or its text): (1) "assigned" means active assignment (BR-013, approved v0.2.4): `assignedHeadcount`, the free-slots row and the staffing gap of AC-250, AC-252, AC-253 and AC-255 count active assignments only, and a removed assignment never appears in the Assigned list or the candidate data ([SPEC-01](2026-11-28-data-model.md) revision 3.12, AC-511, AC-524, AC-525). (2) Each entry of `assignedEmployees` carries the `assignmentId` of the employee's active assignment (contract 1.2.0, `AssignedEmployee.assignmentId`; SPEC-06 CC-R6, AC-160; SPEC-01-AC-538); AC-255 stays as written. (3) For a `STAFFING_MANAGER` from 600 CSS px in a permitted department, an Assigned entry of a future shift is a card of one radio group whose chosen card opens like a SPEC-05 candidate card; for every other role, scope or width, and in the mobile view, the tab stays view-only (SPEC-06-AC-117, -118). (4) After the last removal the tab keeps the free-slots row of AC-253 with one "View candidates" action and shows "Nobody is assigned yet" (AC-365; SPEC-06-AC-72, -139). The baseline of this spec stays v0.2.3; BR-013 and AC-023–AC-029 are covered by SPEC-06, not here.

## Context and covered requirements

Read side of manual shift coverage: choose a permitted department, view a Berlin week with coverage and gaps, inspect a shift and its candidates, review planned workload. Backend live reads (Spring Boot, PostgreSQL) and the contract-compatible mock are in scope. Operations: `listDepartments`, `listDepartmentShifts`, `getShiftCandidates`, `getDepartmentWorkload`, `listDepartmentEmployees` (names for team hours only).

Owner decisions of 2026-12-03 applied here:

- SPEC-04 is the read side. SPEC-05 covers confirmation, write, conflict, unknown outcome, replay and audit.
- A shift and all its elapsed hours belong to the Berlin week in which it **starts**: calendar, coverage, planned hours, weekly limit and optimization (revision 5, CR-003; BR-007, BR-010, AC-019). DST still counts real elapsed time; rest and overlap rules apply across the week boundary.
- Below 600 CSS px a read-only phone overview applies; from 600 px the full version (1280 px at 200% zoom = 640 px stays full).
- Weekly limit per employee entry and minimum rest per response come from the server. Eligibility verdicts stay server-side.
- Minimum rest is carried only by `CandidateResponse`. "Remaining" in earlier criteria (AC-84, -212) means the balance defined below.
- The `/coverage` URL carries `department`, `week` and `shift`. After sign-in the client returns to that URL (SPEC-02 revision R1, approved 2026-12-03).
- The narrow-viewport advisory is removed on every route (SPEC-03 and SPEC-02 revisions R1, approved 2026-12-03). The code removal belongs to this slice.
- Day view is the default at 600–1023 CSS px; from 1024 only the Week view.
- The week summary keeps a "staff above the weekly limit" tile, computed against server limits.
- The minimum information of feature specification v0.2.1 section 4 applies to the full version (600 CSS px and wider); the phone overview is an additional reduced view. No change request.

Owner decisions of revision 3 (after the presentation pass, with the final mockups):

- Shift details have the tabs "Assigned" (first, default) and "Candidates" with counts; no candidate is preselected; no "Eligible" badge.
- Assigned entries show the same person information as candidates, over-limit people first.
- Candidates show the balance after the shift; Assigned and team hours show it now; a negative balance has a minus sign and the words "over limit", never "overtime" (BR-010).
- Name search exists only inside the side panel or drawer lists; none clinic-wide, page-level or on the phone.
- Week view cell content and names limits; over-limit marks on every surface, the phone included.
- ~~A week without shifts is a warning that shifts are not planned yet.~~ (Revision 5: phone overview only.)
- Compact layout below 700 CSS px viewport height.
- Large departments must stay usable; examples and demo seed grow to the mockup scale (seed target per CR-002, approved, product scope v0.2.2).
- As few layout rules as possible.

Owner decisions of revision 4 (after revision 3) are recorded one line each under Open questions.

Owner decisions of revision 5 (2026-12-04, with the final design):

- CR-003 (above). Hours are never split between two weeks.
- Team hours has two collapsible groups, people with hours and people without (AC-327–336).
- A week without shifts has no notice, banner or extra action in the full version; the phone keeps its message.
- App-wide breakpoints (widths 600, 1024, 1280; height 700), control heights (40 px below 600, 32 px from 600) and type scale (12/16, 14/20, 16/24, 20/28) are specified in SPEC-03 revision R2; sign-in in SPEC-02 revision R2.
- Week selector on one line without a time zone, "Berlin time" stated once per surface, and a one-row phone week selector (AC-145, -337–345).
- Calendar cells are spaced as the frames show; three single-shift rows fit 1280x800 (AC-346).
- The seed migration may update or remove ICU demo-week shifts; business-rules fixture outcomes stay.

Owner decisions of revision 6 (2026-12-04, adjusted design approved):

- "Berlin time" statement with both offsets in a clock-change week (AC-341, -347).
- Team hours groups: open by default, user-closed groups remembered until reload or sign-out, headings state the order, sentences for empty groups (AC-328, -331, -334, -348–354).
- Phone "Today" is visible text and part of the accessible name (AC-342); the phone block reads "N free slots" with "Berlin time" beside it (AC-303, -362).
- Shift details title with weekday; one-line interval without numeric months (AC-202, -355–358).
- The layout holds with German strings (AC-359–361).
- AC-318–321 are confirmed non-blocking "should" targets; the 560 CSS px of AC-173 is a verification bound.
- The "Planned workload limit" policy row is corrected in v0.2.3 under CR-003.
- Shift planning is not part of this spec (CR-004, draft); unplanned weeks keep the "No shift" calendar.

Owner decisions of revision 7 (2026-12-04, given with the approval):

- Phone header: icon-only Sign out and no separator after the logo confirmed (SPEC-03-AC-70, -71).
- The phone header title stays on one line, truncated with an ellipsis when it does not fit, with the full title in the accessible name; rotating the device shows it (SPEC-03-AC-72–74; closes OQ-38 in place of its two-line recommendation).
- Team hours under a search: a group without a match keeps its heading with (0) and "No matches in this group"; groups can be opened and closed; groups with matches are shown expanded; toggles apply to that search only, and clearing restores the earlier state (AC-273, -334, -354, -363; closes OQ-36 in place of its recommendation (b)).
- A department without employees shows both empty-group sentences (closes OQ-37).
- Two families of empty messages, search without results and no data, neither shown while data is loading (Definitions; AC-46, -76, -102, -272, -273, -349, -350, -364, -365).
- Frame `coverage-search-team-one-group` added (45 frames).

**German string set** (test data for AC-359–361 only; not a localisation and not approved copy): department label "Abteilung"; "Aktuelle Woche"; phone "Heute"; "Woche 49"; "Besetzung" / "zugewiesen / benötigt"; "Offene Stellen" / "in 3 von 10 Schichten"; "Geplante Arbeitszeit" / "geplant, nicht geleistet"; "Über der 40-Std.-Grenze" / "pro Berliner Kalenderwoche"; "Wöchentlicher Schichtplan"; "Frühschicht", "Spätschicht", "Nachtschicht"; "Besetzt"; "Unterbesetzt 12"; "Keine Schicht"; "Teamstunden"; "Diese Woche (83) · höchste Auslastung zuerst"; "Keine Stunden diese Woche (13) · A–Z"; "Zugewiesen"; "Verfügbare Personen"; "Nach Namen suchen"; "Verfügbare Personen anzeigen"; "24 freie Plätze"; "Berliner Zeit (MEZ)"; page title "Schichtbesetzung"; shift title "Nachtschicht · Montag"; interval "30. Nov. 22:00 – 1. Dez. 06:00 MEZ · 8 Std."; "Für die Planung nutzen Sie ein Tablet oder einen Computer."

**Definitions.** *Week shifts*: shifts of the `listDepartmentShifts` response for week W whose start is at or after Monday 00:00 and before the next Monday 00:00 Europe/Berlin. *Planned minutes* of an employee in week W: the whole elapsed minutes of the employee's confirmed assignments to shifts that start in W (BR-010). *Balance now*: limit minus current planned minutes (an assigned shift is already included). *Balance after this shift*: limit minus projected planned minutes. A balance below 0 is *over limit*; a balance of 0 is not. *Over-limit employee in week W*: the week W workload entry has planned minutes strictly greater than its limit. *Eligible count*: candidates of the response with `eligible` true. *Full version*: viewport 600 CSS px or wider. *Phone overview*: below 600 CSS px. *Short height*: full version with a viewport under 700 CSS px high. *No-shifts state*: the presentation of a successfully loaded week without week shifts (full version: AC-156, -302, -304, -323, -327; phone: AC-300). *Search match*: the display name contains the query, trimmed of surrounding white space, as a substring after both are canonically decomposed (Unicode NFD), stripped of combining marks and lowercased ("ozlem" finds "Özlem", "kruger" finds "Krüger"; transliterations such as "krueger" do not match); a query that is empty after trimming is no query. *Team hours search*: the span from entering a query in team hours while there is none until the query is cleared, by the user or by AC-276; each group enters it in the open or closed state the user had set, changed during it only as AC-334 and -363 state. *Search-without-results messages*: the list-level message of AC-272 (no entry of the list matches) and the group lines of AC-273 (only one group has matches). *No-data messages*: "Nobody has hours this week" (AC-349), "Everyone has hours this week" (AC-350), "Nobody is assigned yet" (AC-365), "No eligible candidates" (AC-76) and "No department available" (AC-46). Neither family is shown while the data it speaks about is loading (AC-102). English strings quoted in criteria for these messages are the interface copy.

**Terms already defined.** Read-only role: BR-008, contract `UserRole`, SPEC-01-AC-83. API week membership changes from "intersecting" (SPEC-01-AC-10) to "starting in the week" (CR-003; see Dependencies).

AC-003: the shared shift and interval values reject invalid input; live persistence rejection already exists as schema constraints. No shift write is added.

## Goals / Non-goals

**Goals:** live scoped reads; one eligibility implementation reusable by SPEC-05; explicit loading, empty, error and stale states; read-only phone overview; SPEC-02-AC-24 live evidence; auth-epoch tagging of protected requests (sign-in evidence F11, ADR-0006); shareable `/coverage` URLs that survive reload and sign-in; removal of the viewport advisory and sign-in screen-size recommendation (criteria SPEC-02-AC-39 and SPEC-03-AC-51; locations listed under SPEC-03 "R1: advisory removal").

**Dependencies on revisions R1 (approved 2026-12-03).** SPEC-04-AC-110 (return part), -124 and -125 need SPEC-02 revision R1; the advisory removal needs SPEC-02 and SPEC-03 revisions R1. Both were approved by the owner on 2026-12-03.

**Dependencies of revision 5.** (1) A SPEC-01 revision (not yet written or approved), made together with the seed revision, for CR-003: SPEC-01-AC-10 (shift read membership), AC-9, -100 and -101 (120/360 split), AC-45 and its closed OQ-1 (optimization targets only shifts starting in the selected week), and the week-membership, planned-minutes and affected-window text. Until it lands, SPEC-04-AC-9, -14, -16, -31, -325 and -326 cannot be satisfied against SPEC-01. (2) Contract changes CC-5 and CC-7. (3) SPEC-02 revision R2 (sign-in) and SPEC-03 revision R2 (header, breakpoints, control heights, type scale), both approved by the owner on 2026-12-04; the sign-in changes and their screenshot check belong to this slice.

**Non-goals:** employee directory view (FR-001; directory parts of AC-001 and AC-020); navigation rail or items (SPEC-03); optimization; clinic-wide, page-level or phone name search; server-side search; pagination (until a measured need appears, NFR-9); mobile or Ionic app; shift planning (shift templates, required staff per day, creating a week's shifts; CR-004, draft), so an unplanned week keeps the "No shift" calendar with no planning action (AC-156, -327); German localisation; pixel values and final copy beyond the presentation criteria (frames are cited for exact look); the header (SPEC-03); a 320 px reflow claim.

**Left to SPEC-05:** confirmation dialog, "if confirmed" preview, assignment write and receipt read, `expectedShiftVersion` submission, stale conflict, unknown outcome, replay, audit, post-write refresh (AC-011–AC-017, AC-021; write part of AC-018), and whether the phone offers a "+" on a free slot. Removing an assignment is not planned.

**Hand-off:** SPEC-04 ends at a selected candidate and exposes department ID, week start, shift ID, the `shiftVersion` of the displayed candidate response, employee ID and that candidate's workload entry. It renders no assignment control.

## Technical acceptance criteria (EARS)

### API reads

- SPEC-04-AC-1 [event-driven, must, verify: api-live; refines AC-001, BR-001] WHEN an authenticated user of either role calls `listDepartments`, the API shall return exactly the departments in the caller's scope in contract order.
- SPEC-04-AC-2 [event-driven, must, verify: api-live; refines BR-001, BR-008, AC-018] WHEN a `DEPARTMENT_MANAGER` calls a read operation of this spec for a resource in scope, the API shall return the same 200 body that a `STAFFING_MANAGER` with that scope receives.
- SPEC-04-AC-3 [unwanted behavior, must, verify: api-live; refines AC-018, BR-001] IF a read names an existing department or shift outside the caller's scope, THEN the API shall return a 404 concealment-equal to that for a random UUID (SPEC-01-AC-250).
- SPEC-04-AC-4 [unwanted behavior, must, verify: api-live; refines AC-018] IF a read has no valid session, or its user was disabled after sign-in, THEN the API shall return 401 `AUTHENTICATION_REQUIRED` with no business data.
- SPEC-04-AC-5 [unwanted behavior, must, verify: api-live; refines AC-018, FR-007] IF `weekStart` is missing, malformed or not a Monday, or a path ID is malformed, THEN the API shall return 400 `VALIDATION_FAILED` (SPEC-01-AC-248, -249).
- SPEC-04-AC-6 [unwanted behavior, must, verify: api-live; refines AC-020, BR-011] IF a read fails in the database, THEN the API shall return the contract 500 or 503 problem instead of a 200 with empty or partial data.
- SPEC-04-AC-7 [ubiquitous, must, verify: api-live; refines AC-022, FR-007] Every response of these operations shall conform to the contract, including the `Cache-Control` and live `X-HRM-Data-Source` headers.
- SPEC-04-AC-8 [ubiquitous, must, verify: api-live; refines BR-009, AC-018] Every read of this spec shall run in a read-only transaction (SPEC-01-AC-208).
- SPEC-04-AC-9 [event-driven, must, verify: api-live; refines AC-019, BR-010; needs CC-5 and the SPEC-01 revision] WHEN a department week is read, `listDepartmentShifts` shall return exactly the department's shifts whose start lies in `[Monday 00:00, next Monday 00:00)` Europe/Berlin.
- SPEC-04-AC-10 [event-driven, must, verify: api-live; refines AC-002, BR-003] WHEN a department week is read, each shift shall carry `assignedHeadcount` equal to its distinct confirmed assignments and `staffingGap` equal to max(0, required - assigned).
- SPEC-04-AC-11 [event-driven, must, verify: api-live; refines FR-003, BR-001, BR-003; needs CC-1] WHEN a department week is read, each shift shall carry the ID and display name of every employee with a confirmed assignment to it, ordered by display name then ID.
- SPEC-04-AC-12 [ubiquitous, must, verify: api-live; refines BR-003, BR-009; needs CC-1] The assigned employees, `assignedHeadcount`, `staffingGap` and `version` of a returned shift shall come from one committed state.
- SPEC-04-AC-13 [event-driven, must, verify: api-live; refines AC-004, BR-001, BR-011] WHEN candidates of a shift are read, the API shall return every employee of the shift's department, inactive and excluded ones included, and no other employee, ordered by display name then ID.
- SPEC-04-AC-14 [event-driven, must, verify: api-live; refines AC-004, AC-009, AC-019, BR-007, BR-010; needs CC-7] WHEN candidates are read, each candidate shall carry exactly one `workloadByWeek` entry, for the Berlin week in which the shift starts, with current and projected planned minutes.
- SPEC-04-AC-15 [unwanted behavior, must, verify: api-live; refines AC-004, BR-007] IF a candidate already holds the shift, THEN the API shall return `OVERLAP` with projected minutes equal to current minutes (SPEC-01-AC-477).
- SPEC-04-AC-16 [event-driven, must, verify: api-live; refines FR-006, BR-010, AC-019; needs the SPEC-01 revision] WHEN workload is read, the API shall return one entry per department employee, zero minutes included, each equal to that employee's planned minutes in the week (Definitions; DST nights as in SPEC-01-AC-98, -99, -287).
- SPEC-04-AC-17 [event-driven, must, verify: api-live; refines BR-007, FR-004, FR-006; needs CC-2] WHEN candidates or workload are read, each per-week candidate entry and each workload entry shall carry the weekly planned limit in minutes taken from the single policy configuration (SPEC-01-AC-97).
- SPEC-04-AC-18 [event-driven, must, verify: api-live; refines BR-007, FR-004; needs CC-3] WHEN candidates are read, the response shall carry the configured minimum rest in minutes exactly once.
- SPEC-04-AC-19 [event-driven, must, verify: api-live; refines FR-006, BR-001] WHEN `listDepartmentEmployees` is read for a department in scope, the API shall return exactly that department's employees in contract order.
- SPEC-04-AC-20 [ubiquitous, must, verify: api-live; refines BR-001, BR-009] The `shiftVersion` of a candidate response shall be read no later than the facts evaluated for that response.
- SPEC-04-AC-325 [event-driven, must, verify: api-live; refines AC-019, BR-010; needs the SPEC-01 revision] WHEN workload of week 2026-11-30 is read for an employee whose only assignment is 2026-12-06 22:00 → 2026-12-07 06:00 Europe/Berlin, the API shall return 480 planned minutes.
- SPEC-04-AC-326 [event-driven, must, verify: api-live; refines AC-019, BR-010; needs the SPEC-01 revision] WHEN workload of week 2026-12-07 is read for the employee of AC-325, the API shall return 0 planned minutes.

### Domain rules

- SPEC-04-AC-21 [unwanted behavior, must, verify: unit; refines AC-003, BR-002] IF a shift value is constructed with end not after start or required headcount below 1, THEN the domain shall reject it.
- SPEC-04-AC-22 [event-driven, must, verify: unit; refines AC-004, BR-004–BR-007] WHEN an active employee passes every hard rule, the evaluator shall return `eligible` true with empty `reasonCodes`.
- SPEC-04-AC-23 [unwanted behavior, must, verify: unit; refines AC-005, BR-004] IF the employee is inactive, THEN the evaluator shall return `INACTIVE`.
- SPEC-04-AC-24 [unwanted behavior, must, verify: unit; refines AC-005, BR-004] IF the employee has another job role than the shift requires, THEN the evaluator shall return `ROLE_MISMATCH`.
- SPEC-04-AC-25 [unwanted behavior, must, verify: unit; refines AC-005, BR-004] IF the required qualification does not cover the whole shift (SPEC-01-AC-94) and a record of it ends before the shift end, THEN the evaluator shall return `QUALIFICATION_EXPIRED`.
- SPEC-04-AC-26 [unwanted behavior, must, verify: unit; refines AC-005, BR-004] IF the required qualification does not cover the whole shift and no record of it ends before the shift end, THEN the evaluator shall return `QUALIFICATION_MISSING`.
- SPEC-04-AC-27 [unwanted behavior, must, verify: unit; refines AC-006, BR-005] IF the union of the employee's availability intervals, adjacent ones merged, does not contain the shift, THEN the evaluator shall return `AVAILABILITY_MISSING_OR_PARTIAL`.
- SPEC-04-AC-28 [unwanted behavior, must, verify: unit; refines AC-006, BR-005] IF an absence overlaps the half-open shift interval, THEN the evaluator shall return `ABSENCE` regardless of availability.
- SPEC-04-AC-29 [unwanted behavior, must, verify: unit; refines AC-007, BR-006] IF a confirmed assignment overlaps the half-open shift interval, THEN the evaluator shall return `OVERLAP`; touching intervals do not overlap.
- SPEC-04-AC-30 [unwanted behavior, must, verify: unit; refines AC-008, BR-007] IF the elapsed rest to the preceding or following confirmed assignment is below the configured minimum (demo 660 min), THEN the evaluator shall return `REST_VIOLATION`; rest equal to the minimum passes.
- SPEC-04-AC-31 [unwanted behavior, must, verify: unit; refines AC-009, BR-007, BR-010] IF projected planned minutes in the Berlin week in which the target shift starts exceed the configured limit (demo 2400), THEN the evaluator shall return `WORKLOAD_LIMIT`; a projection equal to the limit passes.
- SPEC-04-AC-32 [ubiquitous, must, verify: unit; refines AC-005, AC-006, BR-011] The evaluator shall return every applicable reason code.
- SPEC-04-AC-33 [ubiquitous, must, verify: unit; refines BR-004–BR-007, BR-009] Eligibility and workload rules shall be framework-free domain code, usable unchanged by SPEC-05 confirmation (architecture test).
- SPEC-04-AC-34 [event-driven, must, verify: api-live; refines AC-004–AC-009] WHEN candidates of the approved ICU night shift are read over a test fixture of the pre-confirmation state, the body shall equal the pre-confirmation candidate example (`CandidatesIcuNight` with CC-2 and CC-3 fields).
- SPEC-04-AC-35 [event-driven, must, verify: api-live; refines AC-007, AC-008, BR-006, BR-007] WHEN a candidate has an assignment to a shift starting in an adjacent week that breaks overlap or rest with the target shift, the candidate read shall return the matching reason code.

### Entry, selection and URL

- SPEC-04-AC-36 [ubiquitous, must, verify: browser-mock; refines FR-003, FR-007] The application shall serve shift coverage at `/coverage` as a titled child of the shell layout route (SPEC-03-AC-1, -2).
- ~~SPEC-04-AC-37 [ubiquitous, must, verify: browser-mock; refines FR-003, FR-007] The `/home` landing shall contain a link to `/coverage`.~~ Retired (revision 12): the `/home` landing is removed; `/coverage` is the destination after sign-in (SPEC-02 R3).
- SPEC-04-AC-38 Retired (revision 9): replaced by AC-367 and AC-368.
- SPEC-04-AC-367 [state-driven, must, verify: browser-live; refines AC-001, FR-002] (Revision 9) WHILE `listDepartments` returns two or more departments, the department selection shall offer exactly those departments.
- SPEC-04-AC-368 [state-driven, must, verify: browser-mock; refines AC-001, FR-002, FR-007] (Revision 9) WHILE `listDepartments` returns exactly one department, the department field shall show the label "Department" and that department's name as text in the place of the selector, with no select control, drop-down mark or Tab stop; before the answer and for an empty answer the disabled selector stays.
- SPEC-04-AC-39 [event-driven, must, verify: unit; refines FR-002] WHEN `/coverage` is opened without a department, the client shall select the first department in server order.
- SPEC-04-AC-40 [event-driven, must, verify: unit; refines FR-003, BR-010] WHEN `/coverage` is opened without a week, the client shall select the current Europe/Berlin week.
- SPEC-04-AC-41 [optional feature, should, verify: unit; refines FR-003, AC-022] WHERE a demo or mock configuration names a demo week, the client shall use it in place of the current week as the default and current-week target.
- SPEC-04-AC-42 [ubiquitous, must, verify: browser-live; refines FR-002, FR-003] The `/coverage` URL shall carry the selection in the query parameters `department` (department ID), `week` (Monday date of the week) and `shift` (selected shift ID, absent without a selection), so that reload, returning to the page through browser history and a shared link restore it.
- SPEC-04-AC-43 [unwanted behavior, must, verify: unit; refines FR-007, BR-001] IF the URL names a malformed or non-Monday week, THEN the client shall select the default week without sending the URL value in a request.
- SPEC-04-AC-44 [unwanted behavior, must, verify: browser-mock; refines AC-018, BR-001] IF the URL names a department not in the permitted list, or a department or shift read returns 404, THEN the view shall show one neutral not-available state that does not say whether the resource exists and shows none of its data.
- SPEC-04-AC-45 [state-driven, should, verify: browser-mock; refines FR-002, FR-007] WHILE the not-available state is shown and a permitted department exists, the view shall offer an action that opens the first permitted department without a selected shift.
- SPEC-04-AC-46 [unwanted behavior, must, verify: browser-mock; refines AC-020, FR-007] IF `listDepartments` returns an empty list, THEN the view shall show a no-permitted-department state titled "No department available" without sending a department-scoped request.
- SPEC-04-AC-47 [ubiquitous, must, verify: browser-mock; refines FR-003, BR-010] The week navigation shall consist of the selected week's date range and previous-week, next-week and current-week actions.
- SPEC-04-AC-48 [event-driven, must, verify: unit; refines FR-004, BR-009] WHEN the user changes the department or week with the view's controls, the client shall clear the shift selection (including `shift` in the URL) and the candidate selection.
- SPEC-04-AC-49 [unwanted behavior, must, verify: unit; refines FR-004, AC-020] IF a response arrives for a department, week or shift that is no longer selected, THEN the client shall not display it.
- SPEC-04-AC-119 [unwanted behavior, must, verify: unit; refines AC-018, BR-001] (Revision 13) IF the URL `shift` value is not the ID of a week shift in the successfully loaded shift response for the selected department and week (unknown, malformed, of another department or week), THEN the view shall show that week, remove `shift` from the URL in place of the current history entry, and show a warning notification that stays until closed: "This shift is no longer available" with the shift's type, day and time where the view had shown it (SPEC-04-AC-80), and otherwise "Shift not available" with "The shift in this link is not available.", which says nothing about whether such a shift exists. While a write holds the page (SPEC-05-AC-43) this happens when the write ends, and while a confirmation window is open no notification is added, because the window says it.
- SPEC-04-AC-120 [ubiquitous, must, verify: unit; refines BR-001, FR-004] The client shall send a candidates request for a URL-named shift only after the loaded week shifts contain it.
- SPEC-04-AC-121 [state-driven, must, verify: unit; refines AC-020, BR-011] WHILE the week shifts needed to resolve a URL-named shift are pending or failed without data, the view shall show the loading or error state of SPEC-04-AC-102 or -103 instead of the not-available state.
- SPEC-04-AC-122 [event-driven, must, verify: unit; refines FR-002, FR-003] WHEN the user changes the selected department, week or shift, the client shall write the new URL by replacing the current browser history entry, so that one Back action leaves `/coverage`.
- SPEC-04-AC-123 [event-driven, must, verify: unit; refines FR-002, FR-003] WHEN the client fills in a default department or week, it shall write it to the URL by replacing the current history entry.
- SPEC-04-AC-124 [event-driven, must, verify: browser-live; refines FR-003, FR-007; needs SPEC-02-AC-40, -42, -43] WHEN the user signs in after opening a `/coverage` link while unauthenticated, or after the session expired on it, the view shall show the department, week and shift named by that URL, subject to the user's scope.
- SPEC-04-AC-125 [unwanted behavior, must, verify: browser-live; refines AC-018, BR-001; needs SPEC-02-AC-40] IF the user who signs in on a return to a `/coverage` URL has no scope for its department, THEN the view shall show the not-available state with no data of that department, cached data included.

### Calendar, week attribution and summary

SPEC-04-AC-50–AC-53 (attribution and time) apply at all widths. SPEC-04-AC-54–AC-94 and AC-126–AC-131, AC-134, AC-136–AC-139 apply to the full version; the phone overview is defined by its own section and table. Of the presentation criteria, AC-140–AC-196, AC-201–AC-218, AC-221, AC-236 and AC-238–AC-241 apply to the full version; AC-197, AC-219, AC-224, AC-226, AC-229–AC-233, AC-237 and AC-247 also bind the phone overview where the named element exists (in AC-232 the phone keeps its selectors); AC-228 and AC-242–AC-246 apply to the phone overview only. Of the revision 3 criteria, AC-248–AC-264, AC-266–AC-277, AC-279–AC-283, AC-285–AC-287, AC-289–AC-291, AC-297, AC-302, AC-304–AC-306, AC-308–AC-310, AC-316, AC-318–AC-320 and AC-322–AC-324 apply to the full version; AC-294–AC-296, AC-300 and AC-303 to the phone overview; AC-265, AC-278, AC-284, AC-288, AC-292, AC-293, AC-299, AC-301, AC-307, AC-313 and AC-314 to both; the rest to the API, contract or seed. Of the revision 5 criteria, AC-327–AC-340 and AC-346 apply to the full version; AC-341 to both; AC-342–AC-345 to the phone overview; AC-325 and AC-326 to the API. Of the revision 6 criteria, AC-348–AC-358 and AC-361 apply to the full version; AC-347, AC-359 and AC-360 to both; AC-362 to the phone overview. Of the revision 7 criteria, AC-363–AC-365 apply to the full version. A struck-out or "Retired" number in these ranges applies nowhere.

- SPEC-04-AC-50 [ubiquitous, must, verify: unit; refines AC-002, AC-019, BR-010] The client shall list and count in coverage, for week W, only the week shifts, each on the Berlin day on which it starts.
- SPEC-04-AC-51 [ubiquitous, must, verify: unit; refines AC-019, BR-010] The client shall derive days and times in Europe/Berlin and durations from elapsed instants, independent of the browser time zone.
- SPEC-04-AC-52 [state-driven, should, verify: unit; refines AC-019, BR-010] WHILE a shown day is a Berlin clock-change day, its displayed times shall identify the offset (CET or CEST) applying to each (the once-per-surface statement is AC-341 and -347, shift details AC-202, -356 and -357).
- SPEC-04-AC-53 [state-driven, must, verify: browser-mock; refines AC-019, BR-010] WHILE a shown shift ends on a later Berlin day than it starts, the view shall show its end date.
- SPEC-04-AC-54 [ubiquitous, must, verify: browser-mock; refines AC-002, FR-003] Each shift in the calendar shall show interval, type, assigned and required headcount and either the server `staffingGap` or a covered state, in text and not color alone.
- SPEC-04-AC-55 [ubiquitous, must, verify: browser-mock; refines FR-003, AC-020] The calendar shall show every week shift, including several of one type on one day.
- SPEC-04-AC-56 [ubiquitous, must, verify: unit; refines FR-006, AC-002] The week summary shall show sums of required headcount, assigned headcount and `staffingGap` over the week shifts, unprorated.
- SPEC-04-AC-57 [ubiquitous, should, verify: unit; refines FR-006, AC-002] The week summary shall show how many of the week shifts have `staffingGap` above 0 out of how many week shifts.
- SPEC-04-AC-58 [ubiquitous, must, verify: browser-mock; refines FR-006, BR-010] The week summary shall show the total planned (never "worked") hours of the `getDepartmentWorkload` response, converted from minutes without rounding loss.
- SPEC-04-AC-59 Retired (revision 5, CR-003): no carried-in minutes exist.
- SPEC-04-AC-60 Retired (revision 5, CR-003): no carried-in note.
- SPEC-04-AC-61 Retired (revision 5, CR-003): no following-week projection.
- SPEC-04-AC-62 Retired (revision 5, CR-003): no carried-in share.
- SPEC-04-AC-129 [ubiquitous, must, verify: unit; refines FR-006, BR-007, BR-010; needs CC-2] The week summary shall show a staff-above-the-weekly-limit tile whose value is the number of entries in the `getDepartmentWorkload` response for the selected department and week whose planned minutes (current confirmed assignments, no projection) are strictly greater than that entry's weekly planned limit minutes.
- SPEC-04-AC-130 [ubiquitous, must, verify: unit; refines BR-007; needs CC-2] The tile text shall name a limit value only when all entries of that response carry the same limit, using the received value (for example 35 h for 2100 minutes).
- SPEC-04-AC-131 [unwanted behavior, must, verify: unit; refines AC-020, BR-011] IF the workload query for the selected department and week has no data (pending or failed), THEN the tile shall show no count and no limit value, with the loading or error state of SPEC-04-AC-102 or -103.

### Shift details and candidates (full version)

- SPEC-04-AC-63 [event-driven, must, verify: browser-mock; refines FR-003, FR-002] WHEN the user selects a shift, covered or not, the shift details shall show department, interval, type, required role and qualification, required and assigned headcount and `staffingGap`.
- SPEC-04-AC-64 [ubiquitous, must, verify: browser-mock; refines FR-003, BR-003; needs CC-1] The shift details shall show the names of the assigned employees and the number of free slots (`staffingGap`).
- SPEC-04-AC-65 [event-driven, must, verify: browser-mock; refines AC-004, FR-004] WHEN the user selects a shift, the shift details shall show that shift's `getShiftCandidates` result with eligible or excluded state, in server order within each group.
- SPEC-04-AC-66 Retired (revision 3): replaced by AC-263.
- SPEC-04-AC-67 Retired (revision 3): replaced by AC-264 (negative balance shown with a minus sign).
- SPEC-04-AC-68 [ubiquitous, must, verify: unit; refines BR-007; needs CC-2, CC-3] The client shall display limit and minimum-rest values only as received, so that a response with non-demo values (for example 2100 and 600 minutes) changes the displayed values.
- SPEC-04-AC-69 [ubiquitous, must, verify: unit; refines BR-007, BR-011] The client shall take eligibility and reasons only from `eligible` and `reasonCodes`, never from hours, limits or rest values.
- SPEC-04-AC-70 [ubiquitous, must, verify: unit; refines AC-005, BR-011] Each excluded candidate shall show a distinct text for every returned reason code, with no detail the response does not carry.
- SPEC-04-AC-71 [state-driven, must, verify: browser-mock; refines AC-004, BR-008] WHILE the shift has `staffingGap` above 0 and the principal's roles include `STAFFING_MANAGER`, the user shall be able to select exactly one eligible candidate.
- SPEC-04-AC-72 [unwanted behavior, must, verify: browser-mock; refines AC-004, BR-003] IF a candidate is excluded or the shift has `staffingGap` 0, THEN the candidate shall not be selectable.
- SPEC-04-AC-73 Retired (revision 3): replaced by AC-252 ("covered" in the header).
- SPEC-04-AC-74 [state-driven, must, verify: browser-mock; refines BR-008, AC-018] WHILE the principal's roles do not include `STAFFING_MANAGER`, the view shall offer no candidate selection or assignment action.
- SPEC-04-AC-75 [state-driven, must, verify: browser-mock; refines BR-008, AC-018] WHILE the full version is shown and access is read-only by role, the shift details shall state on both tabs that the role has read-only access.
- SPEC-04-AC-76 [unwanted behavior, must, verify: browser-mock; refines AC-010, BR-011] IF no returned candidate is eligible and no query is entered, THEN the "Candidates" tab shall show "No eligible candidates" above the excluded candidates, (revision 11) followed while excluded candidates exist by "Every employee of the department was checked. The reasons are below.", with their reasons readable and no enabled assignment action.
- SPEC-04-AC-77 [unwanted behavior, must, verify: unit; refines BR-009, AC-020] IF the candidate `shiftVersion` differs (equality comparison only) from the listed shift `version`, THEN the client shall refetch both once.
- SPEC-04-AC-78 [unwanted behavior, must, verify: unit; refines BR-009, AC-020] IF the versions still differ after that refetch, THEN the client shall show a data-changed state with retry and disable candidate selection.
- SPEC-04-AC-79 [event-driven, should, verify: unit; refines FR-004, BR-009] WHEN a refetch changes `shiftVersion` or makes the selected candidate ineligible, the client shall clear the candidate selection and announce it. (Note, SPEC-05: during and after a confirmation the selection follows SPEC-05-AC-73.)
- SPEC-04-AC-80 [unwanted behavior, must, verify: unit; refines FR-004, AC-020] IF a refetched week no longer contains the selected shift, THEN the client shall clear the shift selection. (Revision 13: as AC-119 says, with the notification that names the shift.)

### Team hours for the week (full version)

- SPEC-04-AC-81 [event-driven, must, verify: browser-mock; refines FR-006] WHEN the user activates the team hours button at 600–1279 CSS px, the view shall open a "team hours for the week" list for the selected department and week in the drawer.
- SPEC-04-AC-82 [ubiquitous, must, verify: browser-mock; refines FR-006, BR-010] The team hours list shall contain every employee of the workload response, zero minutes included, with the name from `listDepartmentEmployees`.
- SPEC-04-AC-83 [ubiquitous, must, verify: unit; refines FR-006] The "This week" group (AC-327) shall be sorted by planned minutes descending, then by name in directory response order (name, then ID).
- SPEC-04-AC-84 [ubiquitous, must, verify: browser-mock; refines FR-006, BR-007; needs CC-2] Each team hours entry shall show planned, limit and remaining hours.
- SPEC-04-AC-85 [unwanted behavior, must, verify: unit; refines AC-020, BR-011] IF the workload and directory responses name different employee sets after one refetch, THEN the list shall show the data-changed state instead of unnamed or omitted entries.
- SPEC-04-AC-327 [state-driven, must, verify: browser-mock; refines AC-020, FR-003] WHILE the full version shows a week without week shifts, it shall show no not-planned notice or banner and no action added for that state.
- SPEC-04-AC-328 [ubiquitous, must, verify: browser-mock; refines FR-006] The team hours list shall show a group "This week (n)" of the entries with planned minutes above 0, followed by a group "No hours this week (m)" of the other entries, n and m being the group sizes without a query and the numbers of matches under one (no match in either group: AC-272).
- SPEC-04-AC-329 [ubiquitous, must, verify: unit; refines FR-006] The "No hours this week" group shall be ordered by name in directory response order (name, then ID).
- SPEC-04-AC-330 [ubiquitous, must, verify: browser-mock; refines FR-006, FR-007] Each team hours group heading shall be an accordion button that exposes its expanded state and toggles its group's entries.
- SPEC-04-AC-331 [event-driven, must, verify: unit; refines FR-006] WHEN the team hours list is first shown after a page load or sign-in, both groups shall be expanded.
- SPEC-04-AC-332 [state-driven, must, verify: browser-mock; refines FR-006, FR-007] WHILE the team hours list is scrolled, the group headings shall stay visible by sticky positioning, without covering a focused element.
- SPEC-04-AC-333 [event-driven, must, verify: unit; refines FR-006, FR-007] WHEN the user toggles a team hours group, the client shall leave the URL unchanged.
- SPEC-04-AC-334 [state-driven, must, verify: browser-mock; refines FR-006] WHILE a query is entered in team hours, a group with at least one search match that the user has not toggled during that search shall be shown expanded, a group the user closed before it included.
- SPEC-04-AC-335 [ubiquitous, must, verify: browser-mock; refines FR-006, BR-010] The team hours panel or drawer header shall state how many employees have planned hours in the week and how many do not.
- SPEC-04-AC-336 [ubiquitous, must, verify: browser-mock; refines FR-006] The team hours list shall make every entry of an expanded group reachable by scrolling, with no "more" expander.
- SPEC-04-AC-348 [ubiquitous, must, verify: browser-mock; refines FR-006] The team hours group headings shall state the order of their entries, as "This week (n) most loaded first" and "No hours this week (m) A–Z" (revision 12: each statement is preceded by a decorative sort icon, with no dot between heading and statement).
- SPEC-04-AC-349 [state-driven, must, verify: browser-mock; refines FR-006, AC-020] WHILE no query is entered and the "This week" group is empty and expanded, it shall keep its heading with (0) and show in its body "Nobody has hours this week".
- SPEC-04-AC-350 [state-driven, must, verify: browser-mock; refines FR-006, AC-020] WHILE no query is entered and the "No hours this week" group is empty and expanded, it shall keep its heading with (0) and show in its body "Everyone has hours this week".
- SPEC-04-AC-351 [state-driven, must, verify: unit; refines FR-006] WHILE a team hours group has been closed by the user outside a team hours search, the client shall keep it closed across week changes, department changes and reopening of the panel or drawer, until the user opens it (page reload and session end: AC-352).
- SPEC-04-AC-352 [event-driven, must, verify: unit; refines FR-006, BR-001] WHEN the page is reloaded or the signed-in session ends, the client shall discard the closed state of both groups.
- SPEC-04-AC-353 [ubiquitous, must, verify: unit; refines FR-006, BR-001] The client shall write the closed state of the groups to neither browser storage nor the server (URL: AC-333).
- SPEC-04-AC-354 [event-driven, must, verify: unit; refines FR-006] WHEN a team hours search ends (Definitions), each group shall return to the open or closed state the user had set before that search.
- SPEC-04-AC-363 [state-driven, must, verify: unit; refines FR-006] WHILE a query is entered in team hours, a group the user toggled during that search shall keep the toggled state until the user toggles it again or the search ends.

### Panel and responsive behavior

- SPEC-04-AC-86 [ubiquitous, must, verify: browser-mock; refines FR-003, FR-006] Shift details and team hours shall share one right-side panel slot that shows at most one of them at a time.
- SPEC-04-AC-87 [state-driven, must, verify: browser-mock; refines FR-003, FR-006] WHILE the viewport is 1280 CSS px or wider, the panel shall be persistent beside the calendar.
- SPEC-04-AC-137 [state-driven, must, verify: browser-mock; refines FR-003, FR-006] WHILE the viewport is 1280 CSS px or wider and no shift is selected, the persistent panel shall show the team hours list.
- SPEC-04-AC-138 [event-driven, must, verify: unit; refines FR-003, FR-006] WHEN the user closes the shift details in the persistent panel, the client shall clear the shift selection and remove `shift` from the URL, so that the panel shows team hours.
- SPEC-04-AC-139 [state-driven, must, verify: browser-mock; refines FR-006, FR-007] WHILE the viewport is 600–1279 CSS px, the view shall offer team hours through a button with an accessible name, visibly styled as a control and separate from the week summary figures.
- SPEC-04-AC-88 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the viewport is 600–1279 CSS px, the panel shall be a closed-by-default modal overlay drawer that opens on shift selection or team-hours activation.
- SPEC-04-AC-89 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the user closes the drawer with its close control or Escape, focus shall return to the element that opened it.
- SPEC-04-AC-134 [event-driven, must, verify: unit; refines FR-003, FR-007] WHEN the user closes the drawer, the client shall clear the shift selection and remove `shift` from the URL.
- SPEC-04-AC-135 Retired (2026-12-03): from 1280 team hours appear by closing the shift details (AC-138), and below 1280 the drawer is modal. Number kept, not reused.
- SPEC-04-AC-90 [state-driven, must, verify: browser-mock; refines FR-003] WHILE the viewport is 600–1023 CSS px, the calendar shall offer Day and Week views with Day as the default.
- SPEC-04-AC-128 [state-driven, must, verify: browser-mock; refines FR-003] WHILE the viewport is 1024 CSS px or wider, the calendar shall show the Week view and offer no Day view.
- SPEC-04-AC-91 [event-driven, must, verify: unit; refines FR-003, BR-010] WHEN the Day view opens, it shall show the selected shift's day, else today (Berlin) if in the selected week, else Monday.
- SPEC-04-AC-92 [ubiquitous, must, verify: browser-mock; refines AC-002, FR-003] The Day view's day picker shall indicate in a non-color form which days have a staffing gap.
- SPEC-04-AC-93 [event-driven, should, verify: browser-mock; refines FR-003] WHEN the user picks a shift from the Day view's list of the week's open gaps, the view shall show that shift's day with the shift selected.
- SPEC-04-AC-94 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the viewport crosses 600, 1024 or 1280 CSS px, the client shall keep department, week and selected shift.
- SPEC-04-AC-126 [event-driven, must, verify: browser-mock; refines FR-003, FR-007] WHEN `/coverage` is opened or restored at 600–1279 CSS px with a URL naming a week shift, the drawer shall open on that shift's details.
- SPEC-04-AC-127 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the user closes a drawer that was opened from the URL, focus shall move to that shift's element in the calendar.
- SPEC-04-AC-136 [event-driven, must, verify: browser-mock; refines FR-003, FR-007] WHEN the viewport is resized into 600–1279 CSS px while a shift is selected, the drawer shall open on that shift's details.

### Phone overview (below 600 CSS px)

- SPEC-04-AC-95 [state-driven, must, verify: browser-mock; refines FR-002, FR-003] WHILE in the phone overview, the view shall offer department and week selection with the same defaults and URL behavior as the full version.
- SPEC-04-AC-96 Retired (revision 3): replaced by AC-303 (no number in a week without shifts).
- SPEC-04-AC-97 [state-driven, must, verify: browser-mock; refines FR-003, AC-002] WHILE in the phone overview, the view shall list every week shift in server order with date, interval, type, assigned and required headcount and gap or covered state in text.
- SPEC-04-AC-98 [event-driven, must, verify: browser-mock; refines FR-003, BR-003; needs CC-1] WHEN the user taps a shift in the phone overview, it shall expand to show the assigned employees' names and the number of free slots.
- SPEC-04-AC-99 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE in the phone overview, the view shall show no calendar grid, summary figure other than the total open slots, candidates or exclusion reasons, employee or team hours, or assignment control.
- SPEC-04-AC-100 Retired (revision 3): replaced by AC-296 (over-limit marks need the workload read).
- SPEC-04-AC-101 [state-driven, must, verify: browser-mock; refines FR-007] WHILE in the phone overview, the view shall show one line saying that schedule work needs a tablet or computer.
- SPEC-04-AC-132 [state-driven, must, verify: browser-mock; refines FR-003, BR-003; needs CC-1] WHILE in the phone overview and the URL `shift` names a week shift (shared link, reload or resize included), the view shall show that shift, and only that shift, expanded.
- SPEC-04-AC-133 [event-driven, must, verify: browser-mock; refines FR-003] WHEN the user taps the expanded shift in the phone overview, the view shall collapse it and remove `shift` from the URL.

#### Phone overview content (below 600 CSS px; identical for both roles)

| Item | Phone | AC (SPEC-04) |
| --- | --- | --- |
| Department and week selection, same defaults and URL | shown | 39–43, 47, 95 |
| Total open slots of the week (none in a week without shifts) | shown | 303, 301 |
| Over-limit marker on a shift card; over-limit people first with "over limit" in the expanded shift; statement when over-limit information is not loaded | shown | 284, 292–295 |
| Name search | not shown | 278 |
| List of week shifts: date, time (with end date, and offset on a clock-change day), type, assigned/required, gap or covered state in text | shown | 50–53, 97 |
| One-row week selector; "Berlin time" stated once in the free-slots block | shown | 341–345 |
| On tap or shared link with `shift`: assigned employees' names and free slot count | shown | 98, 132, 133 |
| Loading | shown | 102, 121 |
| Week without shifts: "not planned yet" message with previous-week action | shown | 228, 300, 301 |
| Error with retry (with support reference; possibly-out-of-date marker after a failed refetch) | shown | 103–107 |
| Not-available (unknown or non-permitted department or shift, with the action to the first permitted department; no permitted department; no mock example in mock builds) | shown | 44–46, 116, 119 |
| Line saying schedule work needs tablet or computer | shown | 101 |
| Calendar grid, Day and Week views, drawer or panel | not shown | 99 |
| Other summary tiles (required, assigned, shifts with gaps, staff above the limit) and planned hours | not shown | 99 |
| Candidates and exclusion reasons; required role and qualification details; read-only-role statement | not shown | 99, 296 |
| Employee hours, limits and team hours | not shown | 99, 296 |
| Any assignment action | not shown | 99 |

### Loading, empty, error and session states (all widths)

- SPEC-04-AC-102 [state-driven, must, verify: browser-mock; refines AC-020] WHILE a departments, shifts, candidates, workload or directory query has no data and is pending, its region shall show a loading state instead of zero counts, an empty list, a search-without-results or no-data message (Definitions) or another selection's data. (Revision 12: this applies while nothing of the page has been shown to the user yet; AC-370 governs afterwards.)
- SPEC-04-AC-103 [unwanted behavior, must, verify: browser-mock; refines AC-020, BR-011] IF such a query fails (network, 500, 503) without data, THEN its region shall show an error state with a manual retry action instead of zero coverage, an empty list or zero hours.
- SPEC-04-AC-104 [unwanted behavior, must, verify: browser-mock; refines AC-020] IF one query fails, THEN regions fed by successful queries shall keep their data.
- SPEC-04-AC-105 [unwanted behavior, should, verify: browser-mock; refines AC-020, FR-007] IF the failure is a problem response with a `traceId`, THEN the error state shall show a support reference derived from it and no raw problem detail. (Note, SPEC-05: the reference and its copy control are SPEC-05-AC-151.)
- SPEC-04-AC-106 [unwanted behavior, must, verify: unit; refines AC-020] IF a refetch fails while data is shown, THEN the client shall keep the data marked as possibly out of date with a retry action.
- SPEC-04-AC-107 [unwanted behavior, must, verify: unit; refines AC-020, FR-007] IF a response fails runtime schema validation or its shift ID, week start or department ID differs from the request, THEN the client shall show the error state with none of that payload.
- SPEC-04-AC-108 Retired (revision 3): replaced by AC-300 and AC-301.
- SPEC-04-AC-109 [state-driven, must, verify: browser-mock; refines AC-019, FR-006] WHILE the no-shifts state is shown in the full version, team hours shall remain available from the workload response.
- SPEC-04-AC-110 [unwanted behavior, must, verify: browser-live; refines AC-018, FR-007] IF a protected read returns 401 `AUTHENTICATION_REQUIRED`, THEN the client shall discard principal-scoped state and show sign-in (SPEC-02-AC-24, SPEC-03-AC-3), retaining the `/coverage` URL as return target (SPEC-02-AC-43).
- SPEC-04-AC-111 [unwanted behavior, must, verify: unit; refines FR-007, AC-018] IF a protected request issued in an earlier auth epoch answers 401 or 403 after the epoch changed, THEN the client shall leave the current session and its data unchanged.
- SPEC-04-AC-112 [ubiquitous, must, verify: unit; refines BR-001, FR-007] Coverage query keys shall include the user ID, operation and parameters, so that no previous principal's data is rendered after logout or user switch.

### Mock and live evidence

- SPEC-04-AC-113 [state-driven, must, verify: browser-mock; refines AC-022] WHILE the build is mock, the coverage views shall keep the shell's mock disclosure and claim no persistence, authorization or concurrency guarantee.
- SPEC-04-AC-114 Retired (revision 3): replaced by AC-313 (totals tied to the old examples).
- SPEC-04-AC-115 Retired (revision 3): replaced by AC-314.
- SPEC-04-AC-116 [unwanted behavior, must, verify: browser-mock; refines AC-020, AC-022] IF the mock has no matching example for the requested department, week or shift, THEN the view shall show a not-available-in-mock state instead of another selection's data.
- SPEC-04-AC-117 [event-driven, must, verify: browser-live; refines AC-001, AC-002, AC-004; needs CC-1] WHEN a seeded in-scope manager opens ICU week 2026-11-30 and the night shift against the live API with the current seed, the view shall show 2 of 3, gap 1, David Wagner and Greta Neumann as assigned.
- SPEC-04-AC-118 [event-driven, must, verify: api-live; refines AC-004–AC-009; needs the seed dependency] WHEN the completed live seed is read for the ICU night shift, the candidate body shall equal the pre-confirmation candidate example.

### Presentation (pass 2, design freeze 2026-12-03)

Frames are private canvas assets listed in `docs/design-frames.md` (not repository files; see there for access) and are design input, cited by frame name; exact look and copy are not fixed. "Full" means 600 CSS px and wider. Length tolerances are ±1 CSS px. The header is owned by SPEC-03 and is not specified here. "Short height" is defined under Definitions.

#### Page, context row and summary

- SPEC-04-AC-140 [state-driven, must, verify: browser-mock; refines FR-002, FR-003] WHILE the full version shows department data, the view shall order the context row, week summary and calendar from top to bottom, with the panel from 1280 to their right, starting level with the context row.
- SPEC-04-AC-141 Retired (revision 3): layout rule dropped.
- SPEC-04-AC-142 Retired (revision 3): layout rule dropped.
- SPEC-04-AC-143 [state-driven, must, verify: browser-mock; refines FR-003] WHILE the full version is shown, the week navigation shall be ordered current-week, previous-week, date range, next-week, in reading and focus order.
- SPEC-04-AC-144 Retired (revision 3): layout rule dropped.
- SPEC-04-AC-145 [ubiquitous, must, verify: unit; refines FR-003, AC-019, BR-010] The full-version week label shall show on one line the date range (with both years when the week spans two years) and the ISO 8601 week number (week 53 of 2026 included), as in "30 Nov – 6 Dec 2026 · Week 49" and, (revision 10) for a week within one month, with the month named once, as in "7 – 13 Dec 2026 · Week 50", without a time zone name or offset.
- SPEC-04-AC-146 [optional feature, should, verify: unit; refines AC-019, BR-010] WHERE the selected week contains a Berlin clock change, the column header of the change day shall show both offsets in order of occurrence.
- SPEC-04-AC-147 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the full version is shown, the context row and week summary shall wrap where they do not fit, without horizontal scroll, keeping the order department, week navigation, summary figures, team hours button.
- SPEC-04-AC-148 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the full version is shown, Tab order shall be department, week navigation, team hours button (600–1279), Day/Week switch (600–1023), calendar, panel.
- SPEC-04-AC-149 [state-driven, must, verify: browser-mock; refines FR-006] WHILE the viewport is 1280 CSS px or wider and not of short height, the week summary shall show four figures in one row, ordered coverage, staffing gaps, planned workload, staff above the limit, each with a label, value and qualifier line.
- SPEC-04-AC-150 [state-driven, must, verify: browser-mock; refines FR-006, FR-007] WHILE the viewport is 600–1279 CSS px or of short height, the week summary shall be a compact strip of the same labelled figures in the same order.
- SPEC-04-AC-151 [ubiquitous, must, verify: browser-mock; refines FR-006, AC-002] The coverage figure shall expose in its accessible text which number is assigned and which is required.
- SPEC-04-AC-152 [state-driven, must, verify: browser-mock; refines FR-006, AC-002] WHILE the week has shifts, the staffing-gap figure shall pair its total with the word "open" and an icon that differs between a total of 0 (check) and above 0 (warning).
- SPEC-04-AC-153 Retired (revision 3): replaced by AC-301 and AC-302.
- SPEC-04-AC-154 [unwanted behavior, must, verify: browser-mock; refines AC-020, BR-011] IF the shifts query fails without data while the workload query succeeds, THEN the week summary shall replace only the shift-derived figures with a not-shown statement.

#### Week selector and time statement

- SPEC-04-AC-337 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the full version is shown, the week controls shall not stretch to the full width of their line.
- ~~SPEC-04-AC-338 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the full version is shown, the week controls shall share the line of the department selector where both fit and otherwise wrap to their own line, left-aligned.~~ Replaced by AC-376 (revision 12).
- SPEC-04-AC-339 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the full version shows a week within one calendar year at 1024 CSS px or wider (revision 12), the week label shall keep the width of the longest same-year label of the interface language (English: 240 CSS px), so that the navigation buttons keep their positions between such weeks (a label spanning two years may be wider).
- SPEC-04-AC-340 [ubiquitous, must, verify: browser-mock; refines FR-003, FR-007] The full-version current-week action shall show the text "Current week".
- SPEC-04-AC-341 [ubiquitous, must, verify: browser-mock; refines AC-019, BR-010] Each of the full-version calendar header, the Day card and the phone free-slots block, where shown, shall state "Berlin time (CET)" or "Berlin time (CEST)", by the offset that applies, exactly once (clock-change week: AC-347).
- SPEC-04-AC-347 [optional feature, must, verify: unit; refines AC-019, BR-010] WHERE the selected week contains a Berlin clock change, the statement of AC-341 shall name both offsets in order of occurrence, as "Berlin time (CEST, CET)" in autumn and "Berlin time (CET, CEST)" in spring.

#### Calendar, Week view

- SPEC-04-AC-155 [ubiquitous, must, verify: browser-mock; refines FR-003] The Week view shall be a grid of a shift-type column and Monday–Sunday columns, with the rows Early, Late and Night by `shiftType`, in that order.
- SPEC-04-AC-156 [ubiquitous, must, verify: browser-mock; refines FR-003, AC-020] A day and type without a week shift shall show "No shift" text on a patterned background and be neither focusable nor selectable.
- SPEC-04-AC-157 Retired (revision 3): layout rule dropped.
- SPEC-04-AC-158 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the viewport is 1024 CSS px or wider, the seven equal-width day columns shall fit the calendar region without horizontal scroll.
- SPEC-04-AC-159 Retired (revision 3): minimum column width dropped; NFR-2 keeps scrolling inside the calendar.
- SPEC-04-AC-160 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the calendar grid is scrolled in either direction, the day header row and shift-type column shall stay in view.
- SPEC-04-AC-161 Retired (revision 11): replaced by AC-369.
- SPEC-04-AC-369 [state-driven, should, verify: browser-mock; refines FR-007] (Revision 11) WHILE day columns are hidden to the right in the Week view, the calendar shall show an edge shadow, and none otherwise; no instruction text accompanies it.
- SPEC-04-AC-162 [state-driven, must, verify: browser-mock; refines AC-002, FR-003] WHILE a shown shift has `staffingGap` above 0, its element shall carry a warning icon, the text "Gap n" and a dashed border.
- SPEC-04-AC-163 [state-driven, must, verify: browser-mock; refines AC-002, FR-003] WHILE a shown shift has `staffingGap` 0, its element shall carry a check icon, the text "Covered" and a solid border.
- SPEC-04-AC-164 Retired (revision 3): replaced by AC-290.
- SPEC-04-AC-165 [state-driven, must, verify: browser-mock; refines FR-003] WHILE no shift is selected (after the drawer closes or team hours open included), no calendar element shall carry selection styling or state.
- SPEC-04-AC-166 Retired (revision 3): slot marks replaced by one fill bar, AC-279.
- SPEC-04-AC-167 Retired (revision 3): layout rule dropped.
- SPEC-04-AC-168 [optional feature, must, verify: browser-mock; refines FR-003, AC-020] WHERE one day has several shifts of one type, the cell shall stack them in server order as separate elements with the cues of AC-162, AC-163 and AC-290 (`coverage-edge-content.png`).
- SPEC-04-AC-169 Retired (revision 3): layout rule dropped (targets: AC-197, NFR-3).
- SPEC-04-AC-170 Retired (revision 3): legend left to the design.
- SPEC-04-AC-171 [ubiquitous, must, verify: unit; refines FR-002, BR-002] The calendar header shall name a required role and qualification only when all week shifts require the same pair.
- SPEC-04-AC-172 Retired (revision 3): no footnote under the calendar.
- SPEC-04-AC-173 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the viewport is 1280 CSS px or wider and at least 560 CSS px high, the document shall not scroll vertically; the calendar grid and panel body scroll within their regions (560 is a verification bound, not a breakpoint; no layout rule is keyed to it).
- SPEC-04-AC-174 Retired (revision 3): layout rule dropped (reachability: NFR-2).
- SPEC-04-AC-175 [ubiquitous, must, verify: browser-mock; refines FR-007] The calendar shall be one Tab stop in which arrow keys move focus among shift elements and Enter or Space selects the focused one.
- SPEC-04-AC-176 [event-driven, should, verify: browser-mock; refines FR-007] WHEN Home or End is pressed on a Week grid shift element, focus shall move to the first or last shift element of that row.
- SPEC-04-AC-346 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the viewport is 1280x800 CSS px and every Week view cell holds at most one shift, all three shift-type rows shall be fully visible without scrolling the grid (spacing inside cells: frames, AC-247).

#### Day view and gap shortcuts (600–1023 CSS px)

- SPEC-04-AC-177 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the Day and Week views are offered, the switch shall be a two-tab list, Day first, operable with arrow keys.
- SPEC-04-AC-178 Retired (revision 3): replaced by AC-304.
- SPEC-04-AC-179 [ubiquitous, must, verify: browser-mock; refines AC-002, FR-007] Each day button's accessible name shall state the date and, per shift type, covered, the gap total or no shift.
- SPEC-04-AC-180 [state-driven, must, verify: browser-mock; refines FR-007] WHILE a day is selected, its button shall show a thicker border and expose the selected state.
- SPEC-04-AC-181 Retired (revision 3): replaced by AC-305 and AC-306.
- SPEC-04-AC-182 [state-driven, must, verify: browser-mock; refines FR-003, AC-020] WHILE the selected day has no shift of a type, the Day list shall show a non-interactive "No shift" row for that type.
- SPEC-04-AC-183 [state-driven, should, verify: browser-mock; refines FR-003, AC-002] WHILE the Day view is shown and the week has gaps, an "open gaps this week" list headed by the number of shifts with a gap shall show for each, in server order, date, type, interval and assigned/required.
- SPEC-04-AC-184 [state-driven, should, verify: browser-mock; refines FR-003, AC-002] WHILE the Week view is shown at 600–1023 CSS px and the week has gaps, it shall offer one "jump to gap" control per shift with a gap, naming day and type.
- SPEC-04-AC-185 [event-driven, should, verify: browser-mock; refines FR-003] WHEN a jump-to-gap control is activated, the view shall select that shift with its grid element scrolled into view.
- SPEC-04-AC-186 [event-driven, should, verify: browser-mock; refines FR-003] WHEN the selected week changes while the Week view is shown, the grid shall return to its Monday scroll position.

#### Panel, drawer, targets and wrapping

- SPEC-04-AC-187 [state-driven, must, verify: browser-mock; refines FR-003, FR-006] WHILE the viewport is 1280 CSS px or wider, the panel shall be 380 CSS px wide with and without a selected shift.
- SPEC-04-AC-188 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the drawer is open at 1024–1279 CSS px, it shall be 420 CSS px wide at the right edge over a scrim.
- SPEC-04-AC-189 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the drawer is open at 600–1023 CSS px, it shall be 560 CSS px wide, or the viewport width if smaller, at the right edge over a scrim.
- SPEC-04-AC-190 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the drawer opens, focus shall move to its title, which names the drawer.
- SPEC-04-AC-191 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the drawer is open, content behind it shall be inert and not scroll, with Tab confined to the drawer.
- SPEC-04-AC-192 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the user activates the scrim, the drawer shall close with the effects of AC-89 and AC-134.
- SPEC-04-AC-193 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the drawer body is scrolled, the drawer title and close control shall stay in view.
- SPEC-04-AC-194 [event-driven, must, verify: browser-mock; refines FR-007] WHEN a shift is selected from the calendar at 1280 CSS px or wider, focus shall stay on the activated element.
- SPEC-04-AC-195 [event-driven, must, verify: browser-mock; refines FR-007] WHEN the user closes the shift details in the persistent panel, focus shall move to that shift's calendar element.
- SPEC-04-AC-196 [state-driven, must, verify: browser-mock; refines FR-006] WHILE team hours are shown in the persistent panel, they shall have no close control.
- SPEC-04-AC-197 [ubiquitous, must, verify: browser-mock; refines FR-007] The single-line controls of the coverage views (department selector, week navigation, team hours button, Day/Week tabs, panel tabs, search field, drawer close, jump-to-gap, retry and state actions) shall be 40 CSS px high below 600 CSS px and 32 CSS px from 600, icon-only ones at least as wide, while day buttons, gap-list rows and shift cards or rows are sized by content and never lower (SPEC-03-AC-64).
- SPEC-04-AC-198 Retired (revision 5): the separate 40 px rule is covered by AC-197.
- SPEC-04-AC-199 Retired (revision 3): replaced by AC-307 and AC-308.

#### Shift details, candidates and team hours

- SPEC-04-AC-200 Retired (revision 3): replaced by AC-309.
- SPEC-04-AC-201 [ubiquitous, must, verify: browser-mock; refines FR-002, FR-003] Details, team hours and read-only headings shall name the department by the received `name` and derive no short code.
- SPEC-04-AC-202 [ubiquitous, must, verify: unit; refines FR-003, AC-019, BR-010] The shift details interval shall be one line of Berlin start date as day and month name, start and end time, offset and elapsed duration, as "4 Dec 06:00–14:00 CET · 8 h" for a shift ending on the day it starts (other cases: AC-356, -357).
- SPEC-04-AC-355 [ubiquitous, must, verify: unit; refines FR-003, AC-019, BR-010] The shift details title shall name the shift type and the weekday of the Berlin start, as "Night shift · Monday".
- SPEC-04-AC-356 [state-driven, must, verify: unit; refines FR-003, AC-019, BR-010] WHILE the selected shift ends on another Berlin day than it starts, the interval line shall show both dates, as "30 Nov 22:00 – 1 Dec 06:00 CET · 8 h".
- SPEC-04-AC-357 [unwanted behavior, must, verify: unit; refines AC-019, BR-010] IF the start and end of the selected shift have different Berlin offsets, THEN the interval line shall show each time with its own offset, as "24 Oct 22:00 CEST – 25 Oct 06:00 CET · 9 h".
- SPEC-04-AC-358 [ubiquitous, must, verify: unit; refines FR-003, AC-019] The shift details shall show no date with a numeric month.
- SPEC-04-AC-203 Retired (revision 5, CR-003): no split of a shift between two weeks.
- SPEC-04-AC-204 Retired (revision 3): replaced by AC-250 and AC-252.
- SPEC-04-AC-205 Retired (revision 3): replaced by AC-253 (one free-slots row).
- SPEC-04-AC-206 Retired (revision 3): replaced by AC-261.
- SPEC-04-AC-207 [ubiquitous, must, verify: browser-mock; refines FR-004, AC-004] Each candidate entry shall show the display name and job role from the entry's `employee`.
- SPEC-04-AC-208 [ubiquitous, should, verify: unit; refines FR-004, AC-004] Each candidate entry shall show, once each and as display only (AC-69), the qualification codes whose records in the entry's `employee` cover the whole selected shift (coverage as in SPEC-01-AC-94).
- SPEC-04-AC-209 Retired (revision 3): replaced by AC-262 (no badge).
- SPEC-04-AC-210 [state-driven, must, verify: browser-mock; refines FR-004, FR-007] WHILE candidates are selectable (AC-71), the eligible entries shall form one radio group whose selected entry shows a checked radio and an emphasized border.
- SPEC-04-AC-211 [state-driven, must, verify: browser-mock; refines AC-018, BR-008] WHILE access is read-only by role, eligible entries shall show a lock icon in place of a radio.
- SPEC-04-AC-212 [ubiquitous, must, verify: browser-mock; refines FR-007, AC-009] Each candidate hours line shall expose in text for assistive technology which value is current, projected, limit and remaining or over.
- SPEC-04-AC-213 [ubiquitous, should, verify: browser-mock; refines FR-004, FR-006] Hours bars shall be supplementary to the hours text and hidden from assistive technology.
- SPEC-04-AC-214 Retired (revision 3): the excess is carried by text (AC-264), the bar is supplementary (AC-213).
- SPEC-04-AC-215 Retired (revision 3): no bar legend.
- SPEC-04-AC-216 Retired (revision 3): group counts follow AC-261, search counts AC-271.
- SPEC-04-AC-217 [ubiquitous, must, verify: browser-mock; refines FR-006, BR-010] The team hours panel or drawer header shall show "team hours", the department name, the week number and the total "planned, not worked", without an order statement (people counts: AC-335; order: AC-348).
- SPEC-04-AC-218 Retired (revision 3): replaced by AC-267.
- SPEC-04-AC-219 [ubiquitous, must, verify: unit; refines FR-006, AC-019] Durations shall display whole hours as "n h" and any remainder in minutes, without rounding.

#### Reason-code copy

- SPEC-04-AC-220 Retired (revision 3): replaced by AC-268.
- SPEC-04-AC-221 [ubiquitous, should, verify: unit; refines AC-005, FR-004] An excluded entry shall show one category badge, taken from the first returned code.
- SPEC-04-AC-222 Retired (revision 3): the workload reason text carries no numbers (AC-268 table); numbers are on the hours lines (AC-263).

| ReasonCode | Badge | Reason text (wording base; placeholders are received values) | Frame basis |
| --- | --- | --- | --- |
| `INACTIVE` | Inactive | Employee is inactive | none |
| `ROLE_MISMATCH` | Role | Role is not {shift required role} | `coverage-search-tablet.png` |
| `QUALIFICATION_MISSING` | Qualification | Missing qualification: {shift required qualification} | `coverage-search-candidates.png` |
| `QUALIFICATION_EXPIRED` | Qualification | {shift required qualification} qualification does not last until the shift ends | none |
| `AVAILABILITY_MISSING_OR_PARTIAL` | Availability | Not available for the whole shift | none |
| `ABSENCE` | Absence | Absence during this shift (no type or reason) | `coverage-state-no-eligible.png` |
| `OVERLAP` | Overlap | Already on this shift or an overlapping one | `coverage-search-tablet.png` |
| `REST_VIOLATION` | Rest | Less than {response minimum rest} rest between shifts | `coverage-search-candidates.png` |
| `WORKLOAD_LIMIT` | Workload | This shift would pass the weekly limit | `coverage-over-candidates.png` |

No limit or rest value is written in client code (AC-68). An unknown reason code fails response validation (AC-107; generated enums are closed).

#### States and announcements

- SPEC-04-AC-223 Retired (revision 3): layout rule dropped (loading: AC-102).
- SPEC-04-AC-224 [state-driven, must, verify: browser-mock; refines AC-020, FR-003] WHILE week data is loading, department selection and week navigation shall stay operable (revision 12: also while the previous week is kept, AC-370).
- SPEC-04-AC-225 Retired (revision 3): dropped; selectors and week label stay visible (AC-224).
- SPEC-04-AC-226 [optional feature, must, verify: browser-mock; refines FR-007] WHERE the user prefers reduced motion, skeletons and spinners shall not animate.
- SPEC-04-AC-227 Retired (revision 3): replaced by AC-300.
- SPEC-04-AC-228 [state-driven, should, verify: browser-mock; refines AC-020, FR-003] WHILE the phone overview shows the message of AC-300, it shall offer a previous-week action.
- SPEC-04-AC-229 [unwanted behavior, should, verify: browser-mock; refines AC-020, FR-007] IF a region fails without data, THEN it shall show in order a title naming what did not load, one explanation, the retry action and any support reference (`coverage-state-error.png`). (Note, SPEC-05: the reference component is SPEC-05-AC-151.) (Note, SPEC-06 R30, 2026-12-16: the retry action of a failed read stays the Outline kind of `coverage-state-error`; only a retry of the manager's main action is Primary.)
- SPEC-04-AC-230 [event-driven, must, verify: browser-mock; refines FR-007] WHEN activating retry removes the retry control, focus shall move to the heading or container of that region, not to the document body.
- SPEC-04-AC-231 [unwanted behavior, must, verify: browser-mock; refines AC-020, FR-007] IF an error or not-available state appears, THEN it shall be announced with the `alert` role without moving focus.
- SPEC-04-AC-232 [state-driven, must, verify: browser-mock; refines AC-018, FR-007] WHILE the not-available state is shown, the context row shall stay, with no selected department name unless the department is permitted, and no summary, calendar or panel.
- SPEC-04-AC-233 [ubiquitous, must, verify: unit; refines AC-018, BR-001] The not-available message shall be worded to apply equally to a department and a shift.
- SPEC-04-AC-234 Retired (revision 3): replaced by AC-258 and AC-310.
- SPEC-04-AC-235 Retired (revision 3): the excluded group count gives the number checked (AC-261).
- SPEC-04-AC-236 [state-driven, should, verify: browser-mock; refines AC-018, BR-008] WHILE the full version is read-only by role, a note under the context row shall say that the department is view only (`coverage-state-readonly.png`).
- SPEC-04-AC-237 [unwanted behavior, must, verify: browser-mock; refines AC-020] IF data is marked possibly out of date, THEN the marker with retry shall sit in the affected region above the retained data without replacing it.
- SPEC-04-AC-238 [unwanted behavior, must, verify: browser-mock; refines AC-020, BR-011] IF the data-changed state applies, THEN its title and explanation shall name the affected content (shift candidates or team hours), with a reload action.
- SPEC-04-AC-239 [event-driven, should, verify: browser-mock; refines FR-007, AC-004] WHEN the candidates of a newly selected shift load, one polite announcement shall give department, type, interval, assigned out of required, gap and eligible count.
- SPEC-04-AC-240 [event-driven, should, verify: browser-mock; refines FR-007, AC-002] WHEN the user changes the day in the Day view, a polite announcement shall give the date and each type's state.
- SPEC-04-AC-241 [event-driven, should, verify: browser-mock; refines FR-007, FR-004] WHEN the user selects a candidate, a polite announcement shall name the candidate as selected, without a post-confirmation preview.

#### Phone overview and visual review

- SPEC-04-AC-242 [state-driven, must, verify: browser-mock; refines FR-002, FR-003] WHILE the phone overview shows data, it shall be one column ordered department selector, week row ("Today", previous-week arrow, range, "Week n", next-week arrow), total free slots, shift list, tablet-or-computer line (`coverage-phone.png`).
- SPEC-04-AC-342 [ubiquitous, must, verify: browser-mock; refines FR-003, FR-007] The phone current-week button, with the visible text "Today", shall have the accessible name "Today, current week" (WCAG 2.2 SC 2.5.3).
- SPEC-04-AC-343 [state-driven, must, verify: browser-mock; refines FR-003] WHILE the phone overview shows a week within one calendar year, the range shall be centred in the free width of the week row without the year (it may wrap onto two lines inside the row).
- SPEC-04-AC-344 [state-driven, must, verify: unit; refines FR-003, AC-019] WHILE the phone overview shows a week spanning two years, the range shall show both years.
- SPEC-04-AC-345 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the phone overview is 360–599 CSS px wide, the week selector shall stay one row, below the department selector, without horizontal scroll.
- SPEC-04-AC-243 [state-driven, must, verify: browser-mock; refines FR-007] WHILE the phone overview shows loading, empty, error or not-available, the line of AC-101 shall follow the state content.
- SPEC-04-AC-244 [ubiquitous, must, verify: browser-mock; refines FR-003, FR-007] Each phone shift card header shall be one control exposing its expanded state.
- SPEC-04-AC-245 [ubiquitous, should, verify: browser-mock; refines FR-007] Each phone shift card shall show a visible expand or collapse indicator.
- SPEC-04-AC-246 [state-driven, must, verify: browser-mock; refines AC-002, FR-007] WHILE a phone shift has `staffingGap` above 0, its card shall carry the text "Gap n" and a dashed border.
- SPEC-04-AC-247 [ubiquitous, must, verify: manual (visual hierarchy, spacing and likeness to a frame need human judgement); refines FR-003, FR-007] At each frame's size the rendered view shall match that frame's region composition and visual hierarchy, apart from the rejections, optional items and defects recorded under Mockup traceability.

### Revision 3 (owner decisions and final mockups)

#### Shift details tabs and Assigned

- SPEC-04-AC-248 [ubiquitous, must, verify: browser-mock; refines FR-003, BR-003] The shift details shall offer, for both roles, a tab list with the tabs "Assigned" then "Candidates", operable with arrow keys.
- SPEC-04-AC-249 [event-driven, must, verify: unit; refines FR-003] WHEN the shift details open or the selected shift changes, the "Assigned" tab shall be the selected tab.
- SPEC-04-AC-250 [ubiquitous, must, verify: browser-mock; refines FR-004, AC-004] The tab labels shall carry counts: the shift's `assignedHeadcount` on "Assigned" and the eligible count on "Candidates", both unaffected by a search query.
- SPEC-04-AC-251 [unwanted behavior, must, verify: unit; refines AC-020, BR-011] IF the candidate data of the selected shift is pending, failed without data or in the data-changed state, THEN the "Candidates" tab shall show no count.
- SPEC-04-AC-252 [ubiquitous, must, verify: browser-mock; refines AC-002, BR-003] The shift details header shall show, on both tabs and with an icon, "a / r · n free" while `staffingGap` n is above 0 and "a / r · covered" while it is 0.
- SPEC-04-AC-253 [state-driven, must, verify: browser-mock; refines FR-003, BR-003] WHILE the selected shift has `staffingGap` above 0 and no search query, the "Assigned" tab shall show above its entries one free-slots row stating the number of free slots with a "View candidates" action.
- SPEC-04-AC-365 [state-driven, must, verify: browser-mock; refines AC-020, FR-003, FR-004] WHILE the selected shift has no assigned employee and no query is entered, the "Assigned" tab shall show "Nobody is assigned yet" with the "View candidates" action of AC-253, that action appearing once.
- SPEC-04-AC-254 [event-driven, must, verify: browser-mock; refines FR-003, FR-004] WHEN the user activates "View candidates", the view shall select the "Candidates" tab and move focus to it.
- SPEC-04-AC-255 [ubiquitous, must, verify: browser-mock; refines FR-003, BR-003; needs CC-1] The "Assigned" tab shall list one entry per employee in the shift's assigned list, with the name, job role and qualification codes (selected as in AC-208) of the candidate entry with the same employee ID.
- SPEC-04-AC-256 [ubiquitous, must, verify: browser-mock; refines FR-006, BR-007, BR-010; needs CC-2, CC-7] Each Assigned entry shall show current planned hours of the limit for the shift's week (the selected shift already counted), the balance now and a bar.
- SPEC-04-AC-257 [ubiquitous, must, verify: unit; refines FR-006, BR-007; needs CC-1, CC-2] Assigned entries with a negative balance now shall come first, each of the two groups ordered by display name then ID.
- SPEC-04-AC-258 [unwanted behavior, must, verify: browser-mock; refines AC-020, BR-011] IF the candidate data is pending or failed without data, THEN the "Assigned" tab shall keep the names and free-slots row and show the loading or error state of AC-102 or -103 in place of roles, hours and bars.
- SPEC-04-AC-259 [unwanted behavior, must, verify: unit; refines AC-020, BR-011] IF after one refetch the candidate response lacks an employee of the shift's assigned list, THEN the shift details shall show the data-changed state with retry.
- SPEC-04-AC-322 [state-driven, must, verify: browser-mock; refines AC-004, BR-003, FR-004] WHILE the selected shift has `staffingGap` 0, the "Candidates" tab shall list the candidates without radio controls (header: AC-252).

#### Candidates, balance and team hours

- SPEC-04-AC-260 [ubiquitous, must, verify: unit; refines AC-004, BR-008] The client shall hold no candidate selection until the user selects a candidate, a single eligible candidate included.
- SPEC-04-AC-261 [ubiquitous, must, verify: browser-mock; refines AC-004, FR-004] The "Candidates" tab shall show an "Eligible" group before an "Excluded" group, each headed with the number of entries it shows; without a search query an empty group is omitted.
- SPEC-04-AC-262 [ubiquitous, must, verify: browser-mock; refines AC-004, FR-004] An eligible entry shall carry no eligibility badge, the group heading being the visible eligibility state.
- SPEC-04-AC-263 [ubiquitous, must, verify: browser-mock; refines AC-004, AC-009, BR-010, BR-011; needs CC-2, CC-7] Each candidate shall show, for the week in which the shift starts, current planned, projected planned and limit hours and the balance after this shift.
- SPEC-04-AC-264 [unwanted behavior, must, verify: unit; refines BR-007, FR-004, FR-006] IF a balance is below 0, THEN the client shall show it with a minus sign followed by the words "over limit".
- SPEC-04-AC-265 [ubiquitous, must, verify: unit; refines BR-010] The coverage views shall not use the word "overtime".
- SPEC-04-AC-266 [ubiquitous, must, verify: browser-mock; refines BR-010, FR-004] The balance text shall say "after this shift" in candidate entries and "now" in Assigned and team hours entries.
- SPEC-04-AC-267 [ubiquitous, must, verify: browser-mock; refines FR-006, BR-010] Each team hours entry shall show the name, planned hours of the limit, the balance now and a bar.
- SPEC-04-AC-268 [ubiquitous, must, verify: unit; refines AC-005, AC-006, BR-011] An excluded entry shall show, for each returned code in response order, one reason text with the meaning of the reason-code table (texts may share a line).

#### Name search (panel and drawer lists)

- SPEC-04-AC-269 [state-driven, must, verify: browser-mock; refines FR-004, FR-006] WHILE the panel or drawer shows the "Assigned" tab, the "Candidates" tab or team hours, a name search field shall stay in view above the list while the list scrolls.
- SPEC-04-AC-270 [event-driven, must, verify: unit; refines FR-004, FR-006] WHEN the user enters a query, the list shall show exactly its entries, in both candidate groups, that are a search match (Definitions).
- SPEC-04-AC-271 [state-driven, must, verify: browser-mock; refines FR-004, FR-006] WHILE a query is entered, the view shall show "n of m" matches, m being the shift's assigned employees, all received candidates or all team hours entries respectively.
- SPEC-04-AC-272 [unwanted behavior, must, verify: browser-mock; refines AC-020, FR-007] IF no entry of the list matches, THEN the view shall show in place of the list and its groups the message "No one matches “q”", q being the query, with advice to check the spelling or clear the search and a "Clear search" action.
- SPEC-04-AC-364 [state-driven, must, verify: browser-mock; refines AC-020, FR-007] WHILE the message of AC-272 is shown, the search field shall keep the query.
- SPEC-04-AC-273 [state-driven, must, verify: browser-mock; refines AC-020, FR-004, FR-006] WHILE a query matches entries in only one group of the "Candidates" tab or of team hours, the other group shall keep its heading with count 0 and, unless collapsed, a no-match line, which reads "No matches among eligible staff" in the "Eligible" group and "No matches in this group" in a team hours group.
- SPEC-04-AC-274 [event-driven, must, verify: browser-mock; refines FR-004, FR-007] WHEN the user clears the search, the view shall restore the full list with focus in the search field.
- SPEC-04-AC-275 [ubiquitous, must, verify: unit; refines BR-001, FR-007] The client shall filter loaded data only, sending no request for a query and writing it to neither the URL nor browser storage.
- SPEC-04-AC-276 [event-driven, must, verify: unit; refines FR-004, FR-006] WHEN the selected shift, department or week changes, or the panel switches between shift details and team hours, the client shall clear the query (a switch between the two tabs keeps it).
- SPEC-04-AC-277 [unwanted behavior, must, verify: unit; refines FR-004, BR-009] IF a query hides the selected candidate, THEN the client shall clear the candidate selection and announce it.
- SPEC-04-AC-278 [ubiquitous, must, verify: browser-mock; refines FR-004, FR-007] The application shall offer no name search in shift coverage outside the panel and drawer lists, the phone overview included.

#### Calendar cell and over-limit marks

- SPEC-04-AC-279 [ubiquitous, must, verify: browser-mock; refines AC-002, FR-003] Each shift element of the Week view and Day list shall show, at every full-version width, one fill bar of assigned out of required that is supplementary to the numbers and hidden from assistive technology.
- SPEC-04-AC-280 [ubiquitous, must, verify: browser-mock; refines FR-003, BR-003; needs CC-1] (Revision 8) A Week view shift element shall show assigned names as follows: none at short height; otherwise every assigned name from 1280 CSS px and at most 2 at 600–1279.
- SPEC-04-AC-281 [ubiquitous, must, verify: unit; refines FR-003] A name in a calendar shift element shall be the first character of the first space-separated part of the display name, ". " and the remaining parts, a one-part name unchanged (employees may read the same).
- SPEC-04-AC-282 [state-driven, must, verify: unit; refines FR-003, BR-003] (Revision 8) WHILE the name limit of AC-280 is 2 and `assignedHeadcount` is above 2, the element shall show "+k", k being `assignedHeadcount` minus 2, and otherwise no "+k".
- SPEC-04-AC-366 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] (Revision 8) WHILE the viewport is 1280 CSS px or wider and not of short height, assigned names that do not fit a Week view shift element shall scroll vertically inside its name list, with interval, headcount, fill bar, status and end date staying in view and no grid row growing because of names; the element's accessible text shall keep the first 3 names, every over-limit name and the number of the others, the full list being in the "Assigned" tab (AC-255); Page Up and Page Down shall scroll the list of the focused element.
- SPEC-04-AC-283 [ubiquitous, must, verify: unit; refines FR-003, BR-007; needs CC-1, CC-2] The visible names of a shift element shall be taken with over-limit employees first, each of the two groups in assigned-list order.
- SPEC-04-AC-284 [ubiquitous, must, verify: unit; refines BR-007, BR-010, FR-006; needs CC-1, CC-2] For calendar elements, the summary, team hours and the phone overview, the client shall treat an employee as over limit only by the selected week's workload entry (planned minutes strictly above its limit).
- SPEC-04-AC-285 [state-driven, must, verify: browser-mock; refines BR-007, FR-007] WHILE a shift element shows the name of an over-limit employee, that name shall carry a warning icon and a distinct text color, with "over limit" in its accessible text.
- SPEC-04-AC-286 [state-driven, must, verify: browser-mock; refines BR-007, FR-006] WHILE N is above 0 and over-limit employees of a shift are not among its visible names, the element shall show next to "+k" a warning icon with their number, with "over limit" in its accessible text.
- SPEC-04-AC-287 [state-driven, must, verify: browser-mock; refines BR-007, FR-006] WHILE N is 0 and a shift has over-limit employees, its element shall show next to "a / r" a warning icon with their number, with "over limit" in its accessible text.
- SPEC-04-AC-288 [ubiquitous, must, verify: unit; refines AC-002, BR-003] Over-limit marks shall not change a shift's headcounts, `staffingGap`, status text, border or coverage figures.
- SPEC-04-AC-289 [state-driven, must, verify: browser-mock; refines AC-019, BR-010] WHILE a Week view shift ends on a later Berlin day than it starts, its element shall show "Ends d MMM" under the status.
- SPEC-04-AC-290 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE a shift is selected, its element in the Week grid or Day list shall show the selection on its own border (AC-375; revision 12: no ring over the border) and expose the selected state programmatically, without a "Selected" text line.
- SPEC-04-AC-291 [state-driven, must, verify: browser-mock; refines BR-007, FR-006] WHILE an Assigned or team hours entry has a negative balance now, it shall carry a warning icon next to the name in addition to the text of AC-264.
- SPEC-04-AC-292 [unwanted behavior, must, verify: browser-mock; refines AC-020, BR-011] IF the workload data of the selected week is pending or failed without data, THEN the view shall show no over-limit mark on calendar or phone shifts and shall state that this information is not loaded (full version: the tile of AC-131; phone: a line with retry).
- SPEC-04-AC-293 [unwanted behavior, must, verify: unit; refines AC-020, BR-011] IF after one refetch the workload response lacks an assigned employee of a week shift, THEN the client shall treat over-limit information as not loaded (AC-292).
- SPEC-04-AC-294 [state-driven, must, verify: browser-mock; refines BR-007, FR-006] WHILE a shift of the phone overview has an over-limit employee, its card header shall carry a warning icon with "over limit" in its accessible text.
- SPEC-04-AC-295 [state-driven, must, verify: browser-mock; refines BR-007, FR-006; needs CC-1, CC-2] WHILE a phone shift is expanded, over-limit employees shall come first in its name list, each with a warning icon and the text "over limit", each of the two groups in assigned-list order.
- SPEC-04-AC-296 [state-driven, must, verify: unit; refines FR-007, BR-001] WHILE in the phone overview, the client shall send no candidates or employee-directory request (the workload request is sent for over-limit marks).
- SPEC-04-AC-297 [state-driven, must, verify: browser-mock; refines FR-006, BR-007] WHILE the staff-above-the-limit count is above 0, its tile or compact figure shall carry a warning icon.
- SPEC-04-AC-298 [event-driven, must, verify: api-live; refines BR-007, BR-010; needs CC-2] WHEN workload and candidates are read over a test fixture whose configured weekly limit is below an assigned employee's confirmed planned minutes (limit lowered after the assignments), the API shall return those minutes uncapped together with the lower limit.
- SPEC-04-AC-299 [event-driven, must, verify: browser-mock; refines BR-007, AC-022; needs CC-6] WHEN the mock serves the over-limit example set, in which at least one shift has one over-limit employee and one has more than 3, the views shall show the marks of AC-264, -285–287, -291, -294, -295 and -297 at 1280x800, 1024x768, 1280x560 and 390x844.

#### Week without shifts, Day view, wrapping and panel order

- SPEC-04-AC-300 [unwanted behavior, must, verify: browser-mock; refines AC-020, FR-003] IF a successfully loaded week has no week shifts, THEN the phone overview shall show a warning with an icon saying that shifts for this week are not planned yet and coverage is unknown.
- SPEC-04-AC-301 [state-driven, must, verify: browser-mock; refines AC-020, BR-011] WHILE the no-shifts state is shown, the view shall show no coverage ratio, gap or free-slot number, "covered" text or check mark for the week.
- SPEC-04-AC-302 [state-driven, must, verify: browser-mock; refines AC-020, FR-006] WHILE the no-shifts state is shown in the full version, each week-summary figure shall show a no-value placeholder with the text "not planned".
- SPEC-04-AC-303 [state-driven, must, verify: browser-mock; refines FR-006, AC-002] WHILE the phone overview shows a week with week shifts, it shall show a free-slots block reading "N free slots", N being the total `staffingGap` of those shifts, without the words "this week".
- SPEC-04-AC-362 [state-driven, must, verify: browser-mock; refines AC-002, AC-019] WHILE the phone free-slots block is shown, the "Berlin time" statement (AC-341, -347) shall stand beside the free-slot count inside the block.
- SPEC-04-AC-304 [state-driven, must, verify: browser-mock; refines AC-002, AC-020, FR-003] WHILE the Day view is shown, in a week without week shifts included, the day picker shall offer seven buttons, Monday–Sunday, each with weekday, date and one marker per shift type for all covered, any gap or no shift (a dash), the three differing in shape and not only color.
- SPEC-04-AC-305 [state-driven, must, verify: browser-mock; refines FR-003, AC-020] WHILE the Day view is shown, it shall list under the full date, in type order, one single-control row per shift of that day with type, interval, assigned and required headcount, status in text and icon and any end date (AC-53).
- SPEC-04-AC-306 [ubiquitous, must, verify: browser-mock; refines FR-003, BR-003; needs CC-1] A Day list shift row shall show, at short height too, up to 2 assigned names and "+k" for the rest, with the name form, order and over-limit marks of AC-281, -283, -285 and -286.
- SPEC-04-AC-307 [ubiquitous, must, verify: browser-mock; refines FR-003, FR-007] Employee names in panel, drawer, Day and phone lists (revision 12: except the names in team hours rows and in the Assigned and Candidates entries, AC-377), department names, reason texts and hours lines shall wrap without ellipsis or clipping.
- SPEC-04-AC-308 [unwanted behavior, must, verify: browser-mock; refines FR-003, FR-007] IF a shortened name (AC-281) does not fit one line of a Week view shift element, THEN the element shall truncate it with an ellipsis while keeping the full display name in its accessible text.
- SPEC-04-AC-309 [state-driven, must, verify: browser-mock; refines FR-003, FR-004] WHILE a shift is selected in the full version, the details shall be ordered: title and interval; required role and qualification; status of AC-252; tabs; search; the selected tab's content, statements before entries.
- SPEC-04-AC-310 [state-driven, must, verify: browser-mock; refines AC-020, FR-007] WHILE candidates are loading or failed without data, the "Candidates" tab shall show that state in its content area with the shift header and tabs retained.
- SPEC-04-AC-323 [state-driven, must, verify: browser-mock; refines AC-020, FR-003] WHILE the Day view shows a week without week shifts, it shall show no open-gaps list.
- SPEC-04-AC-324 [state-driven, should, verify: browser-mock; refines AC-002, FR-003] WHILE the Day view shows a week with week shifts of which none has `staffingGap` above 0, it shall show no open-gaps list.

#### Examples, seed and large volume

- SPEC-04-AC-311 [ubiquitous, must, verify: contract; refines AC-004–AC-009, BR-010; needs CC-4] The ICU examples shall keep the eight original employees (IDs and display names) and the pre-confirmation night shift `5e000000-0000-4000-8000-000000000001` with required headcount 3, David Wagner and Greta Neumann assigned, Anna Becker eligible at 1440 → 1920 minutes and the approved outcomes of Ben (qualification), Clara (absence), David (overlap), Eva (rest) and Felix (workload, 2160 → 2640).
- SPEC-04-AC-312 [ubiquitous, should, verify: contract; refines FR-003, AC-022, OPT-FR-01; needs CC-4] The ICU examples shall describe a synthetic department of 96 employees in which every other shift of week 2026-11-30 requires 24–36 staff.
- SPEC-04-AC-313 [event-driven, must, verify: browser-mock; refines AC-002, AC-019, AC-022; needs CC-4, CC-7] WHEN the mock shows ICU week 2026-11-30, the shown totals shall follow from one pre-confirmation state: 10 shifts, assigned and gap sums over those shifts, and workload minutes equal to the whole elapsed minutes of their assignments.
- SPEC-04-AC-314 [event-driven, must, verify: browser-mock; refines AC-019, AC-022, BR-010; needs CC-4, CC-7] WHEN the mock shows ICU week 2026-12-07, the view shall show the no-shifts state with no planned minutes for any employee, the Sunday 6 December night shift counting only in week 2026-11-30.
- SPEC-04-AC-315 [ubiquitous, must, verify: api-live; refines FR-003, AC-004, OPT-FR-01; needs the seed dependency] The migrated demo seed shall contain 3 departments and 108 employees, 96 of them in the ICU department of AC-311 and AC-312.
- SPEC-04-AC-316 [state-driven, must, verify: browser-mock; refines FR-004, FR-006] WHILE a generated department of 200 employees with 21 week shifts of up to 40 places is shown, the Assigned, Candidates and team hours lists shall make every entry reachable by scrolling, without pagination.
- SPEC-04-AC-317 [ubiquitous, must, verify: api-live; refines FR-006, FR-007] The SQL statement count of each read of this spec shall be the same for generated departments of 20 and of 200 employees.
- SPEC-04-AC-318 [event-driven, should, verify: browser-mock; refines FR-004, FR-006] WHEN the user types a search character on the dataset of AC-316, the filtered list shall be rendered within 200 ms (non-blocking target).
- SPEC-04-AC-319 [event-driven, should, verify: browser-mock; refines FR-003, FR-004] WHEN the candidate response of the dataset of AC-316 arrives, the selected tab shall be rendered and respond to input within 500 ms (non-blocking target).
- SPEC-04-AC-320 [event-driven, should, verify: browser-mock; refines FR-003, FR-006] WHEN the shift and workload responses of the dataset of AC-316 arrive, the calendar and summary shall be rendered within 1 s (non-blocking target).
- SPEC-04-AC-321 [ubiquitous, should, verify: api-live; refines FR-003, FR-007] Each read of this spec on the dataset of AC-316 shall answer within 1 s at the 95th percentile of 20 sequential warm requests on the local compose stack (non-blocking target).

#### German strings (layout robustness)

"Side panel" is the persistent panel at 1280x800 and the drawer at 1024x768; 360x800 is the phone overview. The strings are those of the German string set above.

- SPEC-04-AC-359 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the German string set replaces the English main labels at 1280x800, 1024x768 and 360x800, the coverage views shall clip no text (truncations permitted by AC-308 and by SPEC-03-AC-15 and -72 excepted).
- SPEC-04-AC-360 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] WHILE the German string set is applied at those sizes, neither the document nor the calendar region, side panel or phone list shall overflow horizontally.
- SPEC-04-AC-361 [state-driven, must, verify: browser-mock; refines FR-003, AC-019] WHILE the German string set is applied at 1280x800 and 1024x768 with a shift ending on a later day selected, the side panel shall show the shift interval on one line.

### Revision 12 (owner review of PR #14, 2026-12-06)

The owner asked that the page not blank out and jump when the department or week changes, that the selection follow the cell's own border, that the sort note of team hours stand at the right edge, and that the week controls stand at the right below 1024 CSS px too. Decided with the owner in chat on 2026-12-06: the skeleton shows only before the first display; below 1024 the week controls stand at the right on one row where they fit ("Today" instead of "Current week").

- SPEC-04-AC-370 [state-driven, must, verify: unit; refines FR-003, FR-007] (Revision 12) WHILE the department or week changes after a week has been shown to the same user, the summary, calendar and panel shall keep showing the last week whose shifts and workload were both read, with no loading placeholder, until both reads of the new selection have answered; the context row, week label and URL change at once. The data of another user is never kept (AC-112).
- SPEC-04-AC-371 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] (Revision 12) WHILE the previous week is kept (AC-370), the calendar shall be covered by a semi-transparent layer with an animated spinner (a static one under reduced motion) announced as "Loading the new week", the summary and panel shall be dimmed, the layer and the dimming appearing only when the read takes longer than 0.25 s and staying at least 0.4 s once shown (so that quick answers do not flash), all of them (the phone overview included) inert (no click, focus or key action reaches them) and marked busy for assistive technology, the loading shall be announced from a status text outside the inert regions, focus that was inside a region that turns inert shall move to the week controls, and no shift of the kept week shall be selectable. Data of the new selection and of the kept week are never shown together: when one of the two reads fails, the kept week ends at once (AC-372).
- SPEC-04-AC-372 [unwanted behavior, must, verify: unit; refines FR-003, BR-011] (Revision 12) IF a read of the new selection fails or answers 404, THEN the kept week shall be replaced at once by the failure state of AC-103 or the not-available state of AC-44.
- SPEC-04-AC-373 [ubiquitous, must, verify: unit; refines FR-004, BR-011] (Revision 12) A URL-named shift shall be resolved only against the shifts of its own selected week, never against a kept week (AC-119, AC-120).
- SPEC-04-AC-374 [ubiquitous, must, verify: browser-mock; refines FR-006, FR-007] (Revision 12) In team hours, the order statement of a group ("most loaded first") shall stand at the right edge of the group's heading row.
- SPEC-04-AC-375 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] (Revision 12) WHILE a shift is selected, its calendar element shall show the selection by changing the colour and thickness of its own border, keeping the border style (a dashed gap element stays dashed), and shall draw no ring over it.
- SPEC-04-AC-376 [state-driven, must, verify: browser-mock; refines FR-003, FR-007] (Revision 12) WHILE the full version is shown at 600–1023 CSS px, the week controls shall stand at the right edge of the context row, with the label "Today" instead of "Current week" and the label at its natural width; they shall share the row of the department selector where both fit and otherwise stand right-aligned on the next row. From 1024 CSS px they stand at the right edge of the context row as before.
- SPEC-04-AC-377 [ubiquitous, must, verify: browser-mock; refines FR-004, FR-006, FR-007] (Revision 12) In team hours rows and in the Assigned and Candidates entries (panel and drawer), a name that does not fit its line shall be truncated with an ellipsis on one line (in team hours keeping the hours and balance on the same line); the full name shall stay in the text of the row for assistive technology and shall appear at once in a tooltip when the pointer is over the truncated name (no tooltip for a name that fits).
- SPEC-04-AC-378 [ubiquitous, must, verify: browser-mock; refines FR-004, FR-006, FR-007] (Revision 12) In the Assigned and Candidates entries, the balance statement ("n h left now", "n h left after this shift", "n h over limit after this shift") shall stand at the right edge of the hours line, after the planned hours; where the two do not fit on one line, the balance wraps to its own line, right-aligned.
- SPEC-04-AC-379 [event-driven, must, verify: unit; refines FR-003, FR-007] (Revision 12) WHEN the selected department or week changes while a read of the previous selection is in flight, the client shall cancel that request at the network; the reads of a week that was left before it was shown (its shifts and workload together) shall not be kept in the cache, while a week that was shown stays cached.

## Edge cases

| Case | Behavior | AC |
| --- | --- | --- |
| Shift Sun 6 Dec 22:00 to Mon 7 Dec 06:00 | Week of 30 Nov: listed Sunday, whole in coverage, 480 min per holder. Week of 7 Dec: not listed, 0 min | 9, 16, 50, 314, 325, 326 |
| Assignment starting the previous Sunday night, target early in the new week | Counts for rest and overlap, not for the new week's limit | 29–31, 35 |
| Week without shifts | Full: "No shift" cells and rows, "not planned" figures, no notice; team hours all in "No hours this week", "This week (0)" with its sentence. Phone: message with previous-week action | 109, 156, 182, 228, 300–302, 304, 323, 327, 328, 349 |
| Team hours: everyone or nobody has hours | Empty group keeps its heading with (0) and its sentence | 328, 335, 349, 350 |
| Team hours: closed group, then search, week or department change, panel reopening, reload, sign-out | Groups with matches expanded while searching; toggles hold for that search; earlier state restored and kept; discarded on reload or session end | 334, 351–354, 363 |
| Team hours search: only one group has matches; neither has | Other group: heading (0) and "No matches in this group" unless collapsed. Neither: the list-level message, query kept | 272, 273, 328, 364 |
| Department with no employees (team hours) | Both groups (0), each with its sentence (accepted by the owner) | 349, 350 |
| Shift with nobody assigned | "Nobody is assigned yet" with one "View candidates" action | 253, 365 |
| Autumn and spring clock-change week; shift crossing the change | Both offsets in the statement; each time with its own offset | 347, 357 |
| Week spanning two years (28 Dec 2026 – 3 Jan 2027) | Both years in both versions; full label may be wider than 240 px | 145, 339, 344 |
| Assigned employee over the weekly limit (limit lowered, imported data, future individual limits) | Marked, ordered first among names; coverage unchanged | 257, 264, 283–288, 291, 295, 297–299 |
| Over-limit data not loaded, or workload and shifts name different employees | Never shown as "nobody over limit" | 292, 293 |
| Candidate data lacks an assigned employee, is loading or failed | Data-changed, loading or error state; names kept | 258, 259, 310 |
| Shift with 0 assigned | "0 / r", empty bar, no names, no "+k" | 279, 282 |
| Two employees with the same initial and surname | Cells read the same (accepted); panel shows full names | 281, 307 |
| Search hides the selected candidate; no match; matches in one group only | Selection cleared; list-level message; both group headings | 272, 273, 277, 364 |
| Empty-looking list while its data is loading | Loading state; neither family of empty messages | 102 |
| Query of white space only, or differing in case or diacritics | No query; matches regardless | 270, 271 |
| Qualification record not covering the whole selected shift | Code not shown; reasons still come from `reasonCodes` | 69, 208, 255 |
| DST weeks (169 h, 167 h), DST night (9 h, 7 h) | Elapsed time counted in the start week; offsets on the change day and in details | 16, 31, 51, 52, 146, 202, 341, 347, 357 |
| Over-assigned data | Gap 0, no selection | 10, 72 |
| Full shift with a rule-passing candidate | `eligible` may be true and counts on the tab; not selectable, no radios (no capacity reason code) | 72, 250, 252, 322 |
| Employee already on the shift | `OVERLAP`; named in assigned list | 15, 64 |
| Mixed required role or qualification within a week | Taken per shift; no week-wide label assumed | 63 |
| Department with no employees | Empty candidate and team lists, not errors | 76, 82 |
| Concurrent change between reads | Version or employee-set inconsistency: one refetch, then data-changed state; reads are advisory | 20, 77–80, 85 |
| Scope revoked or role changed during a session | Next read 404 or session revalidation resets data | 44, 74, 112 |
| 403 on a read; CSRF | No read of this spec documents 403; reads are GETs without CSRF. A 403 `ACCESS_DENIED` follows SPEC-02-AC-25 | 111 |
| Unknown outcome, replay, ID reuse, stale write | No write in this spec (SPEC-05) | - |
| Solver timeout or overload | Not in scope | - |
| Long names, several reason codes, unknown role or qualification code | Full value readable; unknown code shown as received | NFR-2 |
| Link whose `shift` starts in another week than `week` (one running into it included), or belongs to another permitted department | Not-available; no candidates request | 119, 120 |
| Link with `shift` but missing or malformed `week` or without `department` | Defaults apply (39, 40, 43); the shift is then resolved against them | 119, 123 |
| Selected shift disappears on a later refetch (it was shown before) | Selection cleared, not not-available | 80 |
| Session expires on a `/coverage` URL; same or different user signs in | Return to the URL; scope decided by the server for the signed-in user | 110, 124, 125 |
| Mock build reload | Passes through sign-in (mock restore is anonymous), then returns | 42, 124 |
| Employee exactly at the limit; non-demo limit; no employees | Not counted; counted against the received limit; count 0 without a limit value | 129, 130 |

## Non-functional requirements

- NFR-1 [verify: browser-mock] Zero axe violations at WCAG 2.2 AA tags for loading, data, empty, error, read-only, no-eligible, drawer and team-hours states at 1920x1080, 1440x900, 1280x800, 1280x560, 1024x768, 890x626, 768x1024, 600x960, 640x400, and for phone states at 390x844 and 360x800.
- NFR-2 [verify: browser-mock] No document-level horizontal scroll at those sizes and at 1280 CSS px with 200% zoom; a Week view wider than its region scrolls inside the calendar only. In the full version no information or action is unreachable at any listed size.
- NFR-3 [verify: browser-mock] Pointer targets are at least 24x24 CSS px or meet SC 2.5.8 spacing.
- NFR-4 [verify: browser-mock] Department, week, day, shift, tab, search, candidate, team hours group, panel and retry controls work by keyboard with visible focus; selected and expanded states are exposed programmatically; focus is not hidden under the sticky header (SPEC-03-AC-55).
- NFR-5 [verify: browser-mock] Loading completion, errors, result counts and cleared selection are announced without moving focus.
- NFR-6 [verify: manual; rendered contrast needs human review] Text 4.5:1, non-text indicators 3:1.
- NFR-7 [verify: api-live] The SQL statement count of each read does not grow with the number of employees, shifts or assignments.
- NFR-8 [verify: unit] Coverage queries perform 0 automatic retries; retry is user-initiated.
- NFR-9 [verify: api-live, browser-mock] Large volume: criteria AC-316–AC-321 on generated synthetic data (200 employees in one department, 21 shifts in the week, up to 40 places each, generated by test code and not committed as contract examples). Pagination, virtual scrolling or server-side search is introduced only if a threshold fails on a recorded run; the run records machine, browser and dataset. No approved row gives a performance threshold: `Grep -i "performance|latency|response time|p95|\bms\b|seconds"` in `docs/product` matched only the "no unverified claims about performance" line of both feature specifications.

**Reflow limit (accepted by the owner).** The phone overview is checked from 360 px; 320 px reflow is not claimed, so WCAG 2.2 SC 1.4.10 is not claimed for these views. Browser zoom shrinks the CSS viewport: at 400% zoom a 1280 px window is 320 CSS px (unchecked range) and a 1920 px window is 480 CSS px (phone overview). Any zoom that takes the window below 600 CSS px removes candidates, hours and (later) assignment.

## Module interactions and contracts

```mermaid
sequenceDiagram
  participant W as Web (/coverage)
  participant A as API
  W->>A: GET /departments
  par selected department and week
    W->>A: GET /departments/{id}/shifts?weekStart
    W->>A: GET /departments/{id}/workload?weekStart (all widths)
  end
  W->>A: GET /shifts/{shiftId}/candidates (shift selected, full version)
  A-->>W: shiftVersion, candidates, limits, minimum rest (advisory)
  W->>A: GET /departments/{id}/employees (team hours shown)
  Note over W: Assigned tab = shift's assigned list joined to candidates by employee ID
  Note over W: team hours groups and search filter loaded data, no request
  Note over W: selected candidate -> SPEC-05
```

**Data per surface.** All joins are by employee ID. "Shifts" is `listDepartmentShifts` with CC-1; "workload" is `getDepartmentWorkload` with CC-2.

| Surface | Data | Further contract need |
| --- | --- | --- |
| Week cell, Day row, phone card and expanded names | Shifts (assigned IDs and display names); workload (planned minutes, limit) for over-limit marks | CC-1, CC-2; no given or family name field (AC-281) |
| Week summary and over-limit tile | Shifts, workload | CC-2 |
| Assigned tab | Names and membership from shifts; role, qualifications, per-week current minutes and limit from `getShiftCandidates` (it returns every department employee, holders included: AC-13, AC-15) | none beyond CC-1, CC-2 |
| Candidates tab | `getShiftCandidates` | CC-2, CC-3 |
| Team hours | Workload; names from `listDepartmentEmployees` | CC-2 |
| Search | The data of the list searched | none |
| Phone over-limit marks | Shifts and workload; hours and limit are received but never displayed (AC-295, -296) | CC-1, CC-2 |

Access resolves caller scope before any lookup. Scheduling owns eligibility, workload and the policy values; Workforce facts cross as IDs or API types.

### Required contract changes (via `api-contract-governance`; not edited here)

| ID | Change (additive; governance decides class and version step) | AC |
| --- | --- | --- |
| CC-1 | `ShiftSummary`: assigned employees (ID, display name), one per confirmed assignment, ordered by display name then ID | 11, 12, 64, 98, 117, 255, 257, 280, 283, 295, 306 |
| CC-2 | `WeeklyWorkload` and `EmployeeWorkload`: weekly planned limit in minutes. Per-employee limits later would be a change request; no new storage now | 17, 84, 129, 130, 256, 257, 263, 283, 284, 295, 298 |
| CC-3 | `CandidateResponse` only: minimum rest in minutes, once; no other read carries it | 18, 68 |
| CC-4 | Examples grown to the mockup scale (AC-311, -312): `EmployeesIcu`, `ShiftsIcuWeek`, `WorkloadIcuWeek` and every candidate example list all 96 employees; named pre-assignment shifts and workload for ICU week 2026-11-30; empty shifts and zero-minute workload for week 2026-12-07; new fields in all affected examples. Dependent examples must be regenerated with them: `contracts/test/support/checks.ts` ties the optimization baseline to `ShiftsIcuWeek` and requires every candidate example to list every `EmployeesIcu` entry. The mock has candidate examples only for some shifts; elsewhere AC-116 and AC-258 apply (more examples are optional) | 34, 311–314 |
| CC-6 | Over-limit example set (separate state: limit lowered or assignments above it): shifts, workload and candidates, satisfying AC-299; never part of the demo seed (SPEC-01-AC-92) | 299 |
| CC-5 | Behaviour and description (CR-003): `listDepartmentShifts` returns the shifts starting in the week, replacing "interval intersects" in its description | 9, 50 |
| CC-7 | CR-003 attribution: `Candidate.workloadByWeek` holds exactly one entry, for the shift's start week (description; whether to bound the array is for governance). Examples: `ShiftsIcuWeek` summary, `WorkloadIcuWeek` and every candidate example of that state count shift `...007` as 480 minutes in week 2026-11-30; `CandidatesWeekBoundary` drops the 2026-12-07 entry; `workloadChanges` of the optimization results drop week 2026-12-07 and add its minutes to 2026-11-30. `contracts/test/support/checks.ts` clips shift minutes to the week and must count whole shifts of the week | 9, 14, 16, 256, 263, 313, 314 |

Existing codes without display names (role, qualification): the client maps known codes and shows unknown ones as received.

### Dependency: seed completion and growth (not part of this spec's edits)

The live seed (`V004__synthetic_demo_week.sql`) differs from the examples: 7 ICU shifts against 10; shift `...002` is absent from the examples; shift `...003` has another interval and type; only 2 assignments; no absence row; availability ends 2026-12-07T00:00Z, inside the Sunday night shift. A later SPEC-01 revision (owner decision) will allow one forward seed migration completing the fixture by relaxing SPEC-01-AC-283. The migration may update or remove ICU demo-week shifts, also to show large staff volumes; the business-rules fixture outcomes must stay (revision 5). SPEC-04-AC-118 waits for it; SPEC-04-AC-117 and -34 do not.

The same SPEC-01 revision carries CR-003 (Dependencies of revision 5). Optimization then targets only shifts starting in the selected week. Its stored affected window must still reach each proposed shift's end plus the minimum rest: today it is built from intersected weeks, and narrowing it to start weeks alone would lose rest and overlap facts after a shift that ends in the following week.

The seed grows (CR-002, approved 2026-12-03). Product scope v0.2.2: "synthetic seed target 108 employees (96 of them in the ICU department), 3 departments, 7 days". CR-002 keeps the original eight among the 96, leaves the other departments unchanged and sets 24–36 staff for ICU shifts other than the fixture night shift. The seed work is a later, separate task that first needs a SPEC-01 revision: SPEC-01-AC-91 and the seed content text (20 employees), SPEC-01 NFR-2 (an apply locks at most 20 employees on the seed) and SPEC-01-AC-283. SPEC-04-AC-118 and -315 stay unverifiable until it lands. Optimization solve time and result quality at this size are unmeasured; solve time must be measured before the optimization slice is accepted. A grown seed must still satisfy SPEC-01-AC-92 (no seed assignment breaks a hard rule, so no over-limit data), SPEC-01-AC-453 and -454 (UUIDs), and keep the business-rules fixture: night shift `...001` at headcount 3 with 2 assignments, the six candidate outcomes, Anna at 24 planned hours (the current seed gives her none).

## Mockup traceability

Frames are design input, not requirements. The final set is the 45 `coverage-*.png` captures frozen 2026-12-04, kept as private canvas assets and listed in `docs/design-frames.md` (`coverage-next-week-carried` removed, `coverage-1280-team-collapsed` added); earlier captures are superseded and not cited. Revisions 5 and 6 did not re-read the whole set (revision 6 read the six captures named under Inputs, revision 7 the ten named there): the criteria mapping below rests mainly on revision 3 readings and the owner's decisions; none was measured in a browser.

Not design intent in any frame: the header (SPEC-03 owns it); names, hours, totals and eligibility on mockup data (252/276, 2,004 h, 32 eligible and the like are illustrative, not fixtures); design annotations and board titles. Review, confirmation and any write are SPEC-05.

| Frames (`coverage-` prefix omitted) | Criteria | Notes |
| --- | --- | --- |
| 1920-assigned, 1280-assigned, 1024-assigned | 248–250, 252–257, 269, 279–282, 289, 290, 309, 341, 355, 356; 87, 187, 188 | - |
| 1920-candidates, 1280-candidates, 1024-candidates, 768-drawer | 65, 71, 207, 208, 210, 213, 250, 260–263, 266; 189 | FD-1, FD-2 |
| 1920-team, 1280-team, 1024-team, 1280-team-collapsed | 81–84, 137, 139, 196, 217, 267, 269, 328–336, 348, 351 | FD-2 |
| 1280-short | 150, 173, 280 (no names), 289 | - |
| 1024-closed | 88, 139, 148, 150, 158, 197, 280 (2 names) | "Tap a shift to open its details": optional copy |
| 600-day, 640-short, 768-day | 90–93, 128, 147, 177, 179, 180, 182, 183, 304–306 | FD-8 |
| 768-week | 90, 160, 161, 184–186, 280 | - |
| edge-content | 55, 168, 279, 282, 307, 308 | - |
| full-shift | 72, 250, 252, 255–257, 322 | - |
| no-gaps | 56, 57, 152, 163 | FD-5 |
| state-not-planned | 109, 156, 182, 301, 302, 304, 323, 327, 349 | - |
| week-boundary | 53, 202, 263, 289, 309 | - |
| over-limit, over-assigned, over-candidates, over-1024, over-1024-drawer, over-many | 129, 257, 264, 266, 283–286, 288, 291, 297, 299 | FD-3 |
| over-short | 280, 287, 299 | FD-3, FD-4 |
| over-phone | 294, 295, 299 | - |
| phone, phone-states | 95–101, 105, 132, 133, 228, 242–246, 289 (as 53), 300, 301, 303, 341–345, 362; header: SPEC-03-AC-68–74 | - |
| search-assigned, search-candidates, search-tablet, search-team, search-team-one-group, search-none | 269–273, 276, 268, 328, 334, 348, 364 | FD-10 |
| state-error | 103–105, 154, 229, 231 | - |
| state-loading | 102, 224, 226 | - |
| state-no-eligible | 76, 251, 261, 268 | - |
| state-not-available | 44, 45, 119, 231–233 | - |
| state-readonly | 74, 75, 211, 236, 248 | - |
| state-partial | 106, 237, 238, 251, 258, 310 | FD-6, FD-7 |
| state-other | 37, 46 ("No department available"), 102, 103, 110, 116, 124, 131 | The sign-in board is explanatory: no UI is taken from it |

### Frame defects and contradictions

Where a frame conflicts with a criterion, the criterion governs. The numbering restarts with this list. The list was recorded against the revision 3 captures and not re-checked against the final ones.

| FD | Frames | Defect | Resolution |
| --- | --- | --- | --- |
| 1 | candidate frames | Night shift drawn 24/36 against the approved fixture (3 required, 2 assigned); Eva Fischer drawn eligible for it, although the fixture excludes her for rest | The approved fixture governs, unchanged by CR-002: AC-34, -117, -311 |
| 2 | all panel and drawer headings | No department name in shift details or team hours | The name stays (owner decision): AC-63, -201, -217 |
| 3 | over-limit frames | Tile and "Over 40 h" figure above 0 carry no mark | AC-297 |
| 4 | over-short | "Team hours" button in the strip at 1280 beside the persistent panel (1280-short has none) | AC-87, -137, -139: no button from 1280 |
| 5 | no-gaps | "0 open" without the check icon | AC-152 |
| 6 | state-partial | The "Candidates" tab shows a count while candidates load, failed or changed | AC-251 |
| 7 | state-partial | Retained team hours entries show no balance | AC-106, -267 |
| 8 | 600-day, 768-day | "Open gaps this week" rows of night shifts show no end date | AC-53 |
| 9 | calendar frames | Visible names do not follow assigned-list order (for example "E. Fischer" before "E. Albrecht") | AC-11, -283 |
| 10 | search-assigned | The list-level message advises "Nobody assigned to this shift has that name" instead of checking the spelling or clearing | AC-272 (found in revision 7) |

The row caption "Ends next day" is optional and does not replace AC-289. Not drawn, specified by criteria: covered shift "Candidates" tab (AC-322), read-only "Assigned" tab, identical to the staffing manager's with "View candidates" (AC-75, -248, -253), Day view without shifts or gaps (AC-323, -324), Day rows at short height or with over-limit names (AC-306).

## Inputs and provenance

- Revision 8 of 2026-12-05: the owner's instruction in the main session, verbatim: "Давай в десктопі показуватимемо у комірці всіх назначених, а не писатимемо +23, тобто просто зробимо вертикальний скрол якщо не влізатимуть працівники". Desktop is read as 1280 CSS px or wider and not short, the layout with the persistent panel. Written by the main session, not `spec-creator`. Frames show 3 names and "+k" from 1280 and are superseded on that point.
- Revision 7 and approval of 2026-12-04: the owner's approval given in the main session, verbatim: "згоден, затверджую SPEC-04, SPEC-02 R2, SPEC-03 R2", with the revision 7 clarifications; AC-010 read verbatim in `docs/product/v0.2.3/feature-specification-v0.2.3.md`; `docs/design-frames.md` (45 coverage frames); session copies of `coverage-search-team-one-group`, `-search-none`, `-search-assigned`, `-search-candidates`, `-search-tablet`, `-search-team`, `-state-no-eligible`, `-state-other`, `-state-not-planned` and `-phone-states` (hashes not verified).
- Revision 6 of 2026-12-04: owner decisions on the adjusted design; `docs/product/v0.2.3/business-rules-v0.2.3.md` "Planned workload limit" row (now start-week wording) and its README; CR-004 entry; `docs/design-frames.md`; session copies of `coverage-phone`, `coverage-phone-states`, `coverage-1280-assigned`, `coverage-1280-team`, `coverage-1280-team-collapsed` and `coverage-search-team` (hashes not verified).
- Revision 5 of 2026-12-04: owner decisions on the final design; CR-002 and CR-003 entries; `docs/product/v0.2.3/` business rules and feature specification (BR-007, BR-010, AC-019, AC-009 and the policy table read verbatim); `docs/design-frames.md`; SPEC-01 week-membership, planned-minutes and affected-window text and AC-9, -10, -45, -98–101; `contracts/openapi.yaml` (`listDepartmentShifts`, `Candidate.workloadByWeek`, `ShiftsIcuWeek`, `CandidatesWeekBoundary`, optimization `workloadChanges`); `contracts/test/support/checks.ts`; `Grep -i "workloadByWeek|affected week|intersects?\b.{0,40}week|week.{0,40}intersect"` in `contracts/openapi.yaml`; `Grep "CandidatesWeekBoundary|CandidatesDstNight|weekStart: \"?2026-12-07|(?i)prorat|split"` in `contracts` (openapi, tests, mock).
- Feature specification v0.2.1 sections 2–5; product scope v0.2 FR rows and out-of-scope list; business rules v0.2 and fixture; API design v0.2 section 2.
- Revision 4: owner decisions of 2026-12-03 after revision 3; CR-002 entry; product scope v0.2.2 (optimization scope seed target) and its README; SPEC-01-AC-91, -94, -283 and NFR-2; `contracts/openapi.yaml` schema `EmployeeQualification`; `Grep -i "performance|latency|response time|p95|\bms\b|seconds"` in `docs/product` repeated with the same result; `Grep "20 employees|20 synthetic|96 employees|108 employees|CR-002"` over the repository.
- `contracts/openapi.yaml` operations, schemas and examples named above.
- SPEC-01 (searched by ID; open question OQ-1), SPEC-02-AC-24/25, SPEC-03, ADR-0006, sign-in evidence F11, `auth-session.ts`, `auth-boundary-interceptor.ts`, `app.routes.ts`, `V004__synthetic_demo_week.sql`.
- Owner decisions of 2026-12-03; mockup text and interaction notes (inventory M1–M12).
- Searches: `Grep "employee_absence"` in `services/core-api/src/main/resources/db/seed`: no match; `Grep -i "candidates|workload|listDepartment|/departments"` in `services/core-api/src/main/java`: no match; `Grep "QUALIFICATION_EXPIRED"` in `specs/2026-11-28-data-model.md`: 0.
- Revision 3 of 2026-12-03: owner decisions 1–11; the 44 frames listed in `docs/design-frames.md`; business rules v0.2, feature specification v0.2.1 sections 3–7, product scope v0.2, `docs/kickoff.md`, SPEC-01 seed section and AC-91, -92, -283, -453, -454; `contracts/openapi.yaml` schemas `EmployeeSummary`, `ShiftSummary`, `Candidate`, `CandidateResponse`, `WorkloadResponse`, examples `EmployeesIcu`, `ShiftsIcuWeek`; `Grep "ShiftsIcuWeek|CandidatesIcuNight|WorkloadIcuWeek|EmployeesIcu|employees\.length|toHaveLength\("` in `contracts/test` (matches in `contract.test.ts` and `support/checks.ts`); the performance search recorded under NFR-9.
- Presentation pass of 2026-12-03 (superseded frames): canvas interaction notes (design data, partly historical); `contracts/openapi.yaml` schemas `ReasonCode`, `Candidate`, `CandidateResponse`, `EmployeeSummary`, `DepartmentSummary`, `ShiftType`; SPEC-03-AC-26, -29, -53; CR-001 entry. `Grep -i "order of .{0,20}reason|reason.{0,40}(ordered|order)|enum order"` in `specs`: no match, so reason codes are shown in response order.
- For the second pass of 2026-12-03: feature specification v0.2.1 section 4; `app.routes.ts`, `sign-in.ts`, `auth-session.ts`; `Grep "NavigationEnd|focus\(|urlAfterRedirects"` in `apps/web/src/app/shell/shell.ts` (heading focus on every `NavigationEnd`, OQ-9).

## Untrusted inputs

URL parameters; the search query (quoted back as text, AC-272); the return target; all response bodies (validated, rendered as text, never HTML), including display and department names and `traceId`; mockup text. The server ignores any client claim of role or scope.

### Security notes (deep link and return)

- `department`, `week` and `shift` grant nothing. The server checks scope on every read and conceals out-of-scope resources (SPEC-04-AC-3); client checks (44, 119, 120) are display only. The shift check also prevents showing a shift of another permitted department under the selected one.
- The not-available state is the same for unknown and non-permitted values (44, 119).
- The URL carries no employee ID, name, search query, candidate selection, credential or session identifier (SPEC-02-AC-20; AC-275). Department and shift IDs do remain in browser history and in shared links.
- The return target is limited to internal application routes (SPEC-02-AC-44), so it cannot redirect off site. Cached principal-scoped data is cleared (SPEC-02-AC-22, -24; SPEC-04-AC-112, -125).
- Evidence: scope after return and out-of-scope links need api-live (AC-3) and browser-live (124, 125); open-redirect rejection is unit (SPEC-02-AC-44); mock evidence proves no authorization.

## Open questions

Resolved on 2026-12-03 (numbers retired, not reused):

- OQ-1: viewport advisory removed on every route (SPEC-02 and SPEC-03 revisions R1).
- OQ-2: Day default at 600–1023, Week only from 1024 (AC-90, -128).
- OQ-3: minimum rest on `CandidateResponse` only (CC-3).
- OQ-4: URL deep link and return after sign-in (AC-42, -119–125).
- OQ-5: over-limit tile kept (AC-129–131).
- OQ-8: section 4 minimums apply to the full version; no change request.
- OQ-9: selection changes replace the history entry (AC-122; SPEC-03-AC-53 in R1).
- OQ-10: closing the drawer removes `shift`, resize opens it (AC-134, -136).
- OQ-11: end date everywhere (AC-53, -289, -305).
- OQ-12: frames at 600 and 640 exist (AC-147).
- OQ-13: short height is below 700 CSS px (Definitions).
- OQ-14: strips show "in n of m" (AC-57).
- OQ-15: states drawn (AC-252, -264, -267, -297).
- OQ-16: no preselected candidate (AC-260).
- OQ-17: no total without shifts (AC-301, -303).
- OQ-18: one free-slots row (AC-253).
- OQ-19: codes covering the whole selected shift, display only (AC-208, -255).
- OQ-20: no duration in the cell (AC-146, -202).
- OQ-21: reason-code table wording accepted.
- OQ-22: phone uses the workload request and displays no hours (AC-284, -296).
- OQ-23: CR-002 approved; seed grows to 108 employees, 96 in ICU (AC-312, -315; Dependency).
- OQ-24: closed by CR-002: fixture unchanged, mockup numbers illustrative (AC-311).
- OQ-26: search ignores case and diacritics, trims, survives tab switch, clears a hidden selection (Definitions; AC-270, -276, -277).
- OQ-27: department name stays in panel headings (AC-63, -201, -217).
- OQ-28: lapsed by CR-003 (2026-12-04): a shift has no second week.
- OQ-29: calendar names are initial + surname so the surname fits; duplicate readings accepted (AC-281, -308).
- OQ-30: undrawn states closed as recommended (AC-75, -306, -322–324).
- OQ-6 (resolved 2026-12-04): CR-003, a shift belongs to its start week everywhere (AC-9, -50; CC-5).
- OQ-7 (resolved 2026-12-04): optimization targets only shifts starting in the selected week (SPEC-01 revision); the seed migration may update or remove ICU demo-week shifts.
- OQ-31 (resolved 2026-12-04): the Day view keeps the picker with dash markers and three "No shift" rows, without gap list or notice (AC-182, -304, -323, -327).
- OQ-25 (resolved 2026-12-04): the owner confirms AC-318–321 as non-blocking "should" targets, measured once on a recorded machine, without pagination unless one fails (NFR-9).
- OQ-32 (resolved 2026-12-04): both offsets in order of occurrence (AC-347).
- OQ-33 (resolved 2026-12-04): groups open by default, empty groups kept with a sentence, user-closed state kept until reload or sign-out, matches shown during search (AC-328, -331, -334, -349–354).
- OQ-34 (resolved 2026-12-04): 560 CSS px is a verification bound, not a breakpoint (AC-173).
- OQ-35 (resolved 2026-12-04): accessible name "Today, current week" (AC-342).

- OQ-36 (resolved 2026-12-04): a group without a match keeps its heading with (0) and "No matches in this group"; groups can be toggled during a search, those with matches shown expanded, toggles holding for that search only (AC-273, -334, -354, -363).
- OQ-37 (resolved 2026-12-04): a department without employees shows both empty-group sentences (AC-349, -350).
- OQ-38 (resolved 2026-12-04): the phone header title stays on one line with an ellipsis, the full title in the accessible name (SPEC-03-AC-72–74); no two-line title.

No question is open.

## Traceability

| Approved ID | SPEC-04-AC (evidence mode in each line) |
| --- | --- |
| AC-001 (selection) | 1, 38, 117 |
| AC-002 | 10, 54, 56, 57, 92, 97, 117, 151, 152, 162, 163, 179, 183, 184, 240, 246, 252, 279, 288, 303, 304, 313, 324, 362 |
| AC-003 (domain) | 21 |
| AC-004 | 13–15, 22, 34, 65, 71, 72, 117, 118, 207, 208, 239, 250, 260–263, 311, 315, 322 |
| AC-005 | 23–26, 32, 34, 70, 221, 268, 311 |
| AC-006 | 27, 28, 32, 34, 268, 311 |
| AC-007 | 29, 34, 35, 311 |
| AC-008 | 30, 34, 35, 311 |
| AC-009 | 14, 31, 34, 212, 263, 311 |
| AC-010 | 76 (privacy: 3, 13) |
| AC-018 (reads) | 2–5, 8, 44, 74, 75, 110, 111, 119, 125, 211, 232, 233, 236 |
| AC-019 | 9, 14, 16, 50–53, 91, 109, 145, 146, 202, 219, 289, 313, 314, 325, 326, 341, 344, 347, 355–358, 361, 362 |
| AC-020 | 6, 46, 49, 55, 77, 78, 80, 85, 102–107, 109, 116, 121, 131, 154, 156, 168, 182, 224, 228, 229, 231, 237, 238, 251, 258, 259, 272, 273, 292, 293, 300–302, 304, 305, 310, 323, 327, 349, 350, 364, 365 |
| AC-022 | 7, 41, 113, 116, 299, 312–314 |
| FR-002, FR-003, FR-004 | 11, 36–42, 47, 48, 63–65, 79, 86–95, 97–99, 120, 122–124, 126, 128, 132–134, 136–140, 143, 155, 156, 158, 160, 161, 165, 173, 177, 180, 185, 186, 188, 189, 201, 207, 208, 210, 213, 221, 224, 241, 242, 244, 247–250, 253–255, 261–264, 266, 269–271, 273, 274, 276–283, 290, 300, 304–306, 308, 309, 312, 315, 316, 318–324, 327, 337–340, 342–344, 346, 355, 356, 358–361, 365 |
| OPT-FR-01 (synthetic seed target) | 312, 315 |
| FR-006, BR-010 | 16, 56–58, 81–84, 129, 145, 149–152, 187, 196, 202, 213, 217, 219, 256, 257, 263–267, 269–271, 273, 276, 284, 286, 287, 289, 291, 294, 295, 297, 298, 302, 303, 311, 314, 316–318, 320, 325, 326, 328–336, 341, 347–357, 363 |
| FR-007, BR-001, BR-008, BR-009, BR-011 | 8, 12, 19, 20, 43, 45, 46, 69, 94, 101, 112, 119–121, 124–127, 131, 147, 148, 150, 173, 175, 176, 190–195, 197, 210–212, 226, 229–233, 236, 239–247, 251, 252, 258–260, 263, 268, 272, 274, 275, 277, 278, 285, 290, 292, 293, 296, 301, 307, 308, 310, 317, 321, 330, 332–334, 337–340, 342, 345, 346, 352, 353, 359, 360, 364 |
| BR-002–BR-007 | 17, 18, 21–35, 68, 69, 129, 130, 171, 248, 252, 253, 255–257, 264, 280, 282–288, 291, 294, 295, 297–299, 306, 322 |

Evidence note: the approved U / L level of AC-005–AC-009 is met by SPEC-04-AC-23–31 plus api-live SPEC-04-AC-34 and -35. Mock evidence proves presentation only.

### Revision 13 (owner decision, 2026-12-10)

A shift that the selected week does not hold no longer replaces the whole page with the not-available state: the week stays, `shift` leaves the URL and a warning says so (AC-119, AC-80). The not-available state of AC-44 stays for a department that is not permitted and for a read that answers 404. Built with SPEC-05 (PR #17).
