import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ICU, NIGHT, icuShifts, icuWorkload, nightCandidates } from './examples.testing';
import { CoverageApi } from './coverage-api';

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
      .toEqual({ failure: expect.objectContaining({ kind: 'not-found', supportReference: '4bf92f35' }) });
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
