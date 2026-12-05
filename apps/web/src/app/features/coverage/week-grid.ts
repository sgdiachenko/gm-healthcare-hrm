import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import type { ShiftSummary } from '../../shared/api/coverage-api';
import { dayMonth, dayOffsets, SHIFT_TYPES, typeLabel, weekdayShort } from './format';
import { GridItem, NavKey, moveFocus } from './grid-nav';
import { ShiftElement } from './shift-element';
import { weekDays } from './week-view';

const KEYS = new Set<string>(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

/**
 * The Week view: a shift-type column and Monday–Sunday columns, rows Early, Late, Night (SPEC-04-AC-155). One Tab stop;
 * arrow keys move among the shift elements (AC-175, AC-176). A day and type without a shift is a non-focusable
 * "No shift" cell (AC-156). Header row and type column stay in view while scrolling (AC-160).
 */
@Component({
  selector: 'app-week-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ShiftElement],
  template: `
    <div class="frame" [class.more]="moreToRight()">
      <div #scroller class="scroller" role="group" aria-label="Weekly shift plan" (keydown)="onKey($event)" (scroll)="measure()">
        <div class="grid">
          <div class="corner" aria-hidden="true">Shift</div>
          @for (day of days(); track day.date) {
            <div class="dh"><span class="wd">{{ weekday(day.date) }}</span>&nbsp;<span>{{ monthDay(day.date) }}</span>@if (offsets(day.date); as o) { <span class="off">{{ o }}</span> }</div>
          }
          @for (type of types; track type) {
            <div class="rh"><b>{{ label(type) }}</b><span>{{ hint(type) }}</span></div>
            @for (day of days(); track day.date) {
              <div class="cell">
                @for (shift of shiftsOf(day.shifts, type); track shift.id) {
                  <app-shift-element [shift]="shift" [nameCount]="nameCount()" [over]="over()" [selected]="selectedId() === shift.id"
                    [tabIndex]="shift.id === effectiveFocus() ? 0 : -1" (picked)="pick($event)" />
                } @empty { <div class="none">No shift</div> }
              </div>
            }
          }
        </div>
      </div>
    </div>`,
  styles: `
    :host { display: block; min-height: 0; }
    .frame { position: relative; display: flex; flex-direction: column; flex: 1; min-height: 0; }
    .scroller { display: flex; flex: 1; flex-direction: column; overflow: auto; min-height: 0; background: #fff; }
    .grid { display: grid; grid-template-columns: 64px repeat(7, minmax(148px, 1fr)); grid-template-rows: auto repeat(3, minmax(max-content, 1fr)); flex: 1 0 auto; min-width: min-content; }
    @media (min-width: 1024px) { .grid { grid-template-columns: 76px repeat(7, minmax(0, 1fr)); } }
    .corner, .dh { position: sticky; top: 0; z-index: 3; background: #f8fafc; border-bottom: 1px solid #e1e6ee; }
    .corner { left: 0; z-index: 4; padding: 8px 10px; border-right: 1px solid #e1e6ee; font-size: 12px; line-height: 16px; font-weight: 600; color: #526176; }
    .dh { padding: 5px 8px; font-size: 14px; line-height: 20px; color: #526176; }
    .wd { font-weight: 700; color: #172334; }
    .off { display: block; font-size: 12px; line-height: 16px; }
    .rh b { font-weight: 600; }
    .rh { position: sticky; left: 0; z-index: 2; display: grid; align-content: start; gap: 2px; padding: 8px; background: #fff; border-right: 1px solid #e1e6ee; border-bottom: 1px solid #e1e6ee; font-size: 14px; line-height: 20px; }
    .rh span { font-size: 12px; line-height: 16px; color: #526176; }
    .cell { display: grid; grid-auto-rows: minmax(max-content, 1fr); gap: 3px; padding: 3px; border-bottom: 1px solid #edf0f4; min-width: 0; }
    .none { display: grid; place-items: center; min-height: 40px; border-radius: 6px; color: #526176; font-size: 12px; line-height: 16px; background: repeating-linear-gradient(135deg, #f8fafc 0 8px, #f2f5f8 8px 16px); }
    /* The cut-off column and this edge shadow say that days are hidden; it lies above the cells (AC-369). */
    .more::after { content: ''; position: absolute; z-index: 5; top: 0; right: 0; bottom: 0; width: 14px; background: linear-gradient(to left, rgba(23, 35, 52, .18), transparent); pointer-events: none; }
  `,
})
export class WeekGrid {
  readonly weekStart = input.required<string>();
  readonly shifts = input.required<readonly ShiftSummary[]>();
  readonly over = input<ReadonlySet<string> | undefined>(undefined);
  readonly selectedId = input<string | null>(null);
  readonly nameCount = input(0);
  readonly picked = output<string>();

  protected readonly types = SHIFT_TYPES;
  protected readonly days = computed(() => weekDays(this.weekStart(), this.shifts()));
  protected readonly moreToRight = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');

  private readonly items = computed<GridItem[]>(() =>
    this.types.flatMap((type, row) => this.days().flatMap((day, col) => this.shiftsOf(day.shifts, type).map((shift) => ({ id: shift.id, row, col })))));
  protected readonly focusedId = linkedSignal<string | null, string | null>({
    source: () => this.selectedId(),
    computation: (selected, previous) => (selected && this.items().some((item) => item.id === selected) ? selected : previous?.value ?? null),
  });
  protected readonly effectiveFocus = computed(() => {
    const id = this.focusedId();
    return id && this.items().some((item) => item.id === id) ? id : this.items()[0]?.id ?? null;
  });

  constructor() {
    // The grid returns to its Monday position when the week changes (AC-186) and the cue follows the layout.
    effect(() => {
      this.weekStart();
      queueMicrotask(() => { this.scroller().nativeElement.scrollLeft = 0; this.measure(); });
    });
    afterNextRender(() => {
      this.measure();
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.measure()).observe(this.scroller().nativeElement);
    });
  }

  protected weekday = weekdayShort;
  protected monthDay = dayMonth;
  protected label = typeLabel;
  protected hint = (type: (typeof SHIFT_TYPES)[number]) => ({ EARLY: 'Morning start', LATE: 'Afternoon start', NIGHT: 'Ends next day' })[type];
  protected shiftsOf = (shifts: readonly ShiftSummary[], type: string) => shifts.filter((shift) => shift.shiftType === type);
  protected offsets = (date: string) => { const o = dayOffsets(date); return o.length > 1 ? o.join(', ') : undefined; };

  measure(): void {
    const el = this.scroller().nativeElement;
    this.moreToRight.set(el.scrollWidth > el.clientWidth + el.scrollLeft + 1);
  }

  protected pick(id: string): void {
    this.focusedId.set(id);
    this.picked.emit(id);
  }

  protected onKey(event: KeyboardEvent): void {
    if (!KEYS.has(event.key)) return;
    const current = (event.target as HTMLElement).closest<HTMLElement>('[data-shift-id]')?.dataset['shiftId'];
    if (!current) return;
    event.preventDefault();
    this.focusShift(moveFocus(this.items(), current, event.key as NavKey));
  }

  /** Brings a shift element into view without moving focus (AC-185). */
  reveal(id: string): void {
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-shift-id="${id}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }));
  }

  /** Moves focus to a shift element and brings it into view (AC-127, AC-185, AC-195). */
  focusShift(id: string): void {
    this.focusedId.set(id);
    queueMicrotask(() => {
      const element = this.host.nativeElement.querySelector<HTMLElement>(`[data-shift-id="${id}"]`);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
  }
}
