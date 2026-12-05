/* Contract example objects derived from the dataset. Array orders follow SPEC-01-AC-447–451 (DM-27). */
import {
  CONFIRMATION, DST_ASSIGNMENTS, DST_EMPLOYEES, DST_SHIFT, EMPLOYEES, FIXTURE_NIGHT, ICU, NEXT_WEEK, OVER_LIMIT_POLICY,
  POLICY, WEEK, WEEK_SHIFTS,
} from './dataset.ts';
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

function shiftList(shifts: readonly Shift[]) {
  return [...shifts]
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || byId(a.id, b.id))
    .map((s) => ({
      id: s.id, departmentId: ICU, startsAt: s.startsAt, endsAt: s.endsAt, shiftType: s.shiftType,
      requiredRole: s.requiredRole, requiredQualification: s.requiredQualification, requiredHeadcount: s.requiredHeadcount,
      assignedHeadcount: s.assigned.length, staffingGap: Math.max(0, s.requiredHeadcount - s.assigned.length),
      assignedEmployees: sortedEmployees(EMPLOYEES.filter((e) => s.assigned.includes(e.displayName))).map((e) => ({ id: e.id, displayName: e.displayName })),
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

/** Every generated component example, by component name (also the file name). */
export function buildExamples(): Record<string, ExampleObject> {
  const after = confirmedShifts(WEEK_SHIFTS);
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
    CandidatesIcuFridayEarly: example('Friday early shift with one free slot; state of ShiftsIcuWeekBeforeConfirmation', weekCandidates(weekShift('5'))),
    CandidatesWeekBoundary: example('Night shift crossing the Berlin week boundary (Sun 6 Dec 22:00 – Mon 7 Dec 06:00): all 480 minutes count in its start week; state of ShiftsIcuWeekBeforeConfirmation', weekCandidates(weekShift('7'))),
    CandidatesDstNight: example('Separate state, DST night 24 Oct 2026 22:00 CEST – 25 Oct 06:00 CET: 540 elapsed minutes; Greta at 1920 fails the limit only because the night lasts 9 hours (8 hours would reach exactly 2400)',
      candidates(DST_SHIFT, DST_EMPLOYEES, (n) => DST_ASSIGNMENTS[n] ?? [], POLICY)),
    CandidatesOverLimitNight: example(`Over-limit state: candidates of shift ${FIXTURE_NIGHT}`, weekCandidates(weekShift('1'), OVER_LIMIT_POLICY)),
    CandidatesOverLimitFridayEarly: example('Over-limit state: a shift with more than 3 over-limit assigned staff', weekCandidates(weekShift('5'), OVER_LIMIT_POLICY)),
    CandidatesOverLimitWednesdayLate: example('Over-limit state: a shift with exactly one over-limit assigned employee', weekCandidates(weekShift('3'), OVER_LIMIT_POLICY)),
  };
}
