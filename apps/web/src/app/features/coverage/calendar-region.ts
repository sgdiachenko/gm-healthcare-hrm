import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { Injector } from '@angular/core';
import { Viewport } from '../../shared/layout/viewport';
import { berlinDate } from '../../shared/time/berlin';
import { CoverageController } from './coverage-controller';
import { DayView } from './day-view';
import { codeLabel, dayMonth, timeStatement, typeLabel, weekdayShort } from './format';
import { ReadFailure } from '../../shared/api/read-failure';
import { RegionState } from './ui/region-state';
import { keepFocusAfter } from './ui/focus';
import { visibleNameCount } from './shift-view';
import { WeekGrid } from './week-grid';
import { openGaps } from './week-view';

/**
 * The calendar region: Week view from 1024 px, Day and Week views with Day first at 600–1023 (SPEC-04-AC-90, AC-128,
 * AC-177). The "Berlin time" statement stands once, in the header or in the Day card (AC-341).
 */
@Component({
  selector: 'app-calendar-region',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [WeekGrid, DayView, RegionState],
  template: `
    <section class="cal" aria-labelledby="cal-title">
      <div class="head">
        <h2 id="cal-title" #heading tabindex="-1">Weekly shift plan</h2>
        @if (requirement(); as text) { <span class="req">{{ text }}</span> }
        @if (view() === 'week' && c.shifts.data()) { <span class="time">{{ statement() }}</span> }
        @if (vp.dayViewOffered()) {
          <div class="tabs" role="tablist" aria-label="Calendar view">
            @for (tab of tabs; track tab) {
              <button type="button" role="tab" class="cv-btn tab" [id]="'view-' + tab" [attr.aria-selected]="view() === tab" [attr.aria-controls]="'view-panel'"
                [tabindex]="view() === tab ? 0 : -1" (click)="choose(tab)" (keydown)="tabKey($event)">{{ tab === 'day' ? 'Day' : 'Week' }}</button>
            }
          </div>
        }
      </div>
      <div id="view-panel" class="panel" role="tabpanel" [attr.aria-labelledby]="'view-' + view()">
        @if (c.shifts.isPending()) {
          <app-region-state kind="loading" title="Loading the weekly shift plan" />
        } @else if (c.shifts.isError() && !c.shifts.data()) {
          <app-region-state kind="alert" title="The weekly shift plan did not load" explanation="Coverage for this week is not shown. Try again." [reference]="reference()" (action)="retry()" />
        } @else if (c.shifts.data(); as shifts) {
          @if (c.shifts.isRefetchError()) { <app-region-state kind="stale" title="This plan may be out of date." (action)="retry()" /> }
          @if (view() === 'day') {
            <app-day-view [weekStart]="c.week()" [shifts]="shifts" [over]="c.over()" [selectedId]="selectedId()" [today]="today()" (picked)="pick($event)" />
          } @else {
            @if (vp.dayViewOffered() && gaps(shifts).length > 0) {
              <ul class="jump">@for (shift of gaps(shifts); track shift.id) {
                <li><button type="button" class="cv-btn" (click)="jump(shift.id)">Jump to gap: {{ gapName(shift) }}</button></li>
              }</ul>
            }
            <app-week-grid [weekStart]="c.week()" [shifts]="shifts" [over]="c.over()" [selectedId]="selectedId()" [nameCount]="nameCount()" (picked)="pick($event)" />
          }
        }
      </div>
    </section>`,
  styles: `
    :host { display: block; min-height: 0; }
    .cal { display: flex; flex-direction: column; gap: 8px; min-height: 0; height: 100%; }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
    h2 { margin: 0; font-size: 16px; line-height: 24px; }
    h2:focus { outline: none; }
    .req, .time { font-size: 12px; line-height: 16px; color: #526176; }
    .tabs { display: flex; gap: 4px; margin-left: auto; }
    .tab[aria-selected='true'] { background: #164f7b; border-color: #164f7b; color: #fff; }
    .panel { display: flex; flex-direction: column; min-height: 0; flex: 1; }
    .jump { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px; padding: 0; list-style: none; }
    app-week-grid { flex: 1; }
  `,
})
export class CalendarRegion {
  protected readonly c = inject(CoverageController);
  protected readonly vp = inject(Viewport);
  private readonly injector = inject(Injector);
  readonly picked = output<string>();

  protected readonly tabs = ['day', 'week'] as const;
  private readonly chosen = signal<'day' | 'week'>('day');
  protected readonly view = computed(() => (this.vp.dayViewOffered() ? this.chosen() : 'week'));
  protected readonly nameCount = computed(() => visibleNameCount(this.vp.width(), this.vp.short()));
  protected readonly today = computed(() => berlinDate(new Date()));
  protected readonly statement = computed(() => timeStatement(this.c.week()));
  protected readonly selectedId = computed(() => this.c.shift()?.id ?? null);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly grid = viewChild(WeekGrid);

  /** The required role and qualification, only when every week shift requires the same pair (AC-171). */
  protected readonly requirement = computed(() => {
    const shifts = this.c.shifts.data() ?? [];
    const first = shifts[0];
    return first && shifts.every((s) => s.requiredRole === first.requiredRole && s.requiredQualification === first.requiredQualification)
      ? `${codeLabel(first.requiredRole)} · ${codeLabel(first.requiredQualification)}` : undefined;
  });

  protected reference = () => { const e = this.c.shifts.error(); return e instanceof ReadFailure ? e.supportReference : undefined; };
  protected gaps = openGaps;
  protected gapName = (shift: { startsAt: string; shiftType: Parameters<typeof typeLabel>[0] }) => {
    const date = berlinDate(shift.startsAt);
    return `${weekdayShort(date)} ${dayMonth(date)} ${typeLabel(shift.shiftType)}`;
  };

  protected pick(id: string): void { this.picked.emit(id); }

  /** Selecting a gap brings its grid element into view (AC-185). */
  protected jump(id: string): void {
    this.picked.emit(id);
    this.grid()?.reveal(id);
  }

  protected retry(): void {
    void this.c.shifts.refetch();
    keepFocusAfter(() => this.heading().nativeElement, this.injector);
  }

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
