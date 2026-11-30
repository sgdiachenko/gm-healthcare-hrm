/**
 * Contract mock configuration (AC-022, plan D3).
 *
 * The mock serves the named examples of `contracts/openapi.yaml` and labels every response with
 * `X-HRM-Data-Source: mock`. It establishes no persistence, security, authorization or concurrency
 * guarantee; those need `api-live` evidence. It is stateless apart from per-handler scenario sequences:
 * path parameters and request bodies do not change the answer.
 */
export const MOCK_DATA_SOURCE_HEADER = 'X-HRM-Data-Source';
export const MOCK_DATA_SOURCE = 'mock';

/** Simulates a lost response (the request may or may not have been processed): `fetch` rejects. */
export const NETWORK_ERROR = 'network-error';

/** A scenario key names one documented response, `<status>:<exampleName>` (for example `409:candidateIneligible`), or `network-error`. */
export type ScenarioKey = `${number}:${string}` | typeof NETWORK_ERROR;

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
   * Origin the handlers match. Default `*` (any origin) suits Node tests. A browser worker should pass
   * `location.origin` so requests to other origins are not answered with mock data (browser use is unverified; web slice).
   * Any URL is reduced to its origin (`new URL(origin).origin`).
   */
  readonly origin?: string;
}

/** Defaults that make the happy path terminate: status polling reaches COMPLETED. */
export const DEFAULT_SCENARIOS: Readonly<Record<string, ScenarioSelection>> = {
  getScheduleOptimization: ['200:queued', '200:running', '200:completed'],
};

export const defaultMockConfig: MockConfig = { dataSource: MOCK_DATA_SOURCE };
