import { LiveAnnouncer } from '@angular/cdk/a11y';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthSession } from '../../../shared/api/auth-session';
import type { AssignmentCommand } from '../../../shared/api/coverage-api';
import { NavigationLock } from '../../../shared/layout/navigation-lock';
import { Viewport } from '../../../shared/layout/viewport';
import { CoverageController } from '../coverage-controller';
import { Notifications } from '../ui/notifications';
import { COPY } from './confirm-copy';
import { AfterConflict, Intent, afterConflict, intentFrom, notificationLine } from './confirm-model';
import { RECONCILE_DELAYS_MS, reconciliationOutcome, writeOutcome } from './confirm-outcome';
import { ConfirmQueries } from './confirm-queries';
import { PendingConfirmation } from './pending-confirmation';

export type ConfirmState =
  | { readonly kind: 'closed' }
  | { readonly kind: 'review'; readonly intent: Intent }
  | { readonly kind: 'sending' | 'checking'; readonly intent: Intent; readonly command: AssignmentCommand }
  | { readonly kind: 'updating'; readonly intent: Intent }
  | AfterConflict
  | { readonly kind: 'not-found' | 'unverified'; readonly intent: Intent; readonly command: AssignmentCommand; readonly traceId: string | undefined }
  | { readonly kind: 'unavailable' | 'no-access'; readonly intent: Intent }
  | { readonly kind: 'failure'; readonly intent: Intent; readonly traceId: string | undefined };

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The state of the confirmation window, from review to a definitive answer (SPEC-05, ADR-0011). It freezes what the user
 * reviewed, sends one command per confirmation, resends only that command and only when asked, and changes the roster
 * only after the server has confirmed the write.
 */
@Injectable()
export class ConfirmController {
  private readonly coverage = inject(CoverageController);
  private readonly queries = inject(ConfirmQueries);
  private readonly auth = inject(AuthSession);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly notifications = inject(Notifications);
  private readonly pending = inject(PendingConfirmation);
  private readonly lock = inject(NavigationLock);

  private readonly current = signal<ConfirmState>({ kind: 'closed' });
  readonly state = this.current.asReadonly();
  /** The busy layer is shown and the window cannot be closed (AC-43). */
  readonly busy = computed(() => ['sending', 'checking', 'updating'].includes(this.state().kind));
  /** A write is in flight: leaving the selection or the page is blocked (AC-43). */
  readonly writing = computed(() => this.state().kind === 'sending' || this.state().kind === 'checking');
  /** Counts committed writes, so that the view can move focus to the panel's tab (AC-44). */
  private readonly commits = signal(0);
  readonly committed = this.commits.asReadonly();

  /**
   * What can be reviewed now: the chosen candidate with the data on screen, or `undefined` when the view offers no
   * confirmation (AC-33, AC-34). The panel's preview and the review show the same frame (AC-36).
   */
  readonly offer = computed<Intent | undefined>(() => {
    if (this.coverage.refreshing() || !this.auth.principal()?.roles.includes('STAFFING_MANAGER')) return undefined;
    const employeeId = this.coverage.candidateId(), shiftId = this.coverage.shiftId(), departmentId = this.coverage.departmentId();
    const departmentName = this.coverage.departmentName(), shifts = this.coverage.shownShifts(), candidates = this.coverage.candidates.data();
    if (!employeeId || !shiftId || !departmentId || !departmentName || !shifts || !candidates) return undefined;
    return intentFrom({ departmentId, departmentName, weekStart: this.coverage.week(), shifts, candidates }, shiftId, employeeId);
  });

  /** Raised by every close and reset: an answer that belongs to an earlier run changes nothing. */
  private run = 0;

  constructor() {
    const unregister = this.auth.onPrincipalDiscard(() => this.reset());
    inject(DestroyRef).onDestroy(() => { unregister(); this.reset(); });
    const phone = inject(Viewport).phone;
    // The phone view offers no confirmation: a review ends when the viewport narrows, and so does one that an answer
    // leads to while it is narrow. A command in flight and its answer stay (AC-34, AC-40).
    effect(() => {
      const kind = this.state().kind;
      if (phone() && (kind === 'review' || kind === 'changed')) untracked(() => this.close());
    });
    const userId = computed(() => (this.auth.status() === 'authenticated' ? this.auth.principal()?.userId : undefined));
    effect(() => {
      const user = userId();
      if (!user) return;
      untracked(() => {
        const left = this.pending.take(user);
        if (left && this.state().kind === 'closed') void this.check(left.intent, left.command, left.traceId, this.ticket());
      });
    });
  }

  /** Opens the review for the chosen candidate with what is on screen; sends nothing (AC-37). */
  open(): void {
    const intent = this.offer();
    if (this.state().kind !== 'closed' || !intent) return;
    // What an earlier window left unsaid does not belong to this one.
    this.coverage.confirmationClosed(true);
    this.show({ kind: 'review', intent });
  }

  /** "Confirm assignment": a new identity for this confirmation, one request (AC-41, AC-42, AC-51). */
  confirm(): void {
    const state = this.state();
    if (state.kind !== 'review' && state.kind !== 'changed') return;
    const { intent } = state;
    void this.send(intent, { assignmentId: crypto.randomUUID(), employeeId: intent.candidate.employee.id, expectedShiftVersion: intent.shiftVersion }, this.ticket());
  }

  /** Sends the stored command again, unchanged (AC-63); after a conflict, only reads the figures again (AC-146). */
  tryAgain(): void {
    const state = this.state();
    if (state.kind === 'not-found' || state.kind === 'unverified') void this.send(state.intent, state.command, this.ticket());
    else if (state.kind === 'stale-figures') void this.update(state.intent, state.reasons, this.ticket());
  }

  /** Cancel, Back, Close, Escape or the scrim. Does nothing while the window is busy. */
  close(): void {
    const state = this.state();
    if (state.kind === 'closed' || this.busy()) return;
    this.run += 1;
    this.show({ kind: 'closed' });
    this.coverage.confirmationClosed(state.kind === 'gone' || state.kind === 'unavailable');
    if (state.kind === 'not-found' || state.kind === 'unverified') {
      // The command is given up; a late commit shows in the refetched roster (AC-64).
      this.pending.discard();
      this.withUser((userId) => this.queries.refetch(userId, state.intent));
    }
    // The server has rejected the version behind the choice (AC-148).
    if (state.kind === 'stale-figures') this.coverage.selectCandidate(null);
    if ((state.kind === 'review' || state.kind === 'changed') && this.movedOn(state.intent)) {
      // A background refetch changed the shift while the window was open: said only now (AC-73).
      this.coverage.selectCandidate(null);
      void this.announcer.announce('The selected candidate was cleared.', 'polite');
    }
  }

  private movedOn(intent: Intent): boolean {
    const candidates = this.coverage.candidates.data();
    return this.coverage.shiftId() === intent.shift.id && !!candidates && candidates.shiftVersion !== intent.shiftVersion;
  }

  private async send(intent: Intent, command: AssignmentCommand, ticket: () => boolean): Promise<void> {
    // Kept from the start: a session that ends before the answer leaves the outcome unknown (AC-65).
    const userId = this.auth.principal()?.userId;
    if (userId) this.pending.keep({ userId, intent, command, traceId: undefined });
    this.show({ kind: 'sending', intent, command });
    const answer = await this.queries.confirm(intent.shift.id, command);
    const outcome = writeOutcome(answer, intent.shift.id, command);
    // A request refused for its session wrote nothing, so there is nothing to check later.
    if (outcome.kind === 'unauthenticated') this.pending.discard();
    if (!ticket()) return;
    if (outcome.kind === 'unknown') { await this.check(intent, command, outcome.traceId, ticket); return; }
    this.pending.discard();
    switch (outcome.kind) {
      case 'committed': await this.commit(intent, command.assignmentId, ticket); break;
      case 'conflict': await this.update(intent, outcome.reasons, ticket); break;
      case 'unavailable':
        this.coverage.selectCandidate(null);
        this.show({ kind: 'unavailable', intent });
        this.withUser((userId) => this.queries.refetch(userId, intent));
        break;
      case 'no-access': this.show({ kind: 'no-access', intent }); break;
      case 'failure':
        if (outcome.csrf) await this.auth.refreshCsrf();
        if (ticket()) this.show({ kind: 'failure', intent, traceId: outcome.traceId });
        break;
      // The session has ended; the interceptor has already left the page.
      case 'unauthenticated': break;
    }
  }

  /** Asks the server whether the command was committed, up to three times (AC-59–62). */
  private async check(intent: Intent, command: AssignmentCommand, traceId: string | undefined, ticket: () => boolean): Promise<void> {
    const userId = this.auth.principal()?.userId;
    if (!userId) return;
    this.pending.keep({ userId, intent, command, traceId });
    this.show({ kind: 'checking', intent, command });
    for (const delay of RECONCILE_DELAYS_MS) {
      if (delay) await wait(delay);
      if (!ticket()) return;
      const answer = await this.queries.assignment(intent.shift.id, command.assignmentId);
      if (!ticket()) return;
      switch (reconciliationOutcome(answer, intent.shift.id, command)) {
        case 'committed': this.pending.discard(); await this.commit(intent, command.assignmentId, ticket); return;
        case 'not-found': this.show({ kind: 'not-found', intent, command, traceId }); return;
        case 'unauthenticated': return;
        case 'failed': break;
      }
    }
    this.show({ kind: 'unverified', intent, command, traceId });
  }

  /** The write is committed: show it at once, then let the server's values replace it (AC-44, AC-45, AC-152). */
  private async commit(intent: Intent, assignmentId: string, ticket: () => boolean): Promise<void> {
    const userId = this.auth.principal()?.userId;
    if (!userId) return;
    await this.queries.cancel(userId, intent);
    if (!ticket()) return;
    this.coverage.selectCandidate(null);
    const watch = this.queries.watchAssigned(userId, intent);
    // The candidates still carry the old version until their refetch answers: expected, not a change to reconcile.
    this.coverage.expectNewVersion(intent.shift.id, intent.shiftVersion);
    const written = this.queries.writeCommitted(userId, intent, assignmentId);
    if (written) watch.dispose();
    this.show({ kind: 'closed' });
    this.notifications.add({
      title: COPY.notification.title(intent.candidate.employee.displayName),
      line: notificationLine(intent.shift),
      resultVisible: written ? signal(true) : watch.visible,
      dispose: watch.dispose,
    });
    this.commits.update((count) => count + 1);
    this.queries.refetch(userId, intent);
  }

  /** After a 409: nothing was saved; read the figures again and say what they show (AC-50–54). */
  private async update(intent: Intent, reasons: Extract<AfterConflict, { kind: 'stale-figures' }>['reasons'], ticket: () => boolean): Promise<void> {
    const userId = this.auth.principal()?.userId;
    if (!userId) return;
    this.show({ kind: 'updating', intent });
    const read = await this.queries.refresh(userId, intent);
    if (!ticket()) return;
    const next = afterConflict(intent, reasons, read);
    if (next.kind === 'full' || next.kind === 'ineligible' || next.kind === 'gone') this.coverage.selectCandidate(null);
    this.show(next);
  }

  /** True while the run and the authentication state it started in are still the current ones (AC-49). */
  private ticket(): () => boolean {
    const run = this.run, epoch = this.auth.authEpoch();
    return () => this.run === run && this.auth.authEpoch() === epoch;
  }

  private withUser(action: (userId: string) => void): void {
    const userId = this.auth.principal()?.userId;
    if (userId) action(userId);
  }

  private reset(): void {
    this.run += 1;
    this.show({ kind: 'closed' });
  }

  private show(state: ConfirmState): void {
    this.current.set(state);
    this.coverage.windowOpen('confirm', state.kind !== 'closed');
    this.lock.hold('confirm', state.kind === 'sending' || state.kind === 'checking');
  }
}
