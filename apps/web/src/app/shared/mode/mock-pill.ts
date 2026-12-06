import { Component, computed, inject, signal } from '@angular/core';
import { API_MODE } from './api-mode';

export const MOCK_PILL_LABEL = 'Mock data';
export const MOCK_PILL_TIP = 'Simulated data. Does not prove persistence or authorization.';
export const MOCK_PILL_NAME = 'Mock data. Simulated: does not prove persistence or authorization.';

/** Short single-line Mock label. Renders nothing in Live; the full disclosure is the tooltip and the accessible name. */
@Component({
  selector: 'app-mock-pill',
  template: `
    @if (mock) {
      <span class="pill" role="status" tabindex="0" [attr.aria-label]="name"
        (mouseenter)="hover.set(true)" (mouseleave)="hover.set(false); dismissed.set(false)"
        (focus)="focused.set(true)" (blur)="focused.set(false); dismissed.set(false)"
        (keydown.escape)="dismissed.set(true)">
        <i aria-hidden="true"></i>{{ label }}
        @if (open()) { <span class="tip" aria-hidden="true">{{ tip }}</span> }
      </span>
    }
  `,
  styles: `
    :host { display: inline-block; flex: none; }
    .pill { position: relative; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; padding: 3px 10px; border-radius: 999px; background: #fff3cd; color: #5c4300; border: 1px solid #d9b94a; font-size: 12px; font-weight: 600; line-height: 16px; cursor: help; }
    .pill i { width: 7px; height: 7px; border-radius: 50%; background: #b27d00; flex: none; }
    .tip { position: absolute; top: calc(100% + 6px); right: 0; z-index: 40; width: 220px; white-space: normal; padding: 6px 10px; border-radius: 6px; background: #172d45; color: #fff; font-size: 12px; font-weight: 500; line-height: 16px; box-shadow: 0 4px 14px rgba(0, 0, 0, .25); }
  `,
})
export class MockPill {
  protected readonly mock = inject(API_MODE) === 'mock';
  protected readonly label = MOCK_PILL_LABEL;
  protected readonly tip = MOCK_PILL_TIP;
  protected readonly name = MOCK_PILL_NAME;
  protected readonly hover = signal(false);
  protected readonly focused = signal(false);
  protected readonly dismissed = signal(false);
  protected readonly open = computed(() => (this.hover() || this.focused()) && !this.dismissed());
}
