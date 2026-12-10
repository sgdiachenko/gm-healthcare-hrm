import { ChangeDetectionStrategy, Component, inject, input, output, viewChild } from '@angular/core';
import { TeamHoursController } from './team-hours-controller';
import { TEAM_COPY } from './team-hours-model';
import { DataRegion, RegionContent } from './ui/data-region';
import { Icon } from '../../shared/ui/icon';
import { NameTip } from './ui/name-tip';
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
  imports: [DataRegion, Icon, NameSearch, NameTip, NoMatch, RegionContent],
  template: `
    <header class="top">
      <div class="titles">
        <h2 id="panel-title" data-panel-title tabindex="-1" #heading><span class="eyebrow">Team hours</span>&ngsp;<span class="wk">Week {{ team.week() }}</span></h2>
        <p class="sub">{{ team.departmentName() }}@if (team.totals(); as totals) {&ngsp;· {{ totals.planned }} planned, not worked · {{ totals.withHours }} with hours, {{ totals.without }} without}</p>
      </div>
      @if (closable()) { <button class="close cv-btn" type="button" aria-label="Close team hours" (click)="closed.emit()"><app-icon name="close" [size]="18" /></button> }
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
                  <app-icon [name]="section.open ? 'down' : 'right'" /><span>{{ section.heading }}</span>&ngsp;<span class="order">{{ section.order }}<app-icon name="sort" [size]="14" /></span></button></h3>
                @if (section.open) {
                  <div [id]="'tg-' + section.group" class="list">
                    @if (section.rows.length === 0) { <p class="empty">{{ section.emptyText }}</p> }
                    @for (row of section.rows; track row.id) {
                      <div class="entry" [class.over]="row.over">
                        <span class="nm">@if (row.over) { <app-icon name="warning" /> }<span class="txt" [appNameTip]="row.name">{{ row.name }}</span></span>
                        <span class="hrs"><span>{{ row.planned }}<span class="sr"> planned</span></span>&ngsp;<span>{{ row.balance }}</span></span>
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
    .top { position: sticky; top: 0; z-index: 3; display: flex; justify-content: space-between; gap: 8px; padding: 12px 16px 10px; background: #fff; border-bottom: 1px solid #edf0f4; }
    h2 { display: grid; gap: 2px; margin: 0; font-weight: 600; }
    h2:focus { outline: none; }
    .eyebrow { font-size: 12px; line-height: 16px; letter-spacing: .04em; text-transform: uppercase; color: #526176; }
    .wk { font-size: 16px; line-height: 24px; }
    .sub { margin: 2px 0 0; font-size: 12px; line-height: 16px; color: #526176; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .close { padding: 0; width: var(--ctl, 32px); justify-content: center; border-color: transparent; }
    app-name-search { padding: 10px 16px 4px; }
    .body { flex: 1; min-height: 0; overflow: auto; padding: 0 16px 16px; }
    .group h3 { position: sticky; top: 0; z-index: 1; margin: 0; background: #fff; font-size: 12px; line-height: 16px; font-weight: 600; }
    .head { display: flex; align-items: center; gap: 8px; width: 100%; min-height: var(--ctl, 32px); border: 0; border-bottom: 1px solid #e1e6ee; padding: 0 2px; background: #fff; color: #526176; font-size: 12px; line-height: 16px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; text-align: left; }
    .order { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; font-weight: 400; letter-spacing: 0; text-transform: none; text-align: right; }
    .list { display: grid; }
    .entry { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 6px 12px; padding: 11px 0 10px; border-bottom: 1px solid #edf0f4; overflow-wrap: anywhere; }
    .nm { display: flex; align-items: baseline; flex: 1 1 0; gap: 4px; min-width: 0; font-weight: 700; }
    .nm .txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nm app-icon { align-self: center; }
    .entry.over .nm app-icon { color: #b42318; }
    .entry.over .hrs > span:last-child { color: #b42318; font-weight: 600; }
    .hrs { position: relative; display: flex; flex: none; gap: 8px; margin-left: auto; white-space: nowrap; font-size: 12px; line-height: 16px; color: #526176; font-variant-numeric: tabular-nums; }
    .bar { display: block; flex-basis: 100%; height: 4px; border-radius: 2px; background: #e1e6ee; overflow: hidden; }
    .bar i { display: block; height: 100%; background: #7c95b8; }
    .entry.over .bar i { background: #b42318; }
    .empty { margin: 8px 0; font-size: 12px; line-height: 16px; color: #526176; }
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
