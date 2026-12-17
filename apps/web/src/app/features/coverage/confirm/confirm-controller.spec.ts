import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthSession, authSessionKey } from '../../../shared/api/auth-session';
import type { AssignmentAnswer, AssignmentCommand, ShiftSummary } from '../../../shared/api/coverage-api';
import { nightCandidates, NIGHT, icuShifts } from '../../../shared/api/examples.testing';
import { ReadFailure } from '../../../shared/api/read-failure';
import { QueryClient } from '@tanstack/angular-query';
import { FakeApi, ICU, MANAGER, USER, WEEK, fakeApi, mount, ready } from '../page-harness.testing';
import { Notifications } from '../ui/notifications';
import { ConfirmController } from './confirm-controller';

import { PendingConfirmation } from './pending-confirmation';
const ANNA = 'a1000000-0000-4000-8000-000000000001';
const URL_NIGHT = `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`;
const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';
const night = (shifts: readonly ShiftSummary[] | undefined) => shifts!.find((shift) => shift.id === NIGHT)!;
const receipt = (command: AssignmentCommand): AssignmentAnswer =>
  ({ status: 201, receipt: { assignmentId: command.assignmentId, shiftId: NIGHT, employeeId: command.employeeId, confirmedAt: '2026-11-29T10:00:00Z' } });
const never = <T>() => new Promise<T>(() => undefined);

async function setup(api: FakeApi = fakeApi()) {
  const m = await mount({ url: URL_NIGHT, api });
  await ready(m);
  await m.until(() => expect(m.controller.candidates.data()).toBeDefined());
  const confirm = m.harness.routeDebugElement!.injector.get(ConfirmController);
  const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
  const state = (kind: string) => m.until(() => expect(confirm.state().kind).toBe(kind));
  const review = async () => {
    m.controller.selectCandidate(ANNA);
    await m.until(() => expect(m.controller.candidateId()).toBe(ANNA));
    confirm.open();
    expect(confirm.state().kind).toBe('review');
  };
  const notifications = TestBed.inject(Notifications);
  // The harness has no sign-in route; where an ended session leads is the auth tests' subject.
  vi.spyOn(m.router, 'navigateByUrl').mockResolvedValue(true);
  return { ...m, confirm, announce, state, review, notifications };
}

/** The server's week after someone changed the night shift. */
function changeShift(api: FakeApi, change: Partial<ShiftSummary>, eligible = true) {
  const version = change.version ?? '4';
  api.shifts.mockImplementation(async () => icuShifts.map((shift) => (shift.id === NIGHT ? { ...shift, ...change, version } : shift)));
  api.candidates.mockImplementation(async () => ({
    ...nightCandidates, shiftId: NIGHT, shiftVersion: version,
    candidates: nightCandidates.candidates.map((c) => (c.employee.id === ANNA && !eligible ? { ...c, eligible: false, reasonCodes: ['REST_VIOLATION' as const] } : c)),
  }));
}

afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('review and commit (SPEC-05-AC-37, -41, -42, -44, -45, -47, -73, -152)', () => {
  it('opens without a request and keeps what was reviewed when a background refetch changes the shift', async () => {
    const t = await setup();
    await t.review();
    changeShift(t.api, { requiredHeadcount: 4, staffingGap: 2 });
    await Promise.all([t.controller.shifts.refetch(), t.controller.candidates.refetch()]);
    await t.until(() => expect(t.controller.shift()!.version).toBe('4'));
    const state = t.confirm.state();
    expect(state.kind === 'review' && [state.intent.shiftVersion, state.intent.shift.requiredHeadcount]).toEqual(['3', 3]);
    expect(t.announce).not.toHaveBeenCalledWith('The selected candidate was cleared.', 'polite');
    expect(t.api.confirmAssignment).not.toHaveBeenCalled();
    t.confirm.close();
    await t.until(() => expect(t.controller.candidateId()).toBeNull());
    expect(t.announce).toHaveBeenCalledWith('The selected candidate was cleared.', 'polite');
  });

  it('closing the review keeps the choice and sends nothing', async () => {
    const t = await setup();
    await t.review();
    t.confirm.close();
    expect(t.confirm.state().kind).toBe('closed');
    expect(t.controller.candidateId()).toBe(ANNA);
    expect(t.api.confirmAssignment).not.toHaveBeenCalled();
  });

  it('sends one command with a new v4 identity and the reviewed version, however often it is activated', async () => {
    const api = fakeApi();
    api.confirmAssignment.mockImplementation(() => never<AssignmentAnswer>());
    const t = await setup(api);
    await t.review();
    t.confirm.confirm();
    t.confirm.confirm();
    t.confirm.close();
    await t.state('sending');
    expect(api.confirmAssignment).toHaveBeenCalledTimes(1);
    expect(api.confirmAssignment).toHaveBeenCalledWith(NIGHT, { assignmentId: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/), employeeId: ANNA, expectedShiftVersion: '3' });
    expect([t.confirm.busy(), t.confirm.writing()]).toEqual([true, true]);
    // Nothing is shown as assigned before the answer.
    expect(night(t.controller.shownShifts()).assignedHeadcount).toBe(2);
  });

  it('after 201 closes, clears the choice, shows the assignment at once, notifies and refetches the three reads', async () => {
    const t = await setup();
    await t.review();
    const calls = [t.api.shifts.mock.calls.length, t.api.candidates.mock.calls.length, t.api.workload.mock.calls.length];
    // The refetch never answers, so what is on screen is the client's own write.
    t.api.shifts.mockImplementation(() => never());
    t.api.candidates.mockImplementation(() => never());
    t.api.workload.mockImplementation(() => never());
    t.confirm.confirm();
    await t.state('closed');
    await t.until(() => expect(night(t.controller.shownShifts()).assignedHeadcount).toBe(3));
    expect(night(t.controller.shownShifts())).toMatchObject({ staffingGap: 0, version: '4' });
    expect(t.controller.shownWorkload()!.employees.find((e) => e.employeeId === ANNA)!.plannedMinutes).toBe(1920);
    expect(t.controller.versionState()).toBe('ok');
    expect(t.controller.candidateId()).toBeNull();
    expect(t.confirm.committed()).toBe(1);
    expect(t.notifications.all().map((n) => [n.title, n.line, n.resultVisible()])).toEqual([['Anna Becker is assigned', 'Night shift, Mon 30 Nov, 22:00–06:00 CET', true]]);
    await t.until(() => expect([t.api.shifts.mock.calls.length, t.api.candidates.mock.calls.length, t.api.workload.mock.calls.length]).toEqual(calls.map((n) => n + 1)));
  });

  it('keeps the written values, marked out of date, when the refetch fails', async () => {
    const t = await setup();
    await t.review();
    t.api.shifts.mockImplementation(async () => { throw new ReadFailure('unavailable'); });
    t.confirm.confirm();
    await t.until(() => expect(t.controller.shifts.isRefetchError()).toBe(true));
    expect(night(t.controller.shownShifts()).assignedHeadcount).toBe(3);
  });

  it('writes nothing over another version and counts the notification only once a refetch shows the person (AC-134)', async () => {
    const api = fakeApi();
    let answer!: () => void;
    api.confirmAssignment.mockImplementation((_shift, command) => new Promise((resolve) => { answer = () => resolve(receipt(command)); }));
    const t = await setup(api);
    await t.review();
    t.confirm.confirm();
    changeShift(api, { version: '7' });
    await t.controller.shifts.refetch();
    let respond!: (shifts: ShiftSummary[]) => void;
    api.shifts.mockImplementation(() => new Promise((resolve) => { respond = resolve; }));
    answer();
    await t.state('closed');
    await t.until(() => expect(respond).toBeDefined());
    expect(night(t.controller.shownShifts()).assignedHeadcount).toBe(2);
    expect(t.notifications.all()[0]!.resultVisible()).toBe(false);
    respond(icuShifts.map((s) => (s.id === NIGHT ? { ...s, version: '8', assignedHeadcount: 3, staffingGap: 0, assignedEmployees: [{ id: ANNA, assignmentId: api.confirmAssignment.mock.calls[0]![1].assignmentId, displayName: 'Anna Becker' }, ...s.assignedEmployees] } : s)));
    await t.until(() => expect(t.notifications.all()[0]!.resultVisible()).toBe(true));
  });
});

describe('conflicts (SPEC-05-AC-50–56, -146, -148, -153)', () => {
  const conflict = (api: FakeApi, code = 'SHIFT_VERSION_CONFLICT') => api.confirmAssignment.mockImplementationOnce(async () => ({ status: 409, code }));

  it('reads the three again once, re-freezes, and the next confirmation has a new identity and the new version', async () => {
    const t = await setup();
    await t.review();
    conflict(t.api);
    changeShift(t.api, { requiredHeadcount: 4, staffingGap: 2 });
    const before = t.api.shifts.mock.calls.length;
    t.confirm.confirm();
    await t.state('changed');
    expect(t.api.shifts.mock.calls.length).toBe(before + 1);
    expect(t.api.confirmAssignment).toHaveBeenCalledTimes(1);
    await t.until(() => expect(t.controller.candidateId()).toBe(ANNA));
    t.confirm.confirm();
    await t.state('closed');
    const [first, second] = t.api.confirmAssignment.mock.calls.map((call) => call[1]);
    expect(second!.assignmentId).not.toBe(first!.assignmentId);
    expect(second!.expectedShiftVersion).toBe('4');
  });

  it.each([
    ['full', { assignedHeadcount: 3, staffingGap: 0 }, true],
    ['ineligible', {}, false],
  ])('shows the %s reason and clears the choice silently', async (kind, change, eligible) => {
    const t = await setup();
    await t.review();
    conflict(t.api);
    changeShift(t.api, change, eligible);
    t.confirm.confirm();
    await t.state(kind);
    expect(t.controller.candidateId()).toBeNull();
    t.confirm.close();
    expect(t.announce).not.toHaveBeenCalledWith('The selected candidate was cleared.', 'polite');
  });

  it('gives up an update after 10 s, offers a read-only retry, and Close clears the choice', async () => {
    const t = await setup();
    await t.review();
    conflict(t.api);
    t.api.shifts.mockImplementation((..._args: unknown[]) => {
      const signal = _args[2] as AbortSignal | undefined;
      return new Promise<ShiftSummary[]>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new ReadFailure('unavailable', TRACE, 503))));
    });
    vi.useFakeTimers();
    t.confirm.confirm();
    await vi.advanceTimersByTimeAsync(9_999);
    expect(t.confirm.state().kind).toBe('updating');
    await vi.advanceTimersByTimeAsync(2);
    expect(t.confirm.state()).toMatchObject({ kind: 'stale-figures', traceId: TRACE });
    t.confirm.tryAgain();
    await vi.advanceTimersByTimeAsync(10_001);
    expect(t.confirm.state().kind).toBe('stale-figures');
    expect(t.api.confirmAssignment).toHaveBeenCalledTimes(1);
    t.confirm.close();
    expect(t.controller.candidateId()).toBeNull();
  });

  it.each([
    ['a 404', { status: 404 }, 'unavailable', null],
    ['a refused role', { status: 403, code: 'ACCESS_DENIED' }, 'no-access', ANNA],
    ['a reused identity', { status: 409, code: 'ASSIGNMENT_ID_REUSED', traceId: TRACE }, 'failure', ANNA],
  ])('answers %s without resending', async (_name, answer, kind, chosen) => {
    const t = await setup();
    await t.review();
    t.api.confirmAssignment.mockImplementation(async () => answer);
    t.confirm.confirm();
    await t.state(kind);
    await t.until(() => expect(t.controller.candidateId()).toBe(chosen));
    t.confirm.tryAgain();
    expect(t.api.confirmAssignment).toHaveBeenCalledTimes(1);
  });

  it('reads a new CSRF token after CSRF_INVALID and shows the generic failure', async () => {
    const t = await setup();
    await t.review();
    const refresh = vi.spyOn(TestBed.inject(AuthSession), 'refreshCsrf').mockResolvedValue();
    t.api.confirmAssignment.mockImplementation(async () => ({ status: 403, code: 'CSRF_INVALID', traceId: TRACE }));
    t.confirm.confirm();
    await t.state('failure');
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe('unknown outcome (SPEC-05-AC-59–65)', () => {
  async function unknown(answer: AssignmentAnswer = { status: 503, traceId: TRACE }) {
    const t = await setup();
    await t.review();
    t.api.confirmAssignment.mockImplementation(async () => answer);
    vi.useFakeTimers();
    return t;
  }

  it('treats a found assignment as committed', async () => {
    const t = await unknown();
    t.api.assignment.mockImplementation(async (_shift, assignmentId) => ({ ...receipt({ assignmentId, employeeId: ANNA, expectedShiftVersion: '3' }), status: 200 }));
    t.confirm.confirm();
    await vi.advanceTimersByTimeAsync(10);
    expect(t.confirm.state().kind).toBe('closed');
    expect(t.notifications.all().length).toBe(1);
  });

  it('after "not found" resends the stored command unchanged, only when asked', async () => {
    const t = await unknown();
    t.confirm.confirm();
    await vi.advanceTimersByTimeAsync(10);
    expect(t.confirm.state()).toMatchObject({ kind: 'not-found', traceId: TRACE });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.api.confirmAssignment).toHaveBeenCalledTimes(1);
    t.confirm.tryAgain();
    await vi.advanceTimersByTimeAsync(10);
    const [first, second] = t.api.confirmAssignment.mock.calls.map((call) => call[1]);
    expect(second).toEqual(first);
  });

  it('closing after "not found" refetches the week and drops the command', async () => {
    const t = await unknown({ status: 0 });
    t.confirm.confirm();
    await vi.advanceTimersByTimeAsync(10);
    const before = t.api.shifts.mock.calls.length;
    t.confirm.close();
    await vi.advanceTimersByTimeAsync(10);
    expect(t.api.shifts.mock.calls.length).toBe(before + 1);
    t.confirm.tryAgain();
    expect(t.api.confirmAssignment).toHaveBeenCalledTimes(1);
  });

  it('reads three times, after 0, 1 s and 3 s, then says the result could not be checked', async () => {
    const t = await unknown({ status: 0 });
    t.api.assignment.mockImplementation(async () => ({ status: 503 }));
    t.confirm.confirm();
    await vi.advanceTimersByTimeAsync(10);
    expect([t.confirm.state().kind, t.api.assignment.mock.calls.length]).toEqual(['checking', 1]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(t.api.assignment.mock.calls.length).toBe(2);
    await vi.advanceTimersByTimeAsync(2_900);
    expect(t.api.assignment.mock.calls.length).toBe(2);
    await vi.advanceTimersByTimeAsync(200);
    expect([t.confirm.state().kind, t.api.assignment.mock.calls.length]).toEqual(['unverified', 3]);
  });

  const session = (userId: string) => ({ userId, displayName: 'Someone (demo)', roles: MANAGER });
  const expired = () => TestBed.inject(AuthSession).handleProtectedError(new HttpErrorResponse({ status: 401, error: { code: 'AUTHENTICATION_REQUIRED' } }));
  function signIn(userId: string) {
    TestBed.inject(QueryClient).setQueryData(authSessionKey, session(userId));
    TestBed.inject(AuthSession).status.set('authenticated');
  }

  it.each([
    ['signed-out', false],
    ['session-ended', true],
  ] as const)('keeps a stored command through %s: %s', async (cause, kept) => {
    await setup();
    const pending = TestBed.inject(PendingConfirmation);
    pending.keep({ userId: USER, intent: undefined as never, command: undefined as never, traceId: undefined });
    (TestBed.inject(AuthSession) as unknown as { discard(c: string): void }).discard(cause);
    expect(pending.take(USER) !== undefined).toBe(kept);
  });

  it.each([
    ['the same user', USER, 2],
    ['another user', 'd5000000-0000-4000-8000-000000000009', 1],
  ])('after an ended session checks the kept command once for %s', async (_name, user, reads) => {
    const t = await setup();
    await t.review();
    t.api.confirmAssignment.mockImplementation(async () => ({ status: 0 }));
    t.api.assignment.mockImplementationOnce(() => never<AssignmentAnswer>());
    t.confirm.confirm();
    await t.state('checking');
    expired();
    expect(t.confirm.state().kind).toBe('closed');
    TestBed.tick();
    signIn(user);
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(t.api.assignment.mock.calls.length).toBe(reads);
  });
});

describe('another authentication state (SPEC-05-AC-49, -137)', () => {
  it('ignores the answer of a request sent before a sign-out and removes every notification', async () => {
    const api = fakeApi();
    let answer!: () => void;
    api.confirmAssignment.mockImplementation((_shift, command) => new Promise((resolve) => { answer = () => resolve(receipt(command)); }));
    const t = await setup(api);
    t.notifications.add({ title: 'x is assigned', line: 'line', resultVisible: (() => true) as never });
    await t.review();
    t.confirm.confirm();
    await t.until(() => expect(answer).toBeDefined());
    TestBed.inject(AuthSession).handleProtectedError(new HttpErrorResponse({ status: 401, error: { code: 'AUTHENTICATION_REQUIRED' } }));
    expect(t.notifications.all()).toEqual([]);
    answer();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(t.confirm.state().kind).toBe('closed');
    expect(t.notifications.all()).toEqual([]);
    expect(t.confirm.committed()).toBe(0);
  });
});

describe('a phone-width window (SPEC-05-AC-34, -40)', () => {
  it('offers no new confirmation when a command sent before narrowing ends in a conflict', async () => {
    const t = await setup();
    await t.review();
    let answer!: (value: AssignmentAnswer) => void;
    t.api.confirmAssignment.mockImplementation(() => new Promise<AssignmentAnswer>((resolve) => { answer = resolve; }));
    t.confirm.confirm();
    await t.state('sending');
    t.vp.set(390, 800);
    TestBed.tick();
    expect(t.confirm.state().kind, 'the command in flight stays').toBe('sending');
    changeShift(t.api, { requiredHeadcount: 4, staffingGap: 2 });
    answer({ status: 409, code: 'SHIFT_VERSION_CONFLICT' } as AssignmentAnswer);
    await t.state('closed');
    expect(t.api.confirmAssignment).toHaveBeenCalledTimes(1);
  });
});

describe('a session that ends while the command is on its way (SPEC-05-AC-57, -65)', () => {
  const session = { userId: USER, displayName: 'Someone (demo)', roles: MANAGER };
  const signIn = () => { TestBed.inject(QueryClient).setQueryData(authSessionKey, session); TestBed.inject(AuthSession).status.set('authenticated'); };
  const expire = () => TestBed.inject(AuthSession).handleProtectedError(new HttpErrorResponse({ status: 401, error: { code: 'AUTHENTICATION_REQUIRED' } }));

  it.each<[string, AssignmentAnswer | undefined, number]>([
    ['has no answer yet', undefined, 1],
    ['is itself refused with 401', { status: 401 } as AssignmentAnswer, 0],
  ])('checks after sign-in a command that %s: %#', async (_name, late, checks) => {
    const t = await setup();
    await t.review();
    let answer!: (value: AssignmentAnswer) => void;
    t.api.confirmAssignment.mockImplementation(() => new Promise<AssignmentAnswer>((resolve) => { answer = resolve; }));
    t.api.assignment.mockImplementation(() => never<AssignmentAnswer>());
    t.confirm.confirm();
    await t.state('sending');
    expire();
    TestBed.tick();
    if (late) answer(late);
    await new Promise((resolve) => setTimeout(resolve, 20));
    signIn();
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(t.api.assignment.mock.calls.length).toBe(checks);
  });
});
