import type { ShiftSummary, WorkloadResponse } from '../../../shared/api/coverage-api';
import { hoursOf } from '../shift-view';
import { RemoveIntent, minutesAfterRemoval } from './remove-model';

/*
 * What a committed removal changes in the data on screen before the refetch answers (SPEC-06-AC-69). Written only onto
 * the very state the user confirmed; anything else waits for the server.
 */

/** The week's shifts without the person, or `undefined` when the shift on screen has another version. */
export function shiftsAfterRemoval(shifts: readonly ShiftSummary[], intent: RemoveIntent): ShiftSummary[] | undefined {
  const target = shifts.find((shift) => shift.id === intent.shift.id);
  if (!target || target.version !== intent.shiftVersion) return undefined;
  const written: ShiftSummary = {
    ...target,
    assignedHeadcount: Math.max(0, target.assignedHeadcount - 1),
    staffingGap: target.staffingGap + 1,
    assignedEmployees: target.assignedEmployees.filter((employee) => employee.id !== intent.entry.id),
    version: String(BigInt(target.version) + 1n),
  };
  return shifts.map((shift) => (shift === target ? written : shift));
}

/** The workload with the person's planned hours after the removal, or `undefined` when the hours on screen are not the reviewed ones. */
export function workloadAfterRemoval(workload: WorkloadResponse, intent: RemoveIntent): WorkloadResponse | undefined {
  const week = intent.candidate.workloadByWeek[0], hours = hoursOf(intent.candidate);
  const entry = workload.employees.find((employee) => employee.employeeId === intent.entry.id);
  if (!week || !hours || !entry || workload.weekStart !== week.weekStart || entry.plannedMinutes !== hours.currentMinutes) return undefined;
  const after = minutesAfterRemoval(hours.currentMinutes, intent.shift);
  return { ...workload, employees: workload.employees.map((e) => (e === entry ? { ...e, plannedMinutes: after } : e)) };
}
