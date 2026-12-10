import { Injectable, inject, signal } from '@angular/core';
import type { CanActivateFn, CanDeactivateFn } from '@angular/router';

/** Held while a write is in flight: the page and its selection are not left (SPEC-05-AC-43). */
@Injectable({ providedIn: 'root' })
export class NavigationLock {
  readonly held = signal(false);
}

export const unlockedEnter: CanActivateFn = () => !inject(NavigationLock).held();
export const unlockedLeave: CanDeactivateFn<unknown> = () => !inject(NavigationLock).held();
