import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Injectable, computed, effect, inject, untracked } from '@angular/core';
import { AuthSession } from '../../shared/api/auth-session';
import { CoverageController } from './coverage-controller';
import { PanelState } from './panel-state';
import { regionView } from './region-view';
import { queryOf } from './search';
import { PersonView, assignedCopy, assignedPeople, candidateGroups, candidateStatus, candidatesCopy, choiceLost, loadedAnnouncement, shiftHeader } from './shift-details-model';

export type DetailsTab = 'assigned' | 'candidates';

/** State of one shift details view: the selected shift, its candidate region, the tab, the query and the choice. */
@Injectable()
export class ShiftDetailsController {
  private readonly coverage = inject(CoverageController);
  private readonly panel = inject(PanelState);
  private readonly auth = inject(AuthSession);
  private readonly announcer = inject(LiveAnnouncer);

  private readonly shift = this.coverage.shift;
  readonly header = computed(() => { const shift = this.shift(); return shift && shiftHeader(shift); });
  readonly departmentName = this.coverage.departmentName;
  readonly readOnly = computed(() => !this.auth.principal()?.roles.includes('STAFFING_MANAGER'));
  /** A candidate can be chosen only by a manager, for a shift with a gap, on agreeing versions. */
  readonly selectable = computed(() => !this.readOnly() && (this.shift()?.staffingGap ?? 0) > 0 && this.coverage.versionState() === 'ok' && !this.coverage.awaitingCandidates());
  readonly chosen = this.coverage.candidateId;

  readonly tab = this.panel.tab.asReadonly();
  readonly query = this.panel.query.asReadonly();
  readonly searching = computed(() => queryOf(this.panel.query()) !== '');

  private readonly status = computed(() => {
    const candidates = this.coverage.candidates;
    return candidateStatus(this.coverage.versionState(), { pending: candidates.isPending(), failed: candidates.isError() && !candidates.data() });
  });
  private readonly data = computed(() => (this.status() === 'ready' ? this.coverage.candidates.data() : undefined));
  readonly candidatesRegion = computed(() => regionView(this.status(), { stale: this.coverage.candidates.isRefetchError(), error: this.coverage.candidates.error() }));
  readonly candidatesCopy = computed(() => candidatesCopy(this.candidatesRegion().notInMock));
  readonly assignedCopy = computed(() => assignedCopy(this.candidatesRegion().notInMock));

  readonly groups = computed(() => { const shift = this.shift(); return shift ? candidateGroups(shift, this.data(), this.panel.query()) : undefined; });
  readonly assigned = computed<readonly PersonView[]>(() => { const shift = this.shift(); return shift ? assignedPeople(shift, this.data(), this.panel.query()) : []; });
  readonly matchCount = computed(() => (this.tab() === 'assigned' ? this.assigned().length : this.groups()?.matched ?? 0));
  readonly searchTotal = computed(() => (this.tab() === 'assigned' ? this.shift()?.assignedHeadcount ?? 0 : this.groups()?.total ?? 0));

  constructor() {
    effect(() => {
      const chosen = this.chosen(), data = this.data(), query = this.panel.query();
      // The open confirmation window says what changed; this speaks only after it has closed (SPEC-05-AC-73).
      if (this.coverage.confirmOpen()) return;
      if (chosen && choiceLost(chosen, data, query)) untracked(() => this.clearChoice('The selected candidate was cleared.'));
    });
    let announced: string | undefined;
    effect(() => {
      const shift = this.shift(), data = this.data();
      if (!shift || !data || data.shiftId !== shift.id || announced === shift.id) return;
      announced = shift.id;
      void this.announcer.announce(loadedAnnouncement(this.coverage.departmentName(), shift, data), 'polite');
    });
  }

  setTab(tab: DetailsTab): void { this.panel.tab.set(tab); }
  setQuery(query: string): void { this.panel.query.set(query); }

  choose(person: PersonView): void {
    this.coverage.selectCandidate(person.id);
    void this.announcer.announce(`${person.name} selected`, 'polite');
  }

  /** "Clear choice". */
  clearOwnChoice(): void { this.coverage.selectCandidate(null); }

  private clearChoice(message: string): void {
    this.coverage.selectCandidate(null);
    void this.announcer.announce(message, 'polite');
  }

  /** The user's retry: after a data change both reads, otherwise the candidates. */
  retry(): void {
    if (this.status() === 'changed') void this.coverage.retryChanged();
    else void this.coverage.candidates.refetch();
  }
}
