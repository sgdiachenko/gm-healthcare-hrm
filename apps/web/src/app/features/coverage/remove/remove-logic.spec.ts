import type { AssignmentAnswer, CandidateResponse, RemovalAnswer, ShiftSummary, WorkloadResponse } from '../../../shared/api/coverage-api';
import { ICU, NIGHT, icuShifts, icuWorkload, nightCandidates } from '../../../shared/api/examples.testing';
import { READ_TIMEOUT_MS, CONFIRM_TIMEOUT_MS } from '../../../shared/api/coverage-api';
import type { Refreshed } from '../confirm/confirm-model';
import { RECONCILE_DELAYS_MS } from '../confirm/confirm-outcome';
import { BUSY_SLOW_NOTICE_MS } from '../ui/busy-layer';
import { NOTIFICATION_AUTOCLOSE_MS, NOTIFICATION_WARNING_AUTOCLOSE_MS } from '../ui/notification-card';
import { coverageOf } from '../week-view';
import { shiftsAfterRemoval, workloadAfterRemoval } from './committed-removal';
import { COPY, REASON_OPTIONS } from './remove-copy';
import {
  ChoiceEvent, REASON_VALUES, RemoveIntent, afterRemovalConflict, bodyOf, canConfirm, choiceAfter, choiceLoss, commandOf, factsOf, minutesAfterRemoval, previewOf,
  reasonRequired, removalFrom, startsAfter, tableOf,
} from './remove-model';
import { reconciliationOutcome, removalOutcome } from './remove-outcome';
import { RemoveState, windowView } from './remove-states';

const DAVID = 'a1000000-0000-4000-8000-000000000004';
const DAVID_ASSIGNMENT = 'e6000000-0000-4000-8000-000000000001';
const GRETA = 'a1000000-0000-4000-8000-000000000007';
const START = Date.parse('2026-11-30T21:00:00Z');
const BEFORE = START - 3_600_000;
const frame = { departmentId: ICU, departmentName: 'Intensive Care Unit', weekStart: '2026-11-30', shifts: icuShifts, candidates: nightCandidates };
const intent = removalFrom(frame, NIGHT, DAVID, BEFORE)!;
const night = intent.shift;
const withShift = (change: Partial<ShiftSummary>) => icuShifts.map((shift) => (shift.id === NIGHT ? { ...shift, ...change } : shift));
const rows = (of: RemoveIntent, previous?: RemoveIntent) => tableOf(of, previous).map((group) => [group.heading, ...group.rows.map((r) => `${r.label}: ${r.before} → ${r.after}${r.updated ? ' [Updated]' : ''}`)]);

describe('the removal intent (SPEC-06-AC-57, -117, -160)', () => {
  it('takes the assignment ID from the chosen entry and the version of the candidate response (AC-160)', () => {
    expect(intent).toMatchObject({ shiftVersion: '3', entry: { id: DAVID, assignmentId: DAVID_ASSIGNMENT, displayName: 'David Wagner' }, departmentName: 'Intensive Care Unit', weekStart: '2026-11-30' });
    expect(intent.shift.id).toBe(NIGHT);
    expect(intent.candidate.employee.id).toBe(DAVID);
  });

  it.each<[string, () => RemoveIntent | undefined]>([
    ['the person is not assigned to the shift', () => removalFrom(frame, NIGHT, 'a1000000-0000-4000-8000-000000000001', BEFORE)],
    ['the shift is unknown', () => removalFrom(frame, '5e000000-0000-4000-8000-0000000000ee', DAVID, BEFORE)],
    ['the candidates are of another shift', () => removalFrom({ ...frame, candidates: { ...nightCandidates, shiftId: '5e000000-0000-4000-8000-000000000002' } }, NIGHT, DAVID, BEFORE)],
    ['the candidate version differs from the listed one', () => removalFrom({ ...frame, shifts: withShift({ version: '4' }) }, NIGHT, DAVID, BEFORE)],
    ['the candidate entry of the person is missing', () => removalFrom({ ...frame, candidates: { ...nightCandidates, candidates: nightCandidates.candidates.filter((c) => c.employee.id !== DAVID) } }, NIGHT, DAVID, BEFORE)],
    ['the shift has started by the client clock (AC-117)', () => removalFrom(frame, NIGHT, DAVID, START)],
  ])('offers nothing when %s', (_name, build) => {
    expect(build()).toBeUndefined();
  });

  it('offers a shift up to its last millisecond before the start only (AC-117)', () => {
    expect(startsAfter(night, START - 1)).toBe(true);
    expect(startsAfter(night, START)).toBe(false);
    expect(startsAfter(night, START + 1)).toBe(false);
  });
});

describe('the frozen command (SPEC-06-AC-57, -66, -88)', () => {
  const command = commandOf(intent, 'UNAVAILABLE');

  it('freezes department, week, shift, assignment, employee, version and category', () => {
    expect(command).toEqual({
      departmentId: ICU, weekStart: '2026-11-30', shiftId: NIGHT, assignmentId: DAVID_ASSIGNMENT, employeeId: DAVID, expectedShiftVersion: '3', reasonCategory: 'UNAVAILABLE',
    });
    expect(Object.isFrozen(command)).toBe(true);
  });

  it('has no identity of its own: the same intent and reason always give the same command', () => {
    expect(commandOf(intent, 'UNAVAILABLE')).toEqual(command);
    expect(commandOf(intent, 'UNAVAILABLE').assignmentId).toBe(intent.entry.assignmentId);
  });

  it('sends the version and the category, and omits a missing category', () => {
    expect(bodyOf(command)).toEqual({ expectedShiftVersion: '3', reasonCategory: 'UNAVAILABLE' });
    expect(bodyOf(commandOf(intent, undefined))).toEqual({ expectedShiftVersion: '3' });
    expect('reasonCategory' in bodyOf(commandOf(intent, undefined))).toBe(false);
  });

  it('has one required-reason constant and a value list of three categories (D7, AC-119)', () => {
    expect(reasonRequired).toBe(true);
    expect(REASON_VALUES).toEqual(['UNAVAILABLE', 'MISTAKEN_ASSIGNMENT', 'OTHER']);
    expect(canConfirm(undefined)).toBe(false);
    expect(canConfirm('OTHER')).toBe(true);
    expect(REASON_OPTIONS.map((option: { value: string; label: string }) => [option.value, option.label])).toEqual([
      ['UNAVAILABLE', 'Unavailable'], ['MISTAKEN_ASSIGNMENT', 'Mistaken assignment'], ['OTHER', 'Other'],
    ]);
  });
});

describe('figures of the card and the table (SPEC-06-AC-58, -129, -133, -141, -142)', () => {
  it('shows this shift as assigned / required before and after on the card', () => {
    expect(previewOf(intent)).toEqual({ before: '2 / 3', after: '1 / 3' });
  });

  it('takes the elapsed minutes of the shift from the planned hours, never below 0 (AC-58)', () => {
    expect(minutesAfterRemoval(960, night)).toBe(480);
    expect(minutesAfterRemoval(480, night)).toBe(0);
    expect(minutesAfterRemoval(300, night)).toBe(0);
  });

  it('builds the three groups of the table with the department figures that change', () => {
    const totals = coverageOf(icuShifts);
    expect(rows(intent)).toEqual([
      ['This shift', 'Assigned / required: 2 / 3 → 1 / 3', 'Staffing gap: 1 → 2'],
      ['David Wagner, week 49', 'Planned hours: 16 h → 8 h of 40 h', 'Balance: 24 h left → 32 h left'],
      ['Intensive Care Unit, week 49', `Coverage: ${totals.assigned} / ${totals.required} → ${totals.assigned - 1} / ${totals.required}`, `Open slots: ${totals.openPlaces} → ${totals.openPlaces + 1}`],
    ]);
  });

  it('adds "Shifts with gaps" only where this shift goes from no gap to a gap (AC-142)', () => {
    const early = icuShifts.find((shift) => shift.staffingGap === 0)!;
    const holder = early.assignedEmployees[0]!;
    const base = nightCandidates.candidates.find((c) => c.employee.id === DAVID)!;
    const candidates: CandidateResponse = {
      ...nightCandidates, shiftId: early.id, shiftVersion: early.version,
      candidates: [{ ...base, employee: { ...base.employee, id: holder.id, displayName: holder.displayName } }],
    };
    const full = removalFrom({ ...frame, candidates }, early.id, holder.id, Date.parse(early.startsAt) - 1)!;
    const totals = coverageOf(icuShifts);
    expect(rows(full)[2]!.slice(1)).toContain(`Shifts with gaps: ${totals.shiftsWithGap} of ${totals.shifts} → ${totals.shiftsWithGap + 1} of ${totals.shifts}`);
    expect(rows(intent)[2]!.some((row) => row.startsWith('Shifts with gaps'))).toBe(false);
  });

  it('counts a Sunday 22:00 shift in the week where it starts and shows "0 h left" in the normal style (AC-133)', () => {
    const sunday: ShiftSummary = { ...night, startsAt: '2026-12-06T21:00:00Z', endsAt: '2026-12-07T05:00:00Z' };
    const base = nightCandidates.candidates.find((c) => c.employee.id === DAVID)!;
    const candidates: CandidateResponse = { ...nightCandidates, candidates: [{ ...base, workloadByWeek: [{ weekStart: '2026-11-30', currentPlannedMinutes: 2880, projectedPlannedMinutes: 2880, weeklyPlannedLimitMinutes: 2400 }] }] };
    const built = removalFrom({ ...frame, shifts: [sunday], candidates }, NIGHT, DAVID, BEFORE)!;
    expect(rows(built)[1]).toEqual(['David Wagner, week 49', 'Planned hours: 48 h → 40 h of 40 h', 'Balance: −8 h over limit → 0 h left']);
  });

  it('shows the facts of the window in the order Shift, When, Employee (AC-141)', () => {
    expect(factsOf(intent)).toEqual([
      { label: 'Shift', value: 'Night shift · Nurse, ICU' },
      { label: 'When', value: 'Mon 30 Nov 2026, 22:00 – Tue 1 Dec, 06:00 CET · 8 h' },
      { label: 'Employee', value: 'David Wagner · Nurse · ICU' },
    ]);
  });

  it('marks changed rows "Updated" after a conflict and no other (AC-75, AC-147)', () => {
    const next = removalFrom({ ...frame, shifts: withShift({ version: '4', assignedHeadcount: 1, staffingGap: 2, assignedEmployees: night.assignedEmployees.slice(0, 1) }), candidates: { ...nightCandidates, shiftVersion: '4' } }, NIGHT, DAVID, BEFORE)!;
    const tagged = rows(next, intent).flat().filter((row) => row.includes('[Updated]')).map((row) => row.split(':')[0]);
    expect(tagged).toEqual(['Assigned / required', 'Staffing gap', 'Coverage', 'Open slots']);
  });
});

describe('the choice is cleared only by the rule of SPEC-06-AC-157', () => {
  const clears: ChoiceEvent[] = [{ kind: 'committed' }, { kind: 'clear-choice' }, { kind: 'not-available' }, { kind: 'refetched', assignedIds: [GRETA] }];
  const keeps: [string, ChoiceEvent][] = [
    ['the refetch still holds the entry', { kind: 'refetched', assignedIds: [DAVID, GRETA] }],
    ...['review', 'sending', 'checking', 'updating', 'changed', 'shift-started', 'no-access', 'failure', 'not-found', 'unverified', 'stale-figures', 'already-removed']
      .map((state): [string, ChoiceEvent] => [`the window is in ${state}`, { kind: 'window', state }]),
    ...(['cancel', 'back', 'close', 'control', 'escape'] as const).map((by): [string, ChoiceEvent] => [`the window closes by ${by}`, { kind: 'window-closed', by }]),
  ];

  it.each(clears.map((event) => [event.kind, event] as const))('clears on %s', (_name, event) => {
    expect(choiceAfter(DAVID, event)).toBeNull();
  });

  it('moves to the entry that is chosen, and clears nothing that was never chosen', () => {
    expect(choiceAfter(DAVID, { kind: 'choose', employeeId: GRETA })).toBe(GRETA);
    expect(choiceAfter(null, { kind: 'choose', employeeId: DAVID })).toBe(DAVID);
    expect(choiceAfter(null, { kind: 'committed' })).toBeNull();
  });

  it.each(keeps)('keeps the choice while %s', (_name, event) => {
    expect(choiceAfter(DAVID, event)).toBe(DAVID);
  });
});

describe('a choice that is lost without the user (SPEC-06-AC-114)', () => {
  const base = { chosen: DAVID, shift: night, query: '', now: BEFORE, phone: false };

  it('names the cause, and none while the entry stands', () => {
    expect(choiceLoss(base)).toBeUndefined();
    expect(choiceLoss({ ...base, shift: { ...night, assignedEmployees: night.assignedEmployees.filter((e) => e.id !== DAVID) } })).toBe('dropped');
    expect(choiceLoss({ ...base, query: 'greta' })).toBe('hidden');
    expect(choiceLoss({ ...base, query: 'wag' })).toBeUndefined();
    expect(choiceLoss({ ...base, now: START })).toBe('started');
    expect(choiceLoss({ ...base, phone: true })).toBe('narrow');
  });

  it('knows nothing of a missing shift (the selection change clears it elsewhere)', () => {
    expect(choiceLoss({ ...base, shift: undefined })).toBeUndefined();
  });
});

describe('the outcome of the POST (SPEC-06-AC-83, -68)', () => {
  const command = commandOf(intent, 'UNAVAILABLE');
  const receipt = { assignmentId: DAVID_ASSIGNMENT, shiftId: NIGHT, employeeId: DAVID, removedAt: '2026-11-29T10:00:00Z' };
  const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';
  const kindOf = (answer: RemovalAnswer) => removalOutcome(answer, command).kind;

  it.each<[string, RemovalAnswer, string]>([
    ['201 with the command’s IDs', { status: 201, receipt }, 'committed'],
    ['200 replay with the command’s IDs', { status: 200, receipt }, 'committed'],
    ['no response or time out', { status: 0 }, 'unknown'],
    ['500', { status: 500 }, 'unknown'],
    ['502 from a proxy', { status: 502 }, 'unknown'],
    ['503', { status: 503 }, 'unknown'],
    ['504 from a proxy', { status: 504 }, 'unknown'],
    ['an invalid 2xx body', { status: 201 }, 'unknown'],
    ['another assignment ID', { status: 201, receipt: { ...receipt, assignmentId: 'e6000000-0000-4000-8000-0000000000ff' } }, 'unknown'],
    ['another shift', { status: 201, receipt: { ...receipt, shiftId: '5e000000-0000-4000-8000-000000000002' } }, 'unknown'],
    ['another employee', { status: 200, receipt: { ...receipt, employeeId: GRETA } }, 'unknown'],
    ['400', { status: 400, code: 'VALIDATION_FAILED' }, 'failure'],
    ['401', { status: 401, code: 'AUTHENTICATION_REQUIRED' }, 'unauthenticated'],
    ['403 role', { status: 403, code: 'ACCESS_DENIED' }, 'no-access'],
    ['403 CSRF', { status: 403, code: 'CSRF_INVALID' }, 'no-access'],
    ['404', { status: 404 }, 'not-available'],
    ['409 version', { status: 409, code: 'SHIFT_VERSION_CONFLICT' }, 'conflict'],
    ['409 started', { status: 409, code: 'SHIFT_STARTED' }, 'started'],
    ['409 reused identity', { status: 409, code: 'ASSIGNMENT_ID_REUSED' }, 'failure'],
    ['409 with a code of the confirmation', { status: 409, code: 'SHIFT_FULL' }, 'failure'],
  ])('%s is %s', (_name, answer, kind) => {
    expect(kindOf(answer)).toBe(kind);
  });

  it('keeps the trace ID of a 500 or 503 for the support reference and of no other unknown outcome (AC-82)', () => {
    expect(removalOutcome({ status: 500, traceId: TRACE }, command)).toEqual({ kind: 'unknown', traceId: TRACE });
    expect(removalOutcome({ status: 503, traceId: TRACE }, command)).toEqual({ kind: 'unknown', traceId: TRACE });
    expect(removalOutcome({ status: 504, traceId: TRACE }, command)).toEqual({ kind: 'unknown', traceId: undefined });
    expect(removalOutcome({ status: 0 }, command)).toEqual({ kind: 'unknown', traceId: undefined });
    expect(removalOutcome({ status: 201 }, command)).toEqual({ kind: 'unknown', traceId: undefined });
  });

  it('says whether a 403 needs a new CSRF token, and whether a 400 names the reason (AC-123, AC-124)', () => {
    expect(removalOutcome({ status: 403, code: 'CSRF_INVALID' }, command)).toEqual({ kind: 'no-access', csrf: true });
    expect(removalOutcome({ status: 403, code: 'ACCESS_DENIED' }, command)).toEqual({ kind: 'no-access', csrf: false });
    expect(removalOutcome({ status: 400, traceId: TRACE, namesReasonCategory: true }, command)).toEqual({ kind: 'failure', traceId: TRACE, namesReason: true });
    expect(removalOutcome({ status: 409, code: 'ASSIGNMENT_ID_REUSED' }, command)).toEqual({ kind: 'failure', traceId: undefined, namesReason: false });
  });

  it('reads the reconciliation: removedAt proves the removal, a read without it or a 404 is not a failure (AC-85, AC-86, AC-87)', () => {
    const read = (answer: AssignmentAnswer) => reconciliationOutcome(answer, command);
    const confirmed = { assignmentId: DAVID_ASSIGNMENT, shiftId: NIGHT, employeeId: DAVID, confirmedAt: '2026-11-29T09:00:00Z' };
    expect(read({ status: 200, receipt: { ...confirmed, removedAt: '2026-11-29T10:00:00Z' } })).toBe('committed');
    expect(read({ status: 200, receipt: confirmed })).toBe('not-found');
    expect(read({ status: 404 })).toBe('not-found');
    expect(read({ status: 401 })).toBe('unauthenticated');
    for (const answer of [{ status: 0 }, { status: 500 }, { status: 503 }, { status: 200 }, { status: 200, receipt: { ...confirmed, shiftId: 'x', removedAt: '2026-11-29T10:00:00Z' } }]) expect(read(answer)).toBe('failed');
    expect(RECONCILE_DELAYS_MS).toEqual([0, 1_000, 3_000]);
  });
});

describe('an unexpected 4xx with a hostile body (review F12)', () => {
  const command = commandOf(intent, 'UNAVAILABLE');
  const HOSTILE = '<img src=x onerror=alert(1)> DROP TABLE assignment e6000000-0000-4000-8000-000000000001';

  it.each([400, 405, 406, 415, 422])('classifies %i as a plain failure and shows only the fixed failure copy', (status) => {
    const outcome = removalOutcome({ status, code: HOSTILE, traceId: 'not-a-trace-id' }, command);
    expect(outcome.kind).toBe('failure');
    const view = windowView({ kind: 'failure', intent, traceId: outcome.kind === 'failure' ? outcome.traceId : undefined });
    const shown = JSON.stringify(view);
    expect(shown).not.toContain('onerror');
    expect(shown).not.toContain('DROP TABLE');
    expect(shown).not.toContain(DAVID_ASSIGNMENT);
    expect(shown).not.toContain(String(status));
    expect(view.message?.text).toBe(COPY.failure.withoutReference);
    expect(view.message?.traceId, 'a trace ID without the contract form is not shown').toBeUndefined();
  });
});

describe('what the window shows after a conflict (SPEC-06-AC-74–-79)', () => {
  const ok = (shifts: ShiftSummary[], candidates?: CandidateResponse): Refreshed => ({ shifts, candidates: candidates ?? { ...nightCandidates, shiftVersion: shifts.find((s) => s.id === NIGHT)?.version ?? '3' }, workloadRead: true, traceId: undefined });
  const changed = withShift({ version: '4', assignedHeadcount: 1, staffingGap: 2, assignedEmployees: night.assignedEmployees.slice(0, 1) });

  it('is changed, with a new frozen intent, while the person is still assigned', () => {
    const result = afterRemovalConflict(intent, ok(changed), BEFORE);
    expect(result.kind).toBe('changed');
    if (result.kind === 'changed') expect([result.intent.shiftVersion, result.intent.shift.assignedHeadcount, result.previous]).toEqual(['4', 1, intent]);
  });

  it('is already removed once the person is not in the list (AC-76)', () => {
    expect(afterRemovalConflict(intent, ok(withShift({ version: '4', assignedEmployees: night.assignedEmployees.filter((e) => e.id !== DAVID) })), BEFORE).kind).toBe('already-removed');
  });

  it('is shift started when the shift has started and the person is still assigned', () => {
    expect(afterRemovalConflict(intent, ok(changed), START).kind).toBe('shift-started');
  });

  it('is unavailable when the shift left the week', () => {
    expect(afterRemovalConflict(intent, ok(icuShifts.filter((s) => s.id !== NIGHT)), BEFORE).kind).toBe('unavailable');
  });

  it.each<[string, Refreshed]>([
    ['the shifts read failed', { shifts: undefined, candidates: nightCandidates, workloadRead: true, traceId: '4bf92f3577b34da6a3ce929d0e0e4736' }],
    ['the candidates read failed', { shifts: changed, candidates: undefined, workloadRead: true, traceId: undefined }],
    ['the workload read failed', { shifts: changed, candidates: { ...nightCandidates, shiftVersion: '4' }, workloadRead: false, traceId: undefined }],
    ['the versions differ', { shifts: changed, candidates: { ...nightCandidates, shiftVersion: '3' }, workloadRead: true, traceId: undefined }],
  ])('is figures not updated when %s (AC-79)', (_name, read) => {
    const result = afterRemovalConflict(intent, read, BEFORE);
    expect(result).toMatchObject({ kind: 'stale-figures', traceId: read.traceId });
  });
});

describe('cache write of a committed removal (SPEC-06-AC-69)', () => {
  it('removes the person and moves the counts and the version', () => {
    const written = shiftsAfterRemoval(icuShifts, intent)!;
    const shift = written.find((s) => s.id === NIGHT)!;
    expect(shift).toMatchObject({ assignedHeadcount: 1, staffingGap: 2, version: '4' });
    expect(shift.assignedEmployees.map((e) => e.id)).toEqual([GRETA]);
    expect(written.filter((s) => s.id !== NIGHT)).toEqual(icuShifts.filter((s) => s.id !== NIGHT));
  });

  it('writes nothing onto another version of the shift', () => {
    expect(shiftsAfterRemoval(withShift({ version: '4' }), intent)).toBeUndefined();
    expect(shiftsAfterRemoval(icuShifts.filter((s) => s.id !== NIGHT), intent)).toBeUndefined();
  });

  it('writes the planned hours after only over the reviewed current hours, never below 0', () => {
    const planned = (workload: WorkloadResponse) => workload.employees.find((e) => e.employeeId === DAVID)!.plannedMinutes;
    expect(planned(workloadAfterRemoval(icuWorkload, intent)!)).toBe(480);
    const other = { ...icuWorkload, employees: icuWorkload.employees.map((e) => (e.employeeId === DAVID ? { ...e, plannedMinutes: 1000 } : e)) };
    expect(workloadAfterRemoval(other, intent)).toBeUndefined();
    expect(workloadAfterRemoval({ ...icuWorkload, weekStart: '2026-12-07' }, intent)).toBeUndefined();
    const short = { ...icuWorkload, employees: icuWorkload.employees.map((e) => (e.employeeId === DAVID ? { ...e, plannedMinutes: 960 } : e)) };
    expect(planned(workloadAfterRemoval(short, { ...intent, shift: { ...night, endsAt: '2026-12-02T05:00:00Z' } })!)).toBe(0);
  });
});

describe('the window states (SPEC-06 window state table, AC-119–-121, -140–-151)', () => {
  const command = commandOf(intent, 'UNAVAILABLE');
  const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';
  const view = (state: Exclude<RemoveState, { kind: 'closed' }>) => windowView(state);
  const labels = (state: Exclude<RemoveState, { kind: 'closed' }>) => view(state).actions.map((a) => a.label);

  it.each<[string, Exclude<RemoveState, { kind: 'closed' }>, string, string[], string, boolean]>([
    ['review', { kind: 'review', intent, reason: undefined }, 'Review removal', ['Cancel', 'Confirm removal'], 'none', true],
    ['sending', { kind: 'sending', intent, command }, 'Review removal', ['Cancel', 'Confirm removal'], 'status', false],
    ['checking', { kind: 'checking', intent, command }, 'Review removal', ['Cancel', 'Confirm removal'], 'status', false],
    ['updating', { kind: 'updating', intent, reason: 'UNAVAILABLE' }, 'Review removal', ['Cancel', 'Confirm removal'], 'status', false],
    ['changed', { kind: 'changed', intent, previous: intent, reason: 'UNAVAILABLE' }, 'Review removal', ['Back', 'Confirm removal'], 'alert', true],
    ['already-removed', { kind: 'already-removed', intent }, 'Removal not completed', ['Close'], 'status', true],
    ['stale-figures', { kind: 'stale-figures', intent, reason: 'UNAVAILABLE', traceId: undefined }, 'Review removal', ['Close', 'Try again'], 'alert', true],
    ['shift-started', { kind: 'shift-started', intent }, 'Removal not completed', ['Close'], 'alert', true],
    ['not-found', { kind: 'not-found', intent, command, traceId: undefined }, 'Review removal', ['Close', 'Try again'], 'alert', true],
    ['unverified', { kind: 'unverified', intent, command, traceId: undefined }, 'Review removal', ['Close', 'Try again'], 'alert', true],
    ['failure', { kind: 'failure', intent, traceId: TRACE }, 'Removal not completed', ['Close'], 'alert', true],
    ['no-access', { kind: 'no-access', intent }, 'Removal not completed', ['Close'], 'alert', true],
  ])('%s: title, actions in visual order, announcement, dismissible', (_name, state, title, actions, announcement, dismissible) => {
    const v = view(state);
    expect([v.title, labels(state), v.announcement, v.dismissible]).toEqual([title, actions, announcement, dismissible]);
    expect(v.facts.map((f) => f.label)).toEqual(['Shift', 'When', 'Employee']);
  });

  it('asks for the reason in the review: hint shown and "Confirm removal" disabled until one is chosen (AC-120)', () => {
    const empty = view({ kind: 'review', intent, reason: undefined });
    expect(empty.selector).toEqual({ required: true, chosen: undefined, hint: true });
    expect(empty.actions.find((a) => a.id === 'confirm')!.enabled).toBe(false);
    const chosen = view({ kind: 'review', intent, reason: 'OTHER' });
    expect(chosen.selector).toEqual({ required: true, chosen: 'OTHER', hint: false });
    expect(chosen.actions.find((a) => a.id === 'confirm')!.enabled).toBe(true);
  });

  it('shows the selector with the chosen reason while sending, checking and after a conflict, and nowhere else (AC-119)', () => {
    for (const state of [{ kind: 'sending', intent, command }, { kind: 'checking', intent, command }, { kind: 'changed', intent, previous: intent, reason: 'UNAVAILABLE' }] as const) {
      expect(view(state).selector).toEqual({ required: true, chosen: 'UNAVAILABLE', hint: false });
    }
    for (const state of [{ kind: 'already-removed', intent }, { kind: 'shift-started', intent }, { kind: 'no-access', intent }, { kind: 'failure', intent, traceId: undefined }, { kind: 'not-found', intent, command, traceId: undefined }] as const) {
      expect(view(state).selector).toBeUndefined();
    }
  });

  it('draws the busy layer for sending and checking with the slow notice, and for updating without it (AC-146)', () => {
    expect(view({ kind: 'sending', intent, command }).busy).toEqual({ text: 'Removing the assignment…', noticesSlowness: true });
    expect(view({ kind: 'checking', intent, command }).busy).toEqual({ text: 'Removing the assignment…', noticesSlowness: true });
    expect(view({ kind: 'updating', intent, reason: 'OTHER' }).busy?.noticesSlowness).toBe(false);
    expect(view({ kind: 'review', intent, reason: undefined }).busy).toBeUndefined();
  });

  it('shows the table where the figures are known and in no definitive state (AC-142, -148–-153)', () => {
    for (const state of [{ kind: 'review', intent, reason: undefined }, { kind: 'sending', intent, command }, { kind: 'changed', intent, previous: intent, reason: 'OTHER' }, { kind: 'not-found', intent, command, traceId: undefined }] as const) {
      expect(view(state).table?.length).toBe(3);
    }
    for (const state of [{ kind: 'stale-figures', intent, reason: 'OTHER', traceId: undefined }, { kind: 'already-removed', intent }, { kind: 'shift-started', intent }, { kind: 'failure', intent, traceId: undefined }, { kind: 'no-access', intent }] as const) {
      expect(view(state).table).toBeUndefined();
    }
  });

  it('tags the changed rows of the conflict state (AC-147)', () => {
    const next = removalFrom({ ...frame, shifts: withShift({ version: '4', assignedHeadcount: 1, staffingGap: 2, assignedEmployees: night.assignedEmployees.slice(0, 1) }), candidates: { ...nightCandidates, shiftVersion: '4' } }, NIGHT, DAVID, BEFORE)!;
    const v = view({ kind: 'changed', intent: next, previous: intent, reason: 'UNAVAILABLE' });
    expect(v.message).toEqual({ tone: 'warning', title: 'The shift changed. Nothing was removed.', text: 'Figures marked Updated are new. If the removal is still right, confirm again.' });
    expect(v.table!.flatMap((g) => g.rows).filter((r) => r.updated).map((r) => r.label)).toEqual(['Assigned / required', 'Staffing gap', 'Coverage', 'Open slots']);
  });

  it('words the messages of every state as drawn (AC-148–-153)', () => {
    expect(view({ kind: 'not-found', intent, command, traceId: TRACE }).message).toEqual({
      tone: 'warning', title: 'The removal was not found yet', traceId: TRACE,
      text: 'The answer did not arrive in time, and the removal has not been found. David Wagner is still shown as assigned. Try again sends the same removal once more.',
    });
    expect(view({ kind: 'unverified', intent, command, traceId: undefined }).message).toMatchObject({
      title: 'The result could not be checked',
      text: 'The answer did not arrive in time, and the check did not finish. David Wagner is still shown as assigned. Try again sends the same removal once more.',
    });
    expect(view({ kind: 'already-removed', intent }).message).toEqual({ tone: 'info', title: 'David Wagner is no longer assigned to this shift', text: 'Nothing was removed by this window. The roster on screen has been updated.' });
    expect(view({ kind: 'shift-started', intent }).message).toEqual({ tone: 'error', title: 'The shift has started. Nothing was removed.', text: 'An assignment cannot be removed once its shift has started.' });
    expect(view({ kind: 'stale-figures', intent, reason: 'OTHER', traceId: TRACE }).message).toEqual({
      tone: 'warning', title: 'Nothing was removed. The figures could not be updated.', text: 'The shift changed and the new figures did not load. Check the connection and try again.', traceId: TRACE,
    });
    expect(view({ kind: 'failure', intent, traceId: TRACE }).message).toEqual({
      tone: 'error', title: 'David Wagner was not removed', traceId: TRACE,
      text: 'Something went wrong. Close the window and try again. If it happens again, contact support and give this reference.',
    });
    expect(view({ kind: 'failure', intent, traceId: undefined }).message).toEqual({
      tone: 'error', title: 'David Wagner was not removed', text: 'Something went wrong. Close the window and try again. If it happens again, contact support.', traceId: undefined,
    });
    expect(view({ kind: 'no-access', intent }).message).toEqual({
      tone: 'error', title: 'David Wagner was not removed', text: 'Your access to this action was restricted while this window was open. Nothing was removed.',
    });
  });

  it('keeps a trace ID that has not the contract’s form out of the message (AC-82)', () => {
    expect(view({ kind: 'failure', intent, traceId: 'NOT-A-TRACE' }).message?.traceId).toBeUndefined();
  });
});

describe('the string table and the named constants (SPEC-06-AC-103, -156, NFR-2)', () => {
  const sample = 'Sample Name';
  const flatten = (value: unknown): string[] => {
    if (typeof value === 'string') return [value];
    if (typeof value === 'function') return [(value as (name: string) => string)(sample)];
    if (Array.isArray(value)) return value.flatMap(flatten);
    return value && typeof value === 'object' ? Object.values(value).flatMap(flatten) : [];
  };
  const strings = [...flatten(COPY), ...REASON_OPTIONS.map((option: { label: string }) => option.label)];

  it('holds every drawn text verbatim', () => {
    const drawn = [
      'Assigned people', 'Nobody is assigned yet', 'If removed, this shift', 'Clear choice', 'Review removal', 'Removal not completed',
      'Shift', 'When', 'Employee', 'Before', 'After', 'This shift', 'Assigned / required', 'Staffing gap', 'Planned hours', 'Balance', 'Coverage', 'Open slots', 'Shifts with gaps', 'Updated',
      'Reason', 'Reason, required', 'Choose a reason', 'Choose a reason to continue.', 'Unavailable', 'Mistaken assignment', 'Other',
      'Cancel', 'Confirm removal', 'Back', 'Close', 'Try again', 'Dismiss', 'Removing the assignment…', 'This is taking longer than usual.',
      'The shift changed. Nothing was removed.', 'Figures marked Updated are new. If the removal is still right, confirm again.',
      'The removal was not found yet', 'The answer did not arrive in time, and the removal has not been found. Sample Name is still shown as assigned. Try again sends the same removal once more.',
      'The result could not be checked', 'The answer did not arrive in time, and the check did not finish. Sample Name is still shown as assigned. Try again sends the same removal once more.',
      'Sample Name is no longer assigned to this shift', 'Nothing was removed by this window. The roster on screen has been updated.',
      'The shift has started. Nothing was removed.', 'An assignment cannot be removed once its shift has started.',
      'Nothing was removed. The figures could not be updated.', 'The shift changed and the new figures did not load. Check the connection and try again.',
      'Sample Name was not removed', 'Something went wrong. Close the window and try again. If it happens again, contact support and give this reference.',
      'Something went wrong. Close the window and try again. If it happens again, contact support.',
      'Your access to this action was restricted while this window was open. Nothing was removed.',
      'Sample Name is removed', 'Shift not available', 'The shift or the assignment is not available.',
    ];
    for (const text of drawn) expect(strings, text).toContain(text);
  });

  it('holds none of the forbidden strings (AC-103, AC-156, AC-62)', () => {
    const forbidden = [/notified/i, /informed/i, /server/i, /database/i, /projection/i, /projected/i, /medical/i, /Do not record medical details\./, /Remove from shift/, /danger/i, /SHIFT_|ACCESS_DENIED|CSRF|ASSIGNMENT_ID|VALIDATION/, /\b[45]\d\d\b/];
    for (const text of strings) for (const pattern of forbidden) expect(text, `${text} ~ ${pattern}`).not.toMatch(pattern);
  });

  it('names the timeouts, attempts and notices of NFR-2', () => {
    expect([CONFIRM_TIMEOUT_MS, READ_TIMEOUT_MS, RECONCILE_DELAYS_MS.length, BUSY_SLOW_NOTICE_MS, NOTIFICATION_AUTOCLOSE_MS, NOTIFICATION_WARNING_AUTOCLOSE_MS])
      .toEqual([15_000, 10_000, 3, 10_000, 8_000, 20_000]);
  });
});
