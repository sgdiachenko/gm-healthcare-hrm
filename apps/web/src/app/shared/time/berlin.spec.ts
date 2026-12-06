import { addDays, berlinDate, berlinTime, berlinWeekStart, elapsedMinutes, formatDuration, isWeekStart } from './berlin';

describe('Berlin calendar values', () => {
  it.each([
    ['2026-11-29T22:59:00Z', '2026-11-23'],
    ['2026-11-29T23:00:00Z', '2026-11-30'],
    ['2026-12-06T21:00:00Z', '2026-11-30'],
    ['2026-12-06T23:00:00Z', '2026-12-07'],
    // Summer time: Monday starts at 22:00 UTC on Sunday.
    ['2026-10-18T21:59:00Z', '2026-10-12'],
    ['2026-10-18T22:00:00Z', '2026-10-19'],
    ['2027-03-28T22:00:00Z', '2027-03-29'],
  ])('puts %s in the week of %s (SPEC-04-AC-50, -51)', (instant, week) => {
    expect(berlinWeekStart(instant)).toBe(week);
  });

  it('shows Berlin dates and times across a clock change and counts elapsed time', () => {
    expect([berlinDate('2026-10-24T20:00:00Z'), berlinTime('2026-10-24T20:00:00Z')]).toEqual(['2026-10-24', '22:00']);
    expect(berlinTime('2026-10-25T05:00:00Z')).toBe('06:00');
    expect(elapsedMinutes('2026-10-24T20:00:00Z', '2026-10-25T05:00:00Z')).toBe(540);
    expect(elapsedMinutes('2027-03-27T21:00:00Z', '2027-03-28T04:00:00Z')).toBe(420);
    expect(berlinTime('2026-11-29T23:00:00Z')).toBe('00:00');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2026-11-30', -7)).toBe('2026-11-23');
  });

  it.each(['2026-12-01', '2026-11-31', '2026-13-07', '20261130', '2026-11-30T00:00', '', 'week'])('rejects %j as a week', (value) => {
    expect(isWeekStart(value)).toBe(false);
  });

  it('accepts a Monday', () => expect(isWeekStart('2026-11-30')).toBe(true));

  it.each([[0, '0 h'], [480, '8 h'], [450, '7 h 30 min'], [45, '45 min'], [2401, '40 h 1 min'], [-480, '−8 h'], [126720, '2,112 h'], [60030, '1,000 h 30 min']])(
    'formats %i minutes as %s (SPEC-04-AC-219)', (minutes, text) => expect(formatDuration(minutes)).toBe(text));
});
