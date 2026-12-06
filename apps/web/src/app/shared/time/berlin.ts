/*
 * Europe/Berlin calendar values for display and selection, independent of the browser zone (SPEC-04-AC-51).
 * A week is named by its Monday as `yyyy-mm-dd`; eligibility and planned hours stay server-side.
 */
const BERLIN_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
const BERLIN_TIME = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const utcDay = (date: string) => new Date(`${date}T00:00:00Z`);
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export function berlinDate(instant: string | Date): string {
  return BERLIN_DATE.format(new Date(instant));
}

export function berlinTime(instant: string | Date): string {
  return BERLIN_TIME.format(new Date(instant));
}

export function addDays(date: string, days: number): string {
  const day = utcDay(date);
  day.setUTCDate(day.getUTCDate() + days);
  return isoDay(day);
}

export function mondayOf(date: string): string {
  return addDays(date, -((utcDay(date).getUTCDay() + 6) % 7));
}

/** The Berlin week in which an instant lies. */
export function berlinWeekStart(instant: string | Date): string {
  return mondayOf(berlinDate(instant));
}

/** A real calendar date that is a Monday; anything else is not a week (SPEC-04-AC-43). */
export function isWeekStart(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const day = utcDay(value);
  return !Number.isNaN(day.getTime()) && isoDay(day) === value && day.getUTCDay() === 1;
}

export function elapsedMinutes(startsAt: string, endsAt: string): number {
  return Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000);
}

/** Whole hours as "n h", any remainder in minutes, nothing rounded (SPEC-04-AC-219); a minus sign for negatives. */
export function formatDuration(minutes: number): string {
  const total = Math.abs(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  const whole = hours.toLocaleString('en-GB');
  const text = rest === 0 ? `${whole} h` : hours === 0 ? `${rest} min` : `${whole} h ${rest} min`;
  return minutes < 0 ? `−${text}` : text;
}
