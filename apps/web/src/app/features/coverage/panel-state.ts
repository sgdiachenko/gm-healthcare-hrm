import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { AuthSession } from '../../shared/api/auth-session';
import { CoverageController } from './coverage-controller';
import { queryOf } from './search';

export type TeamGroup = 'week' | 'none';

/**
 * Which team hours groups the user closed. Kept until the page reloads or the session ends, written to neither storage
 * nor the URL (SPEC-04-AC-333, AC-351–354). During a search a group with matches opens unless the user toggled it in
 * that search; the earlier state returns when the search ends (AC-334, AC-363).
 */
@Injectable({ providedIn: 'root' })
export class TeamHoursState {
  private readonly auth = inject(AuthSession);
  private readonly closed = signal<Record<TeamGroup, boolean>>({ week: false, none: false });
  private readonly toggled = signal<Partial<Record<TeamGroup, boolean>>>({});
  private owner: string | undefined;

  constructor() {
    effect(() => {
      const user = this.auth.status() === 'authenticated' ? this.auth.principal()?.userId : undefined;
      untracked(() => {
        if (user === this.owner) return;
        this.owner = user;
        this.closed.set({ week: false, none: false });
        this.toggled.set({});
      });
    });
  }

  expanded(group: TeamGroup, searching: boolean, matches: number): boolean {
    if (!searching) return !this.closed()[group];
    return this.toggled()[group] ?? (matches > 0 ? true : !this.closed()[group]);
  }

  toggle(group: TeamGroup, searching: boolean, matches: number): void {
    const open = this.expanded(group, searching, matches);
    if (searching) this.toggled.update((state) => ({ ...state, [group]: !open }));
    else this.closed.update((state) => ({ ...state, [group]: open }));
  }

  endSearch(): void {
    this.toggled.set({});
  }
}

/** The search query and tab shared by the shift details and team hours (SPEC-04-AC-249, AC-276). */
@Injectable()
export class PanelState {
  readonly query = signal('');
  readonly tab = signal<'assigned' | 'candidates'>('assigned');
  /** Team hours in the drawer (600–1279 px). */
  readonly teamOpen = signal(false);

  constructor() {
    const coverage = inject(CoverageController);
    const team = inject(TeamHoursState);
    // A new shift, department or week clears the query; a new shift opens the Assigned tab.
    effect(() => {
      void coverage.departmentId(); void coverage.week(); void coverage.shift()?.id;
      untracked(() => this.query.set(''));
    });
    effect(() => {
      void coverage.shift()?.id;
      untracked(() => this.tab.set('assigned'));
    });
    effect(() => {
      if (queryOf(this.query()) === '') untracked(() => team.endSearch());
    });
  }
}
