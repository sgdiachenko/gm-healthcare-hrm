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
        <p class="sub">{{ team.departmentName() }} · Week {{ team.week() }}</p>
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
    .top { position: sticky; top: 0; z-index: 3; display: flex; justify-content: space-between; gap: 8px; padding: 12px 16px 8px; background: #fff; border-bottom: 1px solid #e6ebf1; }
    h2 { margin: 0; font-size: 16px; line-height: 24px; }
    h2:focus { outline: none; }
    .sub { margin: 0; color: #526176; }
    .close { padding: 0; width: var(--ctl, 32px); justify-content: center; }
    app-name-search { padding: 8px 16px; }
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
