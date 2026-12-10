/**
 * Contract mock configuration (AC-022, plan D3).
 *
 * The mock serves the named examples of `contracts/openapi.yaml` and labels every response with
 * `X-HRM-Data-Source: mock`. It establishes no persistence, security, authorization or concurrency
 * guarantee; those need `api-live` evidence. It is stateless apart from per-handler scenario sequences and the outcome of the last `confirmAssignment` (CC-1), which `resetMockState()` clears.
 * Path and query parameters choose the example only for the reads listed in `matches.ts`; request bodies never do.
 * The receipt of a confirmation, and the read of a confirmed one, carry that command's IDs in place of the example's.
 */
import type { ExampleSet } from './matches.ts';

export const MOCK_DATA_SOURCE_HEADER = 'X-HRM-Data-Source';
export const MOCK_DATA_SOURCE = 'mock';

/**
 * Set on the 404 `RESOURCE_NOT_FOUND` that answers a matched read for which the mock has no example. The body conforms
 * to the contract; the header lets the shared API adapter report "not in mock" instead of "not found". Mock only.
 */
export const MOCK_MISS_HEADER = 'X-HRM-Mock-Miss';
export const MOCK_MISS = 'no-matching-example';

/** Simulates a lost response (the request may or may not have been processed): `fetch` rejects. */
export const NETWORK_ERROR = 'network-error';

/**
 * A request that never gets a response (no status, no connection error), so a client timeout can be shown (CC-2,
 * SPEC-05-AC-58). Different from `network-error`, which rejects at once. The page's `fetch` stays pending until the client aborts it.
 */
export const NEVER_ANSWERS = 'never-answers';

/** A scenario key names one documented response, `<status>:<exampleName>` (for example `409:candidateIneligible`), `network-error` or `never-answers`. */
export type ScenarioKey = `${number}:${string}` | typeof NETWORK_ERROR | typeof NEVER_ANSWERS;

/**
 * One scenario, or a sequence consumed one per request; the last entry repeats. Each request path (for example each
 * optimizationId) has its own position; `resetMockSequences()` restarts all of them.
 */
export type ScenarioSelection = ScenarioKey | readonly ScenarioKey[];

export interface MockConfig {
  /** Explicit mode marker: a mock configuration can never be mistaken for the live API. */
  readonly dataSource: typeof MOCK_DATA_SOURCE;
  /** Per-operation selection by `operationId`; unknown operation IDs are rejected. */
  readonly scenarios?: Readonly<Record<string, ScenarioSelection>>;
  /**
   * Which example state the matched reads serve: the pre-confirmation demo state (default) or the over-limit state
   * (SPEC-04-AC-299). Chosen by the mock bootstrap only; features never branch on it. An entry in `scenarios` wins.
   */
  readonly exampleSet?: ExampleSet;
  /**
   * Origin the handlers match. Default `*` (any origin) suits Node tests. A browser worker should pass
   * `location.origin` so requests to other origins are not answered with mock data (verified in slice 3 browser smoke).
   * Any URL is reduced to its origin (`new URL(origin).origin`).
   */
  readonly origin?: string;
}

/** Defaults that make the happy path terminate: status polling reaches COMPLETED. */
export const DEFAULT_SCENARIOS: Readonly<Record<string, ScenarioSelection>> = {
  getScheduleOptimization: ['200:queued', '200:running', '200:completed'],
};

export const defaultMockConfig: MockConfig = { dataSource: MOCK_DATA_SOURCE };
