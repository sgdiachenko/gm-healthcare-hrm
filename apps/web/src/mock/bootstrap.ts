import { setupWorker } from 'msw/browser';
import { createHandlers } from '../../../../contracts/mock/handlers';

export async function bootstrapMock(): Promise<void> {
  const worker = setupWorker(...createHandlers({ dataSource: 'mock', origin: location.origin }));
  await worker.start({ onUnhandledFrame: 'error', serviceWorker: { url: '/mockServiceWorker.js' } });
}
