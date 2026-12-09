import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { Icon } from './icon';

/** How long a success notification stays while it is neither hovered nor focused (SPEC-05-NFR-6). */
export const NOTIFICATION_AUTOCLOSE_MS = 8_000;

/** One success notification and its time to close (SPEC-05-AC-130, AC-132–135). */
@Component({
  selector: 'app-notification-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: {
    role: 'status',
    '(pointerenter)': 'hovered.set(true)',
    '(pointerleave)': 'hovered.set(false)',
    '(focusin)': 'focused.set(true)',
    '(focusout)': 'focusLeft($event)',
  },
  template: `
    <app-icon class="mark" name="check" [size]="18" />
    <div class="body"><b>{{ title() }}</b><span>{{ line() }}</span></div>
    <button type="button" aria-label="Dismiss" (click)="dismissed.emit()"><app-icon name="close" /></button>`,
  styles: `
    :host { display: flex; flex: none; gap: 10px; padding: 12px 8px 12px 14px; border: 1px solid #8cc9b0; border-left: 4px solid #2e8a6c; border-radius: 8px; background: #e3f4ec; box-shadow: 0 8px 24px rgba(23, 35, 52, .18); pointer-events: auto; }
    .mark { color: #166b52; }
    .body { display: flex; flex: 1; flex-direction: column; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
    b { font-size: 14px; line-height: 20px; color: #172334; }
    span { font-size: 13px; line-height: 18px; color: #334256; }
    button { display: inline-grid; flex: none; place-items: center; width: 32px; height: 32px; margin-top: -6px; padding: 0; border: 0; border-radius: 6px; background: none; color: #334256; cursor: pointer; }
  `,
})
export class NotificationCard {
  readonly title = input.required<string>();
  readonly line = input.required<string>();
  readonly resultVisible = input.required<boolean>();
  readonly dismissed = output<void>();
  readonly expired = output<void>();
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  private readonly running = computed(() => this.resultVisible() && !this.hovered() && !this.focused());
  private remaining = NOTIFICATION_AUTOCLOSE_MS;

  constructor() {
    effect((onCleanup) => {
      if (!this.running()) return;
      const started = Date.now();
      const timer = setTimeout(() => this.expired.emit(), this.remaining);
      onCleanup(() => {
        clearTimeout(timer);
        this.remaining = Math.max(0, this.remaining - (Date.now() - started));
      });
    });
  }

  protected focusLeft(event: FocusEvent): void {
    const card = event.currentTarget as HTMLElement;
    if (!card.contains(event.relatedTarget as Node | null)) this.focused.set(false);
  }
}
