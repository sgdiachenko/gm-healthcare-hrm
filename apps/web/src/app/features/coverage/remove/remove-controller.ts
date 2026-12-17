import { LiveAnnouncer } from '@angular/cdk/a11y';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthSession } from '../../../shared/api/auth-session';
import { NavigationLock } from '../../../shared/layout/navigation-lock';
import { Viewport } from '../../../shared/layout/viewport';
import { notificationLine } from '../confirm/confirm-model';
import { RECONCILE_DELAYS_MS } from '../confirm/confirm-outcome';
import { CoverageController } from '../coverage-controller';
import { PanelState } from '../panel-state';
import { NOTIFICATION_WARNING_AUTOCLOSE_MS } from '../ui/notification-card';
import { Notifications } from '../ui/notifications';
import { PendingRemoval } from './pending-removal';
import { COPY } from './remove-copy';
import {
  ReasonCategory, RemovalCommand, RemoveIntent, REASON_VALUES, afterRemovalConflict, canConfirm, choiceAfter, choiceLoss, commandOf, removalFrom, startsAfter,
} from './remove-model';
import { reconciliationOutcome, removalOutcome } from './remove-outcome';
import { RemoveQueries } from './remove-queries';
import { RemoveState, stateAfterConflict } from './remove-states';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/** The longest delay `setTimeout` takes; a longer one would fire at once. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * The state of the removal: the choice in the Assigned list and the window from review to a definitive answer
 * (SPEC-06, ADR-0011). It freezes what the user reviewed, sends one command per confirmation, resends only that
 * command and only when asked, and changes the roster only after the server has confirmed the removal.
 */
@Injectable()
export class RemoveController {
  private readonly coverage = inject(CoverageController);
  private readonly queries = inject(RemoveQueries);
  private readonly auth = inject(AuthSession);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly notifications = inject(Notifications);
  private readonly pending = inject(PendingRemoval);
  private readonly lock = inject(NavigationLock);
  private readonly panel = inject(PanelState);
  private readonly viewport = inject(Viewport);

  private readonly current = signal<RemoveState>({ kind: 'closed' });
  readonly state = this.current.asReadonly();
  /** The busy layer is shown and the window cannot be closed (SPEC-06-AC-67). */
  readonly busy = computed(() => ['sending', 'checking', 'updating'].includes(this.state().kind));
  /** A write is in flight: leaving the selection or the page is blocked. */
  readonly writing = computed(() => this.state().kind === 'sending' || this.state().kind === 'checking');
  /** Counts committed removals, so that the view can move focus to the panel's tab (AC-68). */
  private readonly commits = signal(0);
  readonly committed = this.commits.asReadonly();

  /** The client clock, moved on when the selected shift starts; a convenience only, the server decides (AC-117). */
  private readonly now = signal(Date.now());

  /** The chosen entry of the Assigned list, by employee ID. */
  readonly chosen = this.coverage.assignedId;

  /** Whether the Assigned entries are offered as one radio group (SPEC-06-AC-117); otherwise the list is view-only. */
  readonly choosable = computed(() => {
    if (this.coverage.refreshing() || !this.auth.principal()?.roles.includes('STAFFING_MANAGER') || this.viewport.phone()) return false;
    const shift = this.coverage.shift();
    return !!this.coverage.departmentId() && !!shift && !!this.coverage.candidates.data()
      && this.coverage.versionState() === 'ok' && !this.coverage.awaitingCandidates() && startsAfter(shift, this.now());
  });

  /** What can be reviewed now: the chosen person with the data on screen, or `undefined` (AC-57, AC-113). */
  readonly offer = computed<RemoveIntent | undefined>(() => {
    const employeeId = this.chosen(), shiftId = this.coverage.shiftId(), departmentId = this.coverage.departmentId();
    const departmentName = this.coverage.departmentName(), shifts = this.coverage.shownShifts(), candidates = this.coverage.candidates.data();
    if (!this.choosable() || !employeeId || !shiftId || !departmentId || !departmentName || !shifts || !candidates) return undefined;
    return removalFrom({ departmentId, departmentName, weekStart: this.coverage.week(), shifts, candidates }, shiftId, employeeId, this.now());
  });

  /** Raised by every close and reset: an answer that belongs to an earlier run changes nothing. */
  private run = 0;

  constructor() {
    const unregister = this.auth.onPrincipalDiscard(() => this.reset());
    inject(DestroyRef).onDestroy(() => { unregister(); this.reset(); });
    // The review ends when the viewport narrows; a command in flight and its answer stay (AC-64).
    effect(() => {
      const kind = this.state().kind;
      if (this.viewport.phone() && (kind === 'review' || kind === 'changed')) untracked(() => this.close());
    });
    // The client clock moves on when the selected shift starts.
    effect((onCleanup) => {
      const shift = this.coverage.shift();
      if (!shift) return;
      const delay = Date.parse(shift.startsAt) - Date.now();
      // Selected after its start: the clock has to move on now, or the entries would still be offered (code review).
      if (delay <= 0) { untracked(() => this.now.set(Date.now())); return; }
      if (delay > MAX_TIMER_MS) return;
      const timer = setTimeout(() => this.now.set(Date.now()), delay);
      onCleanup(() => clearTimeout(timer));
    });
    // A choice the data no longer holds is cleared; said once, unless the viewport or the shift changed (AC-114, AC-115).
    effect(() => {
      const chosen = this.chosen(), shift = this.coverage.shift(), query = this.panel.query(), now = this.now(), phone = this.viewport.phone();
      // The open window says what changed; this speaks only after it has closed.
      if (!chosen || this.coverage.confirmOpen()) return;
      const cause = choiceLoss({ chosen, shift, query, now, phone });
      if (!cause) return;
      untracked(() => {
        this.coverage.selectAssigned(null);
        if (cause !== 'narrow') void this.announcer.announce(COPY.cleared, 'polite');
      });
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

  /** Chooses an entry (moves the choice); nothing is frozen or sent (AC-127). */
  choose(employeeId: string): void {
    if (!this.choosable()) return;
    this.coverage.selectAssigned(choiceAfter(this.chosen(), { kind: 'choose', employeeId }));
  }

  /** "Clear choice" (AC-128). */
  clearChoice(): void {
    this.coverage.selectAssigned(choiceAfter(this.chosen(), { kind: 'clear-choice' }));
  }

  /** "Review removal": opens the window for the chosen person with what is on screen; sends nothing (AC-57, NFR-3). */
  open(): void {
    this.now.set(Date.now());
    const intent = this.offer();
    if (this.state().kind !== 'closed' || !intent) return;
    // What an earlier window left unsaid does not belong to this one.
    this.coverage.confirmationClosed(true);
    this.show({ kind: 'review', intent, reason: undefined });
  }

  chooseReason(reason: ReasonCategory): void {
    const state = this.state();
    if ((state.kind === 'review' || state.kind === 'changed') && REASON_VALUES.includes(reason)) this.show({ ...state, reason });
  }

  /** "Confirm removal": one request for the frozen assignment; the identity is the entry's own (AC-66). */
  confirm(): void {
    const state = this.state();
    if (state.kind !== 'review' && state.kind !== 'changed') return;
    if (!canConfirm(state.reason)) return;
    void this.send(state.intent, commandOf(state.intent, state.reason), this.ticket());
  }

  /** Sends the stored command again, unchanged (AC-88); after a conflict, only reads the figures again (AC-79). */
  tryAgain(): void {
    const state = this.state();
    if (state.kind === 'not-found' || state.kind === 'unverified') void this.send(state.intent, state.command, this.ticket());
    else if (state.kind === 'stale-figures') void this.update(state.intent, state.reason, this.ticket());
  }

  /** Cancel, Back, Close, Escape or the scrim. Does nothing while the window is busy. The choice stays (AC-157). */
  close(): void {
    const state = this.state();
    if (state.kind === 'closed' || this.busy()) return;
    this.run += 1;
    this.show({ kind: 'closed' });
    this.coverage.confirmationClosed(false);
    if (state.kind === 'not-found' || state.kind === 'unverified') {
      // The command is given up; a late commit shows in the refetched roster (AC-89).
      this.pending.discard();
      this.withUser((userId) => this.queries.refetch(userId, state.intent));
    }
    if (state.kind === 'stale-figures') this.withUser((userId) => this.queries.refetch(userId, state.intent));
    if (state.kind === 'no-access') void this.afterNoAccess(state.intent);
  }

  /** The roles or the scope may have changed: the session first, then the reads (AC-123). */
  private async afterNoAccess(intent: RemoveIntent): Promise<void> {
    await this.auth.revalidate();
    this.withUser((userId) => {
      this.queries.refetchDepartments(userId);
      this.queries.refetch(userId, intent);
    });
  }

  private async send(intent: RemoveIntent, command: RemovalCommand, ticket: () => boolean): Promise<void> {
    if (this.state().kind === 'sending' || this.state().kind === 'checking') return;
    // Kept from the start: a session that ends before the answer leaves the outcome unknown (AC-90).
    const userId = this.auth.principal()?.userId;
    if (userId) this.pending.keep({ userId, intent, command, traceId: undefined });
    this.show({ kind: 'sending', intent, command });
    const answer = await this.queries.remove(command);
    const outcome = removalOutcome(answer, command);
    // A request refused for its session wrote nothing, so there is nothing to check later.
    if (outcome.kind === 'unauthenticated') this.pending.discard();
    if (!ticket()) return;
    if (outcome.kind === 'unknown') { await this.check(intent, command, outcome.traceId, ticket); return; }
    this.pending.discard();
    switch (outcome.kind) {
      case 'committed': await this.commit(intent, ticket); break;
      case 'conflict': await this.update(intent, command.reasonCategory, ticket); break;
      case 'started':
        this.show({ kind: 'shift-started', intent });
        this.withUser((user) => this.queries.refetch(user, intent));
        break;
      case 'not-available': this.notAvailable(intent); break;
      case 'no-access':
        if (outcome.csrf) await this.auth.refreshCsrf();
        if (ticket()) this.show({ kind: 'no-access', intent });
        break;
      case 'failure':
        this.show({ kind: 'failure', intent, traceId: outcome.traceId });
        if (outcome.namesReason) this.withUser((user) => this.queries.refetchDepartments(user));
        break;
      // The session has ended; the interceptor has already left the page.
      case 'unauthenticated': break;
    }
  }

  /** 404: the shift or the assignment is not available; the window closes at once (AC-122). */
  private notAvailable(intent: RemoveIntent): void {
    this.coverage.selectAssigned(choiceAfter(this.chosen(), { kind: 'not-available' }));
    this.show({ kind: 'closed' });
    this.coverage.confirmationClosed(true);
    this.withUser((userId) => this.queries.refetch(userId, intent));
    this.notifications.add({
      tone: 'warning', title: COPY.notAvailable.title, line: COPY.notAvailable.line,
      resultVisible: signal(false), closeAfterMs: NOTIFICATION_WARNING_AUTOCLOSE_MS,
    });
  }

  /** Asks the server whether the command was committed, up to three times (AC-84–-87). */
  private async check(intent: RemoveIntent, command: RemovalCommand, traceId: string | undefined, ticket: () => boolean): Promise<void> {
    const userId = this.auth.principal()?.userId;
    if (!userId) return;
    this.pending.keep({ userId, intent, command, traceId });
    this.show({ kind: 'checking', intent, command });
    for (const delay of RECONCILE_DELAYS_MS) {
      if (delay) await wait(delay);
      if (!ticket()) return;
      const answer = await this.queries.assignment(command);
      if (!ticket()) return;
      switch (reconciliationOutcome(answer, command)) {
        case 'committed': this.pending.discard(); await this.commit(intent, ticket); return;
        case 'not-found': this.show({ kind: 'not-found', intent, command, traceId }); return;
        case 'unauthenticated': return;
        case 'failed': break;
      }
    }
    this.show({ kind: 'unverified', intent, command, traceId });
  }

  /** The removal is committed: show it at once, then let the server's values replace it (AC-68–-70). */
  private async commit(intent: RemoveIntent, ticket: () => boolean): Promise<void> {
    const userId = this.auth.principal()?.userId;
    if (!userId) return;
    await this.queries.cancel(userId, intent);
    if (!ticket()) return;
    this.coverage.selectAssigned(choiceAfter(this.chosen(), { kind: 'committed' }));
    const watch = this.queries.watchRemoved(userId, intent);
    // The candidates still carry the old version until their refetch answers: expected, not a change to reconcile.
    this.coverage.expectNewVersion(intent.shift.id, intent.shiftVersion);
    const written = this.queries.writeCommitted(userId, intent);
    if (written) watch.dispose();
    this.show({ kind: 'closed' });
    this.notifications.add({
      title: COPY.notification.title(intent.entry.displayName),
      line: notificationLine(intent.shift),
      resultVisible: written ? signal(true) : watch.visible,
      dispose: watch.dispose,
    });
    this.commits.update((count) => count + 1);
    this.queries.refetch(userId, intent);
  }

  /** After a 409: nothing was removed; read the figures again and say what they show (AC-74–-79). */
  private async update(intent: RemoveIntent, reason: ReasonCategory | undefined, ticket: () => boolean): Promise<void> {
    const userId = this.auth.principal()?.userId;
    if (!userId) return;
    this.show({ kind: 'updating', intent, reason });
    const read = await this.queries.refresh(userId, intent);
    if (!ticket()) return;
    const next = afterRemovalConflict(intent, read, Date.now());
    if (next.kind === 'unavailable') { this.notAvailable(intent); return; }
    // The entry is gone, not cleared by a rule: no card stays open behind the window (AC-76).
    if (next.kind === 'already-removed') this.coverage.selectAssigned(null);
    this.show(stateAfterConflict(next, reason));
  }

  /** True while the run and the authentication state it started in are still the current ones. */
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

  private show(state: RemoveState): void {
    this.current.set(state);
    this.coverage.windowOpen('remove', state.kind !== 'closed');
    this.lock.hold('remove', state.kind === 'sending' || state.kind === 'checking');
  }
}
