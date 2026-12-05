import { Injector, afterNextRender } from '@angular/core';

/**
 * After a retry removes its own control, focus moves to the region heading, never to the document body (SPEC-04-AC-230).
 * Focus that is still on a live control is left alone.
 */
export function keepFocusAfter(heading: () => HTMLElement | undefined, injector: Injector): void {
  afterNextRender(() => {
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected) heading()?.focus();
  }, { injector });
}
