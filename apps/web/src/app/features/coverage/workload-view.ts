import type { EmployeeWorkload, ShiftSummary, WorkloadResponse } from '../../shared/api/coverage-api';

/** Over limit means planned minutes strictly above the entry's own limit, taken only from the week's workload (AC-284). */
export const isOverLimit = (entry: Pick<EmployeeWorkload, 'plannedMinutes' | 'weeklyPlannedLimitMinutes'>) =>
  entry.plannedMinutes > entry.weeklyPlannedLimitMinutes;

/**
 * Over-limit employees of the week, or `undefined` when that is not known: the workload is not loaded, or it lacks an
 * employee assigned to a week shift. Never "nobody over limit" without data (AC-292, AC-293).
 */
export function overLimitIds(workload: WorkloadResponse | undefined, shifts: readonly ShiftSummary[] | undefined): ReadonlySet<string> | undefined {
  if (!workload || !shifts) return undefined;
  const entries = new Map(workload.employees.map((entry) => [entry.employeeId, entry]));
  if (shifts.some((shift) => shift.assignedEmployees.some((employee) => !entries.has(employee.id)))) return undefined;
  return new Set(workload.employees.filter(isOverLimit).map((entry) => entry.employeeId));
}

export interface WorkloadFigures {
  readonly plannedMinutes: number;
  readonly aboveLimit: number;
  /** The limit in minutes only when every entry carries the same one (AC-130). */
  readonly sharedLimit: number | undefined;
}

export function workloadFigures(workload: WorkloadResponse): WorkloadFigures {
  const limits = new Set(workload.employees.map((entry) => entry.weeklyPlannedLimitMinutes));
  return {
    plannedMinutes: workload.employees.reduce((sum, entry) => sum + entry.plannedMinutes, 0),
    aboveLimit: workload.employees.filter(isOverLimit).length,
    sharedLimit: limits.size === 1 ? [...limits][0] : undefined,
  };
}
