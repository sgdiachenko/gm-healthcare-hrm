import { icuShifts } from '../../shared/api/examples.testing';
import { coverageOf, weekDays } from './week-view';

describe('week view values (SPEC-04-AC-50)', () => {
  it('puts each shift on the Berlin day on which it starts, the Sunday night included', () => {
    const days = weekDays('2026-11-30', icuShifts);
    expect(days.map((day) => day.date)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(days.map((day) => day.shifts.length)).toEqual([2, 1, 1, 2, 2, 1, 1]);
    expect(days[6]!.shifts[0]!.id).toBe('5e000000-0000-4000-8000-000000000007');
  });

  it('adds up the server counts', () => {
    expect(coverageOf(icuShifts)).toEqual({ assigned: 242, required: 245, openPlaces: 3, shiftsWithGap: 3, shifts: 10 });
    expect(coverageOf([])).toEqual({ assigned: 0, required: 0, openPlaces: 0, shiftsWithGap: 0, shifts: 0 });
  });
});
