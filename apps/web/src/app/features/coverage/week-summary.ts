import { ChangeDetectionStrategy, Component, ElementRef, Injector, computed, inject, viewChild } from '@angular/core';
import { ReadFailure } from '../../shared/api/read-failure';
import { Viewport } from '../../shared/layout/viewport';
import { formatDuration } from '../../shared/time/berlin';
import { CoverageController } from './coverage-controller';
import { workloadFigures } from './workload-view';
import { coverageOf } from './week-view';
import { keepFocusAfter } from './ui/focus';
import { Icon } from './ui/icon';
import { RegionState } from './ui/region-state';

/**
 * The week summary: coverage, staffing gaps, planned workload and staff above the weekly limit, each with label, value
 * and qualifier (SPEC-04-AC-56–58, AC-129–131, AC-149–154, AC-297, AC-301, AC-302). Four figures in one row from 1280 px
 * unless short, otherwise a compact strip of the same figures in the same order.
 */
@Component({
  selector: 'app-week-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, RegionState],
  template: `
    <section class="sum" [class.compact]="compact()" aria-labelledby="sum-title">
      <h2 id="sum-title" class="sr" #heading tabindex="-1">Week summary</h2>
      <div class="fig" role="group" aria-labelledby="f-cov">
        <span class="lab" id="f-cov">Coverage</span>
        @if (c.shifts.isPending()) { <span class="val">…</span><span class="qual">Loading</span> }
        @else if (!shifts()) { <span class="val">–</span><span class="qual">Not shown</span> }
        @else if (empty()) { <span class="val">–</span><span class="qual">Not planned</span> }
        @else { <span class="val"><span class="sr">{{ totals().assigned }} assigned of {{ totals().required }} required</span><span aria-hidden="true">{{ totals().assigned }} / {{ totals().required }}</span></span><span class="qual">assigned / required</span> }
      </div>
      <div class="fig" role="group" aria-labelledby="f-gap">
        <span class="lab" id="f-gap">Staffing gaps</span>
        @if (c.shifts.isPending()) { <span class="val">…</span><span class="qual">Loading</span> }
        @else if (!shifts()) { <span class="val">–</span><span class="qual">Not shown</span> }
        @else if (empty()) { <span class="val">–</span><span class="qual">Not planned</span> }
        @else { <span class="val">@if (totals().openPlaces > 0) { <app-icon name="warning" /> } @else { <app-icon name="check" /> }{{ totals().openPlaces }} open</span>
          <span class="qual">in {{ totals().shiftsWithGap }} of {{ totals().shifts }} shifts</span> }
      </div>
      <div class="fig" role="group" aria-labelledby="f-hrs">
        <span class="lab" id="f-hrs">Planned workload</span>
        @if (empty()) { <span class="val">–</span><span class="qual">Not planned</span> }
        @else if (c.workload.data()) { <span class="val">{{ planned() }}</span><span class="qual">planned, not worked</span> }
        @else if (c.workload.isPending()) { <span class="val">…</span><span class="qual">Loading</span> }
        @else { <span class="val">–</span><span class="qual">Not shown</span> }
      </div>
      <div class="fig" role="group" aria-labelledby="f-over">
        <span class="lab" id="f-over">Staff above the weekly limit</span>
        @if (empty()) { <span class="val">–</span><span class="qual">Not planned</span> }
        @else if (figures(); as f) {
          <span class="val">@if (f.aboveLimit > 0) { <app-icon name="warning" /> }{{ f.aboveLimit }}</span>
          <span class="qual">@if (f.sharedLimit !== undefined) { over {{ limit(f.sharedLimit) }} per week } @else { over their weekly limit }</span>
        } @else if (c.workload.isPending()) { <span class="val">…</span><span class="qual">Loading</span> }
        @else { <span class="val">–</span><span class="qual">Not loaded</span> }
      </div>
    </section>
    @if (c.workload.isError() && !c.workload.data()) {
      <app-region-state kind="alert" title="Workload did not load" explanation="Planned hours and over-limit marks are not shown. Try again." [reference]="reference()" (action)="retry()" />
    } @else if (c.workload.isRefetchError()) {
      <app-region-state kind="stale" title="Workload may be out of date." (action)="retry()" />
    }
    @if (c.shifts.isError() && !c.shifts.data() && c.workload.data()) { <p class="note">Shift figures are not shown.</p> }`,
  styles: `
    :host { display: block; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .sum { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
    .fig { display: grid; gap: 0; min-width: 0; padding: 8px 12px; border: 1px solid #d5dce5; border-radius: 8px; background: #fff; }
    .lab { font-size: 12px; line-height: 16px; color: #526176; }
    .val { display: inline-flex; align-items: center; gap: 6px; font-size: 20px; line-height: 28px; font-weight: 600; }
    .qual { font-size: 12px; line-height: 16px; color: #526176; }
    .compact { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 6px 10px; border: 1px solid #d5dce5; border-radius: 8px; background: #fff; }
    .compact .fig { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px; padding: 0; border: 0; border-radius: 0; }
    .compact .val { font-size: 14px; line-height: 20px; }
    .note { margin: 8px 0 0; font-size: 14px; line-height: 20px; color: #526176; }
  `,
})
export class WeekSummary {
  protected readonly c = inject(CoverageController);
  private readonly vp = inject(Viewport);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly compact = computed(() => this.vp.layout() !== 'wide' || this.vp.short());
  protected readonly shifts = computed(() => this.c.shifts.data());
  protected readonly empty = computed(() => this.shifts()?.length === 0);
  protected readonly totals = computed(() => coverageOf(this.shifts() ?? []));
  protected readonly figures = computed(() => { const w = this.c.workload.data(); return w && workloadFigures(w); });
  protected readonly planned = computed(() => formatDuration(this.figures()?.plannedMinutes ?? 0));
  protected limit = formatDuration;
  protected reference = () => { const e = this.c.workload.error(); return e instanceof ReadFailure ? e.supportReference : undefined; };

  protected retry(): void {
    void this.c.workload.refetch();
    keepFocusAfter(() => this.heading().nativeElement, this.injector);
  }
}
