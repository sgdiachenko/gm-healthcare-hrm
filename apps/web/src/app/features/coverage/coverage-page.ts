import { MatSelectModule } from '@angular/material/select';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, ViewEncapsulation, afterNextRender, computed, effect, inject, untracked } from '@angular/core';
import { Viewport } from '../../shared/layout/viewport';
import { CalendarRegion } from './calendar-region';
import { ConfirmController } from './confirm/confirm-controller';
import { ConfirmQueries } from './confirm/confirm-queries';
import { RemoveController } from './remove/remove-controller';
import { RemoveQueries } from './remove/remove-queries';
import { ConfirmWindow } from './confirm/confirm-window';
import { RemoveWindow } from './remove/remove-window';
import { CoverageController } from './coverage-controller';
import { isoWeek, weekRange } from './format';
import { PanelState } from './panel-state';
import { PHONE_CLOSING } from './phone-model';
import { PhoneOverview } from './phone-overview';
import { ShiftDetails } from './shift-details';
import { TeamHours } from './team-hours';
import { Drawer } from './ui/drawer';
import { Icon } from '../../shared/ui/icon';
import { NotificationRegion } from './ui/notification-region';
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
  providers: [CoverageController, PanelState, ConfirmController, ConfirmQueries, RemoveController, RemoveQueries],
  imports: [MatSelectModule, CalendarRegion, WeekSummary, ShiftDetails, TeamHours, PhoneOverview, Drawer, Icon, RegionState, ConfirmWindow, RemoveWindow, NotificationRegion],
  styleUrl: './coverage-page.css',
  template: `
    <div class="cv" [class.wide]="vp.layout() === 'wide'" [class.phone]="vp.phone()" [class.refreshing]="coverage.refreshingVisible()">
      <!-- Outside every inert region, so that it is announced (SPEC-04-AC-371). -->
      <p class="cv-status" role="status">{{ coverage.refreshingVisible() ? 'Loading the new week' : '' }}</p>
      <div class="cv-main" [attr.inert]="drawerOpen() ? '' : null">
        @if (signOutUnconfirmed()) { }
        @else if (sessionFailed()) { <app-region-state class="cv-state" kind="alert" title="Connection unavailable" explanation="Your session status could not be confirmed." (action)="retrySession()" /> }
        @else {
        <div class="cv-context">
          @if (onlyDepartment(); as only) {
            <div class="cv-dept one"><span class="lab">Department</span><span class="name">{{ only.name }}</span></div>
          } @else {
          <div class="cv-dept"><span class="lab" aria-hidden="true">Department</span>
            <mat-select aria-label="Department" panelClass="cv-dept-panel" disableOptionCentering [value]="departmentId() ?? null" [disabled]="!departments().length || confirm.writing()"
              [placeholder]="departments().length ? 'Choose a department' : 'No department'" (selectionChange)="chooseDepartment($event.value)">
              @for (department of departments(); track department.id) { <mat-option [value]="department.id">{{ department.name }}</mat-option> }
            </mat-select><app-icon class="chev" name="down" /></div>
          }
          @if (showWeek()) {
            <div class="cv-week" [class.compact]="compactWeek()" role="group" aria-label="Week">
              <button type="button" class="cv-btn" [disabled]="confirm.writing()" [attr.aria-label]="compactWeek() ? 'Today, current week' : null" (click)="currentWeek()">{{ compactWeek() ? 'Today' : 'Current week' }}</button>
              <button type="button" class="cv-btn icon" [disabled]="confirm.writing()" aria-label="Previous week" (click)="previousWeek()"><app-icon name="left" /></button>
              <span class="label" [class.range]="!vp.phone()">@if (vp.phone()) { {{ range() }} <span class="wk">Week {{ weekNumber() }}</span> } @else {&ngsp;<span>{{ fullRange() }}</span>&ngsp;<span class="no">· Week {{ weekNumber() }}</span>}</span>
              <button type="button" class="cv-btn icon" [disabled]="confirm.writing()" aria-label="Next week" (click)="nextWeek()"><app-icon name="right" /></button>
            </div>
          }
        </div>
        @switch (page()) {
          @case ('loading') { <app-region-state class="cv-state" kind="loading" title="Loading departments" /> }
          @case ('error') { <app-region-state class="cv-state" kind="alert" title="Departments did not load" explanation="Shift coverage is not shown. Try again." (action)="retryDepartments()" /> }
          @case ('not-in-mock') { <app-region-state class="cv-state" kind="alert" title="Not available in the mock" [neutral]="true" explanation="The mock build has no example for this selection." actionLabel="" /> }
          @case ('no-department') { <app-region-state class="cv-state" kind="alert" title="No department available" [neutral]="true" explanation="No department is permitted for your account." actionLabel="" /> }
          @case ('not-available') {
            <app-region-state class="cv-state" kind="alert" title="Not available" [neutral]="true" explanation="This department or shift is not available." [actionLabel]="departments().length ? 'Open the first available department' : ''" (action)="openFirst()" />
          }
          @case ('ready') {
            @if (vp.phone()) { <app-phone-overview [attr.inert]="coverage.refreshing() ? '' : null" [attr.aria-busy]="coverage.refreshing() ? 'true' : null" /> }
            @else {
              @if (readOnly()) { <p class="cv-note"><app-icon name="lock" /> {{ departmentName() }} is view only.</p> }
              <div class="cv-sum" [class.strip]="vp.drawer()" [attr.inert]="coverage.refreshing() ? '' : null" [attr.aria-busy]="coverage.refreshing() ? 'true' : null">
                <app-week-summary />
                @if (vp.drawer()) { <button type="button" class="cv-btn teamhours" #teamButton (click)="openTeam(teamButton)"><app-icon name="users" /> Team hours</button> }
              </div>
              <app-calendar-region (picked)="pickShift($event)" [attr.inert]="coverage.refreshing() ? '' : null" [attr.aria-busy]="coverage.refreshing() ? 'true' : null" />
            }
          }
        }
        }
        @if (vp.phone() && page() !== 'ready') { <p class="cv-closing">{{ phoneClosing }}</p> }
      </div>
      @if (vp.layout() === 'wide' && page() === 'ready') {
        <aside class="cv-panel" [attr.aria-label]="hasShift() ? 'Shift details' : 'Team hours'" [attr.inert]="coverage.refreshing() ? '' : null" [attr.aria-busy]="coverage.refreshing() ? 'true' : null">
          @if (hasShift()) { <app-shift-details (closed)="closeDetails()" /> } @else { <app-team-hours /> }
        </aside>
      }
    </div>
    @if (drawerOpen()) {
      <app-drawer (closed)="closeDrawer()">
        @if (hasShift()) { <app-shift-details (closed)="closeDrawer()" /> } @else { <app-team-hours [closable]="true" (closed)="closeDrawer()" /> }
        <!-- Inside the drawer, so that its focus trap reaches the notifications. -->
        <app-notification-region />
      </app-drawer>
    } @else { <app-notification-region /> }
    @if (confirm.state().kind !== 'closed') { <app-confirm-window /> }
    @if (remove.state().kind !== 'closed') { <app-remove-window /> }`,
})
export class CoveragePage {
  /** Not private: the tests of the page reach the controller through it. */
  protected readonly coverage = inject(CoverageController);
  protected readonly vp = inject(Viewport);
  /** Created with the page: it checks a command kept across a sign-in (SPEC-05-AC-65). */
  protected readonly confirm = inject(ConfirmController);
  /** Created with the page: it checks a removal kept across a sign-in (SPEC-06-AC-90). */
  protected readonly remove = inject(RemoveController);
  private readonly panel = inject(PanelState);
  private readonly auth = inject(AuthSession);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly page = this.coverage.page;
  protected readonly phoneClosing = PHONE_CLOSING;
  protected readonly departmentId = this.coverage.departmentId;
  protected readonly departmentName = this.coverage.shownDepartmentName;
  protected readonly hasShift = computed(() => !!this.coverage.shift());
  protected readonly departments = computed(() => this.coverage.departments.data() ?? []);
  /** The one permitted department when it is also the selected one: there is nothing to choose (AC-368). */
  protected readonly onlyDepartment = computed(() => {
    const [first, ...others] = this.departments();
    return first && !others.length && first.id === this.departmentId() ? first : null;
  });
  protected readonly showWeek = computed(() => this.coverage.page() !== 'loading' && this.coverage.page() !== 'error' && this.coverage.page() !== 'no-department' && this.coverage.page() !== 'not-in-mock');
  /** Below 1024 the week controls are shortened so that they share the row with the department (SPEC-04 revision 12). */
  protected readonly compactWeek = computed(() => this.vp.layout() === 'phone' || this.vp.layout() === 'tablet');
  protected readonly fullRange = computed(() => weekRange(this.coverage.week(), true));
  protected readonly range = computed(() => weekRange(this.coverage.week()));
  protected readonly weekNumber = computed(() => isoWeek(this.coverage.week()));
  protected readonly readOnly = computed(() => !this.auth.principal()?.roles.includes('STAFFING_MANAGER'));

  /** The drawer is open for a selected shift (also from the URL or a resize) or for team hours (AC-126, AC-136). */
  protected readonly drawerOpen = computed(() => this.vp.drawer() && this.coverage.page() === 'ready' && (!!this.coverage.shift() || this.panel.teamOpen()));
  /** A failed session read names no principal: nothing is queried, so the page offers the retry itself (SPEC-02-AC-27). */
  protected readonly signOutUnconfirmed = computed(() => this.auth.status() === 'signout-unconfirmed');
  protected readonly sessionFailed = computed(() => this.auth.status() === 'error');
  private opener: HTMLElement | null = null;
  private lastShift: string | null = null;

  constructor() {
    effect(() => {
      this.coverage.candidatesWanted.set(!this.vp.phone());
      this.coverage.teamHoursShown.set(!this.vp.phone() && this.coverage.page() === 'ready' && !this.coverage.shift() && (this.vp.layout() === 'wide' || this.panel.teamOpen()));
    });
    // Switching between shift details and team hours clears the search query (AC-276).
    let kind: string | undefined;
    effect(() => {
      const next = this.coverage.shift() ? 'details' : 'team';
      untracked(() => { if (kind !== undefined && kind !== next) this.panel.query.set(''); kind = next; });
    });
    // Leaving the drawer range or selecting a shift ends the team hours drawer.
    effect(() => { if (!this.vp.drawer() || this.coverage.shift()) untracked(() => this.panel.teamOpen.set(false)); });
    effect(() => {
      const open = this.drawerOpen();
      document.body.style.overflow = open ? 'hidden' : '';
    });
    effect(() => { const id = this.coverage.shift()?.id; if (id) this.lastShift = id; });
    // A region that becomes inert drops the focus inside it; the week controls are where the user is changing the week.
    effect(() => {
      if (!this.coverage.refreshing()) return;
      untracked(() => {
        const active = document.activeElement;
        const regions = this.host.nativeElement.querySelectorAll('.cv-sum, app-calendar-region, .cv-panel, app-phone-overview');
        if (active && [...regions].some((region) => region.contains(active))) {
          afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.cv-week button')?.focus(), { injector: this.injector });
        }
      });
    });
    // Leaving the route with the drawer open (browser Back) must not keep the page locked.
    inject(DestroyRef).onDestroy(() => { document.body.style.overflow = ''; });
  }

  protected previousWeek(): void { this.coverage.previousWeek(); }
  protected nextWeek(): void { this.coverage.nextWeek(); }
  protected retrySession(): void { void this.auth.retryRestore(); }
  protected retryDepartments(): void { void this.coverage.departments.refetch(); }
  protected chooseDepartment(id: string): void { if (id) this.coverage.selectDepartment(id); }
  protected currentWeek(): void { this.coverage.selectWeek(this.coverage.currentWeek()); }
  protected openFirst(): void { void this.coverage.openFirstDepartment(); }

  protected pickShift(id: string): void {
    if (this.coverage.refreshing()) return;
    this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.coverage.selectShift(id);
  }

  protected openTeam(button: HTMLElement): void {
    this.opener = button;
    this.panel.teamOpen.set(true);
  }

  /** Closing the persistent details clears the selection and focuses that shift's calendar element (AC-138, AC-195). */
  protected closeDetails(): void {
    const id = this.coverage.shift()?.id ?? this.lastShift;
    this.coverage.selectShift(null);
    this.focusShift(id);
  }

  /** Closing the drawer returns focus to what opened it, else to the shift's calendar element (AC-89, AC-127, AC-134). */
  protected closeDrawer(): void {
    const id = this.coverage.shift()?.id ?? this.lastShift;
    const opener = this.opener;
    this.coverage.selectShift(null);
    this.panel.teamOpen.set(false);
    this.panel.query.set('');
    this.opener = null;
    // After the render that takes `inert` off the page: an inert element cannot take focus.
    afterNextRender(() => {
      if (opener?.isConnected) opener.focus();
      else this.focusShift(id);
    }, { injector: this.injector });
  }

  private focusShift(id: string | null): void {
    if (!id) return;
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-shift-id="${id}"]`)?.focus());
  }
}
