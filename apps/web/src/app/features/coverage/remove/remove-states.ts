import type { Fact, TableGroup } from '../confirm/confirm-model';
import { COPY } from './remove-copy';
import { AfterRemovalConflict, ReasonCategory, RemovalCommand, RemoveIntent, canConfirm, factsOf, reasonRequired, tableOf } from './remove-model';

/* The window state machine and what the window shows in each state (SPEC-06 window state table, AC-119–-121, -140–-153). */

export type RemoveState =
  | { readonly kind: 'closed' }
  | { readonly kind: 'review'; readonly intent: RemoveIntent; readonly reason: ReasonCategory | undefined }
  | { readonly kind: 'sending' | 'checking'; readonly intent: RemoveIntent; readonly command: RemovalCommand }
  | { readonly kind: 'updating'; readonly intent: RemoveIntent; readonly reason: ReasonCategory | undefined }
  | { readonly kind: 'changed'; readonly intent: RemoveIntent; readonly previous: RemoveIntent; readonly reason: ReasonCategory | undefined }
  | { readonly kind: 'already-removed' | 'shift-started' | 'no-access'; readonly intent: RemoveIntent }
  | { readonly kind: 'stale-figures'; readonly intent: RemoveIntent; readonly reason: ReasonCategory | undefined; readonly traceId: string | undefined }
  | { readonly kind: 'not-found' | 'unverified'; readonly intent: RemoveIntent; readonly command: RemovalCommand; readonly traceId: string | undefined }
  | { readonly kind: 'failure'; readonly intent: RemoveIntent; readonly traceId: string | undefined };

export type OpenState = Exclude<RemoveState, { kind: 'closed' }>;

/** The states of the window after a conflict refetch, with the reason that was chosen carried over. */
export function stateAfterConflict(next: Exclude<AfterRemovalConflict, { readonly kind: 'unavailable' }>, reason: ReasonCategory | undefined): OpenState {
  switch (next.kind) {
    case 'changed': return { kind: 'changed', intent: next.intent, previous: next.previous, reason };
    case 'stale-figures': return { kind: 'stale-figures', intent: next.intent, reason, traceId: next.traceId };
    case 'already-removed': return { kind: 'already-removed', intent: next.intent };
    case 'shift-started': return { kind: 'shift-started', intent: next.intent };
  }
}

export interface WindowMessage {
  readonly tone: 'info' | 'warning' | 'error';
  readonly title: string;
  readonly text: string;
  /** The whole trace ID, only when it has the contract's form (SPEC-05-AC-118). */
  readonly traceId?: string | undefined;
}

export interface WindowAction {
  readonly id: 'dismiss' | 'confirm' | 'retry';
  readonly label: string;
  readonly enabled: boolean;
}

export interface WindowSelector {
  readonly required: boolean;
  readonly chosen: ReasonCategory | undefined;
  /** "Choose a reason to continue." (AC-120); stays while the listbox is open (AC-158). */
  readonly hint: boolean;
}

export interface WindowView {
  readonly title: string;
  readonly message?: WindowMessage;
  readonly facts: readonly Fact[];
  readonly table?: readonly TableGroup[];
  readonly selector?: WindowSelector;
  /** In visual and tab order: the lighter action first (SPEC-06-AC-130). */
  readonly actions: readonly WindowAction[];
  /** The busy layer; while it is there nothing can be activated. */
  readonly busy?: { readonly text: string; readonly noticesSlowness: boolean };
  readonly announcement: 'none' | 'status' | 'alert';
  readonly dismissible: boolean;
}

const reference = (traceId: string | undefined) => (traceId && /^[0-9a-f]{32}$/.test(traceId) ? traceId : undefined);
const action = (id: WindowAction['id'], label: string, enabled = true): WindowAction => ({ id, label, enabled });
const CLOSE = action('dismiss', COPY.action.close);
const RETRY = action('retry', COPY.action.tryAgain);

export function windowView(state: OpenState): WindowView {
  const { intent } = state;
  const name = intent.entry.displayName;
  const facts = factsOf(intent);
  const review = { title: COPY.title.review, facts };
  const selector = (reason: ReasonCategory | undefined): WindowSelector => ({ required: reasonRequired, chosen: reason, hint: reasonRequired && reason === undefined });
  const confirm = (reason: ReasonCategory | undefined) => action('confirm', COPY.action.confirm, canConfirm(reason));
  /** A state that ends here: a message, the facts and "Close". */
  const ended = (message: WindowMessage, announcement: 'status' | 'alert' = 'alert'): WindowView =>
    ({ title: COPY.title.notCompleted, message, facts, actions: [CLOSE], announcement, dismissible: true });

  switch (state.kind) {
    case 'review':
      return { ...review, table: tableOf(intent), selector: selector(state.reason), actions: [action('dismiss', COPY.action.cancel), confirm(state.reason)], announcement: 'none', dismissible: true };
    case 'sending':
    case 'checking': {
      const reason = state.command.reasonCategory;
      return {
        ...review, table: tableOf(intent), selector: selector(reason), actions: [action('dismiss', COPY.action.cancel, false), action('confirm', COPY.action.confirm, false)],
        busy: { text: COPY.busy.removing, noticesSlowness: true }, announcement: 'status', dismissible: false,
      };
    }
    case 'updating':
      return {
        ...review, table: tableOf(intent), selector: selector(state.reason), actions: [action('dismiss', COPY.action.cancel, false), action('confirm', COPY.action.confirm, false)],
        busy: { text: COPY.busy.removing, noticesSlowness: false }, announcement: 'status', dismissible: false,
      };
    case 'changed':
      return {
        ...review, message: { tone: 'warning', ...COPY.changed }, table: tableOf(intent, state.previous), selector: selector(state.reason),
        actions: [action('dismiss', COPY.action.back), confirm(state.reason)], announcement: 'alert', dismissible: true,
      };
    case 'stale-figures':
      return { ...review, message: { tone: 'warning', ...COPY.staleFigures, traceId: reference(state.traceId) }, actions: [CLOSE, RETRY], announcement: 'alert', dismissible: true };
    case 'not-found':
    case 'unverified': {
      const copy = state.kind === 'not-found' ? COPY.notFound : COPY.unverified;
      return {
        ...review, message: { tone: 'warning', title: copy.title, text: copy.text(name), traceId: reference(state.traceId) },
        table: tableOf(intent), actions: [CLOSE, RETRY], announcement: 'alert', dismissible: true,
      };
    }
    case 'already-removed':
      return ended({ tone: 'info', title: COPY.alreadyRemoved.title(name), text: COPY.alreadyRemoved.text }, 'status');
    case 'shift-started':
      return ended({ tone: 'error', ...COPY.started });
    case 'no-access':
      return ended({ tone: 'error', title: COPY.noAccess.title(name), text: COPY.noAccess.text });
    case 'failure': {
      const traceId = reference(state.traceId);
      return ended({ tone: 'error', title: COPY.failure.title(name), text: traceId ? COPY.failure.withReference : COPY.failure.withoutReference, traceId });
    }
  }
}
