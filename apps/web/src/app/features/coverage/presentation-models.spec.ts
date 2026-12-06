import { ReadFailure } from '../../shared/api/read-failure';
import { calendarRequirement } from './calendar-model';
import { NIGHT, icuShifts, icuWorkload, nightCandidates } from '../../shared/api/examples.testing';
import { QueryState, queryRegion } from './region-view';
import { assignedPeople, candidateGroups, candidateStatus, choiceLost } from './shift-details-model';
import { summaryFigures } from './summary-model';
import { teamSections, teamStatus } from './team-hours-model';

const night = icuShifts.find((shift) => shift.id === NIGHT)!;
const query = <T>(state: { data?: T; pending?: boolean; failed?: boolean; error?: unknown }): QueryState<T> => ({
  data: () => state.data, isPending: () => state.pending ?? false, isError: () => state.failed ?? false,
  isRefetchError: () => !!state.failed && state.data !== undefined, error: () => state.error,
});

describe('region view', () => {
  it('is loading, failed with its reference, ready, or ready and out of date', () => {
    expect(queryRegion(query({ pending: true })).status).toBe('loading');
    expect(queryRegion(query({ failed: true, error: new ReadFailure('unavailable', 'abc') }))).toMatchObject({ status: 'error', reference: 'abc', notInMock: false });
    expect(queryRegion(query({ data: 1 }))).toMatchObject({ status: 'ready', stale: false, data: 1 });
    expect(queryRegion(query({ data: 1, failed: true }))).toMatchObject({ status: 'ready', stale: true });
  });
});

describe('shift details model', () => {
  it('splits the matching candidates by the server verdict and counts all eligible ones', () => {
    const all = candidateGroups(night, nightCandidates, '');
    expect(all.matched).toBe(nightCandidates.candidates.length);
    const none = candidateGroups(night, nightCandidates, 'zzz');
    expect(none).toMatchObject({ matched: 0, eligible: [], excluded: [], eligibleCount: all.eligibleCount, total: all.total });
    expect(candidateGroups(night, undefined, '')).toMatchObject({ matched: 0, eligibleCount: undefined });
  });

  it('keeps the assigned names without candidate data', () => {
    expect(assignedPeople(night, undefined, '').map((person) => [person.name, person.meta, person.hours])).toEqual(night.assignedEmployees.map((e) => [e.displayName, '', undefined]));
  });

  it('loses a choice that the query hides or that became ineligible, not one that stays', () => {
    const chosen = nightCandidates.candidates.find((c) => c.eligible)!.employee;
    const excluded = nightCandidates.candidates.find((c) => !c.eligible)!.employee;
    expect(choiceLost(chosen.id, nightCandidates, '')).toBe(false);
    expect(choiceLost(chosen.id, nightCandidates, chosen.displayName)).toBe(false);
    expect(choiceLost(chosen.id, nightCandidates, 'zzz')).toBe(true);
    expect(choiceLost(excluded.id, nightCandidates, '')).toBe(true);
  });

  it('ranks the candidate states: changed, then loading, then failed', () => {
    expect(candidateStatus('changed', { pending: true, failed: true })).toBe('changed');
    expect(candidateStatus('refetching', { pending: false, failed: false })).toBe('loading');
    expect(candidateStatus('ok', { pending: false, failed: true })).toBe('error');
    expect(candidateStatus('ok', { pending: false, failed: false })).toBe('ready');
  });
});

describe('team hours and summary models', () => {
  it('reports a data change only after a refetch that did not help', () => {
    const base = { failed: false, loaded: true, matched: false, fetching: false };
    expect(teamStatus({ ...base, refetched: false })).toBe('loading');
    expect(teamStatus({ ...base, refetched: true })).toBe('changed');
    expect(teamStatus({ ...base, refetched: true, fetching: true })).toBe('loading');
  });

  it('keeps both groups, with the empty text of a search', () => {
    expect(teamSections({ thisWeek: [], noHours: [] }, 'x').map((s) => [s.group, s.emptyText])).toEqual([['week', 'No matches in this group'], ['none', 'No matches in this group']]);
  });

  it('never shows an unknown figure as zero', () => {
    const figures = summaryFigures({ shifts: { data: undefined, pending: false }, workload: { data: undefined, pending: true } });
    expect(figures.map((f) => [f.value, f.qualifier])).toEqual([['–', 'Not shown'], ['–', 'Not shown'], ['…', 'Loading'], ['…', 'Loading']]);
    const empty = summaryFigures({ shifts: { data: [], pending: false }, workload: { data: icuWorkload, pending: false } });
    expect(empty.every((f) => f.value === '–' && f.qualifier === 'Not planned')).toBe(true);
  });
});

describe('calendar header requirement', () => {
  it('names the role and qualification only when every week shift requires the same pair (SPEC-04-AC-171)', () => {
    const pair = { ...night, requiredRole: 'NURSE' as const, requiredQualification: 'ICU' as const };
    expect(calendarRequirement([pair, { ...pair, id: 'other' }])).toBe('Nurse · ICU');
    expect(calendarRequirement([pair, { ...pair, requiredQualification: 'CARDIOLOGY' as never }])).toBeUndefined();
    expect(calendarRequirement([pair, { ...pair, requiredRole: 'PHYSICIAN' as never }])).toBeUndefined();
    expect(calendarRequirement([])).toBeUndefined();
  });
});
