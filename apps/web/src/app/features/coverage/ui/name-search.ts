import { ChangeDetectionStrategy, Component, ElementRef, input, model, viewChild } from '@angular/core';
import { queryOf } from '../search';
import { Icon } from '../../../shared/ui/icon';

let next = 0;

/** The name search above a panel or drawer list; it filters loaded data and writes nowhere else (SPEC-04-AC-269–275). */
@Component({
  selector: 'app-name-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="field"><app-icon name="search" />
      <input #box type="search" [id]="id" [attr.aria-label]="label()" placeholder="Search by name" autocomplete="off" spellcheck="false" [value]="query()" (input)="query.set(box.value)" />
      @if (query() !== '') { <button class="clear" type="button" aria-label="Clear search" (click)="clear()"><app-icon name="close" /></button> }</div>
    @if (active()) { <p class="count" role="status">{{ shown() }} of {{ total() }} matches</p> }`,
  styles: `
    :host { display: block; position: sticky; top: 0; z-index: 2; padding: 8px 0; background: #fff; }
    .field { display: flex; align-items: center; gap: 8px; min-height: var(--ctl, 32px); border: 1px solid #8792a2; border-radius: 6px; padding: 0 0 0 12px; background: #fff; color: #526176; }
    input { flex: 1; min-width: 0; height: calc(var(--ctl, 32px) - 4px); border: 0; padding: 0; background: transparent; color: #172334; font-size: 14px; line-height: 20px; }
    input::placeholder { color: #526176; }
    input::-webkit-search-cancel-button { display: none; }
    input:focus-visible { outline: none; }
    .field:focus-within { border-color: #175bb8; outline: 1px solid #175bb8; outline-offset: 0; }
    .clear { display: grid; place-items: center; width: var(--ctl, 32px); height: calc(var(--ctl, 32px) - 4px); border: 0; border-radius: 4px; background: transparent; color: #172334; }
    .count { margin: 4px 0 0; font-size: 12px; line-height: 16px; color: #526176; }
  `,
})
export class NameSearch {
  readonly label = input('Search by name');
  readonly query = model('');
  readonly shown = input(0);
  readonly total = input(0);
  readonly id = `name-search-${next++}`;
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  protected active = () => queryOf(this.query()) !== '';

  focus(): void { this.box().nativeElement.focus(); }

  /** Clearing restores the full list with focus in the field (AC-274). */
  clear(): void {
    this.query.set('');
    this.focus();
  }
}
