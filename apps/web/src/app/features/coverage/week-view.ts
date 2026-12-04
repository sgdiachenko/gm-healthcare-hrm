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
