import { LiveAnnouncer } from '@angular/cdk/a11y';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, computed, effect, inject, output, untracked, viewChild } from '@angular/core';
import { AuthSession } from '../../shared/api/auth-session';
import type { Candidate } from '../../shared/api/coverage-api';
import { ReadFailure } from '../../shared/api/read-failure';
import { formatDuration } from '../../shared/time/berlin';
import { CoverageController } from './coverage-controller';
import { balanceText, codeLabel, shiftInterval, shiftTitle } from './format';
import { PanelState } from './panel-state';
import { reasonsOf } from './reason-copy';
import { filterByName, queryOf } from './search';
import { AssignedEntry, HoursEntry, assignedEntries, coveringQualifications, hoursOf } from './shift-view';
import { keepFocusAfter } from './ui/focus';
import { Icon } from './ui/icon';
import { NameSearch } from './ui/name-search';
import { RegionState } from './ui/region-state';

interface EntryView {
  readonly id: string; readonly name: string; readonly role: string; readonly qualifications: readonly string[];
  readonly hours: HoursEntry | undefined; readonly balance: number | undefined; readonly over: boolean;
}

/**
 * Shift details with the "Assigned" and "Candidates" tabs (SPEC-04-AC-63–65, AC-71–72, AC-248–268, AC-270–277, AC-309,
 * AC-310, AC-322). Eligibility, reasons, hours, limits and rest are shown exactly as received; nothing is derived (AC-69).
 */
@Component({
  selector: 'app-shift-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, NameSearch, RegionState, NgTemplateOutlet],
  template: `
    @if (shift(); as s) {
      <header class="top">
        <div class="titles">
          <h2 id="panel-title" data-panel-title tabindex="-1" #heading>{{ titleText() }}</h2>
          <p class="when">{{ interval() }}</p>
          <p class="dept">{{ c.departmentName() }} · {{ requirement() }}</p>
          <p class="status" [class.gap]="s.staffingGap > 0"><app-icon [name]="s.staffingGap > 0 ? 'warning' : 'check'" />{{ s.assignedHeadcount }} / {{ s.requiredHeadcount }} · {{ s.staffingGap > 0 ? s.staffingGap + ' free' : 'covered' }}</p>
        </div>
        <button class="close cv-btn" type="button" aria-label="Close shift details" (click)="closed.emit()"><app-icon name="close" /></button>
      </header>
      @if (readOnly()) { <p class="ro"><app-icon name="lock" /> Your role has read-only access.</p> }
      <div class="tabs" role="tablist" aria-label="Shift details">
        <button type="button" role="tab" class="cv-btn tab" id="tab-assigned" aria-controls="tab-body" [attr.aria-selected]="panel.tab() === 'assigned'" [tabindex]="panel.tab() === 'assigned' ? 0 : -1" (click)="panel.tab.set('assigned')" (keydown)="tabKey($event)">Assigned ({{ s.assignedHeadcount }})</button>
        <button type="button" role="tab" class="cv-btn tab" id="tab-candidates" aria-controls="tab-body" [attr.aria-selected]="panel.tab() === 'candidates'" [tabindex]="panel.tab() === 'candidates' ? 0 : -1" (click)="panel.tab.set('candidates')" (keydown)="tabKey($event)">Candidates@if (eligibleCount() !== undefined) { ({{ eligibleCount() }}) }</button>
      </div>
      <app-name-search [(query)]="panel.query" [shown]="matchCount()" [total]="searchTotal()" [label]="panel.tab() === 'assigned' ? 'Search assigned by name' : 'Search candidates by name'" />
      <div class="body" id="tab-body" role="tabpanel" [attr.aria-labelledby]="'tab-' + panel.tab()">
        @if (panel.tab() === 'assigned') {
          @if (searching() && matchCount() === 0) { <ng-container *ngTemplateOutlet="noMatch" /> }
          @else {
            @if (!searching() && s.staffingGap > 0) {
              <div class="free"><span>@if (s.assignedHeadcount === 0) { Nobody is assigned yet · }{{ s.staffingGap }} free {{ s.staffingGap === 1 ? 'slot' : 'slots' }}</span><button class="cv-btn" type="button" (click)="viewCandidates()">View candidates</button></div>
            } @else if (!searching() && s.assignedHeadcount === 0) { <p class="empty">Nobody is assigned yet</p> }
            @if (candState() === 'loading') { <app-region-state kind="loading" title="Loading roles and hours" /> }
            @if (candState() === 'error') { <app-region-state kind="alert" [title]="mockMiss() ? 'Roles and hours are not available in the mock' : 'Roles and hours did not load'" explanation="The assigned names are shown." [reference]="reference()" (action)="retry()" /> }
            @if (candState() === 'changed') { <ng-container *ngTemplateOutlet="changed" /> }
            <ul class="list">
              @for (entry of assigned(); track entry.id) {
                <li class="entry"><ng-container *ngTemplateOutlet="person; context: { $implicit: entry, when: 'now' }" /></li>
              }
            </ul>
          }
        } @else {
          @switch (candState()) {
            @case ('loading') { <app-region-state kind="loading" title="Loading candidates" /> }
            @case ('error') { <app-region-state kind="alert" [title]="mockMiss() ? 'Candidates are not available in the mock' : 'Candidates did not load'" [explanation]="mockMiss() ? 'The mock build has no example for this shift.' : 'Eligible and excluded staff are not shown. Try again.'" [reference]="reference()" (action)="retry()" /> }
            @case ('changed') { <ng-container *ngTemplateOutlet="changed" /> }
            @default {
              @if (c.candidates.isRefetchError()) { <app-region-state kind="stale" title="Candidates may be out of date." (action)="retry()" /> }
              @if (searching() && matchCount() === 0) { <ng-container *ngTemplateOutlet="noMatch" /> }
              @else {
                @if (!searching() && eligible().length === 0) { <p class="empty">No eligible candidates</p> }
                @if (searching() || eligible().length > 0) {
                  <section aria-labelledby="g-eligible"><h3 id="g-eligible">Eligible ({{ eligible().length }})</h3>
                    @if (searching() && eligible().length === 0) { <p class="empty">No matches among eligible staff</p> }
                    <div [attr.role]="selectable() ? 'radiogroup' : null" [attr.aria-labelledby]="selectable() ? 'g-eligible' : null" class="list">
                      @for (entry of eligible(); track entry.id) {
                        <div class="entry" [class.chosen]="c.candidateId() === entry.id">
                          @if (selectable()) {
                            <label class="pick"><input type="radio" name="candidate" [value]="entry.id" [checked]="c.candidateId() === entry.id" (change)="choose(entry)" />
                              <ng-container *ngTemplateOutlet="person; context: { $implicit: entry, when: 'after this shift' }" /></label>
                          } @else {
                            <div class="pick">@if (readOnly()) { <app-icon name="lock" /> }<ng-container *ngTemplateOutlet="person; context: { $implicit: entry, when: 'after this shift' }" /></div>
                          }
                        </div>
                      }
                    </div>
                  </section>
                }
                @if (searching() || excluded().length > 0) {
                  <section aria-labelledby="g-excluded"><h3 id="g-excluded">Excluded ({{ excluded().length }})</h3>
                    @if (searching() && excluded().length === 0) { <p class="empty">No matches among excluded staff</p> }
                    <div class="list">
                      @for (entry of excluded(); track entry.id) {
                        <div class="entry"><ng-container *ngTemplateOutlet="person; context: { $implicit: entry, when: 'after this shift' }" /></div>
                      }
                    </div>
                  </section>
                }
              }
            }
          }
        }
      </div>
    }
    <ng-template #person let-entry let-when="when">
      <span class="who">
        <span class="nm">@if (entry.over && when === 'now') { <app-icon name="warning" /> }{{ entry.name }}</span>
        <span class="meta">{{ role(entry.role) }}@for (q of entry.qualifications; track q) { · {{ code(q) }} }</span>
        @if (entry.reasons; as reasons) {
          <span class="badge">{{ reasons.badge }}</span>
          @for (text of reasons.texts; track text) { <span class="reason">{{ text }}</span> }
        }
        @if (entry.hours; as h) {
          <span class="hours" [class.over]="entry.balance !== undefined && entry.balance < 0">{{ hoursText(h, when) }}<br />{{ balance(entry.balance, when) }}</span>
          <span class="bar" aria-hidden="true"><i [style.width.%]="fill(h, when)"></i></span>
        }
      </span>
    </ng-template>
    <ng-template #noMatch>
      <div class="nomatch"><p>No one matches “{{ query() }}”</p><p class="why">Check the spelling or clear the search.</p><button class="cv-btn" type="button" (click)="clearSearch()">Clear search</button></div>
    </ng-template>
    <ng-template #changed>
      <app-region-state kind="alert" title="Shift candidates changed" explanation="The shift changed while you were looking. Reload to see its current candidates." actionLabel="Reload" (action)="reload()" />
    </ng-template>`,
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
    app-name-search { padding: 0 16px; }
    .body { flex: 1; min-height: 0; overflow: auto; padding: 0 16px 16px; }
    h3 { margin: 12px 0 4px; font-size: 14px; line-height: 20px; }
    .list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .entry { padding: 8px 10px; border: 1px solid #d5dce5; border-radius: 6px; background: #fff; overflow-wrap: anywhere; }
    .entry.chosen { border: 2px solid #164f7b; padding: 7px 9px; }
    .pick { display: flex; gap: 8px; align-items: flex-start; cursor: pointer; }
    .pick input { margin-top: 3px; }
    .who { display: grid; gap: 2px; min-width: 0; flex: 1; }
    .nm { display: flex; align-items: center; gap: 4px; font-weight: 600; }
    .meta, .why { color: #526176; }
    .badge { justify-self: start; padding: 0 8px; border-radius: 10px; background: #eceff3; font-size: 12px; line-height: 20px; font-weight: 600; }
    .reason { color: #6e1d17; }
    .hours { font-size: 12px; line-height: 16px; }
    .hours.over { color: #8a2a00; font-weight: 600; }
    .bar { display: block; height: 4px; border-radius: 2px; background: #dbe3ec; }
    .bar i { display: block; height: 100%; border-radius: 2px; background: #164f7b; }
    .free { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 12px 0 8px; padding: 8px 10px; border: 1px dashed #a35f00; border-radius: 6px; background: #fffaf0; font-weight: 600; }
    .empty { margin: 8px 0; color: #526176; }
    .nomatch { display: grid; justify-items: start; gap: 4px; padding: 12px 0; }
    .nomatch p { margin: 0; }
  `,
})
export class ShiftDetails {
  protected readonly c = inject(CoverageController);
  protected readonly panel = inject(PanelState);
  private readonly auth = inject(AuthSession);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly injector = inject(Injector);
  readonly closed = output<void>();
  private readonly search = viewChild(NameSearch);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly shift = this.c.shift;
  protected readonly titleText = computed(() => (this.shift() ? shiftTitle(this.shift()!) : ''));
  protected readonly interval = computed(() => (this.shift() ? shiftInterval(this.shift()!) : ''));
  protected readonly requirement = computed(() => { const s = this.shift(); return s ? `${codeLabel(s.requiredRole)} · ${codeLabel(s.requiredQualification)}` : ''; });
  protected readonly readOnly = computed(() => !this.auth.principal()?.roles.includes('STAFFING_MANAGER'));
  protected readonly selectable = computed(() => !this.readOnly() && (this.shift()?.staffingGap ?? 0) > 0 && this.c.versionState() === 'ok');
  protected readonly query = this.panel.query;
  protected readonly searching = computed(() => queryOf(this.panel.query()) !== '');

  protected readonly candState = computed<'loading' | 'error' | 'changed' | 'ok'>(() => {
    if (this.c.versionState() === 'changed') return 'changed';
    if (this.c.candidates.isPending() || this.c.versionState() === 'refetching') return 'loading';
    return this.c.candidates.isError() && !this.c.candidates.data() ? 'error' : 'ok';
  });
  private readonly data = computed(() => (this.candState() === 'ok' ? this.c.candidates.data() : undefined));
  protected readonly eligibleCount = computed(() => this.data()?.candidates.filter((candidate) => candidate.eligible).length);

  private view(candidate: Candidate): EntryView {
    const shift = this.shift()!;
    const hours = hoursOf(candidate);
    const balance = hours && hours.limitMinutes - hours.projectedMinutes;
    return { id: candidate.employee.id, name: candidate.employee.displayName, role: candidate.employee.role, qualifications: coveringQualifications(candidate.employee, shift), hours, balance, over: false,
      ...(candidate.eligible ? {} : { reasons: reasonsOf(candidate.reasonCodes, shift, this.data()?.minimumRestMinutes ?? 0) }) } as EntryView;
  }
  private readonly matched = computed(() => filterByName(this.data()?.candidates ?? [], (candidate) => candidate.employee.displayName, this.panel.query()).map((candidate) => this.view(candidate)));
  private readonly matchedIds = computed(() => new Set(this.matched().map((entry) => entry.id)));
  private readonly byId = computed(() => new Map((this.data()?.candidates ?? []).map((candidate) => [candidate.employee.id, candidate])));
  protected readonly eligible = computed(() => this.matched().filter((entry) => this.byId().get(entry.id)?.eligible));
  protected readonly excluded = computed(() => this.matched().filter((entry) => !this.byId().get(entry.id)?.eligible));

  /** Assigned entries with hours when the candidate data is usable, names only otherwise (AC-255–258). */
  protected readonly assigned = computed<readonly (EntryView & { reasons?: undefined })[]>(() => {
    const shift = this.shift();
    if (!shift) return [];
    const full = this.data() && assignedEntries(shift, this.data()!);
    const entries: readonly AssignedEntry[] = full ?? shift.assignedEmployees.map((employee) => ({ id: employee.id, name: employee.displayName, role: '', qualifications: [], hours: undefined, balanceNow: undefined }));
    const rows = entries.map((entry) => ({ id: entry.id, name: entry.name, role: entry.role, qualifications: entry.qualifications, hours: entry.hours, balance: entry.balanceNow, over: (entry.balanceNow ?? 0) < 0 }));
    return filterByName(rows, (row) => row.name, this.panel.query());
  });

  protected readonly matchCount = computed(() => (this.panel.tab() === 'assigned' ? this.assigned().length : this.matched().length));
  protected readonly searchTotal = computed(() => (this.panel.tab() === 'assigned' ? this.shift()?.assignedHeadcount ?? 0 : this.data()?.candidates.length ?? 0));

  constructor() {
    // A query that hides the selected candidate clears the selection; so does a refetch that makes it ineligible (AC-79, AC-277).
    effect(() => {
      const chosen = this.c.candidateId();
      if (!chosen) return;
      const visible = !this.searching() || this.matchedIds().has(chosen);
      const stillEligible = this.byId().get(chosen)?.eligible ?? true;
      if (!visible || !stillEligible) untracked(() => this.clearChoice('The selected candidate was cleared.'));
    });
    // One polite announcement when the candidates of a newly selected shift have loaded (AC-239).
    let announced: string | undefined;
    effect(() => {
      const shift = this.shift(), data = this.data();
      if (!shift || !data || data.shiftId !== shift.id || announced === shift.id) return;
      announced = shift.id;
      const gap = shift.staffingGap > 0 ? `${shift.staffingGap} free` : 'covered';
      void this.announcer.announce(`${this.c.departmentName()}, ${shiftTitle(shift)}, ${shiftInterval(shift)}, ${shift.assignedHeadcount} of ${shift.requiredHeadcount} assigned, ${gap}, ${data.candidates.filter((c) => c.eligible).length} eligible`, 'polite');
    });
  }

  protected role = codeLabel;
  protected code = codeLabel;
  protected readonly mockMiss = computed(() => { const e = this.c.candidates.error(); return e instanceof ReadFailure && e.kind === 'not-in-mock'; });
  protected reference = () => { const e = this.c.candidates.error(); return e instanceof ReadFailure ? e.supportReference : undefined; };

  protected hoursText(hours: HoursEntry, when: 'now' | 'after this shift'): string {
    return when === 'now'
      ? `${formatDuration(hours.currentMinutes)} of ${formatDuration(hours.limitMinutes)} planned this week`
      : `Now ${formatDuration(hours.currentMinutes)} · after this shift ${formatDuration(hours.projectedMinutes)} · limit ${formatDuration(hours.limitMinutes)}`;
  }
  protected balance(balance: number | undefined, when: 'now' | 'after this shift'): string {
    return balance === undefined ? '' : balanceText(balance, when);
  }
  protected fill(hours: HoursEntry, when: 'now' | 'after this shift'): number {
    return Math.min(100, ((when === 'now' ? hours.currentMinutes : hours.projectedMinutes) / hours.limitMinutes) * 100);
  }

  protected choose(entry: EntryView): void {
    this.c.selectCandidate(entry.id);
    void this.announcer.announce(`${entry.name} selected`, 'polite');
  }
  private clearChoice(message: string): void {
    this.c.selectCandidate(null);
    void this.announcer.announce(message, 'polite');
  }

  protected viewCandidates(): void {
    this.panel.tab.set('candidates');
    queueMicrotask(() => document.getElementById('tab-candidates')?.focus());
  }

  protected clearSearch(): void { this.search()?.clear(); }
  protected reload(): void { void this.c.retryChanged(); keepFocusAfter(() => this.heading()?.nativeElement, this.injector); }
  protected retry(): void { void this.c.candidates.refetch(); keepFocusAfter(() => this.heading()?.nativeElement, this.injector); }

  protected tabKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = this.panel.tab() === 'assigned' ? 'candidates' : 'assigned';
    this.panel.tab.set(next);
    queueMicrotask(() => document.getElementById(`tab-${next}`)?.focus());
  }
}
