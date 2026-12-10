import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ShiftSummary } from '../../shared/api/coverage-api';
import { endDateNote, timeRange, typeLabel } from './format';
import { cellNames } from './shift-view';
import { Icon } from '../../shared/ui/icon';

/**
 * One shift as a single control in the Week grid (`cell`) or the Day list (`row`): interval, headcount, a supplementary
 * fill bar, status in text and icon, end date, assigned names with over-limit marks (SPEC-04-AC-54, AC-162, AC-163,
 * AC-279–290, AC-306, AC-308). Over-limit marks never change the status or border (AC-288).
 */
@Component({
  selector: 'app-shift-element',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <button type="button" class="el" [class.gap]="gap()" [class.sel]="selected()" [class.row]="variant() === 'row'" [class.all]="all()"
      [attr.aria-pressed]="selected()" [attr.data-shift-id]="shift().id" [tabindex]="tabIndex()" (click)="picked.emit(shift().id)" (keydown)="scrollNames($event)">
      <span class="head"><span class="type"><span class="tn" [class.sr]="variant() === 'cell'">{{ type() }}</span>&ngsp;<span class="range">{{ range() }}</span></span>
        <span class="count">{{ shift().assignedHeadcount }} / {{ shift().requiredHeadcount }}
          @if (names().hiddenOver > 0 && nameCount() === 0) {
            <span class="over"><app-icon name="warning" [size]="14" />{{ names().hiddenOver }}<span class="sr"> over limit</span></span>
          }</span></span>
      <span class="fill" aria-hidden="true"><i [style.width.%]="percent()"></i></span>
      <span class="status">@if (gap()) { <app-icon name="warning" [size]="statusIcon()" /> Gap {{ shift().staffingGap }} } @else { <app-icon name="check" [size]="statusIcon()" /> Covered }</span>
      @if (end(); as note) { <span class="end">{{ note }}</span> }
      @if (nameCount() > 0 && shift().assignedHeadcount > 0) {
        <span class="names"><span class="list">
          @for (name of names().names; track name.id; let i = $index) {
            <span class="nm" [class.over]="name.over" [attr.aria-hidden]="unspoken(i, name.over) ? 'true' : null">@if (name.over) { <app-icon name="warning" [size]="12" /> }<span class="short" aria-hidden="true">{{ name.text }}</span><span class="sr">{{ name.full }}{{ name.over ? ', over limit' : '' }}</span></span>
          }
          @if (names().more > 0) {
            <span class="more">+{{ names().more }}</span>
            @if (names().hiddenOver > 0) { <span class="over"><app-icon name="warning" [size]="14" />{{ names().hiddenOver }}<span class="sr"> over limit</span></span> }
          }
        </span>@if (others() > 0) { <span class="sr">and {{ others() }} more</span> }</span>
      }
      @if (variant() === 'row') { <app-icon class="go" name="right" /> }
    </button>`,
  styles: `
    :host { display: flex; flex-direction: column; min-width: 0; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .el { display: flex; flex-direction: column; flex: 1; gap: 1px; width: 100%; min-width: 0; padding: 3px 7px; border: 1px solid #e1e6ee; border-radius: 8px; background: #fff; color: #172334; text-align: left; font-size: 12px; line-height: 16px; }
    .el:hover { background: #f6f8fb; }
    .el.gap { border-style: dashed; border-color: #b8762a; background: #fdf6ec; }
    /* The cell's own border changes colour and thickness (style kept), so a dashed gap stays dashed (SPEC-04 revision 12). */
    .el.sel { border-width: 2px; border-color: #1755ad; padding: 2px 6px; }
    .head { display: grid; }
    .type { min-width: 0; white-space: nowrap; }
    .count { margin-top: 3px; font-size: 16px; line-height: 24px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .fill { display: block; flex: none; height: 6px; border: 1px solid #166b52; border-radius: 3px; background: #fff; overflow: hidden; }
    .fill i { display: block; height: 100%; background: #2e8a6c; }
    .gap .fill { border-color: #b8762a; }
    .gap .fill i { background: #b8762a; }
    .names { order: 1; display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; min-width: 0; }
    .nm { flex-basis: 100%; }
    .list { display: contents; }
    /* From 1280 the list takes the height the element has and scrolls; its content never sizes the grid row (AC-366). */
    .all .names { position: relative; flex: 1 1 48px; min-height: 48px; }
    .all .list { display: block; position: absolute; inset: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #c5cdd8 transparent; }
    .all .nm { display: flex; }
    /* The list pushes the status down; with nobody assigned there is no list, and the status goes down by itself. */
    .all:has(.names) .status { margin-top: 3px; }
    .nm { display: inline-flex; align-items: center; gap: 2px; min-width: 0; max-width: 100%; }
    .short { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nm.over { color: #b42318; font-weight: 600; }
    .rest { display: inline-flex; align-items: center; gap: 8px; }
    .over { display: inline-flex; align-items: center; gap: 2px; color: #b42318; font-weight: 600; font-size: 12px; line-height: 16px; }
    .more { color: #124a96; font-weight: 600; }
    .status { display: flex; align-items: center; gap: 4px; order: 2; margin-top: auto; font-weight: 600; color: #166b52; }
    .gap .status { color: #7a4106; }
    .end { order: 3; color: #526176; }
    /* Day list row: type and end date, interval with names and bar, headcount, status. */
    .row { display: grid; grid-template-columns: minmax(72px, 100px) minmax(0, 1fr) auto minmax(76px, auto) 16px; grid-template-areas: 'type range count status go' 'end names count status go' '. fill count status go'; align-items: center; gap: 2px 12px; padding: 12px 14px; font-size: 14px; line-height: 20px; }
    .row .head, .row .type { display: contents; }
    .row .tn { grid-area: type; font-weight: 700; overflow-wrap: anywhere; }
    .row .range { grid-area: range; }
    .row .count { grid-area: count; margin: 0; font-size: 20px; line-height: 28px; font-weight: 700; }
    .row .fill { grid-area: fill; align-self: center; }
    .row .names { grid-area: names; flex-direction: row; flex-wrap: wrap; gap: 0 4px; margin: 0; }
    .row .nm { flex-basis: auto; }
    .row .more { color: inherit; font-weight: 400; }
    .row .nm:has(+ .nm) .short::after { content: ','; }
    .row .short { overflow: visible; white-space: normal; }
    .row .status { grid-area: status; margin: 0; padding: 0; font-size: 12px; line-height: 16px; }
    .row .end { grid-area: end; align-self: start; font-size: 12px; line-height: 16px; }
    .row .go { grid-area: go; }
  `,
})
export class ShiftElement {
  readonly shift = input.required<ShiftSummary>();
  readonly variant = input<'cell' | 'row'>('cell');
  /** How many names to show; 0 shows none (short height). */
  readonly nameCount = input(0);
  /** Over-limit employees of the week; `undefined` while that is not known (AC-292). */
  readonly over = input<ReadonlySet<string> | undefined>(undefined);
  readonly selected = input(false);
  readonly tabIndex = input(-1);
  readonly picked = output<string>();

  protected readonly type = computed(() => typeLabel(this.shift().shiftType));
  protected readonly range = computed(() => timeRange(this.shift()));
  protected readonly gap = computed(() => this.shift().staffingGap > 0);
  /** The calendar cell draws a smaller status mark than the Day list row. */
  protected readonly statusIcon = computed(() => this.variant() === 'cell' ? 12 : 14);
  protected readonly end = computed(() => endDateNote(this.shift()));
  /** Every name is listed and scrolls inside the element (AC-366). */
  protected readonly all = computed(() => this.nameCount() === Number.POSITIVE_INFINITY);
  /** In that list the accessible text keeps the first names and every over-limit one; the rest is counted. */
  protected readonly unspoken = (index: number, over: boolean) => this.all() && index >= 3 && !over;
  protected readonly others = computed(() => this.names().names.filter((name, index) => this.unspoken(index, name.over)).length);
  /** Page Up and Page Down scroll the focused element's names, which are no Tab stop of their own (AC-175, AC-366). */
  protected scrollNames(event: KeyboardEvent): void {
    if (!this.all() || (event.key !== 'PageUp' && event.key !== 'PageDown')) return;
    const list = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('.list');
    if (!list || list.scrollHeight <= list.clientHeight) return;
    event.preventDefault();
    list.scrollTop += (event.key === 'PageDown' ? 1 : -1) * list.clientHeight;
  }

  protected readonly names = computed(() => cellNames(this.shift(), this.over(), this.nameCount()));
  protected readonly percent = computed(() => Math.min(100, (this.shift().assignedHeadcount / this.shift().requiredHeadcount) * 100));
}
