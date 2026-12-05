import type { WorkloadResponse } from '../../shared/api/coverage-api';
import { formatDuration } from '../../shared/time/berlin';
import { balanceText } from './format';
import type { TeamGroup } from './panel-state';
import { RegionCopy, RegionStatus, notInMockCopy } from './region-view';
import { filterByName, queryOf } from './search';
import { TeamHoursEntry, TeamHoursGroups, isTeamOver } from './shift-view';

export const TEAM_COPY: RegionCopy = {
  loading: 'Loading team hours',
  error: { title: 'Team hours did not load', explanation: 'Hours per employee are not shown. Try again.' },
  changed: { title: 'Team hours changed', explanation: 'The team changed while you were looking. Reload to see current team hours.' },
  stale: 'Team hours may be out of date.',
  notInMock: notInMockCopy('Team hours are'),
};

/** Both reads decide the region; employee sets that still differ after one refetch are a data change (SPEC-04-AC-85). */
export function teamStatus(state: { failed: boolean; loaded: boolean; matched: boolean; fetching: boolean; refetched: boolean }): RegionStatus {
  if (state.failed) return 'error';
  if (!state.loaded) return 'loading';
  if (state.matched) return 'ready';
  return state.fetching || !state.refetched ? 'loading' : 'changed';
}

export interface TeamTotals { readonly planned: string; readonly withHours: number; readonly without: number; readonly all: number }

export function teamTotals(workload: WorkloadResponse | undefined, groups: TeamHoursGroups): TeamTotals {
  return {
    planned: formatDuration(workload?.employees.reduce((sum, entry) => sum + entry.plannedMinutes, 0) ?? 0),
    withHours: groups.thisWeek.length, without: groups.noHours.length, all: groups.thisWeek.length + groups.noHours.length,
  };
}

export interface TeamRow { readonly id: string; readonly name: string; readonly over: boolean; readonly planned: string; readonly balance: string; readonly fill: number }

function teamRow(entry: TeamHoursEntry): TeamRow {
  return {
    id: entry.id, name: entry.name, over: isTeamOver(entry),
    planned: `${formatDuration(entry.plannedMinutes)} of ${formatDuration(entry.limitMinutes)}`,
    balance: balanceText(entry.limitMinutes - entry.plannedMinutes, 'now'),
    fill: Math.min(100, (entry.plannedMinutes / entry.limitMinutes) * 100),
  };
}

export interface TeamSection {
  readonly group: TeamGroup;
  readonly heading: string;
  /** The order statement after the heading (AC-348). */
  readonly order: string;
  readonly rows: readonly TeamRow[];
  readonly emptyText: string;
}

/** The two accordion groups with the entries that match the query (AC-83, AC-328–332). */
export function teamSections(groups: TeamHoursGroups, query: string): TeamSection[] {
  const searching = queryOf(query) !== '';
  const section = (group: TeamGroup, entries: readonly TeamHoursEntry[]): TeamSection => {
    const rows = filterByName(entries, (entry) => entry.name, query).map(teamRow);
    const week = group === 'week';
    return {
      group, rows,
      heading: week ? `This week (${rows.length})` : `No hours this week (${rows.length})`,
      order: week ? '· most loaded first' : '· A–Z',
      emptyText: searching ? 'No matches in this group' : week ? 'Nobody has hours this week' : 'Everyone has hours this week',
    };
  };
  return [section('week', groups.thisWeek), section('none', groups.noHours)];
}
