import { Injectable, Signal, signal } from '@angular/core';

export interface Notification {
  readonly id: number;
  /** A warning stays until it is closed; a success, the default, closes by itself. */
  readonly tone?: 'success' | 'warning';
  readonly title: string;
  readonly line: string;
  /** Overrides how long the notification stays while it is neither hovered nor focused (SPEC-06-AC-159). */
  readonly closeAfterMs?: number;
  /** Whether the page shows the result; the time to close it runs only while it does (SPEC-05-AC-134). */
  readonly resultVisible: Signal<boolean>;
  /** Called once when the notification goes, however it goes. */
  readonly dispose?: () => void;
}

/** The notifications on screen, oldest first. There is no limit on their number (SPEC-05-AC-150). */
@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly list = signal<readonly Notification[]>([]);
  readonly all = this.list.asReadonly();
  private next = 0;

  /** How much of the viewport's bottom the notifications cover, as the region measures it; a list under them needs that much scroll room (AC-144). */
  readonly covered = signal(0);

  add(notification: Omit<Notification, 'id'>): void {
    this.list.update((list) => [...list, { ...notification, id: ++this.next }]);
  }

  remove(id: number): void {
    this.list().find((entry) => entry.id === id)?.dispose?.();
    this.list.update((list) => list.filter((entry) => entry.id !== id));
  }

  /** Principal-scoped state is dropped: a notification names an employee or a shift of a department (SPEC-05-AC-137). */
  clear(): void {
    for (const entry of this.list()) entry.dispose?.();
    this.list.set([]);
  }
}
