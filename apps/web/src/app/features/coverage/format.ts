import type { ShiftSummary } from '../../shared/api/coverage-api';
import { addDays, berlinDate, berlinTime, elapsedMinutes, formatDuration } from '../../shared/time/berlin';

/* Display text of the coverage views: Berlin dates and times from instants, nothing from the browser zone (SPEC-04-AC-51). */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const OFFSET = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', timeZoneName: 'short' });

const parts = (date: string) => ({ year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) });
const utc = (date: string) => new Date(`${date}T00:00:00Z`);

/** "4 Dec": a day and a month name, never a numeric month (AC-358). */
export function dayMonth(date: string): string {
  const { month, day } = parts(date);
  return `${day} ${MONTHS[month - 1]}`;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "30 November", for a heading. */
export function dayLongMonth(date: string): string {
  const { month, day } = parts(date);
  return `${day} ${MONTH_NAMES[month - 1]}`;
}

export function weekdayName(date: string): string {
  return WEEKDAYS[utc(date).getUTCDay()] ?? '';
}

export function weekdayShort(date: string): string {
  return weekdayName(date).slice(0, 3);
}

/** CET or CEST at an instant. */
export function offsetName(instant: string | number | Date): string {
  return OFFSET.formatToParts(new Date(instant)).find((part) => part.type === 'timeZoneName')?.value ?? '';
}

/** ISO 8601 week number of the week that starts on `weekStart` (week 53 included). */
export function isoWeek(weekStart: string): number {
  const thursday = addDays(weekStart, 3);
  const january = `${parts(thursday).year}-01-01`;
  return Math.floor((utc(thursday).getTime() - utc(january).getTime()) / 86_400_000 / 7) + 1;
}

const weekEnd = (weekStart: string) => addDays(weekStart, 6);
const spansTwoYears = (weekStart: string) => parts(weekStart).year !== parts(weekEnd(weekStart)).year;

/** "30 Nov – 6 Dec 2026", "7 – 13 Dec 2026" within one month; both years when the week spans two (AC-145, AC-344). */
export function weekRange(weekStart: string, alwaysYear = false): string {
  const end = weekEnd(weekStart);
  if (spansTwoYears(weekStart)) return `${dayMonth(weekStart)} ${parts(weekStart).year} – ${dayMonth(end)} ${parts(end).year}`;
  const from = parts(weekStart).month === parts(end).month ? `${parts(weekStart).day}` : dayMonth(weekStart);
  return `${from} – ${dayMonth(end)}${alwaysYear ? ` ${parts(end).year}` : ''}`;
}

/** The one-line full-version label, without a time zone name (AC-145). */
export function weekLabel(weekStart: string): string {
  return `${weekRange(weekStart, true)} · Week ${isoWeek(weekStart)}`;
}

/** Offsets of a Berlin day in order of occurrence: two on a clock-change day (AC-146). */
export function dayOffsets(date: string): string[] {
  const offsets = [offsetName(`${date}T00:00:00Z`), offsetName(`${date}T21:00:00Z`)];
  return offsets[0] === offsets[1] ? [offsets[0] ?? ''] : offsets;
}

/** The offsets of the week in order of occurrence. */
export function weekOffsets(weekStart: string): string[] {
  const seen: string[] = [];
  for (let index = 0; index < 7; index++) {
    for (const offset of dayOffsets(addDays(weekStart, index))) if (seen[seen.length - 1] !== offset) seen.push(offset);
  }
  return seen;
}

/** "Berlin time (CET)", or both offsets in a clock-change week (AC-341, AC-347). */
export function timeStatement(weekStart: string): string {
  return `Berlin time (${weekOffsets(weekStart).join(', ')})`;
}

const TYPE = { EARLY: 'Early', LATE: 'Late', NIGHT: 'Night' } as const;
export const SHIFT_TYPES = ['EARLY', 'LATE', 'NIGHT'] as const;
export const typeLabel = (type: ShiftSummary['shiftType']) => TYPE[type];

/** Known codes get a name; an unknown code is shown as received. */
const CODES: Record<string, string> = { NURSE: 'Nurse', CARE_ASSISTANT: 'Care assistant', ICU: 'ICU' };
export const codeLabel = (code: string) => CODES[code] ?? code;

/** "Night shift · Monday" (AC-355). */
export function shiftTitle(shift: ShiftSummary): string {
  return `${typeLabel(shift.shiftType)} shift · ${weekdayName(berlinDate(shift.startsAt))}`;
}

/**
 * One line: "4 Dec 06:00–14:00 CET · 8 h"; both dates when the shift ends on another day; each time with its own offset
 * when the offsets differ (AC-202, AC-356, AC-357).
 */
export function shiftInterval(shift: ShiftSummary): string {
  const startDate = berlinDate(shift.startsAt), endDate = berlinDate(shift.endsAt);
  const startOffset = offsetName(shift.startsAt), endOffset = offsetName(shift.endsAt);
  const start = berlinTime(shift.startsAt), end = berlinTime(shift.endsAt);
  const duration = formatDuration(elapsedMinutes(shift.startsAt, shift.endsAt));
  const sameOffset = startOffset === endOffset;
  if (startDate === endDate) {
    return `${dayMonth(startDate)} ${start}${sameOffset ? '' : ` ${startOffset}`}–${end} ${endOffset} · ${duration}`;
  }
  return `${dayMonth(startDate)} ${start}${sameOffset ? '' : ` ${startOffset}`} – ${dayMonth(endDate)} ${end} ${endOffset} · ${duration}`;
}

/** The calendar form "22:00–06:00"; the offsets only on a clock-change day (AC-52). */
export function timeRange(shift: ShiftSummary): string {
  const change = dayOffsets(berlinDate(shift.startsAt)).length > 1 || dayOffsets(berlinDate(shift.endsAt)).length > 1;
  const times = `${berlinTime(shift.startsAt)}–${berlinTime(shift.endsAt)}`;
  return change ? `${berlinTime(shift.startsAt)} ${offsetName(shift.startsAt)}–${berlinTime(shift.endsAt)} ${offsetName(shift.endsAt)}` : times;
}

/** "Ends 1 Dec" when the shift ends on a later Berlin day than it starts (AC-53, AC-289). */
export function endDateNote(shift: ShiftSummary): string | undefined {
  const end = berlinDate(shift.endsAt);
  return end === berlinDate(shift.startsAt) ? undefined : `Ends ${dayMonth(end)}`;
}

/** "A. Becker": the first character of the first part, then the other parts; a one-part name unchanged (AC-281). */
export function shortName(displayName: string): string {
  const [first = '', ...rest] = displayName.split(' ').filter((part) => part !== '');
  return rest.length === 0 ? first : `${Array.from(first)[0]}. ${rest.join(' ')}`;
}

/** Hours with the balance sign: a balance below 0 is a minus sign and "over limit", never "overtime" (AC-264, AC-265). */
export function balanceText(balanceMinutes: number, when: 'now' | 'after this shift'): string {
  return balanceMinutes < 0 ? `${formatDuration(balanceMinutes)} over limit ${when}` : `${formatDuration(balanceMinutes)} left ${when}`;
}
