import { HttpErrorResponse } from '@angular/common/http';

/**
 * Why a read produced no usable data. `not-in-mock` means the mock has no example for the selection (SPEC-04-AC-116);
 * `invalid` means a body that fails its schema or does not match the request (AC-107). No server detail is kept.
 */
export type ReadFailureKind = 'not-found' | 'not-in-mock' | 'unavailable' | 'invalid';

export class ReadFailure extends Error {
  /** `supportReference` is the whole trace ID of a problem response; `status` its HTTP status. */
  constructor(readonly kind: ReadFailureKind, readonly supportReference?: string, readonly status?: number) {
    super(kind);
  }
}

const MOCK_MISS_HEADER = 'X-HRM-Mock-Miss';

export function toReadFailure(error: unknown): ReadFailure {
  if (error instanceof ReadFailure) return error;
  if (!(error instanceof HttpErrorResponse)) return new ReadFailure('invalid');
  if (error.headers.has(MOCK_MISS_HEADER)) return new ReadFailure('not-in-mock');
  return new ReadFailure(error.status === 404 ? 'not-found' : 'unavailable', traceIdOf(error.error), error.status);
}

/** The `traceId` of a problem body, only in its documented form of 32 lowercase hex characters. */
export function traceIdOf(body: unknown): string | undefined {
  const traceId = (body as { traceId?: unknown } | null)?.traceId;
  return typeof traceId === 'string' && /^[0-9a-f]{32}$/.test(traceId) ? traceId : undefined;
}
