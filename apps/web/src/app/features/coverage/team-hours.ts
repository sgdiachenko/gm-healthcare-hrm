import { ChangeDetectionStrategy, Component, inject, input, output, viewChild } from '@angular/core';
import { TeamHoursController } from './team-hours-controller';
import { TEAM_COPY } from './team-hours-model';
import { DataRegion, RegionContent } from './ui/data-region';
import { Icon } from './ui/icon';
import { NameSearch } from './ui/name-search';
import { NoMatch } from './ui/no-match';

/**
 * Team hours for the week: every employee of the workload response named by the directory, in two accordion groups
 * (SPEC-04-AC-81–85, AC-217, AC-267, AC-269–277, AC-327–336, AC-348–354, AC-363, AC-364).
 */
@Component({
  selector: 'app-team-hours',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TeamHoursController],
  imports: [DataRegion, Icon, NameSearch, NoMatch, RegionContent],
  template: `
    <header class="top">
      <div class="titles">
        <h2 id="panel-title" data-panel-title tabindex="-1" #heading>Team hours</h2>
        <p class="sub wk">{{ team.departmentName() }} · Week {{ team.week() }}</p>
        @if (team.totals(); as totals) {
          <p class="sub">{{ totals.planned }} planned, not worked</p>
          <p class="sub">{{ totals.withHours }} with hours · {{ totals.without }} without</p>
        }
      </div>
      @if (closable()) { <button class="close cv-btn" type="button" aria-label="Close team hours" (click)="closed.emit()"><app-icon name="close" /></button> }
    </header>
    <app-name-search [query]="team.query()" (queryChange)="team.setQuery($event)" [shown]="team.shown()" [total]="team.totals()?.all ?? 0" label="Search team by name" />
    <div class="body">
      <app-data-region [view]="team.region()" [copy]="copy" [focusTo]="heading" (retry)="team.retry()">
        <ng-template [appRegionContent]="team.region()">
          @if (team.searching() && team.shown() === 0) {
            <app-no-match [query]="team.query()" (cleared)="clearSearch()" />
          } @else {
            @for (section of team.sections(); track section.group) {
              <section class="group">
                <h3><button type="button" class="head" [attr.aria-expanded]="section.open" [attr.aria-controls]="'tg-' + section.group" (click)="team.toggle(section)">
                  <app-icon [name]="section.open ? 'down' : 'right'" />{{ section.heading }}</button></h3>
                @if (section.open) {
                  <div [id]="'tg-' + section.group" class="list">
                    @if (section.rows.length === 0) { <p class="empty">{{ section.emptyText }}</p> }
                    @for (row of section.rows; track row.id) {
                      <div class="entry" [class.over]="row.over">
                        <span class="nm">@if (row.over) { <app-icon name="warning" /> }{{ row.name }}</span>
                        <span class="hrs">{{ row.hours }}</span>
                        <span class="bar" aria-hidden="true"><i [style.width.%]="row.fill"></i></span>
                      </div>
                    }
                  </div>
                }
              </section>
            }
          }
        </ng-template>
      </app-data-region>
    </div>`,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 0; flex: 1; font-size: 14px; line-height: 20px; }
    .top { position: sticky; top: 0; z-index: 3; display: flex; justify-content: space-between; gap: 8px; padding: 12px 16px 10px; background: #fff; border-bottom: 1px solid #e8edf3; }
    h2 { margin: 0; font-size: 12px; line-height: 16px; font-weight: 700; letter-spacing: .04em; font-variant-caps: all-small-caps; color: #526176; }
    h2:focus { outline: none; }
    .wk { margin: 2px 0 0; font-size: 16px; line-height: 24px; font-weight: 700; }
    .sub { margin: 0; font-size: 12px; line-height: 16px; color: #526176; }
    .close { padding: 0; width: var(--ctl, 32px); justify-content: center; border-color: transparent; }
    app-name-search { padding: 10px 16px 4px; }
    .body { flex: 1; min-height: 0; overflow: auto; padding: 0 16px 16px; }
    .group h3 { position: sticky; top: 0; z-index: 1; margin: 0; background: #fff; font-size: 12px; line-height: 16px; }
    .head { display: flex; align-items: center; gap: 8px; width: 100%; min-height: var(--ctl, 32px); border: 0; border-bottom: 1px solid #dde4ed; padding: 0; background: #fff; color: #172334; font-weight: 700; text-align: left; }
    .list { display: grid; }
    .entry { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 2px 12px; padding: 7px 0 6px; border-bottom: 1px solid #e8edf3; overflow-wrap: anywhere; }
    .nm { display: flex; align-items: center; gap: 4px; min-width: 0; font-weight: 700; }
    .entry.over .nm, .entry.over .hrs { color: #8a2a00; }
    .hrs { font-size: 12px; line-height: 16px; color: #526176; }
    .bar { display: block; flex-basis: 100%; height: 4px; border-radius: 2px; background: #e3e9f0; overflow: hidden; }
    .bar i { display: block; height: 100%; background: #7b93b8; }
    .entry.over .bar i { background: #8a2a00; }
    .empty { margin: 8px 0; color: #526176; }
  `,
})
export class TeamHours {
  protected readonly team = inject(TeamHoursController);
  protected readonly copy = TEAM_COPY;
  readonly closable = input(false);
  readonly closed = output<void>();
  private readonly search = viewChild(NameSearch);

  protected clearSearch(): void { this.search()?.clear(); }
}
