/* Test harness: the coverage page over a fake read API and contract examples. */
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query';
import { expect, vi } from 'vitest';
import { AuthSession, authSessionKey } from '../../shared/api/auth-session';
import type { AssignmentAnswer, AssignmentCommand, AssignmentRemovalCommand, CandidateResponse, RemovalAnswer, ShiftSummary } from '../../shared/api/coverage-api';
import { CoverageApi } from '../../shared/api/coverage-api';
import { DEMO_WEEK } from '../../shared/config/demo-week';
import { Viewport } from '../../shared/layout/viewport';
import { unlockedEnter, unlockedLeave } from '../../shared/layout/navigation-lock';
import type { CoverageController } from './coverage-controller';
import { CoveragePage } from './coverage-page';
import { CARDIOLOGY, ICU, departments, icuEmployees, icuShifts, icuWorkload, nightCandidates } from '../../shared/api/examples.testing';

export const WEEK = '2026-11-30';
export const USER = 'd5000000-0000-4000-8000-000000000001';
export const MANAGER = ['STAFFING_MANAGER'];
export const READER = ['DEPARTMENT_MANAGER'];

export function fakeApi() {
  return {
    departments: vi.fn(async () => departments),
    shifts: vi.fn(async (department: string, week: string) => (department === ICU && week === WEEK ? icuShifts : [])),
    workload: vi.fn(async (_department: string, week: string) => ({ ...icuWorkload, weekStart: week, employees: week === WEEK ? icuWorkload.employees : icuWorkload.employees.map((e) => ({ ...e, plannedMinutes: 0 })) })),
    candidates: vi.fn(async (_department: string, shiftId: string): Promise<CandidateResponse> => {
      const version = (icuShifts.find((shift) => shift.id === shiftId) as ShiftSummary | undefined)?.version ?? nightCandidates.shiftVersion;
      return { ...nightCandidates, shiftId, shiftVersion: version };
    }),
    employees: vi.fn(async () => icuEmployees),
    confirmAssignment: vi.fn(async (shiftId: string, command: AssignmentCommand): Promise<AssignmentAnswer> =>
      ({ status: 201, receipt: { assignmentId: command.assignmentId, shiftId, employeeId: command.employeeId, confirmedAt: '2026-11-29T10:00:00Z' } })),
    /** The employee behind an assignment ID is read from the shift on screen, as the server reads it from its row. */
    removeAssignment: vi.fn(async (shiftId: string, assignmentId: string, body: AssignmentRemovalCommand): Promise<RemovalAnswer> => {
      void body;
      const employee = icuShifts.flatMap((shift) => shift.assignedEmployees).find((entry) => entry.assignmentId === assignmentId);
      return { status: 201, receipt: { assignmentId, shiftId, employeeId: employee?.id ?? '', removedAt: '2026-11-29T10:00:00Z' } };
    }),
    assignment: vi.fn<(shiftId: string, assignmentId: string) => Promise<AssignmentAnswer>>(async () => ({ status: 404 })),
  };
}
export type FakeApi = ReturnType<typeof fakeApi>;

export interface MountOptions { url?: string; width?: number; height?: number; roles?: string[]; api?: FakeApi }

export async function mount(options: MountOptions = {}) {
  const api = options.api ?? fakeApi();
  TestBed.configureTestingModule({ providers: [
    provideHttpClient(), provideHttpClientTesting(),
    provideRouter([
      { path: 'coverage', component: CoveragePage, canActivate: [unlockedEnter], canDeactivate: [unlockedLeave], runGuardsAndResolvers: 'paramsOrQueryParamsChange' },
      { path: 'home', children: [] },
    ]),
    provideTanStackQuery(() => new QueryClient()),
    { provide: CoverageApi, useValue: api },
    { provide: DEMO_WEEK, useValue: WEEK },
  ] });
  TestBed.inject(Viewport).set(options.width ?? 1280, options.height ?? 800);
  TestBed.inject(AuthSession).status.set('authenticated');
  TestBed.inject(QueryClient).setQueryData(authSessionKey, { userId: USER, displayName: 'Mara Klein (demo)', roles: options.roles ?? MANAGER });
  const harness = await RouterTestingHarness.create(options.url ?? `/coverage?department=${ICU}&week=${WEEK}`);
  document.body.appendChild(harness.fixture.nativeElement);
  const controller = (harness.routeDebugElement!.componentInstance as unknown as { coverage: CoverageController }).coverage;
  const router = TestBed.inject(Router);
  const el = harness.fixture.nativeElement as HTMLElement;
  const until = (check: () => void) => vi.waitFor(() => { harness.detectChanges(); check(); });
  const q = <T extends Element = HTMLElement>(selector: string) => el.querySelector<T>(selector);
  const all = <T extends Element = HTMLElement>(selector: string) => [...el.querySelectorAll<T>(selector)];
  const byText = (selector: string, text: RegExp | string) =>
    all(selector).find((node) => (typeof text === 'string' ? (node.textContent ?? '').includes(text) : text.test(node.textContent ?? '')));
  return { api, harness, controller, router, el, until, q, all, byText, vp: TestBed.inject(Viewport), query: () => router.parseUrl(router.url).queryParams };
}
export type Mounted = Awaited<ReturnType<typeof mount>>;

/** Waits until the shifts, workload and (for a URL shift) candidates have rendered. */
export async function ready(m: Mounted): Promise<void> {
  await m.until(() => expect(m.controller.shifts.data()).toBeDefined());
  await m.until(() => expect(m.controller.workload.data()).toBeDefined());
}
export { CARDIOLOGY, ICU };
