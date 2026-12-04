import { ChangeDetectionStrategy, Component, ElementRef, Injector, computed, effect, inject, input, output, untracked, viewChild } from '@angular/core';
import { ReadFailure } from '../../shared/api/read-failure';
import { formatDuration } from '../../shared/time/berlin';
import { CoverageController } from './coverage-controller';
import { balanceText, isoWeek } from './format';
import { PanelState, TeamGroup, TeamHoursState } from './panel-state';
import { filterByName, queryOf } from './search';
import { TeamHoursEntry, isTeamOver, teamHours } from './shift-view';
import { keepFocusAfter } from './ui/focus';
import { Icon } from './ui/icon';
import { NameSearch } from './ui/name-search';
import { RegionState } from './ui/region-state';

/**
 * Team hours for the week: every employee of the workload response named by the directory, in two accordion groups
 * (SPEC-04-AC-81–85, AC-217, AC-267, AC-269–277, AC-327–336, AC-348–354, AC-363, AC-364).
 */
@Component({
  selector: 'app-team-hours',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, NameSearch, RegionState],
  template: `
    <header class="top">
      <div class="titles">
        <h2 id="panel-title" data-panel-title tabindex="-1" #heading>Team hours</h2>
        <p class="sub">{{ c.departmentName() }} · Week {{ week() }}</p>
        @if (groups(); as g) {
          <p class="sub">{{ total() }} planned, not worked</p>
          <p class="sub">{{ g.thisWeek.length }} with hours · {{ g.noHours.length }} without</p>
        }
      </div>
      @if (closable()) { <button class="close cv-btn" type="button" aria-label="Close team hours" (click)="closed.emit()"><app-icon name="close" /></button> }
    </header>
    <app-name-search [(query)]="panel.query" [shown]="shown()" [total]="all()" label="Search team by name" />
    <div class="body">
      @if (state() === 'loading') { <app-region-state kind="loading" title="Loading team hours" /> }
      @else if (state() === 'error') { <app-region-state kind="alert" title="Team hours did not load" explanation="Hours per employee are not shown. Try again." [reference]="reference()" (action)="retry()" /> }
      @else if (state() === 'changed') { <app-region-state kind="alert" title="Team hours changed" explanation="The team changed while you were looking. Reload to see current team hours." actionLabel="Reload" (action)="retry()" /> }
      @else if (groups()) {
        @if (c.workload.isRefetchError() || c.employees.isRefetchError()) { <app-region-state kind="stale" title="Team hours may be out of date." (action)="retry()" /> }
        @if (searching() && shown() === 0) {
          <div class="nomatch"><p>No one matches “{{ panel.query() }}”</p><p class="why">Check the spelling or clear the search.</p><button class="cv-btn" type="button" (click)="clearSearch()">Clear search</button></div>
        } @else {
          @for (group of order; track group) {
            @let entries = shownEntries(group);
            @let open = expanded(group);
            <section class="group">
              <h3><button type="button" class="head" [attr.aria-expanded]="open" [attr.aria-controls]="'tg-' + group" (click)="toggle(group)">
                <app-icon [name]="open ? 'down' : 'right'" />{{ heading$(group, entries.length) }}</button></h3>
              @if (open) {
                <div [id]="'tg-' + group" class="list">
                  @if (entries.length === 0) { <p class="empty">{{ emptyText(group) }}</p> }
                  @for (entry of entries; track entry.id) {
                    <div class="entry" [class.over]="isOver(entry)">
                      <span class="nm">@if (isOver(entry)) { <app-icon name="warning" /> }{{ entry.name }}</span>
                      <span class="hrs">{{ dur(entry.plannedMinutes) }} of {{ dur(entry.limitMinutes) }} planned · {{ balance(entry) }}</span>
                      <span class="bar" aria-hidden="true"><i [style.width.%]="fill(entry)"></i></span>
                    </div>
                  }
                </div>
              }
            </section>
          }
        }
      }
    </div>`,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 0; flex: 1; font-size: 14px; line-height: 20px; }
    .top { position: sticky; top: 0; z-index: 3; display: flex; justify-content: space-between; gap: 8px; padding: 12px 16px 8px; background: #fff; border-bottom: 1px solid #e6ebf1; }
    h2 { margin: 0; font-size: 16px; line-height: 24px; }
    h2:focus { outline: none; }
    .sub { margin: 0; color: #526176; }
    .close { padding: 0; width: var(--ctl, 32px); justify-content: center; }
    app-name-search { padding: 0 16px; }
    .body { flex: 1; min-height: 0; overflow: auto; padding: 0 16px 16px; }
    .group h3 { position: sticky; top: 0; z-index: 1; margin: 0; background: #fff; font-size: 14px; line-height: 20px; }
    .head { display: flex; align-items: center; gap: 6px; width: 100%; min-height: var(--ctl, 32px); border: 0; border-bottom: 1px solid #d5dce5; padding: 0; background: #fff; color: #172334; font-weight: 600; text-align: left; }
    .list { display: grid; gap: 6px; padding: 6px 0; }
    .entry { display: grid; gap: 2px; padding: 8px 10px; border: 1px solid #d5dce5; border-radius: 6px; overflow-wrap: anywhere; }
    .nm { display: flex; align-items: center; gap: 4px; font-weight: 600; }
    .entry.over .nm, .entry.over .hrs { color: #8a2a00; }
    .hrs { font-size: 12px; line-height: 16px; color: #526176; }
    .bar { display: block; height: 4px; border-radius: 2px; background: #dbe3ec; }
    .bar i { display: block; height: 100%; border-radius: 2px; background: #164f7b; }
    .empty { margin: 4px 0; color: #526176; }
    .nomatch { display: grid; justify-items: start; gap: 4px; padding: 12px 0; }
    .nomatch p { margin: 0; }
  `,
})
export class TeamHours {
  protected readonly c = inject(CoverageController);
  protected readonly panel = inject(PanelState);
  private readonly state$ = inject(TeamHoursState);
  private readonly injector = inject(Injector);
  readonly closable = input(false);
  readonly closed = output<void>();
  private readonly search = viewChild(NameSearch);
  private readonly headingEl = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly order: TeamGroup[] = ['week', 'none'];
  protected readonly week = computed(() => isoWeek(this.c.week()));
  protected readonly searching = computed(() => queryOf(this.panel.query()) !== '');
  protected readonly groups = computed(() => {
    const workload = this.c.workload.data(), employees = this.c.employees.data();
    return workload && employees ? teamHours(workload, employees) : undefined;
  });
  protected readonly total = computed(() => formatDuration(this.c.workload.data()?.employees.reduce((sum, entry) => sum + entry.plannedMinutes, 0) ?? 0));
  protected readonly all = computed(() => (this.groups()?.thisWeek.length ?? 0) + (this.groups()?.noHours.length ?? 0));

  private refetchedOnce = false;
  protected readonly state = computed<'loading' | 'error' | 'changed' | 'ready'>(() => {
    const failed = (q: { isError(): boolean; data(): unknown }) => q.isError() && !q.data();
    if (failed(this.c.workload) || failed(this.c.employees)) return 'error';
    if (!this.c.workload.data() || !this.c.employees.data()) return 'loading';
    if (!this.groups()) return this.c.workload.isFetching() || this.c.employees.isFetching() || !this.refetchedOnce ? 'loading' : 'changed';
    return 'ready';
  });

  constructor() {
    // Different employee sets: one refetch, then the data-changed state (AC-85).
    effect(() => {
      const mismatch = !!this.c.workload.data() && !!this.c.employees.data() && !this.groups();
      const fetching = this.c.workload.isFetching() || this.c.employees.isFetching();
      untracked(() => {
        if (!mismatch) this.refetchedOnce = false;
        else if (!fetching && !this.refetchedOnce) { this.refetchedOnce = true; void this.refetch(); }
      });
    });
  }

  protected clearSearch(): void { this.search()?.clear(); }
  private refetch(): Promise<unknown> { return Promise.all([this.c.workload.refetch(), this.c.employees.refetch()]); }
  protected retry(): void { void this.refetch(); keepFocusAfter(() => this.headingEl()?.nativeElement, this.injector); }
  protected reference = () => { const e = this.c.workload.error() ?? this.c.employees.error(); return e instanceof ReadFailure ? e.supportReference : undefined; };

  private groupEntries(group: TeamGroup): TeamHoursEntry[] {
    const g = this.groups();
    return (group === 'week' ? g?.thisWeek : g?.noHours) ?? [];
  }
  protected shownEntries(group: TeamGroup): TeamHoursEntry[] { return filterByName(this.groupEntries(group), (entry) => entry.name, this.panel.query()); }
  protected readonly shown = computed(() => this.shownEntries('week').length + this.shownEntries('none').length);

  protected expanded(group: TeamGroup): boolean { return this.state$.expanded(group, this.searching(), this.shownEntries(group).length); }
  protected toggle(group: TeamGroup): void { this.state$.toggle(group, this.searching(), this.shownEntries(group).length); }

  protected heading$(group: TeamGroup, count: number): string {
    return group === 'week' ? `This week (${count}) · most loaded first` : `No hours this week (${count}) · A–Z`;
  }
  protected emptyText(group: TeamGroup): string {
    if (this.searching()) return 'No matches in this group';
    return group === 'week' ? 'Nobody has hours this week' : 'Everyone has hours this week';
  }
  protected isOver = isTeamOver;
  protected dur = formatDuration;
  protected balance = (entry: TeamHoursEntry) => balanceText(entry.limitMinutes - entry.plannedMinutes, 'now');
  protected fill = (entry: TeamHoursEntry) => Math.min(100, (entry.plannedMinutes / entry.limitMinutes) * 100);
}
