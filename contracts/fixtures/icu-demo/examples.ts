/* Contract example objects derived from the dataset. Array orders follow SPEC-01-AC-447–451 (DM-27). */
import {
  CONFIRMATION, DST_ASSIGNMENTS, DST_EMPLOYEES, DST_SHIFT, EMPLOYEES, FIXTURE_NIGHT, ICU, NEXT_WEEK, OVER_LIMIT_POLICY,
  POLICY, WEEK, WEEK_SHIFTS,
} from './dataset.ts';
import { seedAssignmentId } from './assignment-ids.ts';
import { assignmentsOf, evaluate, plannedMinutes, type Assignment, type Employee, type Policy, type Shift } from './rules.ts';

export interface ExampleObject { readonly summary: string; readonly value: unknown }

const codePoints = (s: string) => [...s].map((c) => c.codePointAt(0) ?? 0);
function byCodePoints(a: string, b: string): number {
  const x = codePoints(a), y = codePoints(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return (x[i] ?? 0) - (y[i] ?? 0);
  return x.length - y.length;
}
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byName = (a: Employee, b: Employee) => byCodePoints(a.displayName, b.displayName) || byId(a.id, b.id);
const sortedEmployees = (employees: readonly Employee[]) => [...employees].sort(byName);

const summaryOf = (e: Employee) => ({ id: e.id, displayName: e.displayName, departmentId: ICU, role: e.role, qualifications: e.qualifications, active: e.active });

export function confirmedShifts(shifts: readonly Shift[]): Shift[] {
  return shifts.map((s) => (s.id === CONFIRMATION.shiftId ? { ...s, version: CONFIRMATION.version, assigned: [...s.assigned, CONFIRMATION.displayName] } : s));
}

/** CC-1: the state after the server answered 409 to the confirmation of Anna on the fixture night (SPEC-05 plan D7). */
export type FollowUp = 'shiftFull' | 'shiftChanged' | 'candidateIneligible';
const FILLER = 'Ayla Lange';
const EARLY_MONDAY = '5e000000-0000-4000-8000-000000000008';
/** Assignments that the examples add to the seed state (CC-R6): Anna's confirmation, the other manager's confirmation and Anna on the Monday early shift. */
const FILLER_ASSIGNMENT_ID = '9d3c5a7e-2b41-4f68-a0c9-1e7b6d4f8a22';
const ANNA_EARLY_ASSIGNMENT_ID = '6a8e0c2d-4b17-4d39-b5f2-3c9a7e1d6b44';
const ADDED: Readonly<Record<string, string>> = {
  [`${CONFIRMATION.shiftId} ${CONFIRMATION.displayName}`]: CONFIRMATION.assignmentId,
  [`${CONFIRMATION.shiftId} ${FILLER}`]: FILLER_ASSIGNMENT_ID,
  [`${EARLY_MONDAY} ${CONFIRMATION.displayName}`]: ANNA_EARLY_ASSIGNMENT_ID,
};
function assignmentIdOf(shiftId: string, displayName: string): string {
  const id = ADDED[`${shiftId} ${displayName}`] ?? seedAssignmentId(shiftId, displayName);
  if (!id) throw new Error(`No assignment ID for ${displayName} on ${shiftId}`);
  return id;
}

/** The state after the manager removed David Wagner from the fixture night shift (CC-R5, SPEC-06): version 4, Greta alone. */
export const REMOVAL = { shiftId: CONFIRMATION.shiftId, displayName: 'David Wagner', version: '4' } as const;
export function removedShifts(shifts: readonly Shift[]): Shift[] {
  return shifts.map((s) => (s.id === REMOVAL.shiftId ? { ...s, version: REMOVAL.version, assigned: s.assigned.filter((n) => n !== REMOVAL.displayName) } : s));
}
export function followUpShifts(kind: FollowUp, shifts: readonly Shift[]): Shift[] {
  return shifts.map((s) => {
    if (kind === 'shiftFull' && s.id === CONFIRMATION.shiftId) return { ...s, version: CONFIRMATION.version, assigned: [...s.assigned, FILLER] };
    // Another manager raised the required headcount to 4: the version moves, Anna is still eligible and the shift still has gaps.
    if (kind === 'shiftChanged' && s.id === CONFIRMATION.shiftId) return { ...s, version: CONFIRMATION.version, requiredHeadcount: s.requiredHeadcount + 1 };
    // Anna was confirmed on the Monday early shift, which ends less than 11 h before the night starts: REST_VIOLATION.
    // That shift was full, so its required headcount is one higher in this state. The night shift is unchanged, so the client's version still matches and the server rejects on eligibility.
    if (kind === 'candidateIneligible' && s.id === EARLY_MONDAY) return { ...s, version: '3', requiredHeadcount: s.requiredHeadcount + 1, assigned: [...s.assigned, CONFIRMATION.displayName] };
    return s;
  });
}

function shiftList(shifts: readonly Shift[]) {
  return [...shifts]
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || byId(a.id, b.id))
    .map((s) => ({
      id: s.id, departmentId: ICU, startsAt: s.startsAt, endsAt: s.endsAt, shiftType: s.shiftType,
      requiredRole: s.requiredRole, requiredQualification: s.requiredQualification, requiredHeadcount: s.requiredHeadcount,
      assignedHeadcount: s.assigned.length, staffingGap: Math.max(0, s.requiredHeadcount - s.assigned.length),
      assignedEmployees: sortedEmployees(EMPLOYEES.filter((e) => s.assigned.includes(e.displayName))).map((e) => ({ id: e.id, assignmentId: assignmentIdOf(s.id, e.displayName), displayName: e.displayName })),
      version: s.version,
    }));
}

function workload(weekStart: string, shifts: readonly Shift[], policy: Policy) {
  return {
    weekStart, zone: 'Europe/Berlin',
    employees: [...EMPLOYEES].sort((a, b) => byId(a.id, b.id)).map((e) => ({
      employeeId: e.id,
      plannedMinutes: plannedMinutes(assignmentsOf(shifts, e.displayName), weekStart),
      weeklyPlannedLimitMinutes: policy.weeklyPlannedLimitMinutes,
    })),
  };
}

function candidates(shift: Shift, employees: readonly Employee[], assignments: (name: string) => readonly Assignment[], policy: Policy) {
  return {
    shiftId: shift.id, shiftVersion: shift.version, minimumRestMinutes: policy.minimumRestMinutes,
    candidates: sortedEmployees(employees).map((e) => {
      const r = evaluate(shift, e, assignments(e.displayName), policy);
      return {
        employee: summaryOf(e), eligible: r.eligible, reasonCodes: r.reasonCodes,
        workloadByWeek: [{ weekStart: r.weekStart, currentPlannedMinutes: r.currentPlannedMinutes, projectedPlannedMinutes: r.projectedPlannedMinutes, weeklyPlannedLimitMinutes: policy.weeklyPlannedLimitMinutes }],
      };
    }),
  };
}

const weekShift = (suffix: string): Shift => {
  const found = WEEK_SHIFTS.find((s) => s.id.endsWith(`00${suffix}`));
  if (!found) throw new Error(`No shift ${suffix}`);
  return found;
};
const weekCandidates = (shift: Shift, policy: Policy = POLICY) => candidates(shift, EMPLOYEES, (n) => assignmentsOf(WEEK_SHIFTS, n), policy);
const example = (summary: string, value: unknown): ExampleObject => ({ summary, value });
const candidatesOf = (shifts: readonly Shift[], id: string) => {
  const found = shifts.find((x) => x.id === id);
  if (!found) throw new Error(`No shift ${id}`);
  return candidates(found, EMPLOYEES, (n) => assignmentsOf(shifts, n), POLICY);
};

/** Every generated component example, by component name (also the file name). */
export function buildExamples(): Record<string, ExampleObject> {
  const after = confirmedShifts(WEEK_SHIFTS);
  const NIGHT = CONFIRMATION.shiftId;
  return {
    EmployeesIcu: example('Synthetic ICU department of 96. Ordered by displayName (Unicode code points), then ID: Özlem sorts last although her ID sorts first', sortedEmployees(EMPLOYEES).map(summaryOf)),
    ShiftsIcuWeek: example(`ICU week ${WEEK} after Anna was confirmed on the night shift (fixture: coverage 3/3)`, shiftList(after)),
    ShiftsIcuWeekBeforeConfirmation: example(`ICU week ${WEEK} before Anna is confirmed; equals the live demo seed (SPEC-01-AC-500)`, shiftList(WEEK_SHIFTS)),
    ShiftsIcuNextWeek: example(`ICU week ${NEXT_WEEK}: no shift starts in it`, []),
    WorkloadIcuWeek: example('State of ShiftsIcuWeek; ordered by employeeId (unsigned bytes)', workload(WEEK, after, POLICY)),
    WorkloadIcuWeekBeforeConfirmation: example('State of ShiftsIcuWeekBeforeConfirmation', workload(WEEK, WEEK_SHIFTS, POLICY)),
    WorkloadIcuNextWeek: example(`Week ${NEXT_WEEK}: no planned minutes; the Sunday night shift counts in week ${WEEK} only`, workload(NEXT_WEEK, WEEK_SHIFTS, POLICY)),
    WorkloadIcuWeekOverLimit: example('Separate state: the assignments of ShiftsIcuWeekBeforeConfirmation with the weekly limit lowered to 2100 minutes', workload(WEEK, WEEK_SHIFTS, OVER_LIMIT_POLICY)),
    CandidatesIcuNight: example('Approved fixture: ICU night shift 30 Nov 2026 22:00–06:00 Berlin, before Anna is confirmed (David and Greta are the two confirmed staff)', weekCandidates(weekShift('1'))),
    CandidatesIcuNightAfterConfirmation: example('State of ShiftsIcuWeek: the fixture night shift after Anna was confirmed (version 4, 3/3). Anna now holds the shift, so she is a candidate with OVERLAP and her projected minutes equal her current ones (SPEC-01-AC-477)', candidatesOf(after, NIGHT)),
    ShiftsIcuWeekShiftFull: example('Follow-up of a 409 SHIFT_FULL: another manager confirmed Ayla Lange on the fixture night shift (version 4, 3/3); Anna is not assigned', shiftList(followUpShifts('shiftFull', WEEK_SHIFTS))),
    WorkloadIcuWeekShiftFull: example('State of ShiftsIcuWeekShiftFull', workload(WEEK, followUpShifts('shiftFull', WEEK_SHIFTS), POLICY)),
    CandidatesIcuNightShiftFull: example('State of ShiftsIcuWeekShiftFull: the fixture night shift is full (version 4); Anna is still eligible by the rules', candidatesOf(followUpShifts('shiftFull', WEEK_SHIFTS), NIGHT)),
    ShiftsIcuWeekShiftChanged: example('Follow-up of a 409 SHIFT_VERSION_CONFLICT: another manager raised the required headcount of the fixture night shift to 4 (version 4, 2/4); Anna is still eligible', shiftList(followUpShifts('shiftChanged', WEEK_SHIFTS))),
    WorkloadIcuWeekShiftChanged: example('State of ShiftsIcuWeekShiftChanged; planned minutes are those of ShiftsIcuWeekBeforeConfirmation', workload(WEEK, followUpShifts('shiftChanged', WEEK_SHIFTS), POLICY)),
    CandidatesIcuNightShiftChanged: example('State of ShiftsIcuWeekShiftChanged: the fixture night shift (version 4, 2/4); Anna is still eligible', candidatesOf(followUpShifts('shiftChanged', WEEK_SHIFTS), NIGHT)),
    ShiftsIcuWeekCandidateIneligible: example('Follow-up of a 409 CANDIDATE_INELIGIBLE: Anna was confirmed on the Monday early shift (version 3, 29/29); the fixture night shift is unchanged (version 3, 2/3)', shiftList(followUpShifts('candidateIneligible', WEEK_SHIFTS))),
    WorkloadIcuWeekCandidateIneligible: example('State of ShiftsIcuWeekCandidateIneligible', workload(WEEK, followUpShifts('candidateIneligible', WEEK_SHIFTS), POLICY)),
    CandidatesIcuNightCandidateIneligible: example('State of ShiftsIcuWeekCandidateIneligible: Anna is now ineligible for the fixture night shift (REST_VIOLATION)', candidatesOf(followUpShifts('candidateIneligible', WEEK_SHIFTS), NIGHT)),
    ShiftsIcuWeekAfterRemoval: example('Follow-up of a removal: the manager removed David Wagner from the fixture night shift (version 4, 1/3); Greta Neumann is still assigned', shiftList(removedShifts(WEEK_SHIFTS))),
    WorkloadIcuWeekAfterRemoval: example('State of ShiftsIcuWeekAfterRemoval', workload(WEEK, removedShifts(WEEK_SHIFTS), POLICY)),
    CandidatesIcuNightAfterRemoval: example('State of ShiftsIcuWeekAfterRemoval: the fixture night shift (version 4, 1/3); David is a candidate again', candidatesOf(removedShifts(WEEK_SHIFTS), NIGHT)),
    CandidatesIcuFridayEarly: example('Friday early shift with one free slot; state of ShiftsIcuWeekBeforeConfirmation', weekCandidates(weekShift('5'))),
    CandidatesWeekBoundary: example('Night shift crossing the Berlin week boundary (Sun 6 Dec 22:00 – Mon 7 Dec 06:00): all 480 minutes count in its start week; state of ShiftsIcuWeekBeforeConfirmation', weekCandidates(weekShift('7'))),
    CandidatesDstNight: example('Separate state, DST night 24 Oct 2026 22:00 CEST – 25 Oct 06:00 CET: 540 elapsed minutes; Greta at 1920 fails the limit only because the night lasts 9 hours (8 hours would reach exactly 2400)',
      candidates(DST_SHIFT, DST_EMPLOYEES, (n) => DST_ASSIGNMENTS[n] ?? [], POLICY)),
    CandidatesOverLimitNight: example(`Over-limit state: candidates of shift ${FIXTURE_NIGHT}`, weekCandidates(weekShift('1'), OVER_LIMIT_POLICY)),
    CandidatesOverLimitFridayEarly: example('Over-limit state: a shift with more than 3 over-limit assigned staff', weekCandidates(weekShift('5'), OVER_LIMIT_POLICY)),
    CandidatesOverLimitWednesdayLate: example('Over-limit state: a shift with exactly one over-limit assigned employee', weekCandidates(weekShift('3'), OVER_LIMIT_POLICY)),
  };
}
