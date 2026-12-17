import { Injectable, inject } from '@angular/core';
import { AuthSession } from '../../../shared/api/auth-session';
import { Notifications } from '../ui/notifications';
import type { RemovalCommand, RemoveIntent } from './remove-model';

export interface PendingRemove {
  readonly userId: string;
  readonly intent: RemoveIntent;
  readonly command: RemovalCommand;
  readonly traceId: string | undefined;
}

/**
 * A removal whose outcome is unknown, in memory only: it survives an ended session so that the same user can have it
 * checked after signing in again, and goes with a sign-out or a reload (SPEC-06-AC-90, SPEC-05-AC-65).
 */
@Injectable({ providedIn: 'root' })
export class PendingRemoval {
  private value: PendingRemove | undefined;

  constructor() {
    const notifications = inject(Notifications);
    inject(AuthSession).onPrincipalDiscard((cause) => {
      notifications.clear();
      if (cause !== 'session-ended') this.value = undefined;
    });
  }

  keep(pending: PendingRemove): void { this.value = pending; }
  discard(): void { this.value = undefined; }

  /** The command to check for this user, once; another user's command is dropped. */
  take(userId: string): PendingRemove | undefined {
    const pending = this.value;
    this.value = undefined;
    return pending?.userId === userId ? pending : undefined;
  }
}
