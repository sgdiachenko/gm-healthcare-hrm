import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Monday of the demo week a mock or demo build opens and returns to; `null` means the current Berlin week (SPEC-04-AC-41). */
export const DEMO_WEEK = new InjectionToken<string | null>('DEMO_WEEK', {
  providedIn: 'root',
  factory: () => environment.demoWeek,
});
