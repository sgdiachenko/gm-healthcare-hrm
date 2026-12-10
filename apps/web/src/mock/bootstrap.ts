import { http, passthrough } from 'msw';
import { setupWorker } from 'msw/browser';
import type { MockConfig } from '../../../../contracts/mock/config';
import { createHandlers } from '../../../../contracts/mock/handlers';

/** The browser suites pick the over-limit example set with this local storage key (SPEC-04-AC-299). Mock build only. */
const EXAMPLE_SET_KEY = 'hrm.mockExampleSet';
/** And with this one, as JSON by operation ID, the answers of single operations, such as a confirmation that never gets one (CC-2). */
const SCENARIOS_KEY = 'hrm.mockScenarios';

export async function bootstrapMock(): Promise<void> {
  const exampleSet = localStorage.getItem(EXAMPLE_SET_KEY) === 'overLimit' ? 'overLimit' : 'default';
  // The development server fetches component updates under `/@ng/` when a lazy chunk compiles; they are not API calls.
  const scenarios = JSON.parse(localStorage.getItem(SCENARIOS_KEY) ?? '{}') as NonNullable<MockConfig['scenarios']>;
  const worker = setupWorker(http.all('*/@ng/*', () => passthrough()), ...createHandlers({ dataSource: 'mock', origin: location.origin, exampleSet, scenarios }));
  await worker.start({ onUnhandledFrame: 'error', serviceWorker: { url: '/mockServiceWorker.js' } });
}
