import { ApplicationRef, DestroyRef, ElementRef, Injector, afterNextRender, effect, inject, untracked } from '@angular/core';
import { Viewport } from '../../../shared/layout/viewport';

/** How long after taking focus the new window makes the page behind it inert. */
const BLOCK_BACKGROUND_DELAY_MS = 100;

/**
 * The focus handling of a modal window (SPEC-05-AC-75, AC-92, AC-105; SPEC-06-AC-92, AC-93): focus goes to the heading
 * when the window opens, the page behind turns inert a moment later, every new state keeps the focus inside, and
 * closing gives it back. Call it once, in the constructor of the window component; it uses that component's host.
 * `state` is read so that a new state re-checks the focus; `committed` counts the commits, so that after one the focus
 * goes to the panel's current tab.
 */
export function keepModalFocus(config: { heading: () => HTMLElement | undefined; state: () => unknown; committed: () => number }): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const injector = inject(Injector);
  const app = inject(ApplicationRef).injector;
  const vp = inject(Viewport);
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const commits = config.committed();
  /** What this window made inert, to give it back. */
  const inerted = new Set<Element>();

  /** Everything beside the window is inert; live regions stay readable. */
  const blockBackground = () => {
    for (let node: Element = host; node.parentElement && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling === node || sibling.hasAttribute('inert') || sibling.matches('[aria-live], script, style')) continue;
        sibling.setAttribute('inert', '');
        inerted.add(sibling);
      }
    }
  };
  const keepFocus = () => {
    if (!host.isConnected) return;
    const active = document.activeElement;
    if (!active || !host.contains(active) || (active as HTMLButtonElement).disabled) config.heading()?.focus();
  };

  // Focus first, block a moment later: VoiceOver loses its place if what it is on turns inert before it has followed
  // the focus, and then stays behind the window, on an "empty" panel. The scrim and the focus trap hold meanwhile.
  let opened = false;
  let opening: ReturnType<typeof setTimeout> | undefined;
  afterNextRender(() => {
    config.heading()?.focus();
    opening = setTimeout(() => { blockBackground(); opened = true; }, BLOCK_BACKGROUND_DELAY_MS);
  });
  // A new state may remove or disable what has the focus; a new layout may bring a drawer that takes it.
  effect(() => {
    config.state();
    vp.layout();
    untracked(() => afterNextRender(() => queueMicrotask(() => { if (opened) blockBackground(); keepFocus(); }), { injector }));
  });
  inject(DestroyRef).onDestroy(() => {
    clearTimeout(opening);
    for (const element of inerted) element.removeAttribute('inert');
    const committed = config.committed() !== commits;
    // After the render that removes the window and, for a cleared choice, the action that opened it.
    afterNextRender(() => giveFocusBack(committed, opener), { injector: app });
  });
}

/** The opening action, else the panel heading; after a committed write the panel's current tab (SPEC-05-AC-44, AC-75). */
function giveFocusBack(committed: boolean, opener: HTMLElement | null): void {
  const panel = document.querySelector('app-shift-details');
  if (committed) {
    const tab = panel?.querySelector<HTMLElement>('[role=tab][aria-selected=true]');
    if (tab) {
      // The ring is drawn whatever started the confirmation, pointer or keyboard (SPEC-05-AC-136).
      tab.setAttribute('data-ring', '');
      tab.addEventListener('blur', () => tab.removeAttribute('data-ring'), { once: true });
      tab.focus();
      return;
    }
  } else if (opener?.isConnected && opener !== document.body && !opener.closest('[inert]')) {
    // Not the action of a card that is closing: it is still there, but takes no focus (SPEC-05-AC-160).
    opener.focus();
    return;
  }
  document.querySelector<HTMLElement>('app-coverage-page [data-panel-title]')?.focus();
}
