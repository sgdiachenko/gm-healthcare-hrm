import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Icon } from '../../../shared/ui/icon';
import { COPY, REASON_OPTIONS } from './remove-copy';
import type { ReasonCategory } from './remove-model';

let nextId = 0;

/**
 * The reason of a removal: a select-only combobox with a listbox of the values of `REASON_OPTIONS`, never free text
 * (SPEC-06-AC-119, AC-120, AC-126, AC-143, AC-158). It says nothing about the removal itself; the window decides what
 * a choice means.
 */
@Component({
  selector: 'app-reason-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { '(focusout)': 'leaving($event)' },
  template: `
    <div class="field-wrap">
      <span class="label" [class.open]="open()" [id]="labelId">{{ copy.label }}@if (required()) {<span aria-hidden="true"> *</span>}</span>
      <div class="field" [class.open]="open()" role="combobox" aria-haspopup="listbox" [attr.aria-expanded]="open()" [attr.aria-controls]="open() ? listId : null"
        [attr.aria-label]="required() ? copy.accessibleName : copy.label" [attr.aria-describedby]="hint() ? hintId : null" [attr.aria-activedescendant]="open() ? optionId(active()) : null"
        [attr.aria-disabled]="disabled() ? 'true' : null" [tabindex]="disabled() ? -1 : 0" (click)="toggle()" (keydown)="key($event)">
        <span class="value" [class.none]="!chosenLabel()">{{ chosenLabel() ?? copy.placeholder }}</span>
        <app-icon class="chevron" [class.up]="open()" name="down" [size]="16" />
      </div>
      @if (open()) {
        <ul class="list" role="listbox" [id]="listId" [attr.aria-label]="copy.label" [style.top.px]="place().top" [style.bottom.px]="place().bottom" [style.left.px]="place().left" [style.width.px]="place().width" [style.max-height.px]="place().maxHeight" (mousedown)="$event.preventDefault()">
          @for (option of options; track option.value; let i = $index) {
            <li role="option" [id]="optionId(i)" [attr.aria-selected]="option.value === value()" [class.active]="i === active()" tabindex="-1" (click)="choose(i)" (keydown)="key($event)" (mouseenter)="active.set(i)">{{ option.label }}</li>
          }
        </ul>
      }
    </div>
    @if (hint()) { <p class="hint" [id]="hintId"><app-icon name="info" [size]="14" />{{ copy.hint }}</p> }`,
  styles: `
    :host { display: block; margin-top: 4px; }
    .field-wrap { position: relative; }
    .label { position: absolute; top: -8px; left: 10px; z-index: 1; padding: 0 4px; background: #fff; font-size: 12px; line-height: 16px; font-weight: 500; color: #526176; }
    .label.open { color: #124a96; }
    .field { display: flex; align-items: center; justify-content: space-between; gap: 10px; height: 36px; padding: 0 12px 0 14px; border: 1px solid #8792a2; border-radius: 6px; background: #fff; font-size: 14px; line-height: 20px; color: #172334; cursor: pointer; }
    .field.open { padding: 0 12px 0 13px; border: 2px solid #175bb8; }
    .field:focus-visible { outline: 2px solid #175bb8; outline-offset: 2px; }
    .field[aria-disabled='true'] { cursor: default; }
    .chevron.up { transform: rotate(180deg); }
    .value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .value.none { color: #526176; }
    /* Fixed, so that the scrolling body of the window does not cut it off; placed under the field, or above it where there is no room (AC-158). */
    .list { position: fixed; z-index: 5; overflow-y: auto; margin: 0; padding: 4px 0; border: 1px solid #c5cdd8; border-radius: 8px; background: #fff; box-shadow: 0 8px 24px rgba(23, 35, 52, .18); list-style: none; }
    .list li { height: 36px; padding: 0 14px; font-size: 14px; line-height: 36px; color: #172334; cursor: pointer; }
    .list li.active { background: #e8f0fb; }
    .hint { display: flex; align-items: center; gap: 6px; margin: 6px 0 0; font-size: 12px; line-height: 16px; color: #334256; }
    .hint app-icon { flex: none; color: #124a96; }
  `,
})
export class ReasonSelect {
  readonly value = input<ReasonCategory | undefined>();
  readonly required = input(true);
  /** "Choose a reason to continue." stays while nothing is chosen, also while the list is open (AC-158). */
  readonly hint = input(false);
  readonly disabled = input(false);
  readonly chosen = output<ReasonCategory>();

  protected readonly copy = COPY.reason;
  protected readonly options = REASON_OPTIONS;
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  private readonly id = ++nextId;
  protected readonly labelId = `reason-label-${this.id}`;
  protected readonly listId = `reason-list-${this.id}`;
  protected readonly hintId = `reason-hint-${this.id}`;
  protected readonly chosenLabel = computed(() => this.options.find((option) => option.value === this.value())?.label);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly place = signal<{ top?: number; bottom?: number; left: number; width: number; maxHeight: number }>({ left: 0, width: 0, maxHeight: 0 });
  private readonly follow = () => this.position();

  constructor() {
    // While the list is open it follows the field, whatever scrolls or resizes.
    effect((onCleanup) => {
      if (!this.open()) return;
      untracked(() => this.position());
      window.addEventListener('resize', this.follow);
      document.addEventListener('scroll', this.follow, true);
      onCleanup(() => { window.removeEventListener('resize', this.follow); document.removeEventListener('scroll', this.follow, true); });
    });
    inject(DestroyRef).onDestroy(() => this.open.set(false));
  }

  private position(): void {
    const field = this.host.querySelector<HTMLElement>('[role=combobox]');
    if (!field) return;
    const rect = field.getBoundingClientRect();
    const need = this.options.length * 36 + 10, gap = 4, margin = 8;
    const below = window.innerHeight - rect.bottom - gap - margin, above = rect.top - gap - margin;
    const up = below < need && above > below;
    this.place.set(up
      ? { bottom: window.innerHeight - rect.top + gap, left: rect.left, width: rect.width, maxHeight: Math.max(72, above) }
      : { top: rect.bottom + gap, left: rect.left, width: rect.width, maxHeight: Math.max(72, below) });
  }

  protected optionId(index: number): string { return `${this.listId}-${index}`; }

  protected toggle(): void {
    if (this.disabled()) return;
    if (this.open()) this.open.set(false); else this.show();
  }

  private show(): void {
    const chosen = this.options.findIndex((option) => option.value === this.value());
    this.active.set(chosen < 0 ? 0 : chosen);
    this.open.set(true);
  }

  protected choose(index: number): void {
    const option = this.options[index];
    this.open.set(false);
    if (option) this.chosen.emit(option.value);
    this.host.querySelector<HTMLElement>('[role=combobox]')?.focus();
  }

  protected key(event: KeyboardEvent): void {
    if (this.disabled()) return;
    const last = this.options.length - 1;
    if (!this.open()) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') { event.preventDefault(); this.show(); }
      return;
    }
    switch (event.key) {
      case 'ArrowDown': this.active.set(Math.min(last, this.active() + 1)); break;
      case 'ArrowUp': this.active.set(Math.max(0, this.active() - 1)); break;
      case 'Home': this.active.set(0); break;
      case 'End': this.active.set(last); break;
      case 'Enter': case ' ': this.choose(this.active()); break;
      // Closes the list only: the window beneath is closed by the next Escape (AC-126).
      case 'Escape': this.open.set(false); break;
      case 'Tab': this.open.set(false); return;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  protected leaving(event: FocusEvent): void {
    if (!this.host.contains(event.relatedTarget as Node | null)) this.open.set(false);
  }
}
