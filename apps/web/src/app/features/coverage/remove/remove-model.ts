import type { AssignedEmployee, AssignmentRemovalCommand, Candidate, ShiftSummary } from '../../../shared/api/coverage-api';
import { berlinWeekStart, elapsedMinutes, formatDuration } from '../../../shared/time/berlin';
import { DepartmentFigures, Fact, Frame, Refreshed, TableGroup, factsOf as confirmFacts } from '../confirm/confirm-model';
import { isoWeek } from '../format';
import { isMatch } from '../search';
import { hoursOf } from '../shift-view';
import { coverageOf } from '../week-view';
import { COPY } from './remove-copy';

/*
 * What the user reviews for a removal, taken from data of one shown frame and kept unchanged until the answer
 * (SPEC-06-AC-57, -58). The "after" values are a client calculation; no eligibility, rest or overlap rule is computed.
 */

export type ReasonCategory = NonNullable<AssignmentRemovalCommand['reasonCategory']>;

/** One constant until CR-008 decides the optional mode (SPEC-06-AC-61, D7). */
export const reasonRequired = true;
/** The values of the selector, in order; adding one renders one more option (SPEC-06-AC-119). */
export const REASON_VALUES: readonly ReasonCategory[] = ['UNAVAILABLE', 'MISTAKEN_ASSIGNMENT', 'OTHER'];

export interface RemoveIntent {
  readonly departmentId: string;
  readonly departmentName: string;
  /** The Berlin week that is shown. */
  readonly weekStart: string;
  readonly shift: ShiftSummary;
  /** The chosen entry of the shift's assigned list; its `assignmentId` is the identity of the removal (AC-160). */
  readonly entry: AssignedEmployee;
  /** The person's entry of the candidate response: role, qualifications and hours. */
  readonly candidate: Candidate;
  /** The version of the candidate response the user saw; the write expects it. */
  readonly shiftVersion: string;
  readonly department: DepartmentFigures;
}

/** The command a confirmation sends, frozen when the window opens (SPEC-06-AC-57, -66, -88). */
export interface RemovalCommand {
  readonly departmentId: string;
  readonly weekStart: string;
  readonly shiftId: string;
  readonly assignmentId: string;
  readonly employeeId: string;
  readonly expectedShiftVersion: string;
  readonly reasonCategory: ReasonCategory | undefined;
}

/** The client clock is a convenience only; the server decides (AC-117, AC-8). */
export const startsAfter = (shift: ShiftSummary, now: number): boolean => Date.parse(shift.startsAt) > now;

/** The intent for one assigned person, or `undefined` when the frame offers no removal for them (AC-117). */
export function removalFrom(frame: Frame, shiftId: string, employeeId: string, now: number): RemoveIntent | undefined {
  const shift = frame.shifts.find((entry) => entry.id === shiftId);
  const entry = shift?.assignedEmployees.find((employee) => employee.id === employeeId);
  const candidate = frame.candidates.candidates.find((c) => c.employee.id === employeeId);
  if (!shift || !entry || !candidate || !hoursOf(candidate)) return undefined;
  if (frame.candidates.shiftId !== shiftId || frame.candidates.shiftVersion !== shift.version || !startsAfter(shift, now)) return undefined;
  const totals = coverageOf(frame.shifts);
  return {
    departmentId: frame.departmentId, departmentName: frame.departmentName, weekStart: frame.weekStart,
    shift, entry, candidate, shiftVersion: frame.candidates.shiftVersion,
    department: { assigned: totals.assigned, required: totals.required, openSlots: totals.openPlaces, shiftsWithGaps: totals.shiftsWithGap, shifts: totals.shifts },
  };
}

export const canConfirm = (reason: ReasonCategory | undefined): boolean => !reasonRequired || reason !== undefined;

export function commandOf(intent: RemoveIntent, reason: ReasonCategory | undefined): RemovalCommand {
  return Object.freeze({
    departmentId: intent.departmentId, weekStart: intent.weekStart, shiftId: intent.shift.id,
    assignmentId: intent.entry.assignmentId, employeeId: intent.entry.id, expectedShiftVersion: intent.shiftVersion, reasonCategory: reason,
  });
}

/** The request body: the version and, where chosen, the category. */
export function bodyOf(command: RemovalCommand): AssignmentRemovalCommand {
  return { expectedShiftVersion: command.expectedShiftVersion, ...(command.reasonCategory ? { reasonCategory: command.reasonCategory } : {}) };
}

/** Planned minutes after the removal: current minus the shift's elapsed minutes, not below 0 (SPEC-06-AC-58). */
export const minutesAfterRemoval = (currentMinutes: number, shift: ShiftSummary): number =>
  Math.max(0, currentMinutes - elapsedMinutes(shift.startsAt, shift.endsAt));

/** The one figure of the card: this shift's assigned / required, now and then (SPEC-06-AC-129). */
export function previewOf({ shift }: RemoveIntent): { readonly before: string; readonly after: string } {
  return { before: `${shift.assignedHeadcount} / ${shift.requiredHeadcount}`, after: `${Math.max(0, shift.assignedHeadcount - 1)} / ${shift.requiredHeadcount}` };
}

/** "Shift", "When" and "Employee" (SPEC-06-AC-141): the facts of the confirmation window. */
export const factsOf = (intent: RemoveIntent): readonly Fact[] => confirmFacts(intent);

const balance = (minutes: number) => `${formatDuration(minutes)} ${minutes < 0 ? 'over limit' : 'left'}`;

function rawTable(intent: RemoveIntent): { heading: string; rows: [string, string, string][] }[] {
  const { shift, department } = intent;
  const hours = hoursOf(intent.candidate)!;
  const after = minutesAfterRemoval(hours.currentMinutes, shift);
  const week = isoWeek(berlinWeekStart(shift.startsAt));
  const department_: [string, string, string][] = [
    [COPY.table.coverage, `${department.assigned} / ${department.required}`, `${Math.max(0, department.assigned - 1)} / ${department.required}`],
    [COPY.table.openSlots, `${department.openSlots}`, `${department.openSlots + 1}`],
  ];
  if (shift.staffingGap === 0) department_.push([COPY.table.shiftsWithGaps, `${department.shiftsWithGaps} of ${department.shifts}`, `${department.shiftsWithGaps + 1} of ${department.shifts}`]);
  return [
    { heading: COPY.table.thisShift, rows: [
      [COPY.table.assigned, `${shift.assignedHeadcount} / ${shift.requiredHeadcount}`, `${Math.max(0, shift.assignedHeadcount - 1)} / ${shift.requiredHeadcount}`],
      [COPY.table.gap, `${shift.staffingGap}`, `${shift.staffingGap + 1}`],
    ] },
    { heading: `${intent.entry.displayName}, week ${week}`, rows: [
      [COPY.table.planned, formatDuration(hours.currentMinutes), `${formatDuration(after)} of ${formatDuration(hours.limitMinutes)}`],
      [COPY.table.balance, balance(hours.limitMinutes - hours.currentMinutes), balance(hours.limitMinutes - after)],
    ] },
    { heading: `${intent.departmentName}, week ${week}`, rows: department_ },
  ];
}

/** The Before and After table; with `previous` a row whose value differs is tagged "Updated" (AC-75, AC-147). */
export function tableOf(intent: RemoveIntent, previous?: RemoveIntent): readonly TableGroup[] {
  const old = previous && rawTable(previous);
  return rawTable(intent).map((group, g) => ({
    heading: group.heading,
    rows: group.rows.map(([label, before, after]) => {
      const was = old?.[g]?.rows.find((row) => row[0] === label);
      return { label, before, after, updated: !!was && (was[1] !== before || was[2] !== after) };
    }),
  }));
}

export type AfterRemovalConflict =
  | { readonly kind: 'changed'; readonly intent: RemoveIntent; readonly previous: RemoveIntent }
  | { readonly kind: 'already-removed'; readonly intent: RemoveIntent }
  | { readonly kind: 'shift-started'; readonly intent: RemoveIntent }
  | { readonly kind: 'unavailable'; readonly intent: RemoveIntent }
  | { readonly kind: 'stale-figures'; readonly intent: RemoveIntent; readonly traceId: string | undefined };

/**
 * What the window shows after a 409 `SHIFT_VERSION_CONFLICT`, from the refetched data: figures not updated, shift left
 * the week, person gone, shift started, or changed with a new frozen intent (SPEC-06-AC-74–-79).
 */
export function afterRemovalConflict(intent: RemoveIntent, read: Refreshed, now: number): AfterRemovalConflict {
  const stale = (): AfterRemovalConflict => ({ kind: 'stale-figures', intent, traceId: read.traceId });
  if (!read.shifts) return stale();
  const shift = read.shifts.find((entry) => entry.id === intent.shift.id);
  if (!shift) return { kind: 'unavailable', intent };
  if (!shift.assignedEmployees.some((employee) => employee.id === intent.entry.id)) return { kind: 'already-removed', intent };
  if (!startsAfter(shift, now)) return { kind: 'shift-started', intent };
  const candidates = read.candidates;
  if (!candidates || !read.workloadRead || candidates.shiftVersion !== shift.version) return stale();
  const next = removalFrom({ ...intent, shifts: read.shifts, candidates }, shift.id, intent.entry.id, now);
  return next ? { kind: 'changed', intent: next, previous: intent } : stale();
}

export type ChoiceEvent =
  | { readonly kind: 'committed' | 'clear-choice' | 'not-available' }
  | { readonly kind: 'choose'; readonly employeeId: string }
  | { readonly kind: 'refetched'; readonly assignedIds: readonly string[] }
  | { readonly kind: 'window'; readonly state: string }
  | { readonly kind: 'window-closed'; readonly by: 'cancel' | 'back' | 'close' | 'control' | 'escape' };

/**
 * The choice after an event (SPEC-06-AC-157): cleared only by a committed removal, "Clear choice", another entry's
 * choice, the 404 answer, and a refetch that drops the entry. Every window state and every way of closing keeps it.
 */
export function choiceAfter(choice: string | null, event: ChoiceEvent): string | null {
  switch (event.kind) {
    case 'committed':
    case 'clear-choice':
    case 'not-available': return null;
    case 'choose': return event.employeeId;
    case 'refetched': return choice !== null && !event.assignedIds.includes(choice) ? null : choice;
    case 'window':
    case 'window-closed': return choice;
  }
}

export type ChoiceLoss = 'dropped' | 'hidden' | 'started' | 'narrow';

/** Why a choice no longer stands without the user having changed it (SPEC-06-AC-114). */
export function choiceLoss({ chosen, shift, query, now, phone }: { chosen: string; shift: ShiftSummary | undefined; query: string; now: number; phone: boolean }): ChoiceLoss | undefined {
  if (phone) return 'narrow';
  if (!shift) return undefined;
  const entry = shift.assignedEmployees.find((employee) => employee.id === chosen);
  if (choiceAfter(chosen, { kind: 'refetched', assignedIds: shift.assignedEmployees.map((employee) => employee.id) }) === null) return 'dropped';
  if (!isMatch(entry!.displayName, query)) return 'hidden';
  return startsAfter(shift, now) ? undefined : 'started';
}
