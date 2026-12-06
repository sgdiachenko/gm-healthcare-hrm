import type { DepartmentSummary, ShiftSummary } from '../../shared/api/coverage-api';
import { isWeekStart } from '../../shared/time/berlin';

export interface UrlSelection { readonly department: string | null; readonly week: string | null; readonly shift: string | null }

/** The week of the URL when it is one, else the default; a rejected value is never sent (SPEC-04-AC-40, -43). */
export function selectedWeek(url: UrlSelection, defaultWeek: string): string {
  return url.week !== null && isWeekStart(url.week) ? url.week : defaultWeek;
}

export type DepartmentSelection =
  | { readonly state: 'selected'; readonly department: DepartmentSummary }
  | { readonly state: 'none-permitted' | 'not-permitted' };

/** First in server order without a URL value; a value outside the permitted list is not available (AC-39, -44, -46). */
export function selectedDepartment(url: UrlSelection, permitted: readonly DepartmentSummary[]): DepartmentSelection {
  const first = permitted[0];
  if (!first) return { state: 'none-permitted' };
  if (url.department === null) return { state: 'selected', department: first };
  const department = permitted.find((candidate) => candidate.id === url.department);
  return department ? { state: 'selected', department } : { state: 'not-permitted' };
}

export type ShiftSelection =
  | { readonly state: 'none' }
  /** The week shifts that would confirm the URL value are not there yet, or failed (AC-121). */
  | { readonly state: 'unresolved' }
  | { readonly state: 'unknown' }
  | { readonly state: 'selected'; readonly shift: ShiftSummary };

/** A URL-named shift counts only once the loaded week contains it (AC-119, -120). */
export function selectedShift(url: UrlSelection, weekShifts: readonly ShiftSummary[] | undefined): ShiftSelection {
  if (url.shift === null) return { state: 'none' };
  if (!weekShifts) return { state: 'unresolved' };
  const shift = weekShifts.find((candidate) => candidate.id === url.shift);
  return shift ? { state: 'selected', shift } : { state: 'unknown' };
}
