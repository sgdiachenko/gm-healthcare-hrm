import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

export type ApiMode = 'mock' | 'live';

/** Build-time API mode. Injected so both modes can be exercised in unit tests; there is no runtime switch. */
export const API_MODE = new InjectionToken<ApiMode>('API_MODE', {
  providedIn: 'root',
  factory: () => (environment.mock ? 'mock' : 'live'),
});
