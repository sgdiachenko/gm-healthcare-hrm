import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query';
import { authBoundaryInterceptor } from './auth-boundary-interceptor';
import { AuthSession } from './auth-session';
import { ReturnTarget } from './return-target';

@Component({ template: '' })
class Page {}

const mara = { userId: '0b7c1f9e-5d1a-4c3b-9a51-6f0d2b8e4a11', displayName: 'Mara Klein (demo)', roles: ['STAFFING_MANAGER'] };
const unauthorized = [{ code: 'AUTHENTICATION_REQUIRED' }, { status: 401, statusText: 'Unauthorized' }] as const;

describe('retaining the route a session ends on', () => {
  let http: HttpTestingController;
  let auth: AuthSession;
  let router: Router;
  let target: ReturnTarget;
  const next = (path: string): Promise<TestRequest> => vi.waitFor(() => http.expectOne((request) => request.url.endsWith(path)));
  const noContent = async (path: string) => (await next(path)).flush(null, { status: 204, statusText: 'No Content' });
  const read = (url: string) => TestBed.inject(HttpClient).get(url).subscribe({ error: () => {} });

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([authBoundaryInterceptor])), provideHttpClientTesting(),
      provideRouter([{ path: 'sign-in', component: Page }, { path: '', children: [{ path: 'home', component: Page }, { path: 'coverage', component: Page }] }]),
      provideTanStackQuery(() => new QueryClient()),
    ] });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthSession);
    router = TestBed.inject(Router);
    target = TestBed.inject(ReturnTarget);
    const restored = auth.initialize();
    await noContent('/auth/csrf');
    (await next('/auth/session')).flush(mara);
    await restored;
    await router.navigateByUrl('/coverage?week=2026-11-30');
  });

  it('keeps it through parallel 401s of protected reads (AC-43)', () => {
    read('/api/v1/departments');
    read('/api/v1/shifts');
    for (const request of http.match(() => true)) request.flush(...unauthorized);
    expect(auth.status()).toBe('anonymous');
    expect(target.consume()).toBe('/coverage?week=2026-11-30');
  });

  it('keeps it when a revalidation finds the session gone (AC-43)', async () => {
    const check = auth.revalidate();
    (await next('/auth/session')).flush(...unauthorized);
    await check;
    expect(target.consume()).toBe('/coverage?week=2026-11-30');
  });

  it('keeps it through a failed sign-in attempt (AC-45)', async () => {
    read('/api/v1/departments');
    (await next('/departments')).flush(...unauthorized);
    const attempt = auth.login('mara', 'wrong');
    (await next('/auth/login')).flush({ code: 'AUTHENTICATION_FAILED' }, { status: 401, statusText: 'Unauthorized' });
    expect(await attempt).toBe(false);
    expect(target.consume()).toBe('/coverage?week=2026-11-30');
  });

  it.each([
    ['CSRF_INVALID', (request: TestRequest) => request.flush({ code: 'CSRF_INVALID' }, { status: 403, statusText: 'Forbidden' }), true],
    ['a network failure', (request: TestRequest) => request.error(new ProgressEvent('error')), false],
    ['500', (request: TestRequest) => request.flush({ code: 'INTERNAL_ERROR' }, { status: 500, statusText: 'Server Error' }), false],
    ['503', (request: TestRequest) => request.flush({ code: 'SERVICE_TEMPORARILY_UNAVAILABLE' }, { status: 503, statusText: 'Unavailable' }), false],
  ])('keeps it through a sign-in that fails with %s (SPEC-02-AC-45)', async (_name, fail, refreshesToken) => {
    read('/api/v1/departments');
    (await next('/departments')).flush(...unauthorized);
    const attempt = auth.login('mara', 'demo');
    // The ended session dropped nothing of the token the adapter holds, so the login request is sent at once.
    fail(await next('/auth/login'));
    if (refreshesToken) await noContent('/auth/csrf');
    expect(await attempt).toBe(false);
    expect(target.consume()).toBe('/coverage?week=2026-11-30');
  });

  it('keeps nothing after the user signs out (AC-47)', async () => {
    target.retain('/coverage');
    const signOut = auth.logout();
    await noContent('/auth/logout');
    await noContent('/auth/csrf');
    await signOut;
    expect(target.consume()).toBe('/coverage');
  });

  it('keeps nothing when an unconfirmed sign-out turns out to have ended the session (AC-47)', async () => {
    const signOut = auth.logout();
    (await next('/auth/logout')).error(new ProgressEvent('network'));
    await signOut;
    expect(auth.status()).toBe('signout-unconfirmed');
    read('/api/v1/departments');
    (await next('/departments')).flush(...unauthorized);
    expect(auth.status()).toBe('anonymous');
    expect(target.consume()).toBe('/coverage');
  });
});
