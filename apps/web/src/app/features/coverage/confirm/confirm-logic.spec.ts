import type { AssignmentAnswer, CandidateResponse, ShiftSummary } from '../../../shared/api/coverage-api';
import { ICU, NIGHT, icuShifts, icuWorkload, nightCandidates } from '../../../shared/api/examples.testing';
import { shiftsAfterAssignment, workloadAfterAssignment } from './committed-write';
import { COPY } from './confirm-copy';
import { Intent, Refreshed, afterConflict, factsOf, intentFrom, notificationLine, previewOf, tableOf } from './confirm-model';
import { RECONCILE_DELAYS_MS, reconciliationOutcome, writeOutcome } from './confirm-outcome';
import { windowView } from './confirm-states';

const ANNA = 'a1000000-0000-4000-8000-000000000001';
const ASSIGNMENT = 'f1000000-0000-4000-8000-000000000001';
const frame = { departmentId: ICU, departmentName: 'Intensive Care Unit', weekStart: '2026-11-30', shifts: icuShifts, candidates: nightCandidates };
const intent = intentFrom(frame, NIGHT, ANNA)!;
const night = intent.shift;
const withShift = (change: Partial<ShiftSummary>) => icuShifts.map((shift) => (shift.id === NIGHT ? { ...shift, ...change } : shift));
const withAnna = (change: object): CandidateResponse => ({ ...nightCandidates, candidates: nightCandidates.candidates.map((c) => (c.employee.id === ANNA ? { ...c, ...change } : c)) });
const rows = (of: Intent, previous?: Intent) => tableOf(of, previous).map((group) => [group.heading, ...group.rows.map((r) => `${r.label}: ${r.before} → ${r.after}${r.updated ? ' [Updated]' : ''}`)]);

describe('what is reviewed (SPEC-05-AC-36, -99, -101, -102)', () => {
  it('states the shift, its time and the employee', () => {
    expect(factsOf(intent).map((fact) => `${fact.label}: ${fact.value}`)).toEqual([
      'Shift: Night shift · Nurse, ICU',
      'When: Mon 30 Nov 2026, 22:00 – Tue 1 Dec, 06:00 CET · 8 h',
      'Employee: Anna Becker · Nurse · ICU',
    ]);
  });

  it('gives each time its own offset across a clock change, on a Sunday night too', () => {
    const shift = { ...night, startsAt: '2026-10-24T20:00:00Z', endsAt: '2026-10-25T05:00:00Z' };
    expect(factsOf({ ...intent, shift })[1]!.value).toBe('Sat 24 Oct 2026, 22:00 CEST – Sun 25 Oct, 06:00 CET · 9 h');
    expect(notificationLine(shift)).toBe('Night shift, Sat 24 Oct, 22:00 CEST–06:00 CET');
    expect(notificationLine(night)).toBe('Night shift, Mon 30 Nov, 22:00–06:00 CET');
  });

  it('shows the three groups with before and after', () => {
    expect(rows(intent)).toEqual([
      ['This shift', 'Assigned / required: 2 / 3 → 3 / 3', 'Staffing gap: 1 → 0'],
      ['Anna Becker, week 49', 'Planned hours: 24 h → 32 h of 40 h', 'Balance: 16 h left → 8 h left'],
      ['Intensive Care Unit, week 49', 'Coverage: 242 / 245 → 243 / 245', 'Open slots: 3 → 2', 'Shifts with gaps: 3 of 10 → 2 of 10'],
    ]);
    // The card adds one figure; the hours and the balance are those its own row shows (SPEC-05-AC-36).
    expect(previewOf(intent)).toEqual({ before: '2 / 3', after: '3 / 3' });
  });

  it('counts a Sunday-night shift in the week it starts', () => {
    const shift = { ...night, startsAt: '2026-12-06T21:00:00Z', endsAt: '2026-12-07T05:00:00Z' };
    expect(tableOf({ ...intent, shift })[1]!.heading).toBe('Anna Becker, week 49');
  });

  it.each([
    [1920, 2400, '0 h left'],
    [2040, 2520, '−2 h over limit'],
  ])('writes a balance after %i planned minutes plainly', (current, projected, shown) => {
    const candidate = { ...intent.candidate, workloadByWeek: [{ weekStart: '2026-11-30', currentPlannedMinutes: current, projectedPlannedMinutes: projected, weeklyPlannedLimitMinutes: 2400 }] };
    expect(tableOf({ ...intent, candidate })[1]!.rows[1]!.after).toBe(shown);
  });

  it('offers no intent without a gap, an eligible candidate or agreeing versions', () => {
    expect(intentFrom({ ...frame, shifts: withShift({ staffingGap: 0 }) }, NIGHT, ANNA)).toBeUndefined();
    expect(intentFrom({ ...frame, candidates: withAnna({ eligible: false }) }, NIGHT, ANNA)).toBeUndefined();
    expect(intentFrom({ ...frame, candidates: { ...nightCandidates, shiftVersion: '4' } }, NIGHT, ANNA)).toBeUndefined();
  });
});

describe('after a conflict (SPEC-05-AC-51, -53, -54, -103, -145)', () => {
  const read = (shifts: ShiftSummary[], candidates: CandidateResponse, extra: Partial<Refreshed> = {}): Refreshed => ({ shifts, candidates, workloadRead: true, traceId: undefined, ...extra });
  const at4 = { ...nightCandidates, shiftVersion: '4' };

  it('marks exactly the rows that changed', () => {
    const result = afterConflict(intent, [], read(withShift({ version: '4', requiredHeadcount: 4, staffingGap: 2 }), at4));
    expect(result.kind).toBe('changed');
    if (result.kind !== 'changed') return;
    expect(result.intent.shiftVersion).toBe('4');
    expect(rows(result.intent, result.previous).flat().filter((row) => row.includes('[Updated]')).map((row) => row.split(':')[0]))
      .toEqual(['Assigned / required', 'Staffing gap', 'Coverage', 'Open slots', 'Shifts with gaps']);
  });

  it('prefers "shift full" over "ineligible"', () => {
    const ineligible = { ...withAnna({ eligible: false, reasonCodes: ['REST_VIOLATION'] }), shiftVersion: '4' };
    expect(afterConflict(intent, [], read(withShift({ version: '4', assignedHeadcount: 3, staffingGap: 0 }), ineligible))).toMatchObject({ kind: 'full', assigned: 3, required: 3 });
    expect(afterConflict(intent, [], read(withShift({ version: '4' }), ineligible))).toMatchObject({ kind: 'ineligible', reasons: ['REST_VIOLATION'] });
  });

  it('says the shift is gone when the week no longer lists it', () => {
    expect(afterConflict(intent, [], { shifts: [], candidates: undefined, workloadRead: true, traceId: undefined }).kind).toBe('gone');
  });

  it.each([
    ['the shifts read fails', { shifts: undefined }],
    ['the candidates read fails', { candidates: undefined }],
    ['the workload read fails', { workloadRead: false }],
    ['the versions disagree', { candidates: nightCandidates }],
  ])('does not offer figures when %s', (_name, change) => {
    expect(afterConflict(intent, [], read(withShift({ version: '4' }), at4, change as Partial<Refreshed>)).kind).toBe('stale-figures');
  });
});

describe('outcome of the write (SPEC-05-AC-44, -56, -58, -62)', () => {
  const command = { assignmentId: '7a000000-0000-4000-8000-000000000001', employeeId: ANNA, expectedShiftVersion: '3' };
  const receipt = { assignmentId: command.assignmentId, shiftId: NIGHT, employeeId: ANNA, confirmedAt: '2026-11-29T10:00:00Z' };
  const of = (answer: AssignmentAnswer) => writeOutcome(answer, NIGHT, command).kind;

  it.each<[string, AssignmentAnswer, string]>([
    ['201 with the command’s IDs', { status: 201, receipt }, 'committed'],
    ['200 replay', { status: 200, receipt }, 'committed'],
    ['no response or time out', { status: 0 }, 'unknown'],
    ['500', { status: 500 }, 'unknown'],
    ['502 from a proxy', { status: 502 }, 'unknown'],
    ['503', { status: 503 }, 'unknown'],
    ['504 from a proxy', { status: 504 }, 'unknown'],
    ['an invalid 2xx body', { status: 201 }, 'unknown'],
    ['another assignment ID', { status: 201, receipt: { ...receipt, assignmentId: 'other' } }, 'unknown'],
    ['another shift', { status: 201, receipt: { ...receipt, shiftId: 'other' } }, 'unknown'],
    ['another employee', { status: 200, receipt: { ...receipt, employeeId: 'other' } }, 'unknown'],
    ['400', { status: 400, code: 'VALIDATION_FAILED' }, 'failure'],
    ['401', { status: 401, code: 'AUTHENTICATION_REQUIRED' }, 'unauthenticated'],
    ['403 role', { status: 403, code: 'ACCESS_DENIED' }, 'no-access'],
    ['403 CSRF', { status: 403, code: 'CSRF_INVALID' }, 'failure'],
    ['404', { status: 404 }, 'unavailable'],
    ['409 version', { status: 409, code: 'SHIFT_VERSION_CONFLICT' }, 'conflict'],
    ['409 full', { status: 409, code: 'SHIFT_FULL' }, 'conflict'],
    ['409 ineligible', { status: 409, code: 'CANDIDATE_INELIGIBLE' }, 'conflict'],
    ['409 reused identity', { status: 409, code: 'ASSIGNMENT_ID_REUSED' }, 'failure'],
  ])('%s is %s', (_name, answer, kind) => {
    expect(of(answer)).toBe(kind);
  });

  it('reads the reconciliation answer and retries 3 times after 0, 1 s and 3 s', () => {
    expect(reconciliationOutcome({ status: 200, receipt }, NIGHT, command)).toBe('committed');
    expect(reconciliationOutcome({ status: 404 }, NIGHT, command)).toBe('not-found');
    expect(reconciliationOutcome({ status: 401 }, NIGHT, command)).toBe('unauthenticated');
    for (const answer of [{ status: 0 }, { status: 500 }, { status: 503 }, { status: 200 }]) expect(reconciliationOutcome(answer, NIGHT, command)).toBe('failed');
    expect(RECONCILE_DELAYS_MS).toEqual([0, 1000, 3000]);
  });
});

describe('cache write of a committed assignment (SPEC-05-AC-152)', () => {
  it('adds the person in the contract order and moves the counts and the version', () => {
    const written = shiftsAfterAssignment(icuShifts, intent, ASSIGNMENT)!;
    expect(written.find((shift) => shift.id === NIGHT)).toMatchObject({ assignedHeadcount: 3, staffingGap: 0, version: '4' });
    expect(written.find((shift) => shift.id === NIGHT)!.assignedEmployees.map((e) => e.displayName)).toEqual(['Anna Becker', 'David Wagner', 'Greta Neumann']);
    // The entry carries the command's own assignment ID (CC-R6).
    expect(written.find((shift) => shift.id === NIGHT)!.assignedEmployees.find((e) => e.id === ANNA)!.assignmentId).toBe(ASSIGNMENT);
    expect(written.filter((shift) => shift.id !== NIGHT)).toEqual(icuShifts.filter((shift) => shift.id !== NIGHT));
  });

  it('writes nothing onto another version, and never a negative gap', () => {
    expect(shiftsAfterAssignment(withShift({ version: '4' }), intent, ASSIGNMENT)).toBeUndefined();
    expect(shiftsAfterAssignment(withShift({ staffingGap: 0 }), intent, ASSIGNMENT)!.find((s) => s.id === NIGHT)!.staffingGap).toBe(0);
  });

  it('writes the projected hours only over the reviewed current hours', () => {
    const planned = (workload: typeof icuWorkload) => workload.employees.find((e) => e.employeeId === ANNA)!.plannedMinutes;
    expect(planned(workloadAfterAssignment(icuWorkload, intent)!)).toBe(1920);
    const moved = { ...icuWorkload, employees: icuWorkload.employees.map((e) => (e.employeeId === ANNA ? { ...e, plannedMinutes: 960 } : e)) };
    expect(workloadAfterAssignment(moved, intent)).toBeUndefined();
  });
});

describe('copy (SPEC-05-AC-67, -142)', () => {
  const strings = (value: unknown): string[] =>
    typeof value === 'string' ? [value]
      : typeof value === 'function' ? [(value as (...args: unknown[]) => string)('Anna Becker', 3)]
        : Object.values(value as object).flatMap(strings);

  it('names no code, status or ID and makes no claim about notification or storage', () => {
    const all = strings(COPY).join('\n');
    expect(all).not.toMatch(/notified|informed|server|database/i);
    expect(all).not.toMatch(/[A-Z]{2,}_[A-Z_]+|\b[1-5]\d\d\b|[0-9a-f]{8}-[0-9a-f]{4}/);
  });

  it('keeps the characters of the frames', () => {
    expect(COPY.busy.saving).toBe('Saving the assignment…');
    expect(COPY.full.now(3, 3)).toBe('3 / 3 · covered');
    expect(COPY.notFound.text('Anna Becker')).toBe('The answer did not arrive in time, and the assignment has not been found. Anna Becker is not shown as assigned. Try again sends the same assignment once more.');
    expect(COPY.panel).toEqual({ line: 'If confirmed, this shift', clear: 'Clear choice', review: 'Review assignment' });
  });
});

describe('window states that no browser run reaches (SPEC-05-AC-106, -114, -118)', () => {
  it('has no text in the review beyond the title, the facts, the table and the actions', () => {
    expect(Object.keys(windowView({ kind: 'review', intent }) ).sort()).toEqual(['actions', 'facts', 'table', 'title']);
    expect(JSON.stringify(COPY)).not.toContain('Nothing is saved until you confirm');
  });

  it('speaks of "these rules" when two or more fail', () => {
    const view = windowView({ kind: 'ineligible', intent, reasons: ['REST_VIOLATION', 'WORKLOAD_LIMIT'], minimumRestMinutes: 660 });
    expect(view.message!.text).toContain('these rules');
    expect(view.reasons).toHaveLength(2);
  });

  it('asks for no reference when the failure carries none', () => {
    const view = windowView({ kind: 'failure', intent, traceId: undefined });
    expect(view.message!.text).toBe(COPY.failure.withoutReference);
    expect(view.message!.traceId).toBeUndefined();
  });
});
