import type { ShiftSummary } from '../../shared/api/coverage-api';
import { berlinDate } from '../../shared/time/berlin';
import { codeLabel, dayMonth, typeLabel, weekdayShort } from './format';
import { RegionCopy, notInMockCopy } from './region-view';
import { openGaps } from './week-view';

export const PLAN_COPY: RegionCopy = {
  loading: 'Loading the weekly shift plan',
  error: { title: 'The weekly shift plan did not load', explanation: 'Coverage for this week is not shown. Try again.' },
  stale: 'This plan may be out of date.',
  notInMock: notInMockCopy('The weekly shift plan is'),
};

/** The required role and qualification, only when every week shift requires the same pair (SPEC-04-AC-171). */
export function calendarRequirement(shifts: readonly ShiftSummary[]): string | undefined {
  const first = shifts[0];
  return first && shifts.every((s) => s.requiredRole === first.requiredRole && s.requiredQualification === first.requiredQualification)
    ? `${codeLabel(first.requiredRole)} · ${codeLabel(first.requiredQualification)}` : undefined;
}

export function gapJumps(shifts: readonly ShiftSummary[]): { id: string; label: string; name: string }[] {
  return openGaps(shifts).map((shift) => {
    const date = berlinDate(shift.startsAt);
    const label = `${weekdayShort(date)} ${typeLabel(shift.shiftType)}`;
    return { id: shift.id, label, name: `${label}, jump to gap on ${dayMonth(date)}` };
  });
}
