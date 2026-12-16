import type { ShiftSummary, WorkloadResponse } from '../../../shared/api/coverage-api';
import type { Intent } from './confirm-model';

/*
 * What a committed assignment changes in the data on screen before the refetch answers (SPEC-05-AC-152, ADR-0011).
 * Written only onto the very state the user confirmed; anything else waits for the server.
 */

/** Code point order, the contract's order for `assignedEmployees`. */
function byCodePoints(a: string, b: string): number {
  const left = Array.from(a), right = Array.from(b);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const difference = left[i]!.codePointAt(0)! - right[i]!.codePointAt(0)!;
    if (difference) return difference;
  }
  return left.length - right.length;
}

/**
 * The week's shifts with the assignment in them, or `undefined` when the shift on screen has another version. The entry
 * carries the command's own `assignmentId`, the identity the removal path later needs (CC-R6, SPEC-06-AC-160).
 */
export function shiftsAfterAssignment(shifts: readonly ShiftSummary[], intent: Intent, assignmentId: string): ShiftSummary[] | undefined {
  const target = shifts.find((shift) => shift.id === intent.shift.id);
  if (!target || target.version !== intent.shiftVersion) return undefined;
  const { id, displayName } = intent.candidate.employee;
  const assigned = [...target.assignedEmployees, { id, assignmentId, displayName }]
    .sort((a, b) => byCodePoints(a.displayName, b.displayName) || byCodePoints(a.id, b.id));
  const written: ShiftSummary = {
    ...target,
    assignedHeadcount: target.assignedHeadcount + 1,
    staffingGap: Math.max(0, target.staffingGap - 1),
    assignedEmployees: assigned,
    version: String(BigInt(target.version) + 1n),
  };
  return shifts.map((shift) => (shift === target ? written : shift));
}

/** The workload with the employee's projected hours, or `undefined` when the hours on screen are not the reviewed ones. */
export function workloadAfterAssignment(workload: WorkloadResponse, intent: Intent): WorkloadResponse | undefined {
  const hours = intent.candidate.workloadByWeek[0];
  const entry = workload.employees.find((employee) => employee.employeeId === intent.candidate.employee.id);
  if (!hours || !entry || workload.weekStart !== hours.weekStart || entry.plannedMinutes !== hours.currentPlannedMinutes) return undefined;
  return { ...workload, employees: workload.employees.map((e) => (e === entry ? { ...e, plannedMinutes: hours.projectedPlannedMinutes } : e)) };
}
