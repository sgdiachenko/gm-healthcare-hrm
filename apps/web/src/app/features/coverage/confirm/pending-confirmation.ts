import { Injectable, inject } from '@angular/core';
import type { AssignmentCommand } from '../../../shared/api/coverage-api';
import { AuthSession } from '../../../shared/api/auth-session';
import { Notifications } from '../ui/notifications';
import type { Intent } from './confirm-model';

export interface Pending {
  readonly userId: string;
  readonly intent: Intent;
  readonly command: AssignmentCommand;
  readonly traceId: string | undefined;
}

/**
 * A command whose outcome is unknown, in memory only: it survives an ended session so that the same user can have it
 * checked after signing in again, and goes with a sign-out or a reload (SPEC-05-AC-65). Principal-scoped state of the
 * confirmation is dropped here.
 */
@Injectable({ providedIn: 'root' })
export class PendingConfirmation {
  private value: Pending | undefined;

  constructor() {
    const notifications = inject(Notifications);
    inject(AuthSession).onPrincipalDiscard((cause) => {
      notifications.clear();
      if (cause !== 'session-ended') this.value = undefined;
    });
  }

  keep(pending: Pending): void { this.value = pending; }
  discard(): void { this.value = undefined; }

  /** The command to check for this user, once; another user's command is dropped. */
  take(userId: string): Pending | undefined {
    const pending = this.value;
    this.value = undefined;
    return pending?.userId === userId ? pending : undefined;
  }
}
