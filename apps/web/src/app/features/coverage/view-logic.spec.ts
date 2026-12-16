import type { CandidateResponse, EmployeeSummary, ShiftSummary, WorkloadResponse } from '../../shared/api/coverage-api';
import { NIGHT, icuEmployees, icuShifts, icuWorkload, nightCandidates } from '../../shared/api/examples.testing';
import {
  balanceText, dayOffsets, endDateNote, isoWeek, shiftInterval, shiftTitle, shortName, timeRange, timeStatement, weekLabel, weekRange,
} from './format';
import { reasonCopy, reasonsOf } from './reason-copy';
import { filterByName, isMatch } from './search';
import { assignedEntries, cellNames, coveringQualifications, teamHours, visibleNameCount } from './shift-view';
import { overLimitIds, workloadFigures } from './workload-view';

const night = icuShifts.find((shift) => shift.id === NIGHT) as ShiftSummary;
const shiftAt = (startsAt: string, endsAt: string): ShiftSummary => ({ ...night, startsAt, endsAt });
const employee = (id: string, displayName: string): EmployeeSummary => ({ ...icuEmployees[0] as EmployeeSummary, id, displayName });
const workload = (entries: [string, number, number?][], weekStart = '2026-11-30'): WorkloadResponse => ({
  weekStart, zone: 'Europe/Berlin', employees: entries.map(([employeeId, plannedMinutes, limit]) => ({ employeeId, plannedMinutes, weeklyPlannedLimitMinutes: limit ?? 2100 })),
});

describe('week and time text', () => {
  it('labels the week on one line with ISO week numbers, week 53 and two years included (AC-145, AC-344)', () => {
    expect(weekLabel('2026-11-30')).toBe('30 Nov – 6 Dec 2026 · Week 49');
    expect(weekLabel('2026-12-28')).toBe('28 Dec 2026 – 3 Jan 2027 · Week 53');
    expect(isoWeek('2026-12-28')).toBe(53);
    expect(isoWeek('2027-01-04')).toBe(1);
    expect(weekRange('2026-11-30')).toBe('30 Nov – 6 Dec');
    expect(weekRange('2026-12-28')).toBe('28 Dec 2026 – 3 Jan 2027');
  });

  it('names the offset once, both in a clock-change week, in order of occurrence (AC-341, AC-347, AC-146)', () => {
    expect(timeStatement('2026-11-30')).toBe('Berlin time (CET)');
    expect(timeStatement('2026-07-06')).toBe('Berlin time (CEST)');
    expect(timeStatement('2026-10-19')).toBe('Berlin time (CEST, CET)');
    expect(timeStatement('2026-03-23')).toBe('Berlin time (CET, CEST)');
    expect(dayOffsets('2026-10-25')).toEqual(['CEST', 'CET']);
    expect(dayOffsets('2026-10-24')).toEqual(['CEST']);
  });

  it('writes the interval line in the forms of AC-202, AC-356 and AC-357, with no numeric month (AC-358)', () => {
    expect(shiftInterval(shiftAt('2026-12-04T05:00:00Z', '2026-12-04T13:00:00Z'))).toBe('4 Dec 06:00–14:00 CET · 8 h');
    expect(shiftInterval(night)).toBe('30 Nov 22:00 – 1 Dec 06:00 CET · 8 h');
    expect(shiftInterval(shiftAt('2026-10-24T20:00:00Z', '2026-10-25T05:00:00Z'))).toBe('24 Oct 22:00 CEST – 25 Oct 06:00 CET · 9 h');
    expect(shiftInterval(night)).not.toMatch(/\d{1,2}[./]\d{1,2}[./]/);
    expect(shiftTitle(night)).toBe('Night shift · Monday');
  });

  it('shows the offset in the calendar only on a clock-change day, and the end date of a later day (AC-52, AC-53, AC-289)', () => {
    expect(timeRange(night)).toBe('22:00–06:00');
    expect(timeRange(shiftAt('2026-10-24T20:00:00Z', '2026-10-25T05:00:00Z'))).toBe('22:00 CEST–06:00 CET');
    expect(endDateNote(night)).toBe('Ends 1 Dec');
    expect(endDateNote(shiftAt('2026-12-04T05:00:00Z', '2026-12-04T13:00:00Z'))).toBeUndefined();
  });

  it('shortens a name to the first character of the first part and keeps a one-part name (AC-281)', () => {
    expect(shortName('Anna Becker')).toBe('A. Becker');
    expect(shortName('Anna Maria von Berg')).toBe('A. Maria von Berg');
    expect(shortName('Madonna')).toBe('Madonna');
    expect(shortName('Özlem Kaya')).toBe('Ö. Kaya');
  });

  it('writes a negative balance with a minus sign and "over limit", never "overtime" (AC-264, AC-265, AC-266)', () => {
    expect(balanceText(-90, 'now')).toBe('−1 h 30 min over limit now');
    expect(balanceText(0, 'after this shift')).toBe('0 h left after this shift');
    expect(balanceText(480, 'after this shift')).toBe('8 h left after this shift');
    expect(balanceText(-90, 'now')).not.toMatch(/overtime/i);
  });
});

describe('over-limit information', () => {
  it('counts only strictly above the entry limit and shares a limit value only when all agree (AC-129, AC-130)', () => {
    const figures = workloadFigures(workload([['a', 2100], ['b', 2101], ['c', 100]]));
    expect(figures).toEqual({ plannedMinutes: 4301, aboveLimit: 1, sharedLimit: 2100 });
    expect(workloadFigures(workload([['a', 100, 2100], ['b', 100, 2400]])).sharedLimit).toBeUndefined();
    expect(workloadFigures(workload([]))).toEqual({ plannedMinutes: 0, aboveLimit: 0, sharedLimit: undefined });
  });

  it('is unknown, not empty, without the workload or when it lacks an assigned employee (AC-292, AC-293)', () => {
    const shifts = [{ ...night, assignedEmployees: [{ id: 'a', assignmentId: 'f0000000-0000-4000-8000-00000000000a', displayName: 'A One' }, { id: 'b', assignmentId: 'f0000000-0000-4000-8000-00000000000b', displayName: 'B Two' }] }];
    expect(overLimitIds(undefined, shifts)).toBeUndefined();
    expect(overLimitIds(workload([['a', 2200]]), shifts)).toBeUndefined();
    expect([...(overLimitIds(workload([['a', 2200], ['b', 100]]), shifts) ?? [])]).toEqual(['a']);
  });
});

describe('calendar names', () => {
  const shift: ShiftSummary = { ...night, assignedHeadcount: 5, assignedEmployees: ['Ann Aa', 'Bea Bb', 'Cem Cc', 'Dora Dd', 'Eli Ee'].map((displayName, i) => ({ id: `e${i}`, assignmentId: `f0000000-0000-4000-8000-00000000010${i}`, displayName })) };

  it('shows N names, over-limit first, with "+k" and the hidden over-limit count (AC-280, AC-282, AC-283, AC-286)', () => {
    expect(visibleNameCount(1280, false)).toBe(Number.POSITIVE_INFINITY);
    expect(visibleNameCount(1024, false)).toBe(2);
    expect(visibleNameCount(1280, true)).toBe(0);
    const names = cellNames(shift, new Set(['e3']), 3);
    expect(names.names.map((n) => n.text)).toEqual(['D. Dd', 'A. Aa', 'B. Bb']);
    expect(names.names[0]).toMatchObject({ over: true, full: 'Dora Dd' });
    expect(names.more).toBe(2);
    expect(names.hiddenOver).toBe(0);
    expect(cellNames(shift, new Set(['e4', 'e3']), 2)).toMatchObject({ more: 3, hiddenOver: 0 });
    expect(cellNames(shift, new Set(['e1', 'e2', 'e3', 'e4']), 2)).toMatchObject({ hiddenOver: 2 });
  });

  it('shows no "+k" without a hidden name, and counts over-limit employees when no name fits (AC-282, AC-287, AC-288)', () => {
    expect(cellNames({ ...shift, assignedHeadcount: 3, assignedEmployees: shift.assignedEmployees.slice(0, 3) }, undefined, 3).more).toBe(0);
    expect(cellNames(shift, new Set(['e0', 'e1']), 0)).toMatchObject({ names: [], more: 0, hiddenOver: 2 });
    expect(cellNames(shift, undefined, 3).names.every((n) => !n.over)).toBe(true);
  });
});

describe('assigned entries and candidate data', () => {
  const holders = nightCandidates.candidates.filter((c) => night.assignedEmployees.some((e) => e.id === c.employee.id));

  it('joins the assigned list to the candidate entries by employee ID (AC-255, AC-256)', () => {
    const entries = assignedEntries(night, nightCandidates) ?? [];
    expect(entries.map((entry) => entry.name)).toEqual(night.assignedEmployees.map((e) => e.displayName));
    expect(entries[0]?.balanceNow).toBe((holders[0]?.workloadByWeek[0]?.weeklyPlannedLimitMinutes ?? 0) - (holders[0]?.workloadByWeek[0]?.currentPlannedMinutes ?? 0));
  });

  it('lists a negative balance first, then name and ID (AC-257)', () => {
    const candidates: CandidateResponse = {
      ...nightCandidates,
      candidates: ['x', 'y', 'z'].map((id, i) => ({
        employee: employee(id, ['Zed', 'Amy', 'Bob'][i] ?? ''), eligible: false, reasonCodes: ['OVERLAP'],
        workloadByWeek: [{ weekStart: '2026-11-30', currentPlannedMinutes: id === 'x' ? 2500 : 100, projectedPlannedMinutes: 2500, weeklyPlannedLimitMinutes: 2400 }],
      })),
    };
    const shift = { ...night, assignedEmployees: [{ id: 'z', assignmentId: 'f0000000-0000-4000-8000-0000000000e3', displayName: 'Bob' }, { id: 'y', assignmentId: 'f0000000-0000-4000-8000-0000000000e2', displayName: 'Amy' }, { id: 'x', assignmentId: 'f0000000-0000-4000-8000-0000000000e1', displayName: 'Zed' }] };
    expect(assignedEntries(shift, candidates)?.map((entry) => entry.name)).toEqual(['Zed', 'Amy', 'Bob']);
  });

  it('is the data-changed case when a candidate entry lacks an assigned employee (AC-259)', () => {
    const shift = { ...night, assignedEmployees: [...night.assignedEmployees, { id: 'gone', assignmentId: 'f0000000-0000-4000-8000-0000000000e4', displayName: 'Gone' }] };
    expect(assignedEntries(shift, nightCandidates)).toBeUndefined();
  });

  it('shows only qualification codes that cover the whole shift, once each (AC-208, AC-255)', () => {
    const person = { ...employee('q', 'Q'), qualifications: [
      { code: 'ICU', validFrom: '2024-01-01T00:00:00Z' }, { code: 'ICU', validFrom: '2024-02-01T00:00:00Z' },
      { code: 'CPR', validFrom: '2024-01-01T00:00:00Z', validUntil: '2026-12-01T00:00:00Z' },
      { code: 'ACLS', validFrom: '2026-12-01T00:00:00Z' },
    ] };
    expect(coveringQualifications(person, night)).toEqual(['ICU']);
  });
});

describe('reasons', () => {
  const rest = 600;

  it('gives a distinct text per code and takes limits and rest from the response only (AC-68, AC-70, AC-268)', () => {
    const codes = ['INACTIVE', 'ROLE_MISMATCH', 'QUALIFICATION_MISSING', 'QUALIFICATION_EXPIRED', 'AVAILABILITY_MISSING_OR_PARTIAL', 'ABSENCE', 'OVERLAP', 'REST_VIOLATION', 'WORKLOAD_LIMIT'] as const;
    const texts = codes.map((code) => reasonCopy(code, night, rest).text);
    expect(new Set(texts).size).toBe(codes.length);
    expect(reasonCopy('REST_VIOLATION', night, 600).text).toBe('Less than 10 h rest between shifts');
    expect(reasonCopy('REST_VIOLATION', night, 660).text).toBe('Less than 11 h rest between shifts');
    expect(reasonCopy('ABSENCE', night, rest).text).not.toMatch(/sick|vacation|leave/i);
  });

  it('shows one badge from the first code and one text per code in response order (AC-221, AC-268)', () => {
    const result = reasonsOf(['REST_VIOLATION', 'WORKLOAD_LIMIT'], night, 660);
    expect(result.badge).toBe('Rest');
    expect(result.texts).toEqual(['Less than 11 h rest between shifts', 'This shift would pass the weekly limit']);
  });
});

describe('name search and team hours', () => {
  it('matches by decomposed, mark-free, lowercase substring after trimming (Definitions, AC-270)', () => {
    expect(isMatch('Özlem Kaya', 'ozlem')).toBe(true);
    expect(isMatch('Krüger', ' KRUGER ')).toBe(true);
    expect(isMatch('Krüger', 'krueger')).toBe(false);
    expect(isMatch('Anna', '   ')).toBe(true);
    expect(filterByName(['Anna', 'Ben'], (n) => n, ' an ')).toEqual(['Anna']);
  });

  const people = [employee('a', 'Ann'), employee('b', 'Bea'), employee('c', 'Cem'), employee('d', 'Dan')];

  it('groups people with and without hours, most loaded first, ties in directory order (AC-83, AC-328, AC-329)', () => {
    const groups = teamHours(workload([['a', 0], ['b', 600], ['c', 1200], ['d', 600]]), people);
    expect(groups?.thisWeek.map((e) => e.name)).toEqual(['Cem', 'Bea', 'Dan']);
    expect(groups?.noHours.map((e) => e.name)).toEqual(['Ann']);
  });

  it('keeps empty groups and reports different employee sets as data changed (AC-82, AC-85)', () => {
    expect(teamHours(workload([]), [])).toEqual({ thisWeek: [], noHours: [] });
    expect(teamHours(workload([['a', 0], ['b', 0], ['c', 0]]), people)).toBeUndefined();
    expect(teamHours(workload([['a', 0], ['b', 0], ['c', 0], ['zz', 0]]), people)).toBeUndefined();
  });

  it('works on the contract examples: workload of every ICU employee is named by the directory', () => {
    expect(teamHours(icuWorkload, icuEmployees)).toBeDefined();
  });
});
