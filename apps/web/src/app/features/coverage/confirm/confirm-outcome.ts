import type { AssignmentAnswer, AssignmentCommand, ReasonCode } from '../../../shared/api/coverage-api';

/** What a confirmation's answer means (SPEC-05-AC-44, AC-50, AC-56, AC-58). */
export type WriteOutcome =
  | { readonly kind: 'committed' }
  | { readonly kind: 'unknown'; readonly traceId: string | undefined }
  | { readonly kind: 'conflict'; readonly reasons: readonly ReasonCode[] }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'no-access' }
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'failure'; readonly traceId: string | undefined; readonly csrf: boolean };

const CONFLICTS = new Set(['SHIFT_VERSION_CONFLICT', 'SHIFT_FULL', 'CANDIDATE_INELIGIBLE']);

function receiptMatches(answer: AssignmentAnswer, shiftId: string, command: AssignmentCommand): boolean {
  const receipt = answer.receipt;
  return !!receipt && receipt.assignmentId === command.assignmentId && receipt.shiftId === shiftId && receipt.employeeId === command.employeeId;
}

/** No response, a server failure, or a proxy that cannot say whether the API committed. */
const UNKNOWN_STATUSES = new Set([0, 500, 502, 503, 504]);

/**
 * Unknown, and only then: no response, 500, 502, 503, 504, or a 2xx body that is invalid or names other IDs. Every
 * other answer is definitive.
 */
export function writeOutcome(answer: AssignmentAnswer, shiftId: string, command: AssignmentCommand): WriteOutcome {
  const { status, code, traceId } = answer;
  if (status >= 200 && status < 300) return receiptMatches(answer, shiftId, command) ? { kind: 'committed' } : { kind: 'unknown', traceId: undefined };
  if (UNKNOWN_STATUSES.has(status)) return { kind: 'unknown', traceId: status === 0 ? undefined : traceId };
  if (status === 401) return { kind: 'unauthenticated' };
  if (status === 404) return { kind: 'unavailable' };
  if (status === 403 && code === 'ACCESS_DENIED') return { kind: 'no-access' };
  if (status === 409 && code && CONFLICTS.has(code)) return { kind: 'conflict', reasons: answer.reasonCodes ?? [] };
  return { kind: 'failure', traceId, csrf: status === 403 && code === 'CSRF_INVALID' };
}

export type ReadOutcome = 'committed' | 'not-found' | 'unauthenticated' | 'failed';

/** What the reconciliation read says; anything but a matching receipt, 404 or 401 is worth another attempt (AC-62). */
export function reconciliationOutcome(answer: AssignmentAnswer, shiftId: string, command: AssignmentCommand): ReadOutcome {
  if (answer.status === 200 && receiptMatches(answer, shiftId, command)) return 'committed';
  if (answer.status === 404) return 'not-found';
  return answer.status === 401 ? 'unauthenticated' : 'failed';
}

/** The waits before the three attempts of the reconciliation read (SPEC-05-AC-62, NFR-2). */
export const RECONCILE_DELAYS_MS = [0, 1_000, 3_000] as const;
