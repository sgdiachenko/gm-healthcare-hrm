import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ShiftSummary } from '../../shared/api/coverage-api';
import { endDateNote, timeRange, typeLabel } from './format';
import { cellNames } from './shift-view';
import { Icon } from './ui/icon';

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
    <button type="button" class="el" [class.gap]="gap()" [class.sel]="selected()" [class.row]="variant() === 'row'"
      [attr.aria-pressed]="selected()" [attr.data-shift-id]="shift().id" [tabindex]="tabIndex()" (click)="picked.emit(shift().id)">
      <span class="head"><span class="type"><span [class.sr]="variant() === 'cell'">{{ type() }} </span>{{ range() }}</span>
        <span class="count">{{ shift().assignedHeadcount }} / {{ shift().requiredHeadcount }}
          @if (names().hiddenOver > 0 && nameCount() === 0) {
            <span class="over"><app-icon name="warning" [size]="14" />{{ names().hiddenOver }}<span class="sr"> over limit</span></span>
          }</span></span>
      <span class="fill" aria-hidden="true"><i [style.width.%]="percent()"></i></span>
      <span class="status">@if (gap()) { <app-icon name="warning" [size]="14" /> Gap {{ shift().staffingGap }} } @else { <app-icon name="check" [size]="14" /> Covered }</span>
      @if (end(); as note) { <span class="end">{{ note }}</span> }
      @if (nameCount() > 0 && shift().assignedHeadcount > 0) {
        <span class="names">
          @for (name of names().names; track name.id) {
            <span class="nm" [class.over]="name.over">@if (name.over) { <app-icon name="warning" [size]="12" /> }<span class="short" aria-hidden="true">{{ name.text }}</span><span class="sr">{{ name.full }}{{ name.over ? ', over limit' : '' }}</span></span>
          }
          @if (names().more > 0) {
            <span class="more">+{{ names().more }}</span>
            @if (names().hiddenOver > 0) { <span class="over"><app-icon name="warning" [size]="14" />{{ names().hiddenOver }}<span class="sr"> over limit</span></span> }
          }
        </span>
      }
    </button>`,
  styles: `
    :host { display: flex; flex-direction: column; min-width: 0; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .el { display: grid; flex: 1; align-content: start; gap: 2px; width: 100%; min-width: 0; padding: 5px 6px; border: 1px solid #8ea0b5; border-radius: 6px; background: #fff; color: #172334; text-align: left; font-size: 12px; line-height: 16px; }
    .el.gap { border-style: dashed; border-color: #a35f00; background: #fffaf0; }
    .el.sel { box-shadow: 0 0 0 3px #164f7b; }
    .el:hover { background: #f3f6f9; }
    .row { padding: 8px 10px; font-size: 14px; line-height: 20px; }
    .head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 6px; font-weight: 600; }
    .type { min-width: 0; white-space: nowrap; }
    .row .type { white-space: normal; overflow-wrap: anywhere; }
    .count { white-space: nowrap; font-variant-numeric: tabular-nums; }
    .fill { display: block; height: 4px; border-radius: 2px; background: #dbe3ec; }
    .fill i { display: block; height: 100%; border-radius: 2px; background: #164f7b; }
    .status { display: flex; align-items: center; gap: 4px; font-weight: 600; }
    .gap .status { color: #7a4600; }
    .end { color: #526176; }
    .names { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; min-width: 0; }
    .nm { display: inline-flex; align-items: center; gap: 2px; min-width: 0; max-width: 100%; }
    .short { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .row .short { overflow: visible; white-space: normal; }
    .nm.over { color: #8a2a00; font-weight: 600; }
    .over { display: inline-flex; align-items: center; gap: 2px; color: #8a2a00; font-weight: 600; }
    .more { color: #526176; }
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
  protected readonly end = computed(() => endDateNote(this.shift()));
  protected readonly names = computed(() => cellNames(this.shift(), this.over(), this.nameCount()));
  protected readonly percent = computed(() => Math.min(100, (this.shift().assignedHeadcount / this.shift().requiredHeadcount) * 100));
}
