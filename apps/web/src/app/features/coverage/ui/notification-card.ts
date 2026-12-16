import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { Icon } from '../../../shared/ui/icon';

/** How long a success notification stays while it is neither hovered nor focused (SPEC-05-NFR-6). */
export const NOTIFICATION_AUTOCLOSE_MS = 8_000;
/** How long the warning "Shift not available" stays under the same pause rule (SPEC-06-AC-159, NFR-2). */
export const NOTIFICATION_WARNING_AUTOCLOSE_MS = 20_000;

/** One notification; a success has a time to close (SPEC-05-AC-130, AC-132–135), a warning stays (SPEC-04-AC-119). */
@Component({
  selector: 'app-notification-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: {
    '[attr.role]': "tone() === 'warning' ? 'alert' : 'status'",
    '[class.warning]': "tone() === 'warning'",
    '(pointerenter)': 'hovered.set(true)',
    '(pointerleave)': 'hovered.set(false)',
    '(focusin)': 'focused.set(true)',
    '(focusout)': 'focusLeft($event)',
  },
  template: `
    <app-icon class="mark" [name]="tone() === 'warning' ? 'warning' : 'check'" [size]="18" />
    <div class="body"><b>{{ title() }}</b><span>{{ line() }}</span></div>
    <button type="button" aria-label="Dismiss" (click)="dismissed.emit()"><app-icon name="close" /></button>`,
  styles: `
    :host { display: flex; flex: none; gap: 10px; padding: 12px 8px 12px 14px; border: 1px solid #8cc9b0; border-left: 4px solid #2e8a6c; border-radius: 8px; background: #e3f4ec; box-shadow: 0 8px 24px rgba(23, 35, 52, .18); pointer-events: auto; }
    .mark { color: #166b52; }
    :host(.warning) { border-color: #e9c58f; border-left-color: #b86e12; background: #fdf4e7; }
    :host(.warning) .mark { color: #7a4106; }
    .body { display: flex; flex: 1; flex-direction: column; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
    b { font-size: 14px; line-height: 20px; color: #172334; }
    span { font-size: 13px; line-height: 18px; color: #334256; }
    button { display: inline-grid; flex: none; place-items: center; width: 32px; height: 32px; margin-top: -6px; padding: 0; border: 0; border-radius: 6px; background: none; color: #334256; cursor: pointer; }
    @media (max-width: 599.98px) { button { width: 40px; height: 40px; } }
  `,
})
export class NotificationCard {
  readonly tone = input<'success' | 'warning'>('success');
  readonly title = input.required<string>();
  readonly line = input.required<string>();
  readonly resultVisible = input.required<boolean>();
  readonly dismissed = output<void>();
  readonly expired = output<void>();
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  private readonly running = computed(() => this.tone() === 'success' && this.resultVisible() && !this.hovered() && !this.focused());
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
