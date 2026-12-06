import type { Candidate, CandidateResponse, EmployeeSummary, ShiftSummary, WorkloadResponse } from '../../shared/api/coverage-api';
import { shortName } from './format';
import { isOverLimit } from './workload-view';

const byNameThenId = (a: { name: string; id: string }, b: { name: string; id: string }) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/** How many names a Week view shift element shows: none at short height, all from 1280, 2 below (AC-280). */
export const visibleNameCount = (width: number, short: boolean) => (short ? 0 : width >= 1280 ? Number.POSITIVE_INFINITY : 2);

export interface CellName { readonly id: string; readonly text: string; readonly full: string; readonly over: boolean }
export interface CellNames {
  readonly names: readonly CellName[];
  /** "+k" (AC-282). */
  readonly more: number;
  /** Over-limit employees that are not among the visible names (AC-286), or all of them when no name is shown (AC-287). */
  readonly hiddenOver: number;
}

/**
 * The names of a calendar shift element, over-limit employees first, each group in assigned-list order (AC-283).
 * `over` is `undefined` while over-limit information is not loaded: no mark, never "nobody over limit" (AC-292).
 */
export function cellNames(shift: ShiftSummary, over: ReadonlySet<string> | undefined, count: number): CellNames {
  const flagged = shift.assignedEmployees.filter((employee) => over?.has(employee.id));
  const others = shift.assignedEmployees.filter((employee) => !over?.has(employee.id));
  const visible = [...flagged, ...others].slice(0, count);
  const names = visible.map((employee) => ({ id: employee.id, text: shortName(employee.displayName), full: employee.displayName, over: !!over?.has(employee.id) }));
  return {
    names,
    more: count > 0 && shift.assignedHeadcount > count ? shift.assignedHeadcount - count : 0,
    hiddenOver: flagged.length - names.filter((name) => name.over).length,
  };
}

/** Phone and Day list names: over-limit people first (AC-295, AC-306). */
export function overLimitFirst(shift: ShiftSummary, over: ReadonlySet<string> | undefined) {
  return [...shift.assignedEmployees.filter((e) => over?.has(e.id)), ...shift.assignedEmployees.filter((e) => !over?.has(e.id))]
    .map((employee) => ({ ...employee, over: !!over?.has(employee.id) }));
}

/** Qualification codes whose records cover the whole shift, once each, for display only (AC-208). */
export function coveringQualifications(employee: EmployeeSummary, shift: ShiftSummary): string[] {
  const start = Date.parse(shift.startsAt), end = Date.parse(shift.endsAt);
  const covering = employee.qualifications.filter((q) => Date.parse(q.validFrom) <= start && (q.validUntil === undefined || Date.parse(q.validUntil) >= end));
  return [...new Set(covering.map((q) => q.code))];
}

export interface HoursEntry {
  readonly currentMinutes: number;
  readonly projectedMinutes: number;
  readonly limitMinutes: number;
}

/** The shift week's one workload entry of a candidate (CC-7); the client never computes hours itself. */
export function hoursOf(candidate: Candidate): HoursEntry | undefined {
  const week = candidate.workloadByWeek[0];
  return week && { currentMinutes: week.currentPlannedMinutes, projectedMinutes: week.projectedPlannedMinutes, limitMinutes: week.weeklyPlannedLimitMinutes };
}

export interface AssignedEntry {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly qualifications: string[];
  readonly hours: HoursEntry | undefined;
  /** Limit minus current planned minutes; the shift is already counted (Definitions). */
  readonly balanceNow: number | undefined;
}

/**
 * The shift's assigned list joined by employee ID to the candidate entries. `undefined` when a candidate entry is
 * missing, which is the data-changed state (AC-259). Negative balances first, then name and ID (AC-257).
 */
export function assignedEntries(shift: ShiftSummary, candidates: CandidateResponse): AssignedEntry[] | undefined {
  const byId = new Map(candidates.candidates.map((candidate) => [candidate.employee.id, candidate]));
  const entries: AssignedEntry[] = [];
  for (const assigned of shift.assignedEmployees) {
    const candidate = byId.get(assigned.id);
    if (!candidate) return undefined;
    const hours = hoursOf(candidate);
    entries.push({
      id: assigned.id, name: candidate.employee.displayName, role: candidate.employee.role,
      qualifications: coveringQualifications(candidate.employee, shift), hours,
      balanceNow: hours && hours.limitMinutes - hours.currentMinutes,
    });
  }
  const sorted = entries.sort(byNameThenId);
  return [...sorted.filter((e) => (e.balanceNow ?? 0) < 0), ...sorted.filter((e) => (e.balanceNow ?? 0) >= 0)];
}

export interface TeamHoursEntry { readonly id: string; readonly name: string; readonly plannedMinutes: number; readonly limitMinutes: number }
export interface TeamHoursGroups { readonly thisWeek: TeamHoursEntry[]; readonly noHours: TeamHoursEntry[] }

/**
 * Team hours: every workload entry (zero minutes included) named by the directory. Different employee sets mean the
 * data changed (AC-82, AC-85). "This week" by minutes descending then directory order; the rest in directory order (AC-83, AC-329).
 */
export function teamHours(workload: WorkloadResponse, employees: readonly EmployeeSummary[]): TeamHoursGroups | undefined {
  const order = new Map(employees.map((employee, index) => [employee.id, index]));
  const names = new Map(employees.map((employee) => [employee.id, employee.displayName]));
  if (employees.length !== workload.employees.length || workload.employees.some((entry) => !names.has(entry.employeeId))) return undefined;
  const entries = workload.employees
    .map((entry) => ({ id: entry.employeeId, name: names.get(entry.employeeId) ?? '', plannedMinutes: entry.plannedMinutes, limitMinutes: entry.weeklyPlannedLimitMinutes }))
    .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return {
    thisWeek: entries.filter((entry) => entry.plannedMinutes > 0).sort((a, b) => b.plannedMinutes - a.plannedMinutes),
    noHours: entries.filter((entry) => entry.plannedMinutes <= 0),
  };
}

export const isTeamOver = (entry: TeamHoursEntry) => isOverLimit({ plannedMinutes: entry.plannedMinutes, weeklyPlannedLimitMinutes: entry.limitMinutes });
