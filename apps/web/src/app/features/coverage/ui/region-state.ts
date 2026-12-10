import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from '../../../shared/ui/icon';
import { SupportReference } from './support-reference';

/**
 * Loading, failure and "possibly out of date" states of one region (SPEC-04-AC-102–106, AC-229, AC-231, AC-237).
 * `alert` covers failure, data-changed and not-available: title, one explanation, the action, then the support reference.
 */
@Component({
  selector: 'app-region-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, SupportReference],
  template: `
    @switch (kind()) {
      @case ('loading') {
        <div class="loading" role="status"><span class="sr">{{ title() }}</span>@for (block of blocks; track block) {<span class="bar" aria-hidden="true"></span>}</div>
      }
      @case ('stale') {
        <div class="stale" role="status"><app-icon name="warning" /><span>{{ title() }}</span>
          <button class="cv-btn cv-outline" type="button" (click)="action.emit()">{{ actionLabel() }}</button></div>
      }
      @default {
        <div class="alert" [class.neutral]="neutral()" role="alert">@if (!neutral()) { <app-icon name="warning" [size]="24" /> }
          <p class="title">{{ title() }}</p>
          @if (explanation()) { <p class="why">{{ explanation() }}</p> }
          @if (actionLabel()) { <button class="cv-btn cv-outline" type="button" (click)="action.emit()">{{ actionLabel() }}</button> }
          @if (reference(); as traceId) { <app-support-reference [traceId]="traceId" /> }</div>
      }
    }`,
  styles: `
    :host { display: block; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .loading { display: grid; gap: 8px; padding: 4px 0; }
    .bar { display: block; height: 44px; border-radius: 6px; background: #e1e6ee; }
    @media (prefers-reduced-motion: no-preference) { .bar { animation: pulse 1.6s ease-in-out infinite; } }
    @keyframes pulse { 50% { opacity: .55; } }
    .alert { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 16px; border: 1px solid #b8762a; border-radius: 8px; background: #fdf6ec; color: #172334; text-align: center; }
    .alert > app-icon { color: #7a4106; }
    .alert.neutral { border-color: #e1e6ee; background: #fff; }
    .title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 700; }
    .why { margin: 0; font-size: 12px; line-height: 16px; color: #526176; overflow-wrap: anywhere; }
    .stale { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 10px; margin-bottom: 8px; border: 1px solid #b8762a; border-radius: 8px; background: #fdf6ec; color: #7a4106; font-size: 12px; line-height: 16px; }
    .stale .cv-btn { margin-left: auto; }
  `,
})
export class RegionState {
  readonly kind = input.required<'loading' | 'alert' | 'stale'>();
  readonly title = input('');
  readonly explanation = input('');
  readonly actionLabel = input('Retry');
  /** The whole trace ID; the shared component shows its start and copies all of it (SPEC-05-AC-151). */
  readonly reference = input<string | undefined>(undefined);
  /** A state that is no failure (not available, nothing to show): a white card without the warning mark. */
  readonly neutral = input(false);
  readonly action = output<void>();
  protected readonly blocks = [1, 2, 3, 4, 5, 6, 7, 8];
}
