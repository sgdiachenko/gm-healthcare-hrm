import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from './icon';

/**
 * Loading, failure and "possibly out of date" states of one region (SPEC-04-AC-102–106, AC-229, AC-231, AC-237).
 * `alert` covers failure, data-changed and not-available: title, one explanation, the action, then the support reference.
 */
@Component({
  selector: 'app-region-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    @switch (kind()) {
      @case ('loading') {
        <div class="loading" role="status"><span class="sr">{{ title() }}</span><span class="bar" aria-hidden="true"></span><span class="bar short" aria-hidden="true"></span></div>
      }
      @case ('stale') {
        <div class="stale" role="status"><app-icon name="warning" /><span>{{ title() }}</span>
          <button class="cv-btn" type="button" (click)="action.emit()">{{ actionLabel() }}</button></div>
      }
      @default {
        <div class="alert" role="alert"><app-icon name="warning" [size]="20" />
          <div class="body"><p class="title">{{ title() }}</p>
            @if (explanation()) { <p class="why">{{ explanation() }}</p> }
            @if (actionLabel()) { <button class="cv-btn" type="button" (click)="action.emit()">{{ actionLabel() }}</button> }
            @if (reference()) { <p class="ref">Support reference: {{ reference() }}</p> }</div></div>
      }
    }`,
  styles: `
    :host { display: block; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .loading { display: grid; gap: 10px; padding: 12px 0; }
    .bar { display: block; height: 16px; border-radius: 4px; background: #e3e9f0; }
    .bar.short { width: 60%; }
    @media (prefers-reduced-motion: no-preference) { .bar { animation: pulse 1.4s ease-in-out infinite; } }
    @keyframes pulse { 50% { opacity: .5; } }
    .alert { display: flex; gap: 10px; padding: 12px 14px; border: 1px solid #e7b4b0; border-radius: 8px; background: #fceeee; color: #6e1d17; font-size: 14px; line-height: 20px; }
    .body { display: grid; gap: 6px; justify-items: start; min-width: 0; }
    .title { margin: 0; font-weight: 600; }
    .why, .ref { margin: 0; overflow-wrap: anywhere; }
    .ref { font-size: 12px; line-height: 16px; }
    .stale { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 10px; margin-bottom: 8px; border: 1px solid #e0c58a; border-radius: 6px; background: #fff7e6; color: #5c3d00; font-size: 14px; line-height: 20px; }
  `,
})
export class RegionState {
  readonly kind = input.required<'loading' | 'alert' | 'stale'>();
  readonly title = input('');
  readonly explanation = input('');
  readonly actionLabel = input('Retry');
  readonly reference = input<string | undefined>(undefined);
  readonly action = output<void>();
}
