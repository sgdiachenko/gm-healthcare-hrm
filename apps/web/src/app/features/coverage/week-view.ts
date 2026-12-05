import type { ShiftSummary } from '../../shared/api/coverage-api';
import { addDays, berlinDate } from '../../shared/time/berlin';

export interface DayShifts { readonly date: string; readonly shifts: readonly ShiftSummary[] }

/** Seven Berlin days from Monday, each with the shifts that start on it, in server order (SPEC-04-AC-50). */
export function weekDays(weekStart: string, shifts: readonly ShiftSummary[]): DayShifts[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    return { date, shifts: shifts.filter((shift) => berlinDate(shift.startsAt) === date) };
  });
}

export interface Coverage { readonly assigned: number; readonly required: number; readonly openPlaces: number; readonly shiftsWithGap: number; readonly shifts: number }

/** Totals of the server's counts; the client derives no gap of its own beyond adding them up. */
export function coverageOf(shifts: readonly ShiftSummary[]): Coverage {
  return shifts.reduce<Coverage>((total, shift) => ({
    assigned: total.assigned + shift.assignedHeadcount,
    required: total.required + shift.requiredHeadcount,
    openPlaces: total.openPlaces + shift.staffingGap,
    shiftsWithGap: total.shiftsWithGap + (shift.staffingGap > 0 ? 1 : 0),
    shifts: total.shifts + 1,
  }), { assigned: 0, required: 0, openPlaces: 0, shiftsWithGap: 0, shifts: 0 });
}

/** The day the Day view opens on: the selected shift's day, else today if in the week, else Monday (SPEC-04-AC-91). */
export function defaultDay(weekStart: string, selected: ShiftSummary | undefined, today: string): string {
  const inWeek = (date: string) => date >= weekStart && date <= addDays(weekStart, 6);
  const selectedDay = selected && berlinDate(selected.startsAt);
  if (selectedDay && inWeek(selectedDay)) return selectedDay;
  return inWeek(today) ? today : weekStart;
}

/** Shifts with a staffing gap in server order: the "open gaps this week" list and the jump controls (AC-183, AC-184). */
export const openGaps = (shifts: readonly ShiftSummary[]) => shifts.filter((shift) => shift.staffingGap > 0);
