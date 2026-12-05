import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import type { ShiftSummary } from '../../shared/api/coverage-api';
import { berlinDate, berlinTime } from '../../shared/time/berlin';
import { dayMonth, SHIFT_TYPES, timeStatement, typeLabel, weekdayName, weekdayShort } from './format';
import { ShiftElement } from './shift-element';
import { Icon } from './ui/icon';
import { defaultDay, openGaps, weekDays } from './week-view';

type Mark = 'covered' | 'gap' | 'none';

/**
 * The Day view (600–1023 px): a seven-day picker with one marker per shift type, the selected day's shifts in type order
 * and the week's open gaps (SPEC-04-AC-90–93, AC-177–183, AC-240, AC-304–306, AC-323, AC-324).
 */
@Component({
  selector: 'app-day-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ShiftElement, Icon],
  template: `
    <div class="picker" role="group" aria-label="Day of the week">
      @for (day of days(); track day.date) {
        <button type="button" class="day" [class.sel]="day.date === day$()" [attr.aria-pressed]="day.date === day$()" [attr.aria-label]="dayLabel(day)" (click)="choose(day.date)">
          <span class="wd">{{ weekday(day.date) }}</span>&ngsp;<span class="dt">{{ monthDay(day.date) }}</span>
          <span class="marks" aria-hidden="true">@for (mark of marks(day); track $index) {
            @switch (mark) { @case ('covered') { <app-icon name="check" [size]="12" /> } @case ('gap') { <app-icon name="warning" [size]="12" /> } @default { <app-icon name="dash" [size]="12" /> } }
          }</span>
        </button>
      }
    </div>
    <section class="card" aria-labelledby="day-title">
      <h3 id="day-title">{{ fullDate() }}</h3>
      <p class="time">{{ statement() }}</p>
      <ul class="list">
        @for (type of types; track type) {
          @for (shift of ofType(type); track shift.id) {
            <li><app-shift-element variant="row" [shift]="shift" [nameCount]="2" [over]="over()" [selected]="selectedId() === shift.id" [tabIndex]="0" (picked)="picked.emit($event)" /></li>
          } @empty { <li class="none"><span>{{ label(type) }}</span> No shift</li> }
        }
      </ul>
    </section>
    @if (gaps().length > 0) {
      <section class="gaps" aria-labelledby="gaps-title">
        <h3 id="gaps-title">Open gaps this week ({{ gaps().length }} {{ gaps().length === 1 ? 'shift' : 'shifts' }})</h3>
        <ul>@for (shift of gaps(); track shift.id) {
          <li><button class="cv-btn gap" type="button" (click)="picked.emit(shift.id)">{{ gapText(shift) }}</button></li>
        }</ul>
      </section>
    }`,
  styles: `
    :host { display: grid; gap: 12px; align-content: start; min-height: 0; overflow: auto; }
    .picker { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
    .day { display: grid; justify-items: center; gap: 2px; min-width: 0; padding: 6px 2px; border: 1px solid #8ea0b5; border-radius: 6px; background: #fff; color: #172334; font-size: 12px; line-height: 16px; }
    .day.sel { border-width: 3px; padding: 4px 0; border-color: #164f7b; }
    .wd { font-weight: 600; }
    .marks { display: flex; gap: 2px; }
    .card { padding: 10px; border: 1px solid #d5dce5; border-radius: 8px; background: #fff; }
    h3 { margin: 0; font-size: 16px; line-height: 24px; }
    .time { margin: 0 0 8px; font-size: 12px; line-height: 16px; color: #526176; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
    .none { display: flex; gap: 8px; padding: 8px 10px; border-radius: 6px; color: #526176; font-size: 14px; line-height: 20px; background: repeating-linear-gradient(135deg, #f4f7fa 0 6px, #e9eef4 6px 12px); }
    .none span { font-weight: 600; color: #172334; }
    .gaps h3 { font-size: 14px; line-height: 20px; margin-bottom: 6px; }
    .gap { height: auto; min-height: var(--ctl, 32px); width: 100%; justify-content: flex-start; text-align: left; white-space: normal; }
  `,
})
export class DayView {
  readonly weekStart = input.required<string>();
  readonly shifts = input.required<readonly ShiftSummary[]>();
  readonly over = input<ReadonlySet<string> | undefined>(undefined);
  readonly selectedId = input<string | null>(null);
  /** Today in Berlin, for the default day. */
  readonly today = input.required<string>();
  readonly picked = output<string>();
  private readonly announcer = inject(LiveAnnouncer);

  protected readonly types = SHIFT_TYPES;
  protected readonly days = computed(() => weekDays(this.weekStart(), this.shifts()));
  private readonly selectedShift = computed(() => this.shifts().find((shift) => shift.id === this.selectedId()));
  /** Clearing the selection keeps the shown day, so that focus can return to the closed shift (AC-127). */
  protected readonly day$ = linkedSignal<{ week: string; selected: ShiftSummary | undefined }, string>({
    source: () => ({ week: this.weekStart(), selected: this.selectedShift() }),
    computation: ({ week, selected }, previous) =>
      !selected && previous?.source.week === week ? previous.value : defaultDay(week, selected, this.today()),
  });
  protected readonly fullDate = computed(() => `${weekdayName(this.day$())}, ${dayMonth(this.day$())}`);
  protected readonly statement = computed(() => timeStatement(this.weekStart()));
  protected readonly gaps = computed(() => openGaps(this.shifts()));
  protected weekday = weekdayShort;
  protected monthDay = dayMonth;
  protected label = typeLabel;

  protected ofType(type: string): ShiftSummary[] {
    return (this.days().find((day) => day.date === this.day$())?.shifts ?? []).filter((shift) => shift.shiftType === type);
  }

  private mark(shifts: readonly ShiftSummary[], type: string): Mark {
    const ofType = shifts.filter((shift) => shift.shiftType === type);
    return ofType.length === 0 ? 'none' : ofType.some((shift) => shift.staffingGap > 0) ? 'gap' : 'covered';
  }
  protected marks = (day: { shifts: readonly ShiftSummary[] }) => this.types.map((type) => this.mark(day.shifts, type));

  private state(day: { shifts: readonly ShiftSummary[] }, type: string): string {
    const ofType = day.shifts.filter((shift) => shift.shiftType === type);
    const gap = ofType.reduce((sum, shift) => sum + shift.staffingGap, 0);
    return ofType.length === 0 ? 'no shift' : gap > 0 ? `gap ${gap}` : 'covered';
  }
  /** "Monday 30 Nov: Early covered, Late gap 2, Night no shift" (AC-179). */
  protected dayName(day: { date: string; shifts: readonly ShiftSummary[] }): string {
    return `${weekdayName(day.date)} ${dayMonth(day.date)}: ${this.states(day)}`;
  }
  /** The accessible name starts with the button's visible text, "Mon 30 Nov" (WCAG 2.2 SC 2.5.3). */
  protected dayLabel(day: { date: string; shifts: readonly ShiftSummary[] }): string {
    return `${weekdayShort(day.date)} ${dayMonth(day.date)}: ${this.states(day)}`;
  }
  private states(day: { shifts: readonly ShiftSummary[] }): string {
    return this.types.map((type) => `${typeLabel(type)} ${this.state(day, type)}`).join(', ');
  }

  protected gapText(shift: ShiftSummary): string {
    const date = berlinDate(shift.startsAt);
    return `${weekdayShort(date)} ${dayMonth(date)} · ${typeLabel(shift.shiftType)} · ${berlinTime(shift.startsAt)}–${berlinTime(shift.endsAt)} · ${shift.assignedHeadcount} / ${shift.requiredHeadcount}`;
  }

  protected choose(date: string): void {
    this.day$.set(date);
    const day = this.days().find((entry) => entry.date === date);
    if (day) void this.announcer.announce(this.dayName(day), 'polite');
  }
}
