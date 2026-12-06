import { ChangeDetectionStrategy, Component, computed, inject, output, signal, viewChild } from '@angular/core';
import { Viewport } from '../../shared/layout/viewport';
import { berlinDate } from '../../shared/time/berlin';
import { calendarRequirement, gapJumps, PLAN_COPY } from './calendar-model';
import { CoverageController } from './coverage-controller';
import { DayView } from './day-view';
import { timeStatement } from './format';
import { visibleNameCount } from './shift-view';
import { DataRegion, RegionContent } from './ui/data-region';
import { Icon } from './ui/icon';
import { WeekGrid } from './week-grid';

/**
 * The calendar region: Week view from 1024 px, Day and Week views with Day first at 600–1023 (SPEC-04-AC-90, AC-128,
 * AC-177). The "Berlin time" statement stands once, in the header or in the Day card (AC-341).
 */
@Component({
  selector: 'app-calendar-region',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataRegion, DayView, Icon, RegionContent, WeekGrid],
  template: `
    @if (dayViewOffered()) {
      <div class="toolbar">
          <div class="tabs" role="tablist" aria-label="Calendar view">
            @for (tab of tabs; track tab) {
              <button type="button" role="tab" class="cv-btn tab" [id]="'view-' + tab" [attr.aria-selected]="view() === tab" [attr.aria-controls]="'view-panel'"
                [tabindex]="view() === tab ? 0 : -1" (click)="choose(tab)" (keydown)="tabKey($event)">{{ tab === 'day' ? 'Day' : 'Week' }}</button>
            }
          </div>
        @if (view() === 'day') { <span class="key">✓ covered · ! gap · – no shift (early, late, night)</span> }
        @else if (jumps().length > 0) {
          <span class="key">Jump to gap</span>
          <ul class="jump">@for (gap of jumps(); track gap.id) {
            <li><button type="button" class="cv-btn" [attr.aria-label]="gap.name" (click)="jump(gap.id)"><app-icon name="warning" /> {{ gap.label }}</button></li>
          }</ul>
        }
      </div>
    }
    <section class="cal" [class.daily]="view() === 'day'" aria-labelledby="cal-title">
      <div class="head" [class.sr]="view() === 'day'">
        <h2 id="cal-title" #heading tabindex="-1">Weekly shift plan</h2>
        @if (requirement(); as text) { <span class="req">{{ text }}</span> }
        @if (statement(); as text) { <span class="time">{{ text }}</span> }
        @if (view() === 'week' && plan().data?.length) { <span class="legend" aria-hidden="true"><span class="ok"><app-icon name="check" [size]="14" />Covered</span><span class="gap"><app-icon name="warning" [size]="14" />Staffing gap</span></span> }
      </div>
      <div id="view-panel" class="panel" role="tabpanel" [attr.aria-labelledby]="'view-' + view()">
        <app-data-region [view]="plan()" [copy]="copy" [focusTo]="heading" (retry)="retry()">
          <ng-template [appRegionContent]="plan()" let-shifts>
            @if (view() === 'day') {
              <app-day-view [weekStart]="weekStart()" [shifts]="shifts" [over]="over()" [selectedId]="selectedId()" [today]="today()" (picked)="pick($event)" />
            } @else {
              <app-week-grid [weekStart]="weekStart()" [shifts]="shifts" [over]="over()" [selectedId]="selectedId()" [nameCount]="nameCount()" (picked)="pick($event)" />
            }
          </ng-template>
        </app-data-region>
      </div>
    </section>
    @if (refreshingVisible()) {
      <div class="loader" role="status"><span class="spin" aria-hidden="true"></span><span class="sr">Loading the new week</span></div>
    }`,
  styles: `
    :host { position: relative; display: block; min-height: 0; }
    /* A semi-transparent layer with a spinner over the kept week while the next one is read (SPEC-04-AC-371). */
    .loader { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; border-radius: 8px; background: rgba(245, 247, 250, .62); }
    .spin { width: 40px; height: 40px; border: 4px solid #c9d5e6; border-top-color: #175bb8; border-radius: 50%; }
    @media (prefers-reduced-motion: no-preference) { .spin { animation: turn .9s linear infinite; } }
    @keyframes turn { to { transform: rotate(360deg); } }
    .cal { display: flex; flex-direction: column; min-height: 0; flex: 1; border: 1px solid var(--line, #e1e6ee); border-radius: 8px; background: #fff; overflow: hidden; }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 6px 14px; border-bottom: 1px solid var(--line, #e1e6ee); }
    h2 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 600; }
    h2:focus { outline: none; }
    .req, .time { font-size: 12px; line-height: 16px; color: #526176; }
    .legend { display: flex; gap: 12px; margin-left: auto; font-size: 12px; line-height: 16px; }
    .legend span { display: inline-flex; align-items: center; gap: 4px; }
    .ok { color: #166b52; }
    .gap { color: #7a4106; }
    .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 10px; }
    .tabs { display: flex; padding: 3px; border-radius: 8px; background: #eaeef3; }
    .tab { width: 80px; border-color: transparent; background: transparent; color: #334256; }
    .tab[aria-selected='true'] { background: #fff; border-color: #e1e6ee; font-weight: 600; }
    .key { font-size: 12px; line-height: 16px; color: #526176; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .cal.daily { border: 0; background: transparent; overflow: visible; }
    .panel { display: flex; flex-direction: column; min-height: 0; flex: 1; }
    .jump { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .jump .cv-btn { border-color: #b8762a; color: #7a4106; }
    app-week-grid { display: flex; flex-direction: column; flex: 1; }
  `,
})
export class CalendarRegion {
  private readonly coverage = inject(CoverageController);
  private readonly vp = inject(Viewport);
  readonly picked = output<string>();
  protected readonly copy = PLAN_COPY;

  protected readonly tabs = ['day', 'week'] as const;
  private readonly chosen = signal<'day' | 'week'>('day');
  protected readonly dayViewOffered = this.vp.dayViewOffered;
  protected readonly view = computed(() => (this.vp.dayViewOffered() ? this.chosen() : 'week'));
  protected readonly nameCount = computed(() => visibleNameCount(this.vp.width(), this.vp.short()));
  protected readonly today = computed(() => berlinDate(new Date()));
  protected readonly plan = this.coverage.plan;
  protected readonly weekStart = this.coverage.shownWeek;
  protected readonly over = this.coverage.over;
  protected readonly refreshingVisible = this.coverage.refreshingVisible;
  protected readonly selectedId = computed(() => this.coverage.shift()?.id ?? null);
  /** In the Day view the statement stands in the Day card instead (AC-341). */
  protected readonly statement = computed(() => (this.view() === 'week' && this.plan().data ? timeStatement(this.coverage.shownWeek()) : undefined));
  protected readonly requirement = computed(() => calendarRequirement(this.plan().data ?? []));
  /** Jump controls only where the Week view is a choice beside the Day view (AC-184). */
  protected readonly jumps = computed(() => (this.vp.dayViewOffered() ? gapJumps(this.plan().data ?? []) : []));
  private readonly grid = viewChild(WeekGrid);

  protected pick(id: string): void { this.picked.emit(id); }

  /** Selecting a gap brings its grid element into view (AC-185). */
  protected jump(id: string): void {
    this.picked.emit(id);
    this.grid()?.reveal(id);
  }

  protected retry(): void { void this.coverage.shifts.refetch(); }
  protected choose(view: 'day' | 'week'): void { this.chosen.set(view); }

  /** Arrow keys switch between the two tabs (AC-177). */
  protected tabKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = this.view() === 'day' ? 'week' : 'day';
    this.chosen.set(next);
    queueMicrotask(() => document.getElementById(`view-${next}`)?.focus());
  }
}
