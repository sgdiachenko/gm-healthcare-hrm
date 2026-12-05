import { ReadFailure } from '../../shared/api/read-failure';

export type RegionStatus = 'loading' | 'error' | 'changed' | 'ready';

/** What one data region shows: its state, the data of a ready state and what a failure may say. */
export interface RegionView<T = undefined> {
  readonly status: RegionStatus;
  readonly data: T | undefined;
  /** Data is shown although the last refetch failed. */
  readonly stale: boolean;
  readonly reference: string | undefined;
  readonly notInMock: boolean;
}

export interface RegionCopy {
  readonly loading?: string;
  readonly error: { readonly title: string; readonly explanation: string };
  readonly changed?: { readonly title: string; readonly explanation: string };
  readonly stale?: string;
  /** Said instead of `error` when the mock has no example for the selection (SPEC-04-AC-116). */
  readonly notInMock?: { readonly title: string; readonly explanation: string };
}

export const notInMockCopy = (what: string) => ({ title: `${what} not available in the mock`, explanation: 'The mock build has no example for this selection.' });

/** The signals of a TanStack query result that decide a region state. */
export interface QueryState<T> {
  data(): T | undefined;
  isPending(): boolean;
  isError(): boolean;
  isRefetchError(): boolean;
  error(): unknown;
}

export function regionView<T = undefined>(status: RegionStatus, extra: { data?: T; stale?: boolean; error?: unknown } = {}): RegionView<T> {
  const failure = extra.error instanceof ReadFailure ? extra.error : undefined;
  return { status, data: extra.data, stale: extra.stale ?? false, reference: failure?.supportReference, notInMock: failure?.kind === 'not-in-mock' };
}

/** The region of one query: failed without data, loading, or ready (possibly out of date). */
export function queryRegion<T>(query: QueryState<T>): RegionView<T> {
  const data = query.data();
  if (data !== undefined) return regionView('ready', { data, stale: query.isRefetchError(), error: query.error() });
  return regionView(query.isError() && !query.isPending() ? 'error' : 'loading', { error: query.error() });
}
