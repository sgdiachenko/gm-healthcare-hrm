import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { Icon } from '../../../shared/ui/icon';

/** How long the check and "Copied" stay after a copy (SPEC-05-NFR-6). */
export const COPIED_FEEDBACK_MS = 2_000;

/**
 * The support reference of a failure: the first 8 characters of the trace ID as selectable text and a button that
 * copies all 32. A clipboard that fails changes nothing (SPEC-05-AC-119–121, AC-151).
 */
@Component({
  selector: 'app-support-reference',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <span class="label">Support reference:&ngsp;</span>
    <span class="code">{{ traceId().slice(0, 8) }}</span>
    <button type="button" aria-label="Copy full support reference" title="Copy full support reference" (click)="copy()"><app-icon [name]="copied() ? 'check' : 'copy'" /></button>
    <span class="copied" role="status">{{ copied() ? 'Copied' : '' }}</span>`,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: center; justify-content: inherit; gap: 4px; margin-top: 2px; font-size: 13px; line-height: 18px; color: #334256; }
    .code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 600; color: #172334; letter-spacing: .02em; user-select: text; }
    button { display: inline-grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 4px; background: none; color: #334256; cursor: pointer; }
    button:hover { background: rgba(23, 35, 52, .08); }
    .copied { font-size: 12px; line-height: 16px; font-weight: 600; color: #166b52; }
    .copied:empty { position: absolute; }
  `,
})
export class SupportReference {
  readonly traceId = input.required<string>();
  protected readonly copied = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private alive = true;

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.alive = false; clearTimeout(this.timer); });
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.traceId());
    } catch {
      return;
    }
    if (!this.alive) return;
    clearTimeout(this.timer);
    this.copied.set(true);
    this.timer = setTimeout(() => this.copied.set(false), COPIED_FEEDBACK_MS);
  }
}
