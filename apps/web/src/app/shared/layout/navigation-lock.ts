import { Injectable, computed, inject, signal } from '@angular/core';
import type { CanActivateFn, CanDeactivateFn } from '@angular/router';

/**
 * Held while a write is in flight: the page and its selection are not left (SPEC-05-AC-43). Each writer holds it under
 * its own name, so that one writer going idle never releases the hold of another.
 */
@Injectable({ providedIn: 'root' })
export class NavigationLock {
  private readonly holders = signal<ReadonlySet<string>>(new Set());
  readonly held = computed(() => this.holders().size > 0);

  hold(owner: string, on: boolean): void {
    if (this.holders().has(owner) === on) return;
    this.holders.update((set) => { const next = new Set(set); if (on) next.add(owner); else next.delete(owner); return next; });
  }
}

export const unlockedEnter: CanActivateFn = () => !inject(NavigationLock).held();
export const unlockedLeave: CanDeactivateFn<unknown> = () => !inject(NavigationLock).held();
