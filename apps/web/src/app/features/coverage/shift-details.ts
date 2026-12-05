import { ChangeDetectionStrategy, Component, inject, output, viewChild } from '@angular/core';
import { DetailsTab, ShiftDetailsController } from './shift-details-controller';
import { CandidateList } from './ui/candidate-list';
import { DataRegion, RegionContent } from './ui/data-region';
import { Icon } from './ui/icon';
import { NameSearch } from './ui/name-search';
import { NoMatch } from './ui/no-match';
import { PersonEntry } from './ui/person-entry';

/**
 * Shift details with the "Assigned" and "Candidates" tabs (SPEC-04-AC-63–65, AC-71–72, AC-248–268, AC-270–277, AC-309,
 * AC-310, AC-322). Eligibility, reasons, hours, limits and rest are shown exactly as received; nothing is derived (AC-69).
 */
@Component({
  selector: 'app-shift-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ShiftDetailsController],
  imports: [CandidateList, DataRegion, Icon, NameSearch, NoMatch, PersonEntry, RegionContent],
  template: `
    @if (details.header(); as s) {
      <header class="top">
        <div class="titles">
          <h2 id="panel-title" data-panel-title tabindex="-1" #heading>{{ s.title }}</h2>
          <p class="when">{{ s.interval }}</p>
          <p class="dept">{{ details.departmentName() }} · {{ s.requirement }}</p>
          <p class="status" [class.gap]="s.gap"><app-icon [name]="s.gap ? 'warning' : 'check'" />{{ s.status }}</p>
        </div>
        <button class="close cv-btn" type="button" aria-label="Close shift details" (click)="closed.emit()"><app-icon name="close" /></button>
      </header>
      @if (details.readOnly()) { <p class="ro"><app-icon name="lock" /> Your role has read-only access.</p> }
      <div class="tabs" role="tablist" aria-label="Shift details">
        @for (tab of tabs; track tab) {
          <button type="button" role="tab" class="cv-btn tab" [id]="'tab-' + tab" aria-controls="tab-body" [attr.aria-selected]="details.tab() === tab" [tabindex]="details.tab() === tab ? 0 : -1" (click)="details.setTab(tab)" (keydown)="tabKey($event)">@if (tab === 'assigned') {Assigned ({{ s.assignedHeadcount }})} @else {Candidates@if (details.groups()?.eligibleCount !== undefined) { ({{ details.groups()?.eligibleCount }}) }}</button>
        }
      </div>
      <app-name-search [query]="details.query()" (queryChange)="details.setQuery($event)" [shown]="details.matchCount()" [total]="details.searchTotal()" [label]="details.tab() === 'assigned' ? 'Search assigned by name' : 'Search candidates by name'" />
      <div class="body" id="tab-body" role="tabpanel" tabindex="0" [attr.aria-labelledby]="'tab-' + details.tab()">
        @if (details.tab() === 'assigned') {
          @if (details.searching() && details.matchCount() === 0) { <app-no-match [query]="details.query()" (cleared)="clearSearch()" /> }
          @else {
            @if (!details.searching() && s.gap) {
              <div class="free"><span>@if (s.assignedHeadcount === 0) { Nobody is assigned yet · }{{ s.staffingGap }} free {{ s.staffingGap === 1 ? 'slot' : 'slots' }}</span><button class="cv-btn" type="button" (click)="selectTab('candidates')">View candidates</button></div>
            } @else if (!details.searching() && s.assignedHeadcount === 0) { <p class="empty">Nobody is assigned yet</p> }
            <app-data-region [view]="details.candidatesRegion()" [copy]="details.assignedCopy()" [focusTo]="heading" (retry)="details.retry()" />
            <ul class="list">
              @for (person of details.assigned(); track person.id) {
                <li class="entry"><app-person-entry [person]="person" /></li>
              }
            </ul>
          }
        } @else {
          <app-data-region [view]="details.candidatesRegion()" [copy]="details.candidatesCopy()" [focusTo]="heading" (retry)="details.retry()">
            <ng-template [appRegionContent]="details.candidatesRegion()">
              @if (details.searching() && details.matchCount() === 0) { <app-no-match [query]="details.query()" (cleared)="clearSearch()" /> }
              @else if (details.groups(); as groups) {
                <app-candidate-list [groups]="groups" [searching]="details.searching()" [selectable]="details.selectable()" [readOnly]="details.readOnly()" [chosen]="details.chosen()" (picked)="details.choose($event)" />
              }
            </ng-template>
          </app-data-region>
        }
      </div>
    }`,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 0; flex: 1; font-size: 14px; line-height: 20px; }
    .top { position: sticky; top: 0; z-index: 3; display: flex; justify-content: space-between; gap: 8px; padding: 12px 16px 8px; background: #fff; border-bottom: 1px solid #e6ebf1; }
    .titles { min-width: 0; }
    h2 { margin: 0; font-size: 16px; line-height: 24px; overflow-wrap: anywhere; }
    h2:focus { outline: none; }
    .when, .dept { margin: 0; color: #526176; overflow-wrap: anywhere; }
    .status { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; font-weight: 600; }
    .status.gap { color: #7a4600; }
    .close { padding: 0; width: var(--ctl, 32px); justify-content: center; }
    .ro { display: flex; gap: 6px; align-items: center; margin: 0; padding: 6px 16px; background: #f4f7fa; color: #526176; font-size: 12px; line-height: 16px; }
    .tabs { display: flex; gap: 4px; padding: 8px 16px 0; }
    .tab[aria-selected='true'] { background: #164f7b; border-color: #164f7b; color: #fff; }
    app-name-search { padding: 8px 16px; }
    .body { flex: 1; min-height: 0; overflow: auto; padding: 0 16px 16px; }
    .list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .entry { padding: 8px 10px; border: 1px solid #d5dce5; border-radius: 6px; background: #fff; overflow-wrap: anywhere; }
    .free { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 12px 0 8px; padding: 8px 10px; border: 1px dashed #a35f00; border-radius: 6px; background: #fffaf0; font-weight: 600; }
    .empty { margin: 8px 0; color: #526176; }
  `,
})
export class ShiftDetails {
  protected readonly details = inject(ShiftDetailsController);
  readonly closed = output<void>();
  protected readonly tabs = ['assigned', 'candidates'] as const;
  private readonly search = viewChild(NameSearch);

  protected clearSearch(): void { this.search()?.clear(); }

  /** Selects a tab and moves focus to it. */
  protected selectTab(tab: DetailsTab): void {
    this.details.setTab(tab);
    queueMicrotask(() => document.getElementById(`tab-${tab}`)?.focus());
  }

  protected tabKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    this.selectTab(this.details.tab() === 'assigned' ? 'candidates' : 'assigned');
  }
}
