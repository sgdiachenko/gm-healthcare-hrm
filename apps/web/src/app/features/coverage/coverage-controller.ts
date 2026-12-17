import { Injectable, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { QueryClient, injectQuery, skipToken } from '@tanstack/angular-query';
import { AuthSession } from '../../shared/api/auth-session';
import { CoverageApi, EmployeeSummary, ShiftSummary, WorkloadResponse } from '../../shared/api/coverage-api';
import { ReadFailure } from '../../shared/api/read-failure';
import { DEMO_WEEK } from '../../shared/config/demo-week';
import { addDays, berlinWeekStart } from '../../shared/time/berlin';
import { coverageKeys, coverageQueries } from './coverage-queries';
import { QueryState, RegionView, queryRegion, regionView } from './region-view';
import { overLimitIds } from './workload-view';
import { UrlSelection, selectedDepartment, selectedShift, selectedWeek } from './selection';
import { NavigationLock } from '../../shared/layout/navigation-lock';
import { notificationLine } from './confirm/confirm-model';
import { Notifications } from './ui/notifications';

export type PageState = 'loading' | 'error' | 'not-available' | 'not-in-mock' | 'no-department' | 'ready';
/** Agreement of the candidate list with the listed shift version (SPEC-04-AC-77, -78). */
export type VersionState = 'ok' | 'refetching' | 'changed';

const kindOf = (error: unknown) => (error instanceof ReadFailure ? error.kind : undefined);

/**
 * Selection and server state of the coverage view. The URL is the selection; TanStack Query holds the data, keyed by
 * user and parameters, so a late answer for another selection is never shown (AC-49). Verdicts stay the server's.
 */
@Injectable()
export class CoverageController {
  private readonly api = inject(CoverageApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthSession);
  private readonly lock = inject(NavigationLock);
  private readonly notifications = inject(Notifications);
  private readonly demoWeek = inject(DEMO_WEEK);
  private readonly queryClient = inject(QueryClient);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly url = computed<UrlSelection>(() => {
    const params = this.params();
    return { department: params.get('department'), week: params.get('week'), shift: params.get('shift') };
  });
  private readonly userId = computed(() => (this.auth.status() === 'authenticated' ? this.auth.principal()?.userId : undefined));

  /** The configured demo week, else the current Berlin week: the default and the "current week" target (AC-40, -41). */
  currentWeek(): string {
    return this.demoWeek ?? berlinWeekStart(new Date());
  }

  readonly week = computed(() => selectedWeek(this.url(), this.currentWeek()));

  /** Set by the view: candidates are not read below the full version, team names only while team hours is shown. */
  readonly candidatesWanted = signal(true);
  readonly teamHoursShown = signal(false);
  /** True while a confirmation or removal window is open: it owns the reads and says what changed (SPEC-05-AC-73, SPEC-06-AC-74). */
  private readonly openWindows = signal<ReadonlySet<string>>(new Set());
  readonly confirmOpen = computed(() => this.openWindows().size > 0);

  /** Each window reports under its own name, so that a window that stays closed never hides another that is open. */
  windowOpen(owner: string, open: boolean): void {
    if (this.openWindows().has(owner) === open) return;
    this.openWindows.update((set) => { const next = new Set(set); if (open) next.add(owner); else next.delete(owner); return next; });
  }
  /** A shift this client has just written, whose candidates still carry the version before the write (ADR-0011). */
  private readonly written = signal<{ readonly shiftId: string; readonly from: string } | undefined>(undefined);

  readonly departments = injectQuery(() => {
    const userId = this.userId();
    return userId ? coverageQueries.departments(this.api, userId) : { queryKey: coverageKeys.departments(''), queryFn: skipToken };
  });

  private readonly department = computed(() => {
    const permitted = this.departments.data();
    return permitted ? selectedDepartment(this.url(), permitted) : undefined;
  });
  readonly departmentName = computed(() => { const s = this.department(); return s?.state === 'selected' ? s.department.name : undefined; });
  readonly departmentId = computed(() => {
    const selection = this.department();
    return selection?.state === 'selected' ? selection.department.id : undefined;
  });

  readonly shifts = injectQuery(() => {
    const userId = this.userId(), departmentId = this.departmentId(), week = this.week();
    return userId && departmentId
      ? coverageQueries.shifts(this.api, userId, departmentId, week)
      : { queryKey: coverageKeys.shifts('', '', week), queryFn: skipToken };
  });

  readonly workload = injectQuery(() => {
    const userId = this.userId(), departmentId = this.departmentId(), week = this.week();
    return userId && departmentId
      ? coverageQueries.workload(this.api, userId, departmentId, week)
      : { queryKey: coverageKeys.workload('', '', week), queryFn: skipToken };
  });

  /**
   * The last week of a department that was fully read (shifts and workload together). While the next department or week
   * loads, the views keep showing it, marked as refreshing, so that the page does not blank out (SPEC-04 revision 12).
   * It is shown only to the user it was read for, and never once either read has failed.
   */
  private readonly frame = signal<{
    readonly user: string; readonly departmentId: string | undefined; readonly departmentName: string | undefined; readonly week: string;
    readonly shifts: ShiftSummary[]; readonly workload: WorkloadResponse;
  } | undefined>(undefined);
  readonly refreshing = computed(() => {
    const frame = this.frame();
    if (!frame || frame.user !== this.userId()) return false;
    const [shifts, workload] = [this.shifts, this.workload];
    return (shifts.isPlaceholderData() || workload.isPlaceholderData()) && !shifts.isError() && !workload.isError();
  });
  /**
   * Whether the kept week is shown as loading (dimmed, with the spinner layer). A read that answers within a quarter of
   * a second shows nothing, and a layer that has appeared stays for at least 0.4 s, so quick answers do not flash.
   */
  readonly refreshingVisible = signal(false);
  /** The reads of the selected week itself. Placeholder data (the previous week) is never read outside the frame. */
  private readonly ownShifts = computed(() => (this.shifts.isPlaceholderData() ? undefined : this.shifts.data()));
  private readonly ownWorkload = computed(() => (this.workload.isPlaceholderData() ? undefined : this.workload.data()));
  readonly shownShifts = computed(() => (this.refreshing() ? this.frame()?.shifts : this.ownShifts()));
  readonly shownWorkload = computed(() => (this.refreshing() ? this.frame()?.workload : this.ownWorkload()));
  readonly shownWeek = computed(() => (this.refreshing() ? this.frame()?.week ?? this.week() : this.week()));
  readonly shownDepartmentName = computed(() => (this.refreshing() ? this.frame()?.departmentName : this.departmentName()));
  /** The calendar and phone region: the frame while refreshing, else the shifts read with its own states. */
  readonly plan = computed<RegionView<ShiftSummary[]>>(() => {
    const frame = this.frame();
    if (this.refreshing() && frame) return regionView('ready', { data: frame.shifts });
    const own: QueryState<ShiftSummary[]> = {
      data: () => this.ownShifts(), isPending: () => this.shifts.isPending(), isError: () => this.shifts.isError(),
      isRefetchError: () => this.shifts.isRefetchError(), error: () => this.shifts.error(),
    };
    return queryRegion(own);
  });

  /** Over-limit employees of the shown week, or `undefined` while that is not known (SPEC-04-AC-292, -293). */
  readonly over = computed(() => overLimitIds(this.shownWorkload(), this.shownShifts()));

  /** A URL-named shift is resolved only against the shifts of the selected week itself (AC-119, -120). */
  readonly shiftSelection = computed(() => selectedShift(this.url(), this.ownShifts()));
  readonly shift = computed(() => {
    const selection = this.shiftSelection();
    return selection.state === 'selected' ? selection.shift : undefined;
  });
  readonly shiftId = computed(() => this.shift()?.id);

  readonly candidates = injectQuery(() => {
    const userId = this.userId(), departmentId = this.departmentId(), shiftId = this.shiftId(), week = this.week();
    return userId && departmentId && shiftId && this.candidatesWanted()
      ? coverageQueries.candidates(this.api, userId, departmentId, shiftId, week)
      : { queryKey: coverageKeys.candidates('', '', '', week), queryFn: skipToken };
  });

  readonly employees = injectQuery(() => {
    const userId = this.userId(), departmentId = this.departmentId();
    return userId && departmentId && this.teamHoursShown()
      ? coverageQueries.employees(this.api, userId, departmentId)
      : { queryKey: coverageKeys.employees('', ''), queryFn: skipToken };
  });

  /** The directory last read for a settled department, shown with the frame's workload while that is refreshing. */
  private readonly employeesSeen = signal<{ readonly user: string; readonly departmentId: string | undefined; readonly data: EmployeeSummary[] } | undefined>(undefined);
  readonly shownEmployees = computed(() => {
    if (!this.refreshing()) return this.employees.data();
    const seen = this.employeesSeen();
    return seen && seen.user === this.userId() && seen.departmentId === this.frame()?.departmentId ? seen.data : undefined;
  });

  readonly page = computed<PageState>(() => {
    const department = this.department();
    if (!department) {
      if (!this.departments.isError()) return 'loading';
      return kindOf(this.departments.error()) === 'not-in-mock' ? 'not-in-mock' : 'error';
    }
    if (department.state === 'none-permitted') return 'no-department';
    if (department.state === 'not-permitted') return 'not-available';
    const failures = [this.shifts.error(), this.workload.error(), this.candidates.error(), this.employees.error()].map(kindOf);
    if (failures.includes('not-found') || this.refusedDirectories().has(this.departmentKey())) return 'not-available';
    return 'ready';
  });

  /**
   * Departments whose directory answered 404, per user. Kept here and not read from the query, which stops being asked
   * when the layout changes: the refusal must not undo itself with it (AC-44).
   */
  private readonly refusedDirectories = signal<ReadonlySet<string>>(new Set());
  private readonly departmentKey = computed(() => `${this.userId() ?? ''} ${this.departmentId() ?? ''}`);

  /** The loaded workload lacks someone assigned to a week shift: refetched once, then said to be not loaded (AC-293). */
  private readonly workloadIncomplete = computed(() => !this.refreshing() && !!this.shownWorkload() && !!this.shownShifts() && !this.over());
  private readonly workloadRetried = linkedSignal<string, boolean>({ source: () => `${this.departmentId() ?? ''} ${this.week()}`, computation: () => false });
  readonly workloadMissing = computed(() => this.workloadIncomplete() && this.workloadRetried() && !this.workload.isFetching());

  /** One automatic workload refetch per selection, shared by this check and the team hours one (AC-85, AC-293). */
  refetchWorkloadOnce(): void {
    if (untracked(this.workloadRetried)) return;
    this.workloadRetried.set(true);
    void this.workload.refetch({ cancelRefetch: false });
  }

  private readonly selectionKey = computed(() => `${this.departmentId() ?? ''} ${this.week()} ${this.url().shift ?? ''}`);

  /** The chosen candidate; any change of department, week or shift forgets it (AC-48). */
  private readonly chosenCandidate = linkedSignal<string, string | null>({ source: this.selectionKey, computation: () => null });

  /** The chosen entry of the Assigned list (SPEC-06-AC-118); any change of department, week or shift forgets it. */
  private readonly chosenAssigned = linkedSignal<string, string | null>({ source: this.selectionKey, computation: () => null });

  private readonly versionPhase = linkedSignal<string, VersionState>({ source: this.selectionKey, computation: () => 'ok' });
  /** The candidates are those from before this client's own write; nobody can be chosen from them. */
  readonly awaitingCandidates = computed(() => {
    const written = this.written(), shift = this.shift(), candidates = this.candidates.data();
    return !!written && shift?.id === written.shiftId && candidates?.shiftId === written.shiftId
      && candidates.shiftVersion === written.from && shift.version === String(BigInt(written.from) + 1n);
  });
  private readonly versionsDiffer = computed(() => {
    const shift = this.shift(), candidates = this.candidates.data();
    if (!shift || !candidates || candidates.shiftId !== shift.id) return false;
    if (candidates.shiftVersion !== shift.version) return !this.awaitingCandidates();
    // An assigned employee missing from the candidates is the same kind of inconsistency (AC-259).
    const known = new Set(candidates.candidates.map((candidate) => candidate.employee.id));
    return shift.assignedEmployees.some((employee) => !known.has(employee.id));
  });
  readonly versionState = computed<VersionState>(() => (this.versionsDiffer() ? this.versionPhase() === 'changed' ? 'changed' : 'refetching' : 'ok'));

  readonly candidateId = computed(() => (this.versionState() === 'ok' ? this.chosenCandidate() : null));
  readonly assignedId = computed(() => (this.versionState() === 'ok' ? this.chosenAssigned() : null));

  /** The shift the loaded week confirmed last, so that its disappearance can be named (AC-80, AC-119). */
  private confirmed: { readonly key: string; readonly shift: ShiftSummary } | null = null;
  /** The selection already dropped, so that a second read before the URL has changed says nothing again. */
  private dropped: string | null = null;

  /** The weeks the user has been shown (shifts and workload together). Others are not kept in the cache (AC-379). */
  private readonly seenWeeks = new Set<string>();
  private readonly weekSelection = computed(() => {
    const user = this.userId(), departmentId = this.departmentId();
    return user && departmentId ? { user, departmentId, week: this.week(), id: `${user} ${departmentId} ${this.week()}` } : undefined;
  });

  constructor() {
    // Leaving a week that was never shown: its reads are cancelled (the signal) and what already came is dropped.
    let left: ReturnType<typeof this.weekSelection> | undefined;
    effect(() => {
      const current = this.weekSelection();
      untracked(() => {
        const previous = left;
        left = current;
        if (!previous || previous.id === current?.id || this.seenWeeks.has(previous.id)) return;
        // After the observers have moved to the new key, so that no observer is left on a removed query.
        setTimeout(() => {
          if (this.weekSelection()?.id === previous.id) return;
          this.queryClient.removeQueries({ queryKey: coverageKeys.shifts(previous.user, previous.departmentId, previous.week), exact: true });
          this.queryClient.removeQueries({ queryKey: coverageKeys.workload(previous.user, previous.departmentId, previous.week), exact: true });
        }, 0);
      });
    });
    let visibleSince = 0;
    effect((onCleanup) => {
      const refreshing = this.refreshing();
      const visible = untracked(this.refreshingVisible);
      if (refreshing && !visible) {
        const timer = setTimeout(() => { visibleSince = Date.now(); this.refreshingVisible.set(true); }, 250);
        onCleanup(() => clearTimeout(timer));
      } else if (refreshing && visible) {
        visibleSince = Date.now();
      } else if (!refreshing && visible) {
        const timer = setTimeout(() => this.refreshingVisible.set(false), Math.max(0, 400 - (Date.now() - visibleSince)));
        onCleanup(() => clearTimeout(timer));
      }
    });
    effect(() => {
      if (kindOf(this.employees.error()) !== 'not-found') return;
      untracked(() => this.refusedDirectories.update((refused) => new Set(refused).add(this.departmentKey())));
    });
    effect(() => {
      const user = this.userId(), [shifts, workload] = [this.shifts, this.workload];
      const [shiftData, workloadData] = [shifts.data(), workload.data()];
      if (!user) { untracked(() => { this.frame.set(undefined); this.employeesSeen.set(undefined); }); return; }
      if (!shiftData || !workloadData || shifts.isPlaceholderData() || workload.isPlaceholderData()) return;
      untracked(() => {
        this.frame.set({ user, departmentId: this.departmentId(), departmentName: this.departmentName(), week: this.week(), shifts: shiftData, workload: workloadData });
        this.seenWeeks.add(`${user} ${this.departmentId()} ${this.week()}`);
      });
    });
    effect(() => {
      const employees = this.employees, data = employees.data(), user = this.userId();
      if (!data || !user || employees.isPlaceholderData() || this.refreshing()) return;
      untracked(() => this.employeesSeen.set({ user, departmentId: this.departmentId(), data }));
    });
    effect(() => {
      const incomplete = this.workloadIncomplete(), loaded = !!this.shownWorkload() && !!this.shownShifts();
      if (this.refreshing() || !loaded || this.workload.isFetching() || this.shifts.isFetching()) return;
      untracked(() => {
        if (incomplete) this.refetchWorkloadOnce();
        else this.workloadRetried.set(false);
      });
    });
    // Defaults are written into the URL in place of the current history entry (AC-123).
    effect(() => {
      const url = this.url(), week = this.week(), departmentId = this.departmentId();
      const department = url.department ?? departmentId ?? null;
      if (url.week === week && url.department === department) return;
      untracked(() => this.write({ department, week, shift: url.shift }));
    });
    effect(() => {
      const selection = this.shiftSelection(), key = this.selectionKey(), held = this.lock.held();
      if (selection.state === 'selected') this.confirmed = { key, shift: selection.shift };
      if (selection.state !== 'unknown') this.dropped = null;
      // While a write holds the page the URL cannot change; this runs again when it is released.
      else if (!held && this.dropped !== key) untracked(() => this.dropShift(key));
    });
    // A version mismatch refetches both reads once; a mismatch that stays is a data change (AC-77, -78).
    effect(() => {
      if (this.confirmOpen() || !this.versionsDiffer() || this.shifts.isFetching() || this.candidates.isFetching()) return;
      untracked(() => {
        if (this.versionPhase() === 'ok') void this.reconcile();
      });
    });
    effect(() => {
      if (!this.versionsDiffer() && !this.shifts.isFetching() && !this.candidates.isFetching()) {
        untracked(() => this.versionPhase.set('ok'));
      }
    });
  }

  /** A shift that left the week while the confirmation window was open. */
  private leftBehindWindow: Parameters<typeof notificationLine>[0] | undefined;

  /** A shift the selected week does not hold leaves the URL; the week stays, and a warning says why (AC-119). */
  private dropShift(key: string): void {
    this.dropped = key;
    const seen = this.confirmed?.key === key ? this.confirmed.shift : undefined;
    this.selectShift(null);
    // No notification over an open window; it is said when the window closes.
    if (this.confirmOpen()) {
      this.leftBehindWindow = seen;
      return;
    }
    this.warnNotAvailable(seen);
  }

  /** The window has closed: says that its shift left the week meanwhile, unless the window said so itself (AC-119). */
  confirmationClosed(said: boolean): void {
    const shift = this.leftBehindWindow;
    this.leftBehindWindow = undefined;
    if (shift && !said) this.warnNotAvailable(shift);
  }

  private warnNotAvailable(seen: Parameters<typeof notificationLine>[0] | undefined): void {
    this.notifications.add({
      tone: 'warning',
      ...(seen ? { title: 'This shift is no longer available', line: notificationLine(seen) }
        : { title: 'Shift not available', line: 'The shift in this link is not available.' }),
      resultVisible: signal(false),
    });
  }

  private async reconcile(): Promise<void> {
    const key = this.selectionKey();
    this.versionPhase.set('refetching');
    await Promise.all([this.shifts.refetch(), this.candidates.refetch()]);
    if (this.selectionKey() === key) this.versionPhase.set(this.versionsDiffer() ? 'changed' : 'ok');
  }

  /** The user's retry of the data-changed state. */
  async retryChanged(): Promise<void> {
    await this.reconcile();
  }

  selectDepartment(department: string): void {
    this.write({ department, week: this.week(), shift: null });
  }

  selectWeek(week: string): void {
    this.write({ department: this.url().department, week, shift: null });
  }

  previousWeek(): void { this.selectWeek(addDays(this.week(), -7)); }
  nextWeek(): void { this.selectWeek(addDays(this.week(), 7)); }

  selectShift(shift: string | null): void {
    if (shift === null) this.confirmed = null;
    this.write({ department: this.url().department, week: this.week(), shift });
  }

  /** A choice needs agreeing versions; clearing it is always possible. */
  selectCandidate(employeeId: string | null): void {
    if (employeeId === null || this.versionState() === 'ok') this.chosenCandidate.set(employeeId);
  }

  /** Choosing an assigned entry needs agreeing versions; clearing it is always possible. */
  selectAssigned(employeeId: string | null): void {
    if (employeeId === null || this.versionState() === 'ok') this.chosenAssigned.set(employeeId);
  }

  /** Called before a committed assignment is written into the shift of version `from`. */
  expectNewVersion(shiftId: string, from: string): void {
    this.written.set({ shiftId, from });
  }

  /** Leaves the not-available state: the permitted list is read again and no cached refusal is reused. */
  async openFirstDepartment(): Promise<void> {
    const first = (await this.departments.refetch()).data?.[0];
    if (!first) return;
    this.refusedDirectories.set(new Set());
    this.selectDepartment(first.id);
    const userId = this.userId();
    if (userId) await this.queryClient.resetQueries({ queryKey: ['coverage', userId], predicate: (query) => query.state.error !== null });
  }

  private write(selection: UrlSelection): void {
    void this.router.navigate([], { relativeTo: this.route, replaceUrl: true, queryParams: selection });
  }
}
