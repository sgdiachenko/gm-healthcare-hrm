import { Injectable, computed, effect, inject, untracked } from '@angular/core';
import { CoverageController } from './coverage-controller';
import { isoWeek } from './format';
import { PanelState, TeamHoursState } from './panel-state';
import { regionView } from './region-view';
import { queryOf } from './search';
import { teamHours } from './shift-view';
import { TeamSection, teamSections, teamStatus, teamTotals } from './team-hours-model';

export interface ShownSection extends TeamSection { readonly open: boolean }

/** State of one team hours view: the two reads as one region, the groups that are open and the name query. */
@Injectable()
export class TeamHoursController {
  private readonly coverage = inject(CoverageController);
  private readonly panel = inject(PanelState);
  private readonly open = inject(TeamHoursState);

  readonly departmentName = this.coverage.departmentName;
  readonly week = computed(() => isoWeek(this.coverage.week()));
  readonly query = this.panel.query.asReadonly();
  readonly searching = computed(() => queryOf(this.panel.query()) !== '');

  private readonly groups = computed(() => {
    const workload = this.coverage.workload.data(), employees = this.coverage.employees.data();
    return workload && employees ? teamHours(workload, employees) : undefined;
  });
  readonly totals = computed(() => { const groups = this.groups(); return groups && teamTotals(this.coverage.workload.data(), groups); });

  private refetchedOnce = false;
  readonly region = computed(() => {
    const { workload, employees } = this.coverage;
    const failed = (query: typeof workload | typeof employees) => query.isError() && !query.data();
    const status = teamStatus({
      failed: failed(workload) || failed(employees), loaded: !!workload.data() && !!employees.data(), matched: !!this.groups(),
      fetching: workload.isFetching() || employees.isFetching(), refetched: this.refetchedOnce,
    });
    return regionView(status, { stale: workload.isRefetchError() || employees.isRefetchError(), error: workload.error() ?? employees.error() });
  });

  readonly sections = computed<readonly ShownSection[]>(() => {
    const groups = this.groups();
    return groups ? teamSections(groups, this.panel.query()).map((section) => ({ ...section, open: this.open.expanded(section.group, this.searching(), section.rows.length) })) : [];
  });
  readonly shown = computed(() => this.sections().reduce((sum, section) => sum + section.rows.length, 0));

  constructor() {
    // Different employee sets: one refetch, then the data-changed state (AC-85).
    effect(() => {
      const mismatch = !!this.coverage.workload.data() && !!this.coverage.employees.data() && !this.groups();
      const fetching = this.coverage.workload.isFetching() || this.coverage.employees.isFetching();
      untracked(() => {
        if (!mismatch) this.refetchedOnce = false;
        else if (!fetching && !this.refetchedOnce) {
          this.refetchedOnce = true;
          this.coverage.refetchWorkloadOnce();
          void this.coverage.employees.refetch();
        }
      });
    });
  }

  setQuery(query: string): void { this.panel.query.set(query); }
  toggle(section: TeamSection): void { this.open.toggle(section.group, this.searching(), section.rows.length); }

  retry(): void {
    void Promise.all([this.coverage.workload.refetch(), this.coverage.employees.refetch()]);
  }
}
