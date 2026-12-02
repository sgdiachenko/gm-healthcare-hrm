import { Component, DestroyRef, computed, inject, signal } from '@angular/core';

export const ADVISORY_DISMISSED_KEY = 'hrm.viewportAdvisoryDismissed';
const NARROW_QUERY = '(max-width: 1023.98px)';

function readDismissed(): boolean {
  try { return localStorage.getItem(ADVISORY_DISMISSED_KEY) === 'true'; } catch { return false; }
}

/** Non-blocking advice below 1024 CSS px. Dismissal is one non-personal boolean in localStorage. */
@Component({
  selector: 'app-viewport-advisory',
  template: `
    @if (visible()) {
      <section class="advisory" role="region" aria-label="Workspace needs at least 1024 px">
        <p>For the full scheduling workspace, use a screen at least 1024 px wide. You can keep working here.</p>
        <button type="button" (click)="dismiss()">Dismiss</button>
      </section>
    }
  `,
  styles: `
    .advisory { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 16px; padding: 10px 12px; background: #eef4fa; border: 1px solid #b9d0e6; border-radius: 6px; color: #173d5d; }
    .advisory p { flex: 1; min-width: 0; margin: 0; }
    .advisory button { flex: none; border: 0; background: none; font-weight: 600; color: #0f4a7c; padding: 2px 6px; text-decoration: underline; }
  `,
})
export class ViewportAdvisory {
  private readonly narrow = signal(false);
  private readonly dismissed = signal(readDismissed());
  protected readonly visible = computed(() => this.narrow() && !this.dismissed());

  constructor() {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(NARROW_QUERY);
    this.narrow.set(query.matches);
    const onChange = (event: MediaQueryListEvent) => this.narrow.set(event.matches);
    query.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', onChange));
  }

  protected dismiss(): void {
    this.dismissed.set(true);
    try { localStorage.setItem(ADVISORY_DISMISSED_KEY, 'true'); } catch { /* storage unavailable: dismissed for this page only */ }
  }
}
