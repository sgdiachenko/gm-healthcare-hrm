import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';

/**
 * The path and query of an internal application route, or `null`. The candidate is untrusted: it must be a
 * same-origin relative reference that starts with exactly one `/` and whose path is declared under the shell
 * (SPEC-02 R1, AC-44).
 */
export function internalTarget(candidate: string, paths: readonly string[]): string | null {
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) return null;
  if ([...candidate].some((character) => character.charCodeAt(0) <= 0x20)) return null;
  const target = candidate.split('#', 1)[0] ?? '';
  return paths.includes(target.split('?', 1)[0] ?? '') ? target : null;
}

/** The application URL to open after the next sign-in. Held in memory only. */
@Injectable({ providedIn: 'root' })
export class ReturnTarget {
  private readonly router = inject(Router);
  private target: string | null = null;

  /** Keeps the first internal route offered; anything else changes nothing. */
  retain(candidate: string): void {
    this.target ??= internalTarget(candidate, this.declaredPaths());
  }

  /** The destination after sign-in. The retained value is used once. */
  consume(): string {
    const destination = (this.target && internalTarget(this.target, this.declaredPaths())) ?? '/coverage';
    this.target = null;
    return destination;
  }

  discard(): void {
    this.target = null;
  }

  private declaredPaths(): string[] {
    const shell = this.router.config.find((route) => route.path === '' && route.children);
    return (shell?.children ?? []).flatMap((route) => (route.path && route.path !== '**' ? [`/${route.path}`] : []));
  }
}
