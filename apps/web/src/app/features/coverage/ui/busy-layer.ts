import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';
import { Spinner } from './spinner';

/** When the layer adds its second line (SPEC-05-NFR-6). */
export const BUSY_SLOW_NOTICE_MS = 10_000;

/**
 * The layer over a window's body and footer while it waits (SPEC-05-AC-124–126). It is one status region: the same
 * element and text stay from sending to checking, so nothing is announced twice and the 10 s are not restarted.
 */
@Component({
  selector: 'app-busy-layer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner],
  host: { role: 'status' },
  template: `<app-spinner /><span class="lines"><span class="text">{{ text() }}</span>@if (slow()) { <span class="slow">This is taking longer than usual.</span> }</span>`,
  styles: `
    :host { position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; border-radius: 0 0 12px 12px; background: rgba(255, 255, 255, .86); text-align: center; }
    .lines { display: flex; flex-direction: column; align-items: center; gap: 2px; }
    .text { font-size: 14px; line-height: 20px; font-weight: 600; color: #334256; }
    .slow { font-size: 13px; line-height: 18px; color: #526176; }
  `,
})
export class BusyLayer {
  readonly text = input.required<string>();
  /** Whether a long wait is said; the update after a conflict ends within the limit and never says it. */
  readonly noticesSlowness = input(false);
  protected readonly slow = signal(false);

  constructor() {
    effect((onCleanup) => {
      if (!this.noticesSlowness()) { this.slow.set(false); return; }
      const timer = setTimeout(() => this.slow.set(true), BUSY_SLOW_NOTICE_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }
}
