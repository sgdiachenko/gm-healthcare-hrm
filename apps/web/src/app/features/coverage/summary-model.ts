import type { ShiftSummary, WorkloadResponse } from '../../shared/api/coverage-api';
import { formatDuration } from '../../shared/time/berlin';
import { RegionCopy, notInMockCopy } from './region-view';
import { coverageOf } from './week-view';
import { workloadFigures } from './workload-view';

export const WORKLOAD_COPY: RegionCopy = {
  error: { title: 'Workload did not load', explanation: 'Planned hours and over-limit marks are not shown. Try again.' },
  stale: 'Workload may be out of date.',
  notInMock: notInMockCopy('Workload is'),
};

export const INCOMPLETE_COPY: RegionCopy = {
  error: { title: 'Over-limit information is not loaded', explanation: 'The workload does not cover everyone assigned this week. Try again.' },
};

export interface SummaryFigure {
  readonly id: 'f-cov' | 'f-gap' | 'f-hrs' | 'f-over';
  readonly label: string;
  readonly value: string;
  readonly qualifier: string;
  /** The compact strip: a short label, and a qualifier only where it adds something to the value. */
  readonly short: { readonly label: string; readonly qualifier: string };
  /** Spoken form where the visible value needs one. */
  readonly spoken?: string;
  readonly icon?: 'warning' | 'check';
  /** The read behind the figure is pending: the strip draws a block in its place. */
  readonly loading?: true;
}

export interface SummaryInput {
  readonly shifts: { readonly data: readonly ShiftSummary[] | undefined; readonly pending: boolean };
  /** `incomplete`: the data lacks someone assigned to a week shift, so nothing is said about the limit (AC-293). */
  readonly workload: { readonly data: WorkloadResponse | undefined; readonly pending: boolean; readonly incomplete?: boolean };
}

const SHORT = { 'f-cov': 'Coverage', 'f-gap': 'Gaps', 'f-hrs': 'Planned', 'f-over': 'Over limit' } as const;
const LABELS = { 'f-cov': 'Coverage', 'f-gap': 'Staffing gaps', 'f-hrs': 'Planned workload', 'f-over': 'Staff above the weekly limit' } as const;

/**
 * Coverage, staffing gaps, planned workload and staff above the weekly limit, in that order, each with label, value and
 * qualifier; unknown is never shown as zero (SPEC-04-AC-56–58, AC-129–131, AC-149–154, AC-297, AC-301, AC-302).
 */
export function summaryFigures({ shifts, workload }: SummaryInput): SummaryFigure[] {
  const figure = (id: SummaryFigure['id'], value: string, qualifier: string, extra: Partial<SummaryFigure> = {}): SummaryFigure => ({ id, label: LABELS[id], value, qualifier, short: { label: SHORT[id], qualifier }, ...extra });
  const empty = shifts.data?.length === 0;
  const totals = coverageOf(shifts.data ?? []);
  const fromShifts = (id: SummaryFigure['id'], shown: () => SummaryFigure) =>
    shifts.pending ? figure(id, '…', 'Loading', { loading: true }) : !shifts.data ? figure(id, '–', 'Not shown') : empty ? figure(id, '–', 'Not planned') : shown();
  const fromWorkload = (id: SummaryFigure['id'], missing: string, shown: (data: WorkloadResponse) => SummaryFigure) =>
    empty ? figure(id, '–', 'Not planned') : workload.data ? shown(workload.data) : workload.pending ? figure(id, '…', 'Loading', { loading: true }) : figure(id, '–', missing);
  return [
    fromShifts('f-cov', () => figure('f-cov', `${totals.assigned} / ${totals.required}`, 'assigned / required', { spoken: `${totals.assigned} assigned of ${totals.required} required`, short: { label: SHORT['f-cov'], qualifier: '' } })),
    fromShifts('f-gap', () => figure('f-gap', `${totals.openPlaces} open`, `in ${totals.shiftsWithGap} of ${totals.shifts} shifts`, { icon: totals.openPlaces > 0 ? 'warning' : 'check', short: { label: SHORT['f-gap'], qualifier: `in ${totals.shiftsWithGap} of ${totals.shifts}` } })),
    fromWorkload('f-hrs', 'Not shown', (data) => figure('f-hrs', formatDuration(workloadFigures(data).plannedMinutes), 'planned, not worked', { short: { label: SHORT['f-hrs'], qualifier: '' } })),
    fromWorkload('f-over', 'Not loaded', (data) => {
      if (workload.incomplete) return figure('f-over', '–', 'Not loaded');
      const { aboveLimit, sharedLimit } = workloadFigures(data);
      return figure('f-over', `${aboveLimit}`, sharedLimit !== undefined ? `over ${formatDuration(sharedLimit)} per week` : 'over their weekly limit', { short: { label: sharedLimit !== undefined ? `Over ${formatDuration(sharedLimit)}` : SHORT['f-over'], qualifier: '' }, ...(aboveLimit > 0 ? { icon: 'warning' as const } : {}) });
    }),
  ];
}
