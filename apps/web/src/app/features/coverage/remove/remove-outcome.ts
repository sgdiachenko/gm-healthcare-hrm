import type { AssignmentAnswer, RemovalAnswer } from '../../../shared/api/coverage-api';
import type { RemovalCommand } from './remove-model';

/** What a removal's answer means (SPEC-06-AC-83, -68, -122–-124). */
export type RemovalOutcome =
  | { readonly kind: 'committed' | 'conflict' | 'started' | 'not-available' | 'unauthenticated' }
  | { readonly kind: 'unknown'; readonly traceId: string | undefined }
  | { readonly kind: 'no-access'; readonly csrf: boolean }
  | { readonly kind: 'failure'; readonly traceId: string | undefined; readonly namesReason: boolean };

function receiptMatches(answer: { readonly receipt?: { assignmentId: string; shiftId: string; employeeId: string } }, command: RemovalCommand): boolean {
  const receipt = answer.receipt;
  return !!receipt && receipt.assignmentId === command.assignmentId && receipt.shiftId === command.shiftId && receipt.employeeId === command.employeeId;
}

/**
 * Unknown, and only then: no response, 500, 502, 503, 504, or a 2xx body that is invalid or names other IDs. 400, 401,
 * 403, 404 and 409 are definitive. Only a 500 or 503 carries a trace ID for the support reference (AC-82).
 */
export function removalOutcome(answer: RemovalAnswer, command: RemovalCommand): RemovalOutcome {
  const { status, code, traceId } = answer;
  if (status >= 200 && status < 300) return receiptMatches(answer, command) ? { kind: 'committed' } : { kind: 'unknown', traceId: undefined };
  if (status === 0 || status === 500 || status === 502 || status === 503 || status === 504) {
    return { kind: 'unknown', traceId: status === 500 || status === 503 ? traceId : undefined };
  }
  if (status === 401) return { kind: 'unauthenticated' };
  if (status === 404) return { kind: 'not-available' };
  if (status === 403 && (code === 'ACCESS_DENIED' || code === 'CSRF_INVALID')) return { kind: 'no-access', csrf: code === 'CSRF_INVALID' };
  if (status === 409 && code === 'SHIFT_VERSION_CONFLICT') return { kind: 'conflict' };
  if (status === 409 && code === 'SHIFT_STARTED') return { kind: 'started' };
  return { kind: 'failure', traceId, namesReason: status === 400 && answer.namesReasonCategory === true };
}

export type ReadOutcome = 'committed' | 'not-found' | 'unauthenticated' | 'failed';

/** What the reconciliation read says: `removedAt` proves the removal; a read without it or a 404 is "not found yet" (AC-85–-87). */
export function reconciliationOutcome(answer: AssignmentAnswer, command: RemovalCommand): ReadOutcome {
  if (answer.status === 200 && receiptMatches(answer, command)) return answer.receipt?.removedAt ? 'committed' : 'not-found';
  if (answer.status === 404) return 'not-found';
  return answer.status === 401 ? 'unauthenticated' : 'failed';
}
