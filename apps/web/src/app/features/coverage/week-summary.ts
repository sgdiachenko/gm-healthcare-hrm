import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Viewport } from '../../shared/layout/viewport';
import { CoverageController } from './coverage-controller';
import { regionView } from './region-view';
import { WORKLOAD_COPY, INCOMPLETE_COPY, summaryFigures } from './summary-model';
import { DataRegion } from './ui/data-region';
import { Icon } from '../../shared/ui/icon';

/**
 * The week summary: four figures in one row from 1280 px unless short, otherwise a compact strip of the same figures in
 * the same order.
 */
@Component({
  selector: 'app-week-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataRegion, Icon],
  template: `
    <section class="sum" [class.compact]="compact()" aria-labelledby="sum-title">
      <h2 id="sum-title" class="sr" #heading tabindex="-1">Week summary</h2>
      @for (figure of figures(); track figure.id) {
        <div class="fig" role="group" [class.pending]="figure.loading" [attr.aria-labelledby]="figure.id">
          @if (figure.loading) { <span class="sk" aria-hidden="true"></span> }
          <span class="lab" [id]="figure.id">{{ compact() ? figure.short.label : figure.label }}</span>
          <span class="val">@if (figure.icon; as icon) { <app-icon [name]="icon" /> }@if (figure.spoken; as spoken) {<span class="sr">{{ spoken }}</span><span aria-hidden="true">{{ figure.value }}</span>} @else {{{ figure.value }}}</span>
          <span class="qual">{{ compact() ? figure.short.qualifier : figure.qualifier }}</span>
        </div>
      }
    </section>
    <app-data-region [view]="workload()" [copy]="copy()" [focusTo]="heading" (retry)="retry()" />
    @if (shiftFiguresMissing()) { <p class="note">Shift figures are not shown.</p> }`,
  styles: `
    :host { display: block; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .sum { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border: 1px solid var(--line, #e1e6ee); border-radius: 8px; background: #fff; }
    .fig { display: grid; min-width: 0; padding: 4px 14px 6px; }
    .fig + .fig { border-left: 1px solid var(--line, #e1e6ee); }
    .lab { font-size: 12px; line-height: 16px; color: #526176; }
    .val { display: inline-flex; align-items: center; gap: 6px; font-size: 16px; line-height: 24px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .val:has(app-icon[data-name='warning']) { color: #7a4106; }
    .qual { font-size: 12px; line-height: 16px; color: #526176; }
    .compact { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 20px; border: 0; background: transparent; }
    .compact .fig { position: relative; display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; padding: 0; border: 0; }
    .compact .fig { align-items: center; }
    .compact .qual:empty { display: none; }
    .sum .fig.pending { padding: 8px 6px; border: 0; }
    .fig.pending > :not(.sk) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .fig.pending { position: relative; }
    .sk { display: block; height: 44px; border-radius: 6px; background: #e1e6ee; }
    .compact .fig.pending { padding: 0; }
    .compact .sk { width: 120px; height: 24px; }
    @media (prefers-reduced-motion: no-preference) { .sk { animation: pulse 1.6s ease-in-out infinite; } }
    @keyframes pulse { 50% { opacity: .55; } }
    .note { margin: 8px 0 0; font-size: 14px; line-height: 20px; color: #526176; }
  `,
})
export class WeekSummary {
  private readonly coverage = inject(CoverageController);
  private readonly vp = inject(Viewport);
  protected readonly copy = computed(() => (this.coverage.workloadMissing() ? INCOMPLETE_COPY : WORKLOAD_COPY));

  protected readonly compact = computed(() => this.vp.layout() !== 'wide' || this.vp.short());
  protected readonly figures = computed(() => summaryFigures({
    shifts: { data: this.coverage.shownShifts(), pending: !this.coverage.refreshing() && (this.coverage.shifts.isPending() || this.coverage.shifts.isPlaceholderData()) },
    workload: { data: this.coverage.shownWorkload(), pending: !this.coverage.refreshing() && (this.coverage.workload.isPending() || this.coverage.workload.isPlaceholderData()), incomplete: !!this.coverage.shownShifts() && !this.coverage.over() },
  }));
  /** Only the states of the workload read; the figures stay on screen whatever happens to it. */
  protected readonly workload = computed(() => {
    const query = this.coverage.workload;
    return regionView((query.isError() && !this.coverage.shownWorkload()) || this.coverage.workloadMissing() ? 'error' : 'ready', { stale: query.isRefetchError(), error: query.error() });
  });
  protected readonly shiftFiguresMissing = computed(() => this.coverage.shifts.isError() && !this.coverage.shownShifts() && !!this.coverage.shownWorkload());

  protected retry(): void { void this.coverage.workload.refetch(); }
}
