import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, output, viewChild } from '@angular/core';
import { ConfirmController } from './confirm/confirm-controller';
import { ConfirmCard } from './confirm/confirm-card';
import { previewOf } from './confirm/confirm-model';
import { AssignedList } from './remove/assigned-list';
import { RemoveController } from './remove/remove-controller';
import { COPY as REMOVE_COPY } from './remove/remove-copy';
import { previewOf as removalPreview } from './remove/remove-model';
import { DetailsTab, ShiftDetailsController } from './shift-details-controller';
import { CandidateList } from './ui/candidate-list';
import { DataRegion, RegionContent } from './ui/data-region';
import { Icon } from '../../shared/ui/icon';
import { NameSearch } from './ui/name-search';
import { NoMatch } from './ui/no-match';
import { Notifications } from './ui/notifications';

/**
 * Shift details with the "Assigned" and "Candidates" tabs (SPEC-04-AC-63–65, AC-71–72, AC-248–268, AC-270–277, AC-309,
 * AC-310, AC-322). Eligibility, reasons, hours, limits and rest are shown exactly as received; nothing is derived (AC-69).
 */
@Component({
  selector: 'app-shift-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ShiftDetailsController],
  imports: [AssignedList, CandidateList, ConfirmCard, DataRegion, Icon, NameSearch, NoMatch, RegionContent],
  template: `
    @if (details.header(); as s) {
      <header class="top">
        <div class="titles">
          <p class="eyebrow">Selected shift</p>
          <h2 id="panel-title" data-panel-title tabindex="-1" #heading>{{ s.title }}</h2>
          <p class="when">{{ s.interval }}</p>
          <p class="dept">{{ details.departmentName() }} · {{ s.requirement }}</p>
          <p class="status" [class.gap]="s.gap"><app-icon [name]="s.gap ? 'warning' : 'check'" />{{ s.status }}</p>
        </div>
        <button class="close cv-btn" type="button" aria-label="Close shift details" (click)="closed.emit()"><app-icon name="close" [size]="18" /></button>
      </header>
      @if (details.readOnly()) { <p class="ro"><app-icon name="lock" /> Your role has read-only access.</p> }
      <div class="tabs" role="tablist" aria-label="Shift details">
        @for (tab of tabs; track tab) {
          <button type="button" role="tab" class="cv-btn tab" [id]="'tab-' + tab" aria-controls="tab-body" [attr.aria-selected]="details.tab() === tab" [tabindex]="details.tab() === tab ? 0 : -1" (click)="details.setTab(tab)" (keydown)="tabKey($event)">@if (tab === 'assigned') {<span>Assigned <span class="n"><i>(</i>{{ s.assignedHeadcount }}<i>)</i></span></span>} @else {<span>Candidates@if (details.groups()?.eligibleCount !== undefined) {&ngsp;<span class="n"><i>(</i>{{ details.groups()?.eligibleCount }}<i>)</i></span> }</span>}</button>
        }
      </div>
      <app-name-search [query]="details.query()" (queryChange)="details.setQuery($event)" [shown]="details.matchCount()" [total]="details.searchTotal()" [label]="details.tab() === 'assigned' ? 'Search assigned by name' : 'Search candidates by name'" />
      <div class="body" [style.padding-bottom]="room()" id="tab-body" role="tabpanel" tabindex="0" [attr.aria-labelledby]="'tab-' + details.tab()">
        @if (details.tab() === 'assigned') {
          @if (details.searching() && details.matchCount() === 0) { <app-no-match [query]="details.query()" (cleared)="clearSearch()" /> }
          @else {
            @if (!details.searching() && s.gap) {
              <div class="free"><span>{{ s.staffingGap }} free {{ s.staffingGap === 1 ? 'slot' : 'slots' }}</span><button class="cv-btn" type="button" (click)="selectTab('candidates')">View candidates <span aria-hidden="true">›</span></button></div>
            }
            @if (!details.searching() && s.assignedHeadcount === 0) { <p class="empty">Nobody is assigned yet</p> }
            <app-data-region [view]="details.candidatesRegion()" [copy]="details.assignedCopy()" [focusTo]="heading" (retry)="details.retry()" />
            <app-assigned-list [people]="details.assigned()" [choosable]="remove.choosable()" [chosen]="remove.chosen()" [opened]="removalCard" (picked)="remove.choose($event.id)" />
          }
        } @else {
          <app-data-region [view]="details.candidatesRegion()" [copy]="details.candidatesCopy()" [focusTo]="heading" (retry)="details.retry()">
            <ng-template [appRegionContent]="details.candidatesRegion()">
              @if (details.searching() && details.matchCount() === 0) { <app-no-match [query]="details.query()" (cleared)="clearSearch()" /> }
              @else if (details.groups(); as groups) {
                <app-candidate-list [groups]="groups" [searching]="details.searching()" [selectable]="details.selectable()" [readOnly]="details.readOnly()" [chosen]="details.chosen()" [opened]="card" (picked)="details.choose($event)" />
              }
            </ng-template>
          </app-data-region>
        }
      </div>
    }
    <ng-template #removalCard let-person><app-confirm-card [view]="removalFor(person.id)" [copy]="removeCopy" (cleared)="clearRemovalChoice()" (reviewed)="remove.open()" /></ng-template>
    <ng-template #card let-person><app-confirm-card [view]="offerFor(person.id)" (cleared)="clearChoice()" (reviewed)="confirm.open()" /></ng-template>`,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 0; flex: 1; font-size: 14px; line-height: 20px; }
    .top { position: sticky; top: 0; z-index: 3; display: flex; justify-content: space-between; gap: 8px; padding: 12px 16px 4px; background: #fff; }
    .titles { min-width: 0; }
    .eyebrow { margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #526176; }
    h2 { margin: 2px 0 0; font-size: 16px; line-height: 24px; font-weight: 600; overflow-wrap: anywhere; }
    h2:focus { outline: none; }
    .when, .dept { margin: 0; overflow-wrap: anywhere; }
    .when { color: #334256; }
    .dept { font-size: 12px; line-height: 16px; color: #526176; }
    .status { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; font-size: 16px; line-height: 24px; font-weight: 600; color: #166b52; }
    .status.gap { color: #7a4106; }
    .close { padding: 0; width: var(--ctl, 32px); justify-content: center; border-color: transparent; }
    .ro { display: flex; gap: 8px; align-items: center; margin: 4px 16px; padding: 10px 12px; border-radius: 8px; background: #eaeef3; color: #334256; }
    .tabs { display: grid; grid-template-columns: 1fr 1fr; padding: 4px 8px 0; border-bottom: 1px solid #e1e6ee; }
    .tab { border: 0; border-bottom: 3px solid transparent; border-radius: 0; background: transparent; color: #334256; font-weight: 500; }
    .tab[aria-selected='true'] { border-bottom-color: #175bb8; color: #124a96; font-weight: 600; }
    .tab[aria-selected='true'] .n { background: #e8f0fb; }
    .tab[data-ring] { outline: 2px solid #175bb8; outline-offset: -2px; border-radius: 6px 6px 0 0; }
    .n { padding: 0 7px; border-radius: 9px; background: #eaeef3; font-size: 12px; line-height: 16px; }
    .n i { font-size: 0; }
    app-name-search { padding: 10px 16px 8px; }
    .body { flex: 1; min-height: 0; overflow: auto; padding: 0 16px 16px; }
    .list { margin: 0; padding: 0; list-style: none; }
    .entry { padding: 12px 2px; border-bottom: 1px solid #edf0f4; overflow-wrap: anywhere; }
    .free { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 4px 0; padding: 1px 4px 1px 12px; border: 1px dashed #b8762a; border-radius: 6px; background: #fdf6ec; color: #7a4106; font-weight: 600; }
    .free .cv-btn { border-color: transparent; background: transparent; color: #1755ad; font-weight: 600; text-decoration: underline; }
    /* Under the free-slots row, centred (SPEC-06-AC-139, frame remove-1280-assigned-empty). */
    .empty { margin: 0; padding: 28px 12px; text-align: center; font-size: 14px; line-height: 20px; color: #526176; }
  `,
})
export class ShiftDetails {
  protected readonly details = inject(ShiftDetailsController);
  readonly closed = output<void>();
  protected readonly tabs = ['assigned', 'candidates'] as const;
  private readonly search = viewChild(NameSearch);
  protected readonly confirm = inject(ConfirmController);
  protected readonly remove = inject(RemoveController);
  protected readonly removeCopy = REMOVE_COPY.card;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly notifications = inject(Notifications);
  /** Room below the list, so that its last card's actions can be scrolled out from under the notifications (SPEC-05-AC-144). */
  protected readonly room = computed(() => {
    const covered = this.notifications.covered();
    // Capped: padding higher than the panel would push the panel itself taller.
    return covered ? `min(${covered + 16}px, 40vh)` : null;
  });

  /** What the card of this candidate can offer to review: only the chosen one's (SPEC-05-AC-84). */
  protected offerFor(employeeId: string) {
    const offer = this.confirm.offer();
    return offer && offer.candidate.employee.id === employeeId ? { ...previewOf(offer), name: offer.candidate.employee.displayName } : undefined;
  }

  /** What the card of this assigned entry can offer to review: only the chosen one's (SPEC-06-AC-127). */
  protected removalFor(employeeId: string) {
    const offer = this.remove.offer();
    return offer && offer.entry.id === employeeId ? { ...removalPreview(offer), name: offer.entry.displayName } : undefined;
  }

  /** "Clear choice" of a removal: no announcement; focus goes to the entry that was chosen, without waiting (SPEC-06-AC-128). */
  protected clearRemovalChoice(): void {
    const id = this.remove.chosen();
    this.remove.clearChoice();
    afterNextRender(() => {
      const entry = this.host.querySelector<HTMLElement>(`input[name="assigned"][value="${id}"]`);
      (entry ?? this.host.querySelector<HTMLElement>('[role=tab][aria-selected=true]'))?.focus();
    }, { injector: this.injector });
  }

  /** The user's own change: no announcement; focus goes to the entry that was chosen (SPEC-05-AC-89, AC-90). */
  protected clearChoice(): void {
    const id = this.details.chosen();
    this.details.clearOwnChoice();
    afterNextRender(() => {
      const entry = this.host.querySelector<HTMLElement>(`input[name="candidate"][value="${id}"]`);
      (entry ?? this.host.querySelector<HTMLElement>('[role=tab][aria-selected=true]'))?.focus();
    }, { injector: this.injector });
  }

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
