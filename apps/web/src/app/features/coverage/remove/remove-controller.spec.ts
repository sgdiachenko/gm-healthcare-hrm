import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthSession, authSessionKey } from '../../../shared/api/auth-session';
import type { AssignmentAnswer, RemovalAnswer, ShiftSummary } from '../../../shared/api/coverage-api';
import { NIGHT, icuShifts, nightCandidates } from '../../../shared/api/examples.testing';
import { ReadFailure } from '../../../shared/api/read-failure';
import { QueryClient } from '@tanstack/angular-query';
import { FakeApi, ICU, MANAGER, READER, USER, WEEK, fakeApi, mount, ready } from '../page-harness.testing';
import { PanelState } from '../panel-state';
import { Notifications } from '../ui/notifications';
import { NOTIFICATION_WARNING_AUTOCLOSE_MS } from '../ui/notification-card';
import { PendingRemoval } from './pending-removal';
import { NavigationLock } from '../../../shared/layout/navigation-lock';
import { ConfirmController } from '../confirm/confirm-controller';
import { RemoveController } from './remove-controller';

const DAVID = 'a1000000-0000-4000-8000-000000000004';
const DAVID_ASSIGNMENT = 'e6000000-0000-4000-8000-000000000001';
const GRETA = 'a1000000-0000-4000-8000-000000000007';
const URL_NIGHT = `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`;
const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';
/** The night shift starts at 21:00 UTC on 30 November; the client clock is an hour before. */
const BEFORE_START = '2026-11-30T20:00:00Z';
const AFTER_START = '2026-11-30T21:00:00Z';
const night = (shifts: readonly ShiftSummary[] | undefined) => shifts!.find((shift) => shift.id === NIGHT)!;
const never = <T>() => new Promise<T>(() => undefined);
const removed = (assignmentId = DAVID_ASSIGNMENT, employeeId = DAVID) => ({ assignmentId, shiftId: NIGHT, employeeId, removedAt: '2026-11-30T20:00:00Z' });
const BODY = { expectedShiftVersion: '3', reasonCategory: 'UNAVAILABLE' };

interface Options { readonly now?: string; readonly roles?: string[]; readonly width?: number }

async function setup(api: FakeApi = fakeApi(), options: Options = {}) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.parse(options.now ?? BEFORE_START));
  const m = await mount({ url: URL_NIGHT, api, ...(options.roles ? { roles: options.roles } : {}), ...(options.width ? { width: options.width } : {}) });
  await ready(m);
  await m.until(() => expect(m.controller.candidates.data()).toBeDefined());
  const remove = m.harness.routeDebugElement!.injector.get(RemoveController);
  const panel = m.harness.routeDebugElement!.injector.get(PanelState);
  const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
  const state = (kind: string) => m.until(() => expect(remove.state().kind).toBe(kind));
  const choose = async (id = DAVID) => {
    remove.choose(id);
    await m.until(() => expect(remove.chosen()).toBe(id));
  };
  const review = async (reason: 'UNAVAILABLE' | 'MISTAKEN_ASSIGNMENT' | 'OTHER' | null = 'UNAVAILABLE') => {
    await choose();
    remove.open();
    expect(remove.state().kind).toBe('review');
    if (reason) remove.chooseReason(reason);
  };
  const notifications = TestBed.inject(Notifications);
  // The harness has no sign-in route; where an ended session leads is the auth tests' subject.
  vi.spyOn(m.router, 'navigateByUrl').mockResolvedValue(true);
  return { ...m, remove, panel, announce, state, choose, review, notifications };
}

/** The server's week after someone changed the night shift while the person is still assigned. */
function changeShift(api: FakeApi, change: Partial<ShiftSummary>) {
  const version = change.version ?? '4';
  api.shifts.mockImplementation(async () => icuShifts.map((shift) => (shift.id === NIGHT ? { ...shift, ...change, version } : shift)));
  api.candidates.mockImplementation(async () => ({ ...nightCandidates, shiftId: NIGHT, shiftVersion: version }));
}

const calls = (api: FakeApi) => [api.shifts.mock.calls.length, api.candidates.mock.calls.length, api.workload.mock.calls.length];

afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('the choice and what is offered (SPEC-06-AC-117, -127, -57, NFR-3)', () => {
  it('offers the chosen entry with the assignment ID of that entry, and sends nothing on choosing or opening', async () => {
    const t = await setup();
    expect(t.remove.choosable()).toBe(true);
    await t.choose();
    expect(t.remove.offer()).toMatchObject({ entry: { id: DAVID, assignmentId: DAVID_ASSIGNMENT }, shiftVersion: '3' });
    t.remove.open();
    expect(t.remove.state().kind).toBe('review');
    expect(t.api.removeAssignment).not.toHaveBeenCalled();
    expect(t.api.assignment).not.toHaveBeenCalled();
  });

  it('offers nothing for a shift selected after its start although the page was opened before it (code review)', async () => {
    const t = await setup();
    expect(t.remove.choosable()).toBe(true);
    // The harness stubs navigation for the sign-out tests; selecting a shift needs the real one.
    (t.router.navigateByUrl as unknown as { mockRestore(): void }).mockRestore();
    t.controller.selectShift(null);
    await t.until(() => expect(t.controller.shift()).toBeUndefined());
    vi.setSystemTime(Date.parse(AFTER_START));
    t.controller.selectShift(NIGHT);
    await t.until(() => expect(t.controller.shift()?.id).toBe(NIGHT));
    await t.until(() => expect(t.remove.choosable()).toBe(false));
  });

  it('offers nothing at a phone width', async () => {
    const t = await setup();
    t.vp.set(599, 800);
    await t.until(() => expect(t.remove.choosable()).toBe(false));
    t.remove.choose(DAVID);
    expect(t.remove.chosen()).toBeNull();
    t.remove.open();
    expect(t.remove.state().kind).toBe('closed');
  });

  it.each([
    ['a department manager', { roles: READER }],
    ['a shift that has started by the client clock', { now: AFTER_START }],
  ] as const)('offers nothing to %s', async (_name, options) => {
    const t = await setup(fakeApi(), options);
    expect(t.remove.choosable()).toBe(false);
    t.remove.choose(DAVID);
    expect(t.remove.chosen()).toBeNull();
    t.remove.open();
    expect(t.remove.state().kind).toBe('closed');
  });

  it('offers at 600 CSS px', async () => {
    const t = await setup();
    t.vp.set(600, 800);
    TestBed.tick();
    expect(t.remove.choosable()).toBe(true);
  });

  it('keeps what was reviewed when a background refetch changes the shift (AC-57, AC-113)', async () => {
    const t = await setup();
    await t.review();
    changeShift(t.api, { requiredHeadcount: 4, staffingGap: 2 });
    await Promise.all([t.controller.shifts.refetch(), t.controller.candidates.refetch()]);
    await t.until(() => expect(t.controller.shift()!.version).toBe('4'));
    const state = t.remove.state();
    expect(state.kind === 'review' && [state.intent.shiftVersion, state.intent.shift.requiredHeadcount]).toEqual(['3', 3]);
    // The open card shows the new data without the window freezing it.
    expect(t.remove.offer()).toMatchObject({ shiftVersion: '4' });
    expect(t.api.removeAssignment).not.toHaveBeenCalled();
  });

  it.each(['cancel', 'close'])('Cancel or Close in the review keeps the choice and sends nothing (AC-63, AC-157): %s', async () => {
    const t = await setup();
    await t.review();
    t.remove.close();
    expect(t.remove.state().kind).toBe('closed');
    expect(t.remove.chosen()).toBe(DAVID);
    expect(t.api.removeAssignment).not.toHaveBeenCalled();
  });

  it('clears the choice only on request or by choosing another entry, and moves it between entries', async () => {
    const t = await setup();
    await t.choose();
    await t.choose(GRETA);
    expect(t.remove.chosen()).toBe(GRETA);
    t.remove.clearChoice();
    expect(t.remove.chosen()).toBeNull();
    expect(t.announce).not.toHaveBeenCalledWith('The selected person was cleared.', 'polite');
  });

  it('closes the review when the viewport narrows below 600, clearing the choice without an announcement (AC-64, AC-114, AC-115)', async () => {
    const t = await setup();
    await t.review();
    t.vp.set(599, 800);
    await t.until(() => expect(t.remove.state().kind).toBe('closed'));
    await t.until(() => expect(t.remove.chosen()).toBeNull());
    expect(t.announce).not.toHaveBeenCalledWith('The selected person was cleared.', 'polite');
  });

  it('clears the choice and says so once when a refetch drops the entry or a search hides it (AC-114, AC-115)', async () => {
    const t = await setup();
    await t.choose();
    t.panel.query.set('greta');
    await t.until(() => expect(t.remove.chosen()).toBeNull());
    expect(t.announce.mock.calls.filter((call) => call[0] === 'The selected person was cleared.').length).toBe(1);
    t.panel.query.set('');
    await t.choose();
    changeShift(t.api, { version: '4', assignedHeadcount: 1, staffingGap: 2, assignedEmployees: night(icuShifts).assignedEmployees.filter((e) => e.id !== DAVID) });
    await Promise.all([t.controller.shifts.refetch(), t.controller.candidates.refetch()]);
    await t.until(() => expect(t.remove.chosen()).toBeNull());
    expect(t.announce.mock.calls.filter((call) => call[0] === 'The selected person was cleared.').length).toBe(2);
  });
});

describe('confirmation and commit (SPEC-06-AC-66, -68–-71, -121)', () => {
  it('sends nothing while no reason is chosen (AC-121)', async () => {
    const t = await setup();
    await t.review(null);
    t.remove.confirm();
    expect(t.api.removeAssignment).not.toHaveBeenCalled();
    expect(t.remove.state().kind).toBe('review');
  });

  it('sends one command for the chosen assignment with the reviewed version, however often it is activated (AC-66)', async () => {
    const api = fakeApi();
    api.removeAssignment.mockImplementation(() => never<RemovalAnswer>());
    const t = await setup(api);
    await t.review();
    t.remove.confirm();
    t.remove.confirm();
    t.remove.close();
    await t.state('sending');
    expect(api.removeAssignment).toHaveBeenCalledTimes(1);
    expect(api.removeAssignment).toHaveBeenCalledWith(NIGHT, DAVID_ASSIGNMENT, BODY);
    expect([t.remove.busy(), t.remove.writing()]).toEqual([true, true]);
    // Nothing is shown as removed before the answer (no optimistic update).
    expect(night(t.controller.shownShifts()).assignedHeadcount).toBe(2);
  });

  it.each([[201], [200]])('after %i closes, clears the choice, shows the removal at once, notifies and refetches the three reads (AC-68–-70)', async (status) => {
    const api = fakeApi();
    api.removeAssignment.mockImplementation(async () => ({ status, receipt: removed() }));
    const t = await setup(api);
    await t.review();
    const before = calls(api);
    // The refetch never answers, so what is on screen is the client's own write.
    api.shifts.mockImplementation(() => never());
    api.candidates.mockImplementation(() => never());
    api.workload.mockImplementation(() => never());
    t.remove.confirm();
    await t.state('closed');
    await t.until(() => expect(night(t.controller.shownShifts()).assignedHeadcount).toBe(1));
    expect(night(t.controller.shownShifts())).toMatchObject({ staffingGap: 2, version: '4' });
    expect(night(t.controller.shownShifts()).assignedEmployees.map((e) => e.id)).toEqual([GRETA]);
    expect(t.controller.shownWorkload()!.employees.find((e) => e.employeeId === DAVID)!.plannedMinutes).toBe(480);
    expect(t.controller.versionState()).toBe('ok');
    expect(t.remove.chosen()).toBeNull();
    expect(t.remove.committed()).toBe(1);
    expect(t.notifications.all().map((n) => [n.title, n.line, n.tone ?? 'success', n.resultVisible()])).toEqual([['David Wagner is removed', 'Night shift, Mon 30 Nov, 22:00–06:00 CET', 'success', true]]);
    await t.until(() => expect(calls(api)).toEqual(before.map((n) => n + 1)));
    expect(api.removeAssignment).toHaveBeenCalledTimes(1);
  });

  it('writes nothing over another version and counts the notification only once a refetch shows the person gone (AC-69)', async () => {
    const api = fakeApi();
    let answer!: () => void;
    api.removeAssignment.mockImplementation(() => new Promise((resolve) => { answer = () => resolve({ status: 201, receipt: removed() }); }));
    const t = await setup(api);
    await t.review();
    t.remove.confirm();
    changeShift(api, { version: '7' });
    await t.controller.shifts.refetch();
    let respond!: (shifts: ShiftSummary[]) => void;
    api.shifts.mockImplementation(() => new Promise((resolve) => { respond = resolve; }));
    answer();
    await t.state('closed');
    await t.until(() => expect(respond).toBeDefined());
    expect(night(t.controller.shownShifts()).assignedHeadcount).toBe(2);
    expect(t.notifications.all()[0]!.resultVisible()).toBe(false);
    respond(icuShifts.map((s) => (s.id === NIGHT ? { ...s, version: '8', assignedHeadcount: 1, staffingGap: 2, assignedEmployees: s.assignedEmployees.filter((e) => e.id !== DAVID) } : s)));
    await t.until(() => expect(t.notifications.all()[0]!.resultVisible()).toBe(true));
  });

  it('keeps the written values, marked out of date, when the refetch fails (AC-71)', async () => {
    const t = await setup();
    await t.review();
    t.api.shifts.mockImplementation(async () => { throw new ReadFailure('unavailable'); });
    t.remove.confirm();
    await t.until(() => expect(t.controller.shifts.isRefetchError()).toBe(true));
    expect(night(t.controller.shownShifts()).assignedHeadcount).toBe(1);
  });

  it('treats a 2xx body that names other IDs as an unknown outcome, not a commit (AC-83)', async () => {
    const t = await setup();
    await t.review();
    t.api.removeAssignment.mockImplementation(async () => ({ status: 201, receipt: removed('e6000000-0000-4000-8000-0000000000ff') }));
    t.api.assignment.mockImplementation(() => never<AssignmentAnswer>());
    t.remove.confirm();
    await t.state('checking');
    expect(t.remove.committed()).toBe(0);
    expect(t.notifications.all()).toEqual([]);
  });
});

describe('the shared window flags (review F7)', () => {
  it('keeps the navigation lock and the open-window flag while a removal is in flight, whatever the idle confirmation does', async () => {
    const api = fakeApi();
    api.removeAssignment.mockImplementation(() => never<RemovalAnswer>());
    const t = await setup(api);
    await t.review();
    t.remove.confirm();
    await t.state('sending');
    const lock = TestBed.inject(NavigationLock);
    expect(lock.held()).toBe(true);
    const confirm = t.harness.routeDebugElement!.injector.get(ConfirmController);
    // The idle controller reports its own closed state, as a reset or a close does.
    (confirm as unknown as { reset(): void }).reset();
    expect(lock.held(), 'the hold of the removal stays').toBe(true);
    expect(t.controller.confirmOpen()).toBe(true);
  });
});

describe('conflicts and definitive answers (SPEC-06-AC-74–-80, -122–-124)', () => {
  const answer = (api: FakeApi, value: RemovalAnswer) => api.removeAssignment.mockImplementationOnce(async () => value);
  const conflict = { status: 409, code: 'SHIFT_VERSION_CONFLICT' };

  it('reads the three again once without a new request of the user, re-freezes, and the next confirmation keeps the identity, the reason and takes the new version (AC-74, AC-75)', async () => {
    const t = await setup();
    await t.review('MISTAKEN_ASSIGNMENT');
    answer(t.api, conflict);
    changeShift(t.api, { requiredHeadcount: 4, staffingGap: 2 });
    const before = calls(t.api);
    t.remove.confirm();
    await t.state('changed');
    expect(calls(t.api)).toEqual(before.map((n) => n + 1));
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
    expect(t.remove.state()).toMatchObject({ kind: 'changed', reason: 'MISTAKEN_ASSIGNMENT' });
    t.remove.confirm();
    await t.state('closed');
    expect(t.api.removeAssignment.mock.calls.map((call) => [call[0], call[1], call[2]])).toEqual([
      [NIGHT, DAVID_ASSIGNMENT, { expectedShiftVersion: '3', reasonCategory: 'MISTAKEN_ASSIGNMENT' }],
      [NIGHT, DAVID_ASSIGNMENT, { expectedShiftVersion: '4', reasonCategory: 'MISTAKEN_ASSIGNMENT' }],
    ]);
  });

  it('never resends a command after a 409 by itself (AC-80)', async () => {
    const t = await setup();
    await t.review();
    answer(t.api, conflict);
    changeShift(t.api, {});
    t.remove.confirm();
    await t.state('changed');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
  });

  it('shows "no longer assigned" and no choice when the refetch drops the person; Close resends nothing (AC-76)', async () => {
    const t = await setup();
    await t.review();
    answer(t.api, conflict);
    changeShift(t.api, { assignedHeadcount: 1, staffingGap: 2, assignedEmployees: night(icuShifts).assignedEmployees.filter((e) => e.id !== DAVID) });
    t.remove.confirm();
    await t.state('already-removed');
    expect(t.remove.chosen()).toBeNull();
    t.remove.close();
    expect(t.remove.state().kind).toBe('closed');
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
  });

  it('gives an update up after 10 s, offers a read-only retry, and Close keeps the choice (AC-79, AC-157)', async () => {
    const t = await setup();
    await t.review();
    answer(t.api, conflict);
    t.api.shifts.mockImplementation((..._args: unknown[]) => {
      const signal = _args[2] as AbortSignal | undefined;
      return new Promise<ShiftSummary[]>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new ReadFailure('unavailable', TRACE, 503))));
    });
    vi.useRealTimers();
    vi.useFakeTimers();
    // A clock that has moved on since the last read: with the very same millisecond the query library counts the data as fresh.
    vi.setSystemTime(Date.parse(BEFORE_START) + 5_000);
    t.remove.confirm();
    await vi.advanceTimersByTimeAsync(9_999);
    expect(t.remove.state().kind).toBe('updating');
    await vi.advanceTimersByTimeAsync(2);
    expect(t.remove.state()).toMatchObject({ kind: 'stale-figures', traceId: TRACE, reason: 'UNAVAILABLE' });
    t.remove.tryAgain();
    await vi.advanceTimersByTimeAsync(10_001);
    expect(t.remove.state().kind).toBe('stale-figures');
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
    t.remove.close();
    expect(t.remove.state().kind).toBe('closed');
    expect(t.remove.chosen()).toBe(DAVID);
  });

  it('answers 409 SHIFT_STARTED at once with the started state, one request, a background refetch and the choice kept (AC-77)', async () => {
    const t = await setup();
    await t.review();
    answer(t.api, { status: 409, code: 'SHIFT_STARTED' });
    const before = calls(t.api);
    t.remove.confirm();
    await t.state('shift-started');
    await t.until(() => expect(calls(t.api)).toEqual(before.map((n) => n + 1)));
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
    t.remove.close();
    expect(t.remove.chosen()).toBe(DAVID);
    expect(t.remove.state().kind).toBe('closed');
  });

  it('answers 404 by closing at once, clearing the choice, refetching and warning for 20 s (AC-122, AC-155, AC-159)', async () => {
    const t = await setup();
    await t.review();
    answer(t.api, { status: 404 });
    const before = calls(t.api);
    t.remove.confirm();
    await t.state('closed');
    expect(t.remove.chosen()).toBeNull();
    expect(t.notifications.all().map((n) => [n.tone, n.title, n.line, n.closeAfterMs])).toEqual([['warning', 'Shift not available', 'The shift or the assignment is not available.', NOTIFICATION_WARNING_AUTOCLOSE_MS]]);
    await t.until(() => expect(calls(t.api)).toEqual(before.map((n) => n + 1)));
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
  });

  it.each([['ACCESS_DENIED', false], ['CSRF_INVALID', true]])('answers 403 %s with the no-access state; Close keeps the choice, re-reads the session and then the three reads (AC-123)', async (code, csrf) => {
    const t = await setup();
    await t.review();
    const order: string[] = [];
    const auth = TestBed.inject(AuthSession);
    const token = vi.spyOn(auth, 'refreshCsrf').mockImplementation(async () => { order.push('csrf'); });
    vi.spyOn(auth, 'revalidate').mockImplementation(async () => { order.push('session'); });
    answer(t.api, { status: 403, code });
    t.remove.confirm();
    await t.state('no-access');
    expect(token).toHaveBeenCalledTimes(csrf ? 1 : 0);
    const before = calls(t.api);
    t.api.shifts.mockImplementation(async () => { order.push('shifts'); return icuShifts; });
    t.remove.close();
    expect(t.remove.chosen()).toBe(DAVID);
    await t.until(() => expect(calls(t.api)).toEqual(before.map((n) => n + 1)));
    expect(order.filter((step) => step !== 'csrf')[0]).toBe('session');
    expect(order.indexOf('session')).toBeLessThan(order.indexOf('shifts'));
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['400 naming reasonCategory', { status: 400, code: 'VALIDATION_FAILED', traceId: TRACE, namesReasonCategory: true }, 1],
    ['400 about something else', { status: 400, code: 'VALIDATION_FAILED' }, 0],
    ['409 ASSIGNMENT_ID_REUSED', { status: 409, code: 'ASSIGNMENT_ID_REUSED' }, 0],
  ] as [string, RemovalAnswer, number][])('answers %s with the generic failure and keeps the choice; the departments are read again only for the reason (AC-124)', async (_name, value, departmentReads) => {
    const t = await setup();
    await t.review();
    answer(t.api, value);
    const before = t.api.departments.mock.calls.length;
    t.remove.confirm();
    await t.state('failure');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(t.api.departments.mock.calls.length).toBe(before + departmentReads);
    expect(t.remove.chosen()).toBe(DAVID);
    expect(t.remove.state()).toMatchObject({ kind: 'failure', traceId: value.traceId });
  });
});

describe('unknown outcome (SPEC-06-AC-83–-90)', () => {
  async function unknown(value: RemovalAnswer = { status: 503, traceId: TRACE }) {
    const t = await setup();
    await t.review();
    t.api.removeAssignment.mockImplementation(async () => value);
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(BEFORE_START));
    return t;
  }
  const readRemoved = (assignmentId: string): AssignmentAnswer => ({ status: 200, receipt: { assignmentId, shiftId: NIGHT, employeeId: DAVID, confirmedAt: '2026-11-29T09:00:00Z', removedAt: '2026-11-30T20:00:00Z' } });

  it('treats a read with removedAt as committed (AC-85)', async () => {
    const t = await unknown();
    t.api.assignment.mockImplementation(async (_shift, assignmentId) => readRemoved(assignmentId));
    t.remove.confirm();
    await vi.advanceTimersByTimeAsync(10);
    expect(t.api.assignment).toHaveBeenCalledWith(NIGHT, DAVID_ASSIGNMENT);
    expect(t.remove.state().kind).toBe('closed');
    expect(t.notifications.all().length).toBe(1);
    expect(t.remove.chosen()).toBeNull();
  });

  it.each([['a 404', { status: 404 }], ['a 200 without removedAt', { status: 200, receipt: { assignmentId: DAVID_ASSIGNMENT, shiftId: NIGHT, employeeId: DAVID, confirmedAt: '2026-11-29T09:00:00Z' } }]] as [string, AssignmentAnswer][])(
    'says "not found yet", not that it failed, after %s, and sends nothing again by itself (AC-86)', async (_name, read) => {
      const t = await unknown();
      t.api.assignment.mockImplementation(async () => read);
      t.remove.confirm();
      await vi.advanceTimersByTimeAsync(10);
      expect(t.remove.state()).toMatchObject({ kind: 'not-found', traceId: TRACE });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
    });

  it('resends the stored command unchanged, only when asked (AC-88)', async () => {
    const t = await unknown();
    t.remove.confirm();
    await vi.advanceTimersByTimeAsync(10);
    t.remove.tryAgain();
    await vi.advanceTimersByTimeAsync(10);
    const [first, second] = t.api.removeAssignment.mock.calls;
    expect(second).toEqual(first);
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(2);
  });

  it('closing after "not found" refetches the week, drops the command and keeps the choice (AC-89, AC-157)', async () => {
    const t = await unknown({ status: 0 });
    t.remove.confirm();
    await vi.advanceTimersByTimeAsync(10);
    const before = t.api.shifts.mock.calls.length;
    t.remove.close();
    await vi.advanceTimersByTimeAsync(10);
    expect(t.api.shifts.mock.calls.length).toBe(before + 1);
    t.remove.tryAgain();
    expect(t.api.removeAssignment).toHaveBeenCalledTimes(1);
    expect(t.remove.chosen()).toBe(DAVID);
  });

  it('reads three times, after 0, 1 s and 3 s, then says the result could not be checked (AC-87)', async () => {
    const t = await unknown({ status: 0 });
    t.api.assignment.mockImplementation(async () => ({ status: 503 }));
    t.remove.confirm();
    await vi.advanceTimersByTimeAsync(10);
    expect([t.remove.state().kind, t.api.assignment.mock.calls.length]).toEqual(['checking', 1]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(t.api.assignment.mock.calls.length).toBe(2);
    await vi.advanceTimersByTimeAsync(2_900);
    expect(t.api.assignment.mock.calls.length).toBe(2);
    await vi.advanceTimersByTimeAsync(200);
    expect([t.remove.state().kind, t.api.assignment.mock.calls.length]).toEqual(['unverified', 3]);
  });

  it('keeps a stored command through an ended session only (AC-90)', async () => {
    await setup();
    const pending = TestBed.inject(PendingRemoval);
    for (const [cause, kept] of [['signed-out', false], ['session-ended', true]] as const) {
      pending.keep({ userId: USER, intent: undefined as never, command: undefined as never, traceId: undefined });
      (TestBed.inject(AuthSession) as unknown as { discard(c: string): void }).discard(cause);
      expect(pending.take(USER) !== undefined, cause).toBe(kept);
      pending.discard();
    }
  });

  it('checks the kept command after sign-in for the same user, not for another (AC-90)', async () => {
    for (const [user, reads] of [[USER, 2], ['d5000000-0000-4000-8000-000000000009', 1]] as const) {
      const t = await setup();
      await t.review();
      t.api.removeAssignment.mockImplementation(async () => ({ status: 0 }));
      t.api.assignment.mockImplementationOnce(() => never<AssignmentAnswer>());
      t.remove.confirm();
      await t.state('checking');
      TestBed.inject(AuthSession).handleProtectedError(new HttpErrorResponse({ status: 401, error: { code: 'AUTHENTICATION_REQUIRED' } }));
      expect(t.remove.state().kind).toBe('closed');
      TestBed.tick();
      TestBed.inject(QueryClient).setQueryData(authSessionKey, { userId: user, displayName: 'Someone (demo)', roles: MANAGER });
      TestBed.inject(AuthSession).status.set('authenticated');
      TestBed.tick();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(t.api.assignment.mock.calls.length).toBe(reads);
      TestBed.resetTestingModule();
      document.body.innerHTML = '';
    }
  });
});

describe('another authentication state (SPEC-06-AC-73)', () => {
  it('ignores the answer of a request sent before a sign-out and removes every notification', async () => {
    const api = fakeApi();
    let answer!: () => void;
    api.removeAssignment.mockImplementation(() => new Promise((resolve) => { answer = () => resolve({ status: 201, receipt: removed() }); }));
    const t = await setup(api);
    t.notifications.add({ title: 'x is removed', line: 'line', resultVisible: (() => true) as never });
    await t.review();
    t.remove.confirm();
    await t.until(() => expect(answer).toBeDefined());
    TestBed.inject(AuthSession).handleProtectedError(new HttpErrorResponse({ status: 401, error: { code: 'AUTHENTICATION_REQUIRED' } }));
    expect(t.notifications.all()).toEqual([]);
    answer();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(t.remove.state().kind).toBe('closed');
    expect(t.notifications.all()).toEqual([]);
    expect(t.remove.committed()).toBe(0);
  });
});

describe('a phone-width window (SPEC-06-AC-64)', () => {
  it('leaves a command in flight and its answer alone when the viewport narrows', async () => {
    const t = await setup();
    await t.review();
    let answer!: (value: RemovalAnswer) => void;
    t.api.removeAssignment.mockImplementation(() => new Promise<RemovalAnswer>((resolve) => { answer = resolve; }));
    t.remove.confirm();
    await t.state('sending');
    t.vp.set(390, 800);
    TestBed.tick();
    expect(t.remove.state().kind, 'the command in flight stays').toBe('sending');
    answer({ status: 201, receipt: removed() });
    await t.state('closed');
    expect(t.remove.committed()).toBe(1);
  });
});
