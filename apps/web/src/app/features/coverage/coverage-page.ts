import { ChangeDetectionStrategy, Component, ElementRef, Injector, ViewEncapsulation, computed, effect, inject, untracked } from '@angular/core';
import { Viewport } from '../../shared/layout/viewport';
import { CalendarRegion } from './calendar-region';
import { CoverageController } from './coverage-controller';
import { isoWeek, weekLabel, weekRange } from './format';
import { PanelState } from './panel-state';
import { PhoneOverview } from './phone-overview';
import { ShiftDetails } from './shift-details';
import { TeamHours } from './team-hours';
import { Drawer } from './ui/drawer';
import { Icon } from './ui/icon';
import { RegionState } from './ui/region-state';
import { WeekSummary } from './week-summary';
import { AuthSession } from '../../shared/api/auth-session';

/**
 * `/coverage`: context row (department, week, team hours), week summary, calendar and a right-hand panel that shows shift
 * details or team hours (persistent from 1280 px, modal drawer at 600–1279). Below 600 px the read-only phone overview
 * replaces all of it (SPEC-04-AC-86–89, AC-126, AC-127, AC-134, AC-136–140, AC-143, AC-145, AC-147, AC-148, AC-190–196).
 */
@Component({
  selector: 'app-coverage-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  providers: [CoverageController, PanelState],
  imports: [CalendarRegion, WeekSummary, ShiftDetails, TeamHours, PhoneOverview, Drawer, Icon, RegionState],
  styleUrl: './coverage-page.css',
  template: `
    <div class="cv" [class.wide]="vp.layout() === 'wide'" [class.phone]="vp.phone()">
      <div class="cv-main" [attr.inert]="drawerOpen() ? '' : null">
        <div class="cv-context">
          <label class="cv-dept"><span class="lab">Department</span>
            <select [disabled]="!departments().length" (change)="chooseDepartment($any($event.target).value)" aria-label="Department">
              @if (!c.departmentId()) { <option value="" selected disabled>{{ departments().length ? 'Choose a department' : 'No department' }}</option> }
              @for (department of departments(); track department.id) { <option [value]="department.id" [selected]="department.id === c.departmentId()">{{ department.name }}</option> }
            </select></label>
          @if (showWeek()) {
            <div class="cv-week" role="group" aria-label="Week">
              <button type="button" class="cv-btn" [attr.aria-label]="vp.phone() ? 'Today, current week' : null" (click)="currentWeek()">{{ vp.phone() ? 'Today' : 'Current week' }}</button>
              <button type="button" class="cv-btn icon" aria-label="Previous week" (click)="c.previousWeek()"><app-icon name="left" /></button>
              <span class="label" [class.range]="!vp.phone()">@if (vp.phone()) { {{ range() }} <span class="wk">Week {{ weekNumber() }}</span> } @else { {{ label() }} }</span>
              <button type="button" class="cv-btn icon" aria-label="Next week" (click)="c.nextWeek()"><app-icon name="right" /></button>
            </div>
            @if (vp.drawer() && c.page() === 'ready') {
              <button type="button" class="cv-btn teamhours" #teamButton (click)="openTeam(teamButton)"><app-icon name="users" /> Team hours</button>
            }
          }
        </div>
        @switch (c.page()) {
          @case ('loading') { <app-region-state kind="loading" title="Loading departments" /> }
          @case ('error') { <app-region-state kind="alert" title="Departments did not load" explanation="Shift coverage is not shown. Try again." (action)="c.departments.refetch()" /> }
          @case ('not-in-mock') { <app-region-state kind="alert" title="Not available in the mock" explanation="The mock build has no example for this selection." actionLabel="" /> }
          @case ('no-department') { <app-region-state kind="alert" title="No department available" explanation="No department is permitted for your account." actionLabel="" /> }
          @case ('not-available') {
            <app-region-state kind="alert" title="Not available" explanation="This department or shift is not available." [actionLabel]="departments().length ? 'Open the first available department' : ''" (action)="openFirst()" />
          }
          @case ('ready') {
            @if (vp.phone()) { <app-phone-overview /> }
            @else {
              @if (readOnly()) { <p class="cv-note">{{ c.departmentName() }} is view only.</p> }
              <app-week-summary />
              <app-calendar-region (picked)="pickShift($event)" />
            }
          }
        }
      </div>
      @if (vp.layout() === 'wide' && c.page() === 'ready') {
        <aside class="cv-panel" [attr.aria-label]="c.shift() ? 'Shift details' : 'Team hours'">
          @if (c.shift()) { <app-shift-details (closed)="closeDetails()" /> } @else { <app-team-hours /> }
        </aside>
      }
    </div>
    @if (drawerOpen()) {
      <app-drawer (closed)="closeDrawer()">
        @if (c.shift()) { <app-shift-details (closed)="closeDrawer()" /> } @else { <app-team-hours [closable]="true" (closed)="closeDrawer()" /> }
      </app-drawer>
    }`,
})
export class CoveragePage {
  protected readonly c = inject(CoverageController);
  /** Same controller, named for the tests of the controller itself. */
  protected readonly coverage = this.c;
  protected readonly vp = inject(Viewport);
  private readonly panel = inject(PanelState);
  private readonly auth = inject(AuthSession);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly departments = computed(() => this.c.departments.data() ?? []);
  protected readonly showWeek = computed(() => this.c.page() !== 'loading' && this.c.page() !== 'error' && this.c.page() !== 'no-department' && this.c.page() !== 'not-in-mock');
  protected readonly label = computed(() => weekLabel(this.c.week()));
  protected readonly range = computed(() => weekRange(this.c.week()));
  protected readonly weekNumber = computed(() => isoWeek(this.c.week()));
  protected readonly readOnly = computed(() => !this.auth.principal()?.roles.includes('STAFFING_MANAGER'));

  /** The drawer is open for a selected shift (also from the URL or a resize) or for team hours (AC-126, AC-136). */
  protected readonly drawerOpen = computed(() => this.vp.drawer() && this.c.page() === 'ready' && (!!this.c.shift() || this.panel.teamOpen()));
  private opener: HTMLElement | null = null;
  private lastShift: string | null = null;

  constructor() {
    effect(() => {
      this.c.candidatesWanted.set(!this.vp.phone());
      this.c.teamHoursShown.set(!this.vp.phone() && this.c.page() === 'ready' && !this.c.shift() && (this.vp.layout() === 'wide' || this.panel.teamOpen()));
    });
    // Switching between shift details and team hours clears the search query (AC-276).
    let kind: string | undefined;
    effect(() => {
      const next = this.c.shift() ? 'details' : 'team';
      untracked(() => { if (kind !== undefined && kind !== next) this.panel.query.set(''); kind = next; });
    });
    // Leaving the drawer range or selecting a shift ends the team hours drawer.
    effect(() => { if (!this.vp.drawer() || this.c.shift()) untracked(() => this.panel.teamOpen.set(false)); });
    effect(() => {
      const open = this.drawerOpen();
      document.body.style.overflow = open ? 'hidden' : '';
    });
    effect(() => { const id = this.c.shift()?.id; if (id) this.lastShift = id; });
  }

  protected chooseDepartment(id: string): void { if (id) this.c.selectDepartment(id); }
  protected currentWeek(): void { this.c.selectWeek(this.c.currentWeek()); }
  protected openFirst(): void { const first = this.departments()[0]; if (first) this.c.selectDepartment(first.id); }

  protected pickShift(id: string): void {
    this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.c.selectShift(id);
  }

  protected openTeam(button: HTMLElement): void {
    this.opener = button;
    this.panel.teamOpen.set(true);
  }

  /** Closing the persistent details clears the selection and focuses that shift's calendar element (AC-138, AC-195). */
  protected closeDetails(): void {
    const id = this.c.shift()?.id ?? this.lastShift;
    this.c.selectShift(null);
    this.focusShift(id);
  }

  /** Closing the drawer returns focus to what opened it, else to the shift's calendar element (AC-89, AC-127, AC-134). */
  protected closeDrawer(): void {
    const id = this.c.shift()?.id ?? this.lastShift;
    const opener = this.opener;
    this.c.selectShift(null);
    this.panel.teamOpen.set(false);
    this.panel.query.set('');
    this.opener = null;
    queueMicrotask(() => {
      if (opener?.isConnected) opener.focus();
      else this.focusShift(id);
    });
  }

  private focusShift(id: string | null): void {
    if (!id) return;
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-shift-id="${id}"]`)?.focus());
  }
}
