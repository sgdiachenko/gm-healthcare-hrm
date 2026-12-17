import { NavigationLock } from '../../shared/layout/navigation-lock';
import { Notifications } from './ui/notifications';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query';
import { AuthSession, authSessionKey } from '../../shared/api/auth-session';
import { CandidateResponse, CoverageApi, ShiftSummary } from '../../shared/api/coverage-api';
import { ReadFailure } from '../../shared/api/read-failure';
import { DEMO_WEEK } from '../../shared/config/demo-week';
import { CoveragePage } from './coverage-page';
import type { CoverageController } from './coverage-controller';
import { CARDIOLOGY, ICU, NIGHT, departments, icuEmployees, icuShifts, icuWorkload, nightCandidates } from '../../shared/api/examples.testing';

const WEEK = '2026-11-30';
const USER = 'd5000000-0000-4000-8000-000000000001';
const at = (shift: string, version: string): ShiftSummary[] => icuShifts.map((s) => (s.id === shift ? { ...s, version } : s));

function fakeApi() {
  return {
    departments: vi.fn(async () => departments),
    shifts: vi.fn(async (department: string, week: string) => (department === ICU && week === WEEK ? icuShifts : [])),
    workload: vi.fn(async (_department: string, week: string) => ({ ...icuWorkload, weekStart: week })),
    candidates: vi.fn(async (): Promise<CandidateResponse> => nightCandidates),
    employees: vi.fn(async () => icuEmployees),
  };
}

describe('coverage controller', () => {
  let api: ReturnType<typeof fakeApi>;
  beforeEach(() => { api = fakeApi(); });
  afterEach(() => vi.useRealTimers());

  async function open(url: string, options: { demoWeek?: string | null } = {}) {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      provideRouter([{ path: 'coverage', component: CoveragePage }, { path: 'home', children: [] }]),
      provideTanStackQuery(() => new QueryClient()),
      { provide: CoverageApi, useValue: api },
      { provide: DEMO_WEEK, useValue: options.demoWeek === undefined ? WEEK : options.demoWeek },
    ] });
    TestBed.inject(AuthSession).status.set('authenticated');
    TestBed.inject(QueryClient).setQueryData(authSessionKey, { userId: USER, displayName: 'Mara Klein (demo)', roles: ['STAFFING_MANAGER'] });
    const harness = await RouterTestingHarness.create(url);
    const controller = (harness.routeDebugElement!.componentInstance as unknown as { coverage: CoverageController }).coverage;
    const router = TestBed.inject(Router);
    const query = () => router.parseUrl(router.url).queryParams;
    const until = (check: () => void) => vi.waitFor(() => { harness.detectChanges(); check(); });
    return { harness, controller, router, query, until };
  }

  it('selects the first permitted department and the demo week and writes both in place (AC-39, -41, -123)', async () => {
    const navigate = vi.spyOn(Router.prototype, 'navigate');
    const { query, until } = await open('/coverage');
    await until(() => expect(query()).toEqual({ department: CARDIOLOGY, week: WEEK }));
    expect(api.shifts).toHaveBeenCalledWith(CARDIOLOGY, WEEK, expect.any(AbortSignal));
    expect(navigate.mock.calls.every(([, extras]) => extras?.replaceUrl)).toBe(true);
    navigate.mockRestore();
  });

  it('uses the current Berlin week without a demo week and never sends a bad URL week (AC-40, -43)', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-06T23:30:00Z') });
    const { query, until } = await open(`/coverage?department=${ICU}&week=2026-12-01`, { demoWeek: null });
    await until(() => expect(query()['week']).toBe('2026-12-07'));
    expect(api.shifts.mock.calls.map(([, week]) => week)).toEqual(['2026-12-07']);
    expect(api.workload.mock.calls.map(([, week]) => week)).toEqual(['2026-12-07']);
  });

  it('keys every query by user, operation and parameters without retries (AC-112, NFR-8)', async () => {
    api.workload.mockRejectedValue(new ReadFailure('unavailable'));
    const { controller, until } = await open(`/coverage?department=${ICU}&week=${WEEK}`);
    await until(() => expect(controller.workload.isError()).toBe(true));
    const keys = TestBed.inject(QueryClient).getQueryCache().getAll().map((q) => q.queryKey).filter((k) => k[0] === 'coverage' && k[1] !== '');
    expect(keys).toContainEqual(['coverage', USER, 'listDepartmentShifts', ICU, WEEK]);
    expect(keys.every((key) => key[1] === USER)).toBe(true);
    window.dispatchEvent(new Event('focus'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.workload).toHaveBeenCalledTimes(1);
    expect(controller.page()).toBe('ready');
  });

  it('clears the shift and candidate when department or week changes (AC-48, -122)', async () => {
    const { controller, query, until } = await open(`/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`);
    await until(() => expect(controller.candidates.data()).toBeDefined());
    controller.selectCandidate('a1000000-0000-4000-8000-000000000001');
    expect(controller.candidateId()).toBe('a1000000-0000-4000-8000-000000000001');
    controller.nextWeek();
    await until(() => expect(query()).toEqual({ department: ICU, week: '2026-12-07' }));
    expect(controller.candidateId()).toBeNull();
    controller.selectDepartment(CARDIOLOGY);
    await until(() => expect(query()).toEqual({ department: CARDIOLOGY, week: '2026-12-07' }));
  });

  it('replaces the history entry when the user changes department, week or shift (AC-122)', async () => {
    const { controller, query, until } = await open(`/coverage?department=${ICU}&week=${WEEK}`);
    await until(() => expect(api.shifts).toHaveBeenCalled());
    const navigate = vi.spyOn(Router.prototype, 'navigate');
    controller.selectShift(NIGHT);
    await until(() => expect(query()['shift']).toBe(NIGHT));
    controller.nextWeek();
    await until(() => expect(query()['week']).toBe('2026-12-07'));
    controller.selectDepartment(CARDIOLOGY);
    await until(() => expect(query()['department']).toBe(CARDIOLOGY));
    expect(navigate.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(navigate.mock.calls.every(([, extras]) => extras?.replaceUrl)).toBe(true);
    navigate.mockRestore();
  });

  it('asks for candidates of a URL shift only after the week contains it (AC-119–121)', async () => {
    let release!: (shifts: ShiftSummary[]) => void;
    api.shifts.mockImplementation(() => new Promise((resolve) => { release = resolve; }));
    const { controller, until } = await open(`/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`);
    await until(() => expect(api.shifts).toHaveBeenCalled());
    expect(controller.shiftSelection().state).toBe('unresolved');
    expect(controller.page()).toBe('ready');
    expect(api.candidates).not.toHaveBeenCalled();
    release(icuShifts);
    await until(() => expect(api.candidates).toHaveBeenCalledWith(ICU, NIGHT, WEEK, expect.any(AbortSignal)));
  });

  it('keeps an unresolved shift while the week failed (AC-121)', async () => {
    api.shifts.mockRejectedValue(new ReadFailure('unavailable'));
    const { controller, until } = await open(`/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`);
    await until(() => expect(controller.shifts.isError()).toBe(true));
    expect(controller.page()).toBe('ready');
    expect(controller.shiftSelection().state).toBe('unresolved');
  });

  it.each(['5e000000-0000-4000-8000-0000000000ee', 'nonsense'])('shows the week, drops the unknown shift %s from the URL and says so once (AC-119)', async (shift) => {
    const { controller, query, until } = await open(`/coverage?department=${ICU}&week=${WEEK}&shift=${shift}`);
    await until(() => expect(query()['shift']).toBeUndefined());
    expect(controller.page()).toBe('ready');
    expect(query()).toMatchObject({ department: ICU, week: WEEK });
    expect(TestBed.inject(Notifications).all().map((n) => [n.tone, n.title, n.line])).toEqual([['warning', 'Shift not available', 'The shift in this link is not available.']]);
    expect(api.candidates).not.toHaveBeenCalled();
  });

  it('names the shift that a refetched week no longer holds, and waits while a write holds the page (AC-80, AC-119)', async () => {
    const { controller, query, until } = await open(`/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`);
    await until(() => expect(controller.shiftSelection().state).toBe('selected'));
    const lock = TestBed.inject(NavigationLock);
    lock.hold('test', true);
    api.shifts.mockResolvedValue(icuShifts.filter((s) => s.id !== NIGHT));
    await controller.shifts.refetch();
    await until(() => expect(controller.shiftSelection().state).toBe('unknown'));
    expect(query()['shift']).toBe(NIGHT);
    expect(TestBed.inject(Notifications).all()).toEqual([]);
    lock.hold('test', false);
    await until(() => expect(query()['shift']).toBeUndefined());
    expect(TestBed.inject(Notifications).all().map((n) => [n.title, n.line])).toEqual([['This shift is no longer available', 'Night shift, Mon 30 Nov, 22:00–06:00 CET']]);
  });

  it('asks nothing about a department outside the list, and shows no-department for an empty one (AC-44, -46)', async () => {
    const outside = await open(`/coverage?department=2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e&week=${WEEK}`);
    await outside.until(() => expect(outside.controller.page()).toBe('not-available'));
    expect(api.shifts).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    api = fakeApi();
    api.departments.mockResolvedValue([]);
    const empty = await open('/coverage');
    await empty.until(() => expect(empty.controller.page()).toBe('no-department'));
    expect(api.shifts).not.toHaveBeenCalled();
    expect(api.workload).not.toHaveBeenCalled();
  });

  it('turns a 404 of a shifts read into not available (AC-44)', async () => {
    api.shifts.mockRejectedValue(new ReadFailure('not-found'));
    const { controller, until } = await open(`/coverage?department=${ICU}&week=${WEEK}`);
    await until(() => expect(controller.page()).toBe('not-available'));
  });

  it('never shows an answer that arrives for a week no longer selected (AC-49)', async () => {
    let release!: (shifts: ShiftSummary[]) => void;
    api.shifts.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    const { controller, until } = await open(`/coverage?department=${ICU}&week=${WEEK}`);
    await until(() => expect(api.shifts).toHaveBeenCalledTimes(1));
    controller.nextWeek();
    await until(() => expect(controller.shifts.data()).toEqual([]));
    release(icuShifts);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(controller.shifts.data()).toEqual([]);
  });

  it('refetches both once on a version mismatch and recovers when they agree (AC-77)', async () => {
    api.shifts.mockResolvedValueOnce(at(NIGHT, '9'));
    const { controller, until } = await open(`/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`);
    await until(() => expect(api.shifts).toHaveBeenCalledTimes(2));
    await until(() => expect(controller.versionState()).toBe('ok'));
    expect(api.candidates).toHaveBeenCalledTimes(2);
  });

  it('shows data-changed and disables selection while the versions stay different (AC-78)', async () => {
    api.shifts.mockResolvedValue(at(NIGHT, '9'));
    const { controller, until } = await open(`/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`);
    await until(() => expect(controller.versionState()).toBe('changed'));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(api.candidates).toHaveBeenCalledTimes(2);
    controller.selectCandidate('a1000000-0000-4000-8000-000000000001');
    expect(controller.candidateId()).toBeNull();
    api.shifts.mockResolvedValue(icuShifts);
    await controller.retryChanged();
    await until(() => expect(controller.versionState()).toBe('ok'));
  });

  it('clears a selected shift that a refetched week no longer contains (AC-80)', async () => {
    const { controller, query, until } = await open(`/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`);
    await until(() => expect(controller.shift()?.id).toBe(NIGHT));
    api.shifts.mockResolvedValue(icuShifts.filter((s) => s.id !== NIGHT));
    await controller.shifts.refetch();
    await until(() => expect(query()['shift']).toBeUndefined());
    expect(controller.page()).toBe('ready');
  });
});
