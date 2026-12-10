import { ReasonCopy, reasonCopy } from '../reason-copy';
import type { ConfirmState } from './confirm-controller';
import { COPY } from './confirm-copy';
import { Fact, Intent, TableGroup, factsOf, tableOf } from './confirm-model';

/* What the window shows in each state: one layout, filled or left out (SPEC-05-AC-97, AC-111–118, AC-122, AC-147). */

export interface WindowMessage {
  readonly tone: 'warning' | 'error';
  readonly title: string;
  readonly text: string;
  /** The whole trace ID, only when it has the contract's form (AC-118). */
  readonly traceId?: string | undefined;
}

export interface WindowAction {
  readonly id: 'dismiss' | 'confirm' | 'retry';
  readonly label: string;
}

export interface WindowView {
  readonly title: string;
  readonly message?: WindowMessage;
  readonly reasons?: readonly ReasonCopy[];
  readonly facts: readonly Fact[];
  /** The "Now" row of the shift-full state. */
  readonly now?: string;
  readonly table?: readonly TableGroup[];
  /** In visual and tab order: the dismissing action first (AC-82). */
  readonly actions: readonly WindowAction[];
  /** The busy layer; while it is there nothing can be activated. */
  readonly busy?: { readonly text: string; readonly noticesSlowness: boolean };
}

const action = (id: WindowAction['id'], label: string): WindowAction => ({ id, label });
const CONFIRM = action('confirm', COPY.action.confirm);
const CANCEL = action('dismiss', COPY.action.cancel);
const CLOSE = action('dismiss', COPY.action.close);
const BACK = action('dismiss', COPY.action.back);
const RETRY = action('retry', COPY.action.tryAgain);

const reference = (traceId: string | undefined) => (traceId && /^[0-9a-f]{32}$/.test(traceId) ? traceId : undefined);
const nameOf = (intent: Intent) => intent.candidate.employee.displayName;

export function windowView(state: Exclude<ConfirmState, { kind: 'closed' }>): WindowView {
  const { intent } = state;
  const facts = factsOf(intent);
  const review = { title: COPY.title.review, facts };
  /** A state that ends here: a message, the facts and "Close". */
  const ended = (title: string, text: string, tone: WindowMessage['tone'] = 'warning', traceId?: string): WindowView =>
    ({ title, message: { tone, title: COPY.notAssigned(nameOf(intent)), text, traceId }, facts, actions: [CLOSE] });

  switch (state.kind) {
    case 'review':
      return { ...review, table: tableOf(intent), actions: [CANCEL, CONFIRM] };
    case 'sending':
    case 'checking':
      return { ...review, table: tableOf(intent), actions: [CANCEL, CONFIRM], busy: { text: COPY.busy.saving, noticesSlowness: true } };
    case 'updating':
      return { ...review, table: tableOf(intent), actions: [CANCEL, CONFIRM], busy: { text: COPY.busy.updating, noticesSlowness: false } };
    case 'changed':
      return { ...review, message: { tone: 'warning', ...COPY.changed }, table: tableOf(intent, state.previous), actions: [BACK, CONFIRM] };
    case 'stale-figures':
      return { ...review, message: { tone: 'warning', ...COPY.staleFigures, traceId: reference(state.traceId) }, actions: [CLOSE, RETRY] };
    case 'not-found':
    case 'unverified': {
      const copy = state.kind === 'not-found' ? COPY.notFound : COPY.unverified;
      return {
        ...review,
        message: { tone: 'warning', title: copy.title, text: copy.text(nameOf(intent)), traceId: reference(state.traceId) },
        table: tableOf(intent), actions: [CLOSE, RETRY],
      };
    }
    case 'full':
      return { ...ended(COPY.title.full, COPY.full.text), now: COPY.full.now(state.assigned, state.required) };
    case 'ineligible': {
      const text = state.reasons.length > 1 ? COPY.ineligible.several : COPY.ineligible.one;
      return { ...ended(COPY.title.ineligible, text(nameOf(intent))), reasons: state.reasons.map((code) => reasonCopy(code, intent.shift, state.minimumRestMinutes)) };
    }
    case 'gone':
      return ended(COPY.title.gone, COPY.gone);
    case 'unavailable':
      return ended(COPY.title.notCompleted, COPY.unavailable);
    case 'no-access':
      return ended(COPY.title.notCompleted, COPY.noAccess, 'error');
    case 'failure': {
      const traceId = reference(state.traceId);
      return ended(COPY.title.notCompleted, traceId ? COPY.failure.withReference : COPY.failure.withoutReference, 'error', traceId);
    }
  }
}
