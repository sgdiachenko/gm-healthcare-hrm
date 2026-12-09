import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, effect, inject, untracked } from '@angular/core';
import { NotificationCard } from './notification-card';
import { Notification, Notifications } from './notifications';

/**
 * The column of notifications at the bottom right, above the panel or drawer and under the window scrim. It never takes
 * focus by itself; when a focused notification is dismissed, focus goes to its neighbour, else back to where it came
 * from, else to the page heading (SPEC-05-AC-129, AC-136, AC-144, AC-149, AC-150).
 */
@Component({
  selector: 'app-notification-region',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NotificationCard],
  host: { '(focusin)': 'entered($event)' },
  template: `
    @for (entry of notifications.all(); track entry.id) {
      <app-notification-card [attr.data-id]="entry.id" [title]="entry.title" [line]="entry.line" [resultVisible]="entry.resultVisible()" (dismissed)="dismiss(entry)" (expired)="notifications.remove(entry.id)" />
    }`,
  styles: `
    :host { position: fixed; right: 24px; bottom: 24px; z-index: 45; display: flex; flex-direction: column; gap: 8px; width: 364px; max-width: calc(100vw - 48px); max-height: calc(100vh - 72px); overflow-y: auto; pointer-events: none; }
  `,
})
export class NotificationRegion {
  protected readonly notifications = inject(Notifications);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  /** What had focus before it entered the region. */
  private origin: HTMLElement | undefined;
  private shown = 0;

  constructor() {
    // The newest notification is the lowest and stays in view.
    effect(() => {
      const count = this.notifications.all().length;
      untracked(() => {
        if (count > this.shown) afterNextRender(() => { this.host.scrollTop = this.host.scrollHeight; }, { injector: this.injector });
        this.shown = count;
      });
    });
    // A focused control must not stay entirely under a notification (WCAG 2.2 SC 2.4.11).
    const uncover = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || this.host.contains(target)) return;
      const box = target.getBoundingClientRect();
      const covered = [...this.host.children].some((card) => {
        const over = card.getBoundingClientRect();
        return box.height > 0 && box.top >= over.top && box.bottom <= over.bottom && box.left >= over.left && box.right <= over.right;
      });
      if (covered) target.scrollIntoView({ block: 'center' });
    };
    document.addEventListener('focusin', uncover);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('focusin', uncover));
  }

  protected entered(event: FocusEvent): void {
    const from = event.relatedTarget;
    if (from instanceof HTMLElement && !this.host.contains(from)) this.origin = from;
  }

  protected dismiss(entry: Notification): void {
    const list = this.notifications.all();
    const index = list.findIndex((other) => other.id === entry.id);
    const card = this.host.querySelector(`[data-id="${entry.id}"]`);
    const hadFocus = !!card?.contains(document.activeElement);
    // Directly below is the next newer one, else the one directly above.
    const neighbour = list[index + 1] ?? list[index - 1];
    this.notifications.remove(entry.id);
    if (!hadFocus) return;
    if (neighbour) {
      this.host.querySelector<HTMLElement>(`[data-id="${neighbour.id}"] button`)?.focus();
      return;
    }
    const origin = this.origin;
    if (origin?.isConnected) origin.focus();
    if (!origin || document.activeElement !== origin) document.querySelector<HTMLElement>('h1[tabindex="-1"]')?.focus();
  }
}
