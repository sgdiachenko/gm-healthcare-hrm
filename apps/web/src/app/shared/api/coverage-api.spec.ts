import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ICU, NIGHT, icuShifts, icuWorkload, nightCandidates } from './examples.testing';
import { CONFIRM_TIMEOUT_MS, CoverageApi, READ_TIMEOUT_MS } from './coverage-api';

const WEEK = '2026-11-30';

describe('coverage reads (SPEC-04-AC-107, -116)', () => {
  let api: CoverageApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(CoverageApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const answer = <T>(pending: Promise<T>, body: unknown, options?: { status: number; statusText: string; headers?: Record<string, string> }) => {
    const outcome = pending.then((data) => ({ data }), (failure: unknown) => ({ failure }));
    http.expectOne(() => true).flush(body as object, options);
    return outcome;
  };

  it('accepts the contract examples', async () => {
    expect(await answer(api.shifts(ICU, WEEK), icuShifts)).toEqual({ data: icuShifts });
    expect(await answer(api.workload(ICU, WEEK), icuWorkload)).toEqual({ data: icuWorkload });
    expect(await answer(api.candidates(ICU, NIGHT, WEEK), nightCandidates)).toEqual({ data: nightCandidates });
  });

  it('lists only the shifts that start in the requested week (AC-50)', async () => {
    const next = { ...icuShifts[0]!, id: '5e000000-0000-4000-8000-0000000000ff', startsAt: '2026-12-06T23:00:00Z', endsAt: '2026-12-07T07:00:00Z' };
    expect(await answer(api.shifts(ICU, WEEK), [...icuShifts, next])).toEqual({ data: icuShifts });
  });

  it.each([
    ['a body that fails its schema', () => api.shifts(ICU, WEEK), [{ id: 'x' }]],
    ['another department', () => api.shifts(ICU, WEEK), [{ ...icuShifts[0], departmentId: '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e' }]],
    ['another week of workload', () => api.workload(ICU, '2026-12-07'), icuWorkload],
    ['another shift', () => api.candidates(ICU, '5e000000-0000-4000-8000-000000000005', WEEK), nightCandidates],
    ['candidate hours of another week', () => api.candidates(ICU, NIGHT, '2026-12-07'), nightCandidates],
  ])('rejects %s without any of its payload', async (_name, call, body) => {
    expect(await answer<unknown>(call(), body)).toEqual({ failure: expect.objectContaining({ kind: 'invalid' }) });
  });

  it('tells a missing resource, a mock miss and an unavailable service apart and keeps only a short reference', async () => {
    const problem = { code: 'RESOURCE_NOT_FOUND', detail: 'secret detail', traceId: '4bf92f3577b34da6a3ce929d0e0e4736' };
    expect(await answer(api.shifts(ICU, WEEK), problem, { status: 404, statusText: 'Not Found' }))
      .toEqual({ failure: expect.objectContaining({ kind: 'not-found', supportReference: '4bf92f3577b34da6a3ce929d0e0e4736', status: 404 }) });
    expect(await answer(api.shifts(ICU, WEEK), problem, { status: 404, statusText: 'Not Found', headers: { 'X-HRM-Mock-Miss': 'no-matching-example' } }))
      .toEqual({ failure: expect.objectContaining({ kind: 'not-in-mock' }) });
    const failed = await answer(api.shifts(ICU, WEEK), problem, { status: 503, statusText: 'Service Unavailable' });
    expect(failed).toEqual({ failure: expect.objectContaining({ kind: 'unavailable' }) });
    expect(JSON.stringify(failed)).not.toContain('secret detail');
  });

  it('cancels the HTTP request when the signal aborts, and rejects (SPEC-04-AC-379)', async () => {
    const controller = new AbortController();
    const outcome = api.shifts(ICU, WEEK, controller.signal).then(() => 'answered', () => 'rejected');
    const request = http.expectOne(() => true);
    controller.abort();
    expect(request.request).toBeDefined();
    expect(request.cancelled).toBe(true);
    expect(await outcome).toBe('rejected');
  });

  it('sends no request for a signal that is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await api.shifts(ICU, WEEK, controller.signal).then(() => 'answered', () => 'rejected')).toBe('rejected');
    http.expectNone(() => true);
  });
});

describe('confirmation calls (SPEC-05-AC-41, -58, -59, NFR-2)', () => {
  let api: CoverageApi;
  let http: HttpTestingController;
  const command = { assignmentId: '7a000000-0000-4000-8000-000000000001', employeeId: 'a1000000-0000-4000-8000-000000000001', expectedShiftVersion: '3' };
  const receipt = { assignmentId: command.assignmentId, shiftId: NIGHT, employeeId: command.employeeId, confirmedAt: '2026-11-29T10:00:00Z' };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(CoverageApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); vi.useRealTimers(); });

  it('posts the command once and returns the validated receipt with its status', async () => {
    const pending = api.confirmAssignment(NIGHT, command);
    const request = http.expectOne(`/api/v1/shifts/${NIGHT}/assignments`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(command);
    request.flush(receipt, { status: 201, statusText: 'Created' });
    expect(await pending).toEqual({ status: 201, receipt });
  });

  it('gives no receipt for a 2xx body that fails its schema', async () => {
    const pending = api.assignment(NIGHT, command.assignmentId);
    http.expectOne(() => true).flush({ assignmentId: 'x' });
    expect(await pending).toEqual({ status: 200 });
  });

  it('keeps the code, reasons and trace ID of a problem and nothing of its detail', async () => {
    const pending = api.confirmAssignment(NIGHT, command);
    http.expectOne(() => true).flush(
      { type: 'about:blank', title: 'Conflict', status: 409, detail: 'secret detail', code: 'CANDIDATE_INELIGIBLE', reasonCodes: ['REST_VIOLATION'], traceId: '4bf92f3577b34da6a3ce929d0e0e4736' },
      { status: 409, statusText: 'Conflict' });
    expect(await pending).toEqual({ status: 409, code: 'CANDIDATE_INELIGIBLE', reasonCodes: ['REST_VIOLATION'], traceId: '4bf92f3577b34da6a3ce929d0e0e4736' });
  });

  it.each([
    ['the write', CONFIRM_TIMEOUT_MS, () => api.confirmAssignment(NIGHT, command)],
    ['the reconciliation read', READ_TIMEOUT_MS, () => api.assignment(NIGHT, command.assignmentId)],
  ])('gives %s up after its timeout and reports no response', async (_name, timeout, call) => {
    vi.useFakeTimers();
    let answer: unknown;
    void call().then((value) => (answer = value));
    const request = http.expectOne(() => true);
    await vi.advanceTimersByTimeAsync(timeout - 1);
    expect(answer).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(answer).toEqual({ status: 0 });
    expect(request.cancelled).toBe(true);
  });

  it('names the two timeouts', () => {
    expect([CONFIRM_TIMEOUT_MS, READ_TIMEOUT_MS]).toEqual([15_000, 10_000]);
  });
});
