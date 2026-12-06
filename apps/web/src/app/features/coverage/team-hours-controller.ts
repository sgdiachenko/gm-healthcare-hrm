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

  readonly departmentName = this.coverage.shownDepartmentName;
  readonly week = computed(() => isoWeek(this.coverage.shownWeek()));
  readonly query = this.panel.query.asReadonly();
  readonly searching = computed(() => queryOf(this.panel.query()) !== '');

  private readonly groups = computed(() => {
    const workload = this.coverage.shownWorkload(), employees = this.coverage.shownEmployees();
    return workload && employees ? teamHours(workload, employees) : undefined;
  });
  readonly totals = computed(() => { const groups = this.groups(); return groups && teamTotals(this.coverage.shownWorkload(), groups); });

  private refetchedOnce = false;
  readonly region = computed(() => {
    const { workload, employees } = this.coverage;
    const failed = (query: typeof workload | typeof employees) => query.isError() && !(query === workload ? this.coverage.shownWorkload() : this.coverage.shownEmployees());
    const status = teamStatus({
      failed: failed(workload) || failed(employees), loaded: !!this.coverage.shownWorkload() && !!this.coverage.shownEmployees(), matched: !!this.groups(),
      fetching: !this.coverage.refreshing() && (workload.isFetching() || employees.isFetching()), refetched: this.refetchedOnce,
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
      const mismatch = !this.coverage.refreshing() && !!this.coverage.shownWorkload() && !!this.coverage.shownEmployees() && !this.groups();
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
