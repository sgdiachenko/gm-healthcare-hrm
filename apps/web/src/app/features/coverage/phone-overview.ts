import { ChangeDetectionStrategy, Component, ElementRef, Injector, computed, inject, viewChild } from '@angular/core';
import type { ShiftSummary } from '../../shared/api/coverage-api';
import { ReadFailure } from '../../shared/api/read-failure';
import { berlinDate } from '../../shared/time/berlin';
import { CoverageController } from './coverage-controller';
import { dayMonth, endDateNote, timeRange, timeStatement, typeLabel, weekdayShort } from './format';
import { overLimitFirst } from './shift-view';
import { coverageOf } from './week-view';
import { keepFocusAfter } from './ui/focus';
import { Icon } from './ui/icon';
import { RegionState } from './ui/region-state';

/**
 * The phone overview (below 600 px): free slots, the week's shifts as expandable cards, over-limit marks, and one line
 * pointing to a tablet or computer. It reads shifts and workload only: no candidates, directory, hours or assignment
 * (SPEC-04-AC-97–101, AC-132, AC-133, AC-228, AC-243–246, AC-294–296, AC-300, AC-303, AC-362).
 */
@Component({
  selector: 'app-phone-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, RegionState],
  template: `
    <section aria-labelledby="ph-title">
      <h2 id="ph-title" #heading tabindex="-1" class="sr">Shifts of the week</h2>
      @if (c.shifts.isPending()) { <app-region-state kind="loading" title="Loading shifts" /> }
      @else if (c.shifts.isError() && !c.shifts.data()) {
        <app-region-state kind="alert" title="The shifts did not load" explanation="Coverage for this week is not shown. Try again." [reference]="reference()" (action)="retry()" />
      } @else if (c.shifts.data(); as shifts) {
        @if (c.shifts.isRefetchError()) { <app-region-state kind="stale" title="These shifts may be out of date." (action)="retry()" /> }
        @if (shifts.length === 0) {
          <div class="warn" role="status"><app-icon name="warning" [size]="20" /><div><p>Shifts for this week are not planned yet, so coverage is unknown.</p>
            <button class="cv-btn" type="button" (click)="c.previousWeek()">Previous week</button></div></div>
        } @else {
          <p class="free"><strong>{{ free() }} free {{ free() === 1 ? 'slot' : 'slots' }}</strong><span class="time">{{ statement() }}</span></p>
          @if (c.over() === undefined) {
            <p class="info"><app-icon name="warning" /> Over-limit information is not loaded. <button class="cv-btn" type="button" (click)="reloadWorkload()">Retry</button></p>
          }
          <ul class="cards">
            @for (shift of shifts; track shift.id) {
              @let open = c.shift()?.id === shift.id;
              <li class="card" [class.gap]="shift.staffingGap > 0">
                <button type="button" class="head" [attr.aria-expanded]="open" (click)="toggle(shift.id, open)">
                  <span class="line"><strong>{{ weekday(shift) }} {{ day(shift) }}</strong> {{ type(shift) }} {{ range(shift) }}@if (end(shift); as e) { <span class="end"> · {{ e }}</span> }</span>
                  <span class="line">{{ shift.assignedHeadcount }} / {{ shift.requiredHeadcount }} ·
                    @if (shift.staffingGap > 0) { <app-icon name="warning" [size]="14" /> Gap {{ shift.staffingGap }} } @else { <app-icon name="check" [size]="14" /> Covered }
                    @if (overCount(shift) > 0) { <span class="over"><app-icon name="warning" [size]="14" /><span class="sr">{{ overCount(shift) }} over limit</span></span> }</span>
                  <app-icon [name]="open ? 'up' : 'down'" />
                </button>
                @if (open) {
                  <div class="detail">
                    @if (shift.staffingGap > 0) { <p>{{ shift.staffingGap }} free {{ shift.staffingGap === 1 ? 'slot' : 'slots' }}</p> }
                    <ul class="names">@for (name of names(shift); track name.id) {
                      <li [class.over]="name.over">@if (name.over) { <app-icon name="warning" [size]="14" /> }{{ name.displayName }}@if (name.over) { · over limit }</li>
                    }</ul>
                  </div>
                }
              </li>
            }
          </ul>
        }
      }
      <p class="note">For schedule work, use a tablet or a computer.</p>
    </section>`,
  styles: `
    :host { display: block; font-size: 14px; line-height: 20px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .free { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; margin: 12px 0; padding: 10px 12px; border: 1px solid #d5dce5; border-radius: 8px; background: #fff; font-size: 16px; line-height: 24px; }
    .time { font-size: 12px; line-height: 16px; color: #526176; }
    .info { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 8px; color: #5c3d00; }
    .warn { display: flex; gap: 10px; margin: 12px 0; padding: 12px; border: 1px solid #e0c58a; border-radius: 8px; background: #fff7e6; color: #5c3d00; }
    .warn p { margin: 0 0 8px; }
    .cards { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .card { border: 1px solid #8ea0b5; border-radius: 8px; background: #fff; }
    .card.gap { border-style: dashed; border-color: #a35f00; }
    .head { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 2px 8px; width: 100%; min-height: 48px; padding: 8px 12px; border: 0; background: transparent; color: inherit; text-align: left; }
    .head .line:nth-child(2) { grid-column: 1; }
    .head app-icon:last-child { grid-column: 2; grid-row: 1 / span 2; }
    .line { display: block; overflow-wrap: anywhere; }
    .end { color: #526176; }
    .over { display: inline-flex; align-items: center; gap: 2px; margin-left: 6px; color: #8a2a00; font-weight: 600; }
    .detail { padding: 0 12px 12px; }
    .detail p { margin: 0 0 6px; font-weight: 600; }
    .names { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
    .names li { display: flex; align-items: center; gap: 4px; overflow-wrap: anywhere; }
    .names li.over { color: #8a2a00; font-weight: 600; }
    .note { margin: 16px 0 0; color: #526176; }
  `,
})
export class PhoneOverview {
  protected readonly c = inject(CoverageController);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly free = computed(() => coverageOf(this.c.shifts.data() ?? []).openPlaces);
  protected readonly statement = computed(() => timeStatement(this.c.week()));
  protected type = (shift: ShiftSummary) => typeLabel(shift.shiftType);
  protected range = timeRange;
  protected end = endDateNote;
  protected weekday = (shift: ShiftSummary) => weekdayShort(berlinDate(shift.startsAt));
  protected day = (shift: ShiftSummary) => dayMonth(berlinDate(shift.startsAt));
  protected names = (shift: ShiftSummary) => overLimitFirst(shift, this.c.over());
  protected overCount = (shift: ShiftSummary) => this.names(shift).filter((name) => name.over).length;
  protected reference = () => { const e = this.c.shifts.error(); return e instanceof ReadFailure ? e.supportReference : undefined; };

  /** Tapping the expanded shift collapses it and removes `shift` from the URL (AC-133). */
  protected toggle(id: string, open: boolean): void { this.c.selectShift(open ? null : id); }
  protected retry(): void { void this.c.shifts.refetch(); keepFocusAfter(() => this.heading().nativeElement, this.injector); }
  protected reloadWorkload(): void { void this.c.workload.refetch(); }
}
