import { Component, ElementRef, Injector, afterNextRender, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthSession } from '../shared/api/auth-session';
import { MockPill } from '../shared/mode/mock-pill';
import { AppTitleStrategy } from './app-title-strategy';

/** First letters of the first and last name, ignoring a parenthetical such as "(demo)". */
export function initialsOf(name: string): string {
  const words = name.replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean);
  const letter = (word: string | undefined) => word?.match(/\p{L}/u)?.[0] ?? '';
  return (letter(words[0]) + (words.length > 1 ? letter(words[words.length - 1]) : '')).toUpperCase();
}

const ROLE_LABELS: Record<string, string> = {
  STAFFING_MANAGER: 'Staffing manager',
  DEPARTMENT_MANAGER: 'Department manager',
};

/** Frame for every authenticated route: skip link, sticky header, empty sidebar region and one `main`. */
@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterOutlet, MockPill],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  protected readonly auth = inject(AuthSession);
  protected readonly title = inject(AppTitleStrategy);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  /** Path of the last completed navigation; `undefined` before the first one. */
  private path?: string;

  /** Identity is shown only for a confirmed session; checking, error and unconfirmed sign-out show none. */
  protected readonly identity = computed(() => {
    const principal = this.auth.status() === 'authenticated' ? this.auth.principal() : null;
    if (!principal) return null;
    const role = principal.roles.map((r) => ROLE_LABELS[r] ?? r).join(', ');
    return { name: principal.displayName, role, initials: initialsOf(principal.displayName), label: `${principal.displayName}, ${role}` };
  });

  /** While a sign-out request is pending the session is already cleared (`signout-unconfirmed`); keep a disabled "Signing out…" button, with no identity. */
  protected readonly signingOut = computed(() => this.auth.status() === 'signout-unconfirmed' && this.auth.busy());

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe((event) => {
        const previous = this.path;
        this.path = event.urlAfterRedirects.split(/[?#]/, 1)[0];
        // Only a change of path is a route change; a new query keeps focus where it is (SPEC-03-AC-53).
        if (previous === this.path) return;
        const initial = previous === undefined;
        afterNextRender(() => this.focusHeading(initial), { injector: this.injector });
      });
  }

  protected skipToMain(event: Event): void {
    event.preventDefault();
    this.host.nativeElement.querySelector<HTMLElement>('#main')?.focus();
  }

  protected async signOut(): Promise<void> {
    if (await this.auth.logout()) await this.router.navigateByUrl('/sign-in');
  }

  /** After navigation focus the page title, or the first heading in `main` when the route has no title. */
  private focusHeading(initial: boolean): void {
    // Do not take focus the user already placed on the first render.
    if (initial && document.activeElement && document.activeElement !== document.body) return;
    const root = this.host.nativeElement;
    const heading = root.querySelector<HTMLElement>('#page-title') ?? root.querySelector<HTMLElement>('#main h1, #main h2, #main h3');
    if (!heading) return;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus();
  }
}
