import type { ShiftSummary } from '../../shared/api/coverage-api';
import { berlinDate } from '../../shared/time/berlin';
import { dayMonth, endDateNote, timeRange, typeLabel, weekdayShort } from './format';
import { RegionCopy, notInMockCopy } from './region-view';
import { overLimitFirst } from './shift-view';

/** The line that follows every state of the phone overview (SPEC-04-AC-101, AC-243). */
export const PHONE_CLOSING = 'For schedule work, use a tablet or a computer.';

export const PHONE_COPY: RegionCopy = {
  loading: 'Loading shifts',
  error: { title: 'The shifts did not load', explanation: 'Coverage for this week is not shown. Try again.' },
  stale: 'These shifts may be out of date.',
  notInMock: notInMockCopy('The shifts are'),
};

export interface PhoneCard {
  readonly id: string;
  readonly open: boolean;
  readonly day: string;
  readonly time: string;
  readonly end: string | undefined;
  readonly headcount: string;
  readonly gap: number;
  readonly overCount: number;
  readonly names: readonly { readonly id: string; readonly displayName: string; readonly over: boolean }[];
}

/** One card per week shift, over-limit people first in its names (SPEC-04-AC-97, AC-295, AC-296). */
export function phoneCards(shifts: readonly ShiftSummary[], over: ReadonlySet<string> | undefined, openId: string | undefined): PhoneCard[] {
  return shifts.map((shift) => {
    const date = berlinDate(shift.startsAt);
    const names = overLimitFirst(shift, over);
    return {
      id: shift.id, open: shift.id === openId,
      day: `${weekdayShort(date)} ${dayMonth(date)}`, time: `${typeLabel(shift.shiftType)} ${timeRange(shift)}`, end: endDateNote(shift),
      headcount: `${shift.assignedHeadcount} / ${shift.requiredHeadcount}`, gap: shift.staffingGap,
      overCount: names.filter((name) => name.over).length, names,
    };
  });
}
