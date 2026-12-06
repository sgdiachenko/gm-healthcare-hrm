import { http, passthrough } from 'msw';
import { setupWorker } from 'msw/browser';
import { createHandlers } from '../../../../contracts/mock/handlers';

/** The browser suites pick the over-limit example set with this local storage key (SPEC-04-AC-299). Mock build only. */
const EXAMPLE_SET_KEY = 'hrm.mockExampleSet';

export async function bootstrapMock(): Promise<void> {
  const exampleSet = localStorage.getItem(EXAMPLE_SET_KEY) === 'overLimit' ? 'overLimit' : 'default';
  // The development server fetches component updates under `/@ng/` when a lazy chunk compiles; they are not API calls.
  const worker = setupWorker(http.all('*/@ng/*', () => passthrough()), ...createHandlers({ dataSource: 'mock', origin: location.origin, exampleSet }));
  await worker.start({ onUnhandledFrame: 'error', serviceWorker: { url: '/mockServiceWorker.js' } });
}
