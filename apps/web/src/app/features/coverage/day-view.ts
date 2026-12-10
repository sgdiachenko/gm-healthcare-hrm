import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import type { ShiftSummary } from '../../shared/api/coverage-api';
import { berlinDate, berlinTime } from '../../shared/time/berlin';
import { dayLongMonth, dayMonth, endDateNote, SHIFT_TYPES, timeStatement, typeLabel, weekdayName, weekdayShort } from './format';
import { ShiftElement } from './shift-element';
import { Icon } from '../../shared/ui/icon';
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
          <span class="wd">{{ weekday(day.date) }}</span>&ngsp;<span class="dt">{{ dayNumber(day.date) }}<span class="sr"> {{ month(day.date) }}</span></span>
          <span class="marks" aria-hidden="true">@for (mark of marks(day); track $index) { <span [attr.data-mark]="mark">{{ glyph[mark] }}</span> }</span>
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
        <h3 id="gaps-title">Open gaps this week ({{ gaps().length }})</h3>
        <ul>@for (gap of gapRows(); track gap.id) {
          <li><button class="cv-btn gap" type="button" (click)="picked.emit(gap.id)"><app-icon name="warning" /><b>{{ gap.day }}</b>&ngsp;<span class="what">{{ gap.what }}</span>&ngsp;<b class="n">{{ gap.count }}</b><app-icon name="right" /></button></li>
        }</ul>
      </section>
    }`,
  styles: `
    :host { display: grid; gap: 12px; align-content: start; min-height: 0; overflow: auto; padding: 10px; }
    .picker { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
    .day { display: grid; justify-items: center; align-content: center; gap: 2px; min-width: 0; min-height: 60px; padding: 2px; border: 1px solid #e1e6ee; border-radius: 8px; background: #fff; color: #172334; font-size: 14px; line-height: 20px; }
    .day.sel { border: 2px solid #175bb8; padding: 1px; }
    .wd { font-size: 12px; line-height: 16px; color: #526176; }
    .dt { position: relative; font-weight: 700; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .marks { display: flex; gap: 6px; font-weight: 700; color: #8a95a5; }
    .marks [data-mark='covered'] { color: #166b52; }
    .marks [data-mark='gap'] { color: #7a4106; }
    .card { padding: 10px 12px 12px; border: 1px solid #e1e6ee; border-radius: 8px; background: #fff; display: grid; grid-template-columns: 1fr auto; gap: 10px 12px; align-items: baseline; }
    h3 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 700; }
    .time { margin: 0; font-size: 12px; line-height: 16px; color: #526176; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
    .card ul { grid-column: 1 / -1; }
    .none { display: grid; grid-template-columns: minmax(72px, 100px) 1fr; gap: 12px; padding: 14px 15px; border-radius: 8px; color: #526176; font-size: 12px; line-height: 16px; background: repeating-linear-gradient(135deg, #f8fafc 0 8px, #f2f5f8 8px 16px); }
    .none span { font-weight: 700; }
    .gaps h3 { font-size: 12px; line-height: 16px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; margin-bottom: 8px; color: #526176; }
    .gap { height: auto; min-height: var(--ctl, 32px); width: 100%; justify-content: flex-start; gap: 12px; text-align: left; white-space: normal; border-color: #b8762a; border-radius: 8px; background: #fdf6ec; color: #7a4106; font-weight: 400; }
    .gap:hover { background: #fbeedb; }
    .gap b { font-weight: 700; }
    .gap > b:first-of-type { min-width: 88px; }
    .gap .n { margin-left: auto; white-space: nowrap; }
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
  protected readonly fullDate = computed(() => `${weekdayName(this.day$())} ${dayLongMonth(this.day$())}`);
  protected readonly statement = computed(() => timeStatement(this.weekStart()));
  protected readonly gaps = computed(() => openGaps(this.shifts()));
  protected weekday = weekdayShort;
  protected readonly glyph = { covered: '✓', gap: '!', none: '–' } as const;
  protected dayNumber = (date: string) => dayMonth(date).split(' ')[0];
  protected month = (date: string) => dayMonth(date).split(' ')[1];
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

  protected readonly gapRows = computed(() => this.gaps().map((shift) => {
    const date = berlinDate(shift.startsAt), end = endDateNote(shift);
    return {
      id: shift.id, day: `${weekdayShort(date)} ${dayMonth(date)}`, count: `${shift.assignedHeadcount} / ${shift.requiredHeadcount}`,
      what: `${typeLabel(shift.shiftType)} ${berlinTime(shift.startsAt)}–${berlinTime(shift.endsAt)}${end ? ` · ${end}` : ''}`,
    };
  }));

  protected choose(date: string): void {
    this.day$.set(date);
    const day = this.days().find((entry) => entry.date === date);
    if (day) void this.announcer.announce(this.dayName(day), 'polite');
  }
}
