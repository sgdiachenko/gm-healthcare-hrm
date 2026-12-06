import type { Candidate, CandidateResponse, ShiftSummary } from '../../shared/api/coverage-api';
import { formatDuration } from '../../shared/time/berlin';
import { balanceText, codeLabel, shiftInterval, shiftTitle } from './format';
import { reasonsOf } from './reason-copy';
import type { RegionCopy, RegionStatus } from './region-view';
import { filterByName, queryOf } from './search';
import { AssignedEntry, HoursEntry, assignedEntries, coveringQualifications, hoursOf } from './shift-view';

/* View model of the shift details: what the panel shows, from the listed shift and the candidate response only. */

export interface PersonHours {
  /** The values with their meaning in words, for assistive technology (AC-212). */
  readonly text: string;
  /** The compact form the frames draw. */
  readonly shown: string;
  /** Width of the second bar segment: what this shift adds. */
  readonly added: number;
  readonly balance: string;
  readonly over: boolean;
  /** Width of the supplementary bar in percent. */
  readonly fill: number;
}

export interface PersonView {
  readonly id: string;
  readonly name: string;
  /** Role and covering qualifications, e.g. "Nurse · ICU"; empty while roles are not loaded. */
  readonly meta: string;
  /** Warning icon beside the name: over the limit now. */
  readonly warn: boolean;
  readonly reasons?: { readonly badge: string | undefined; readonly texts: readonly string[] };
  readonly hours?: PersonHours;
}

type When = 'now' | 'after this shift';
const percent = (minutes: number, limit: number) => Math.min(100, (minutes / limit) * 100);

function hoursView(hours: HoursEntry | undefined, when: When): PersonHours | undefined {
  if (!hours) return undefined;
  const shown = when === 'now' ? hours.currentMinutes : hours.projectedMinutes;
  const balance = hours.limitMinutes - shown;
  return {
    text: when === 'now'
      ? `${formatDuration(hours.currentMinutes)} of ${formatDuration(hours.limitMinutes)} planned this week`
      : `Now ${formatDuration(hours.currentMinutes)} · after this shift ${formatDuration(hours.projectedMinutes)} · limit ${formatDuration(hours.limitMinutes)}`,
    shown: when === 'now'
      ? `${formatDuration(hours.currentMinutes)} of ${formatDuration(hours.limitMinutes)}`
      : `${formatDuration(hours.currentMinutes)} → ${formatDuration(hours.projectedMinutes)} of ${formatDuration(hours.limitMinutes)}`,
    balance: balanceText(balance, when),
    over: balance < 0,
    fill: percent(hours.currentMinutes, hours.limitMinutes),
    added: percent(shown, hours.limitMinutes) - percent(hours.currentMinutes, hours.limitMinutes),
  };
}

const metaOf = (role: string, qualifications: readonly string[]) => [role, ...qualifications].filter((code) => code !== '').map(codeLabel).join(' · ');

function candidateView(candidate: Candidate, shift: ShiftSummary, minimumRestMinutes: number): PersonView {
  const hours = hoursView(hoursOf(candidate), 'after this shift');
  return {
    id: candidate.employee.id, name: candidate.employee.displayName, warn: false,
    meta: metaOf(candidate.employee.role, coveringQualifications(candidate.employee, shift)),
    ...(hours ? { hours } : {}),
    ...(candidate.eligible ? {} : { reasons: reasonsOf(candidate.reasonCodes, shift, minimumRestMinutes) }),
  };
}

const matching = (data: CandidateResponse | undefined, query: string) => filterByName(data?.candidates ?? [], (candidate) => candidate.employee.displayName, query);

export interface CandidateGroups {
  readonly eligible: readonly PersonView[];
  readonly excluded: readonly PersonView[];
  readonly matched: number;
  readonly total: number;
  /** All eligible candidates, whatever the query; `undefined` without usable data. */
  readonly eligibleCount: number | undefined;
}

/** The candidates that match the query, split by the server's verdict, in response order. */
export function candidateGroups(shift: ShiftSummary, data: CandidateResponse | undefined, query: string): CandidateGroups {
  const matched = matching(data, query);
  const views = (eligible: boolean) => matched.filter((candidate) => candidate.eligible === eligible).map((candidate) => candidateView(candidate, shift, data?.minimumRestMinutes ?? 0));
  return {
    eligible: views(true), excluded: views(false), matched: matched.length, total: data?.candidates.length ?? 0,
    eligibleCount: data?.candidates.filter((candidate) => candidate.eligible).length,
  };
}

/** Assigned people with hours when the candidate data is usable, names only otherwise (SPEC-04-AC-255–258). */
export function assignedPeople(shift: ShiftSummary, data: CandidateResponse | undefined, query: string): PersonView[] {
  const full = data && assignedEntries(shift, data);
  const entries: readonly AssignedEntry[] = full ?? shift.assignedEmployees.map((employee) => ({ id: employee.id, name: employee.displayName, role: '', qualifications: [], hours: undefined, balanceNow: undefined }));
  return filterByName(entries, (entry) => entry.name, query).map((entry) => {
    const hours = hoursView(entry.hours, 'now');
    return { id: entry.id, name: entry.name, meta: metaOf(entry.role, entry.qualifications), warn: (entry.balanceNow ?? 0) < 0, ...(hours ? { hours } : {}) };
  });
}

/** A query that hides the chosen candidate clears the choice; so does a refetch that makes them ineligible (AC-79, AC-277). */
export function choiceLost(chosen: string, data: CandidateResponse | undefined, query: string): boolean {
  const hidden = queryOf(query) !== '' && !matching(data, query).some((candidate) => candidate.employee.id === chosen);
  const ineligible = data?.candidates.find((candidate) => candidate.employee.id === chosen)?.eligible === false;
  return hidden || ineligible;
}

/** The candidate region: a version that stays different is a data change; without data it loads or has failed. */
export function candidateStatus(version: 'ok' | 'refetching' | 'changed', query: { pending: boolean; failed: boolean }): RegionStatus {
  if (version === 'changed') return 'changed';
  if (query.pending || version === 'refetching') return 'loading';
  return query.failed ? 'error' : 'ready';
}

const CHANGED = { title: 'Shift candidates changed', explanation: 'The shift changed while you were looking. Reload to see its current candidates.' };

/** The Assigned tab keeps the names whatever happens to the candidate read (AC-255–258). */
export const assignedCopy = (notInMock: boolean): RegionCopy => ({
  loading: 'Loading roles and hours',
  error: { title: notInMock ? 'Roles and hours are not available in the mock' : 'Roles and hours did not load', explanation: 'The assigned names are shown.' },
  changed: CHANGED,
});

export const candidatesCopy = (notInMock: boolean): RegionCopy => ({
  loading: 'Loading candidates',
  error: notInMock
    ? { title: 'Candidates are not available in the mock', explanation: 'The mock build has no example for this shift.' }
    : { title: 'Candidates did not load', explanation: 'Eligible and excluded staff are not shown. Try again.' },
  changed: CHANGED,
  stale: 'Candidates may be out of date.',
});

export interface ShiftHeader {
  readonly title: string;
  readonly interval: string;
  readonly requirement: string;
  readonly gap: boolean;
  readonly status: string;
  readonly assignedHeadcount: number;
  readonly staffingGap: number;
}

export function shiftHeader(shift: ShiftSummary): ShiftHeader {
  const gap = shift.staffingGap > 0;
  return {
    title: shiftTitle(shift), interval: shiftInterval(shift),
    requirement: `Role: ${codeLabel(shift.requiredRole)} · Qualification: ${codeLabel(shift.requiredQualification)}`,
    gap, status: `${shift.assignedHeadcount} / ${shift.requiredHeadcount} · ${gap ? `${shift.staffingGap} free` : 'covered'}`,
    assignedHeadcount: shift.assignedHeadcount, staffingGap: shift.staffingGap,
  };
}

/** The one announcement after the candidates of a newly selected shift have loaded (AC-239). */
export function loadedAnnouncement(departmentName: string | undefined, shift: ShiftSummary, data: CandidateResponse): string {
  const gap = shift.staffingGap > 0 ? `${shift.staffingGap} free` : 'covered';
  return `${departmentName}, ${shiftTitle(shift)}, ${shiftInterval(shift)}, ${shift.assignedHeadcount} of ${shift.requiredHeadcount} assigned, ${gap}, ${data.candidates.filter((c) => c.eligible).length} eligible`;
}
