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

export interface SummaryFigure {
  readonly id: 'f-cov' | 'f-gap' | 'f-hrs' | 'f-over';
  readonly label: string;
  readonly value: string;
  readonly qualifier: string;
  /** Spoken form where the visible value needs one. */
  readonly spoken?: string;
  readonly icon?: 'warning' | 'check';
}

export interface SummaryInput {
  readonly shifts: { readonly data: readonly ShiftSummary[] | undefined; readonly pending: boolean };
  readonly workload: { readonly data: WorkloadResponse | undefined; readonly pending: boolean };
}

const LABELS = { 'f-cov': 'Coverage', 'f-gap': 'Staffing gaps', 'f-hrs': 'Planned workload', 'f-over': 'Staff above the weekly limit' } as const;

/**
 * Coverage, staffing gaps, planned workload and staff above the weekly limit, in that order, each with label, value and
 * qualifier; unknown is never shown as zero (SPEC-04-AC-56–58, AC-129–131, AC-149–154, AC-297, AC-301, AC-302).
 */
export function summaryFigures({ shifts, workload }: SummaryInput): SummaryFigure[] {
  const figure = (id: SummaryFigure['id'], value: string, qualifier: string, extra: Partial<SummaryFigure> = {}): SummaryFigure => ({ id, label: LABELS[id], value, qualifier, ...extra });
  const empty = shifts.data?.length === 0;
  const totals = coverageOf(shifts.data ?? []);
  const fromShifts = (id: SummaryFigure['id'], shown: () => SummaryFigure) =>
    shifts.pending ? figure(id, '…', 'Loading') : !shifts.data ? figure(id, '–', 'Not shown') : empty ? figure(id, '–', 'Not planned') : shown();
  const fromWorkload = (id: SummaryFigure['id'], missing: string, shown: (data: WorkloadResponse) => SummaryFigure) =>
    empty ? figure(id, '–', 'Not planned') : workload.data ? shown(workload.data) : workload.pending ? figure(id, '…', 'Loading') : figure(id, '–', missing);
  return [
    fromShifts('f-cov', () => figure('f-cov', `${totals.assigned} / ${totals.required}`, 'assigned / required', { spoken: `${totals.assigned} assigned of ${totals.required} required` })),
    fromShifts('f-gap', () => figure('f-gap', `${totals.openPlaces} open`, `in ${totals.shiftsWithGap} of ${totals.shifts} shifts`, { icon: totals.openPlaces > 0 ? 'warning' : 'check' })),
    fromWorkload('f-hrs', 'Not shown', (data) => figure('f-hrs', formatDuration(workloadFigures(data).plannedMinutes), 'planned, not worked')),
    fromWorkload('f-over', 'Not loaded', (data) => {
      const { aboveLimit, sharedLimit } = workloadFigures(data);
      return figure('f-over', `${aboveLimit}`, sharedLimit !== undefined ? `over ${formatDuration(sharedLimit)} per week` : 'over their weekly limit', aboveLimit > 0 ? { icon: 'warning' } : {});
    }),
  ];
}
