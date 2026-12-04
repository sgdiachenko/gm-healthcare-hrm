/* Hard rules of SPEC-04-AC-22–32 as the seed generator applies them. This is the fixture's own validator,
 * not proof of the rules: the Java domain code (plan S4) and the seed equivalence test (S6) are the oracle. */

export interface Interval { readonly startsAt: string; readonly endsAt: string }
export interface Qualification { readonly code: string; readonly validFrom: string; readonly validUntil?: string }
export interface Employee {
  readonly id: string;
  readonly displayName: string;
  readonly role: string;
  readonly active: boolean;
  readonly qualifications: readonly Qualification[];
  readonly availability: readonly Interval[];
  readonly absences: readonly Interval[];
}
export interface Shift extends Interval {
  readonly id: string;
  readonly shiftType: 'EARLY' | 'LATE' | 'NIGHT';
  readonly requiredRole: string;
  readonly requiredQualification: string;
  readonly requiredHeadcount: number;
  readonly version: string;
  /** Display names of the employees with a confirmed assignment. */
  readonly assigned: readonly string[];
}
export interface Assignment extends Interval { readonly shiftId: string }
export interface Policy { readonly weeklyPlannedLimitMinutes: number; readonly minimumRestMinutes: number }
export interface Evaluation {
  readonly eligible: boolean;
  readonly reasonCodes: string[];
  readonly weekStart: string;
  readonly currentPlannedMinutes: number;
  readonly projectedPlannedMinutes: number;
}

const ms = (instant: string) => Date.parse(instant);
export const minutes = (i: Interval) => (ms(i.endsAt) - ms(i.startsAt)) / 60_000;
const overlaps = (a: Interval, b: Interval) => ms(a.startsAt) < ms(b.endsAt) && ms(b.startsAt) < ms(a.endsAt);

const berlinDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Monday (yyyy-mm-dd) of the Europe/Berlin calendar week that contains the instant. */
export function berlinWeekStart(instant: string): string {
  const day = new Date(`${berlinDate.format(new Date(instant))}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** Whether the union of the intervals (touching ones merged, open end allowed) contains the target. */
export function covers(intervals: ReadonlyArray<{ startsAt: string; endsAt?: string | undefined }>, target: Interval): boolean {
  let reached = ms(target.startsAt);
  for (const i of [...intervals].sort((a, b) => ms(a.startsAt) - ms(b.startsAt))) {
    if (ms(i.startsAt) > reached) break;
    reached = Math.max(reached, i.endsAt === undefined ? Infinity : ms(i.endsAt));
  }
  return reached >= ms(target.endsAt);
}

/** Planned minutes of the assignments whose shift starts in the week (BR-010, CR-003). */
export const plannedMinutes = (assignments: readonly Assignment[], weekStart: string) =>
  assignments.filter((a) => berlinWeekStart(a.startsAt) === weekStart).reduce((sum, a) => sum + minutes(a), 0);

export function evaluate(shift: Shift, employee: Employee, assignments: readonly Assignment[], policy: Policy): Evaluation {
  const reasons: string[] = [];
  if (!employee.active) reasons.push('INACTIVE');
  if (employee.role !== shift.requiredRole) reasons.push('ROLE_MISMATCH');
  const records = employee.qualifications.filter((q) => q.code === shift.requiredQualification);
  if (!covers(records.map((q) => ({ startsAt: q.validFrom, endsAt: q.validUntil })), shift)) {
    const expired = records.some((q) => q.validUntil !== undefined && ms(q.validUntil) < ms(shift.endsAt));
    reasons.push(expired ? 'QUALIFICATION_EXPIRED' : 'QUALIFICATION_MISSING');
  }
  if (!covers(employee.availability, shift)) reasons.push('AVAILABILITY_MISSING_OR_PARTIAL');
  if (employee.absences.some((a) => overlaps(a, shift))) reasons.push('ABSENCE');
  const holds = assignments.some((a) => a.shiftId === shift.id);
  if (assignments.some((a) => overlaps(a, shift))) reasons.push('OVERLAP');
  const rest = policy.minimumRestMinutes * 60_000;
  const tooClose = (a: Assignment) => {
    if (overlaps(a, shift)) return false;
    const gap = ms(a.endsAt) <= ms(shift.startsAt) ? ms(shift.startsAt) - ms(a.endsAt) : ms(a.startsAt) - ms(shift.endsAt);
    return gap < rest;
  };
  if (assignments.some(tooClose)) reasons.push('REST_VIOLATION');
  const weekStart = berlinWeekStart(shift.startsAt);
  const current = plannedMinutes(assignments, weekStart);
  const projected = holds ? current : current + minutes(shift);
  if (projected > policy.weeklyPlannedLimitMinutes) reasons.push('WORKLOAD_LIMIT');
  return { eligible: reasons.length === 0, reasonCodes: reasons, weekStart, currentPlannedMinutes: current, projectedPlannedMinutes: projected };
}

export const assignmentsOf = (shifts: readonly Shift[], displayName: string): Assignment[] =>
  shifts.filter((s) => s.assigned.includes(displayName)).map((s) => ({ shiftId: s.id, startsAt: s.startsAt, endsAt: s.endsAt }));

/** SPEC-01-AC-92: every assignment of the roster satisfies every hard rule against the employee's other assignments. */
export function validateRoster(shifts: readonly Shift[], employees: readonly Employee[], policy: Policy): string[] {
  const violations: string[] = [];
  const byName = new Map(employees.map((e) => [e.displayName, e]));
  for (const shift of shifts) {
    if (shift.assigned.length > shift.requiredHeadcount) violations.push(`${shift.id}: ${shift.assigned.length} assigned, ${shift.requiredHeadcount} required`);
    if (new Set(shift.assigned).size !== shift.assigned.length) violations.push(`${shift.id}: duplicate assignment`);
    for (const name of shift.assigned) {
      const employee = byName.get(name);
      if (!employee) { violations.push(`${shift.id}: unknown employee ${name}`); continue; }
      const others = assignmentsOf(shifts, name).filter((a) => a.shiftId !== shift.id);
      const result = evaluate(shift, employee, others, policy);
      if (!result.eligible) violations.push(`${shift.id} ${name}: ${result.reasonCodes.join(', ')}`);
    }
  }
  return violations;
}
