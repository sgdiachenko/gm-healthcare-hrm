import { LiveAnnouncer } from '@angular/cdk/a11y';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTanStackQuery, QueryClient, QueryObserver } from '@tanstack/angular-query';
import { AuthSession } from './auth-session';

// Synthetic demo principals.
const mara = { userId: '0b7c1f9e-5d1a-4c3b-9a51-6f0d2b8e4a11', displayName: 'Mara Klein (demo)', roles: ['STAFFING_MANAGER'] };
const timo = { userId: '7e2d4a90-31c8-4f6b-b0d2-9c5a1e8f3b22', displayName: 'Timo Jung (demo)', roles: ['DEPARTMENT_MANAGER'] };

describe('AuthSession revalidation (SPEC-02-AC-22)', () => {
  let http: HttpTestingController;
  let queryClient: QueryClient;
  let auth: AuthSession;

  const next = (path: string): Promise<TestRequest> => vi.waitFor(() => http.expectOne((request) => request.url.endsWith(path)));

  beforeEach(async () => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([{ path: 'sign-in', children: [] }]),
      provideTanStackQuery(() => queryClient),
    ] });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthSession);
    const restored = auth.initialize();
    (await next('/auth/csrf')).flush(null, { status: 204, statusText: 'No Content' });
    (await next('/auth/session')).flush(mara);
    await restored;
    queryClient.setQueryData(['departments'], ['Mara-scoped cache']);
  });

  afterEach(() => http.verify());

  it('discards the previous principal cache before showing a different user', async () => {
    const check = auth.revalidate();
    (await next('/auth/session')).flush(timo);
    await check;
    expect(auth.principal()?.displayName).toBe('Timo Jung (demo)');
    expect(queryClient.getQueryData(['departments'])).toBeUndefined();
    expect(auth.status()).toBe('authenticated');
  });

  it('keeps principal-scoped cache when the same user is confirmed', async () => {
    const check = auth.revalidate();
    (await next('/auth/session')).flush(mara);
    await check;
    expect(auth.principal()?.displayName).toBe('Mara Klein (demo)');
    expect(queryClient.getQueryData(['departments'])).toEqual(['Mara-scoped cache']);
  });

  it('discards principal-scoped cache when the same user returns with different roles', async () => {
    const check = auth.revalidate();
    (await next('/auth/session')).flush({ ...mara, roles: ['DEPARTMENT_MANAGER'] });
    await check;
    expect(auth.principal()?.roles).toEqual(['DEPARTMENT_MANAGER']);
    expect(queryClient.getQueryData(['departments'])).toBeUndefined();
  });

  it('keeps the cache when only the role order differs', async () => {
    queryClient.setQueryData(['auth', 'session'], { ...mara, roles: ['STAFFING_MANAGER', 'DEPARTMENT_MANAGER'] });
    const check = auth.revalidate();
    (await next('/auth/session')).flush({ ...mara, roles: ['DEPARTMENT_MANAGER', 'STAFFING_MANAGER'] });
    await check;
    expect(queryClient.getQueryData(['departments'])).toEqual(['Mara-scoped cache']);
  });

  it('clears state and requests sign-in when the session has ended', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    const check = auth.revalidate();
    (await next('/auth/session')).flush({ code: 'AUTHENTICATION_REQUIRED' }, { status: 401, statusText: 'Unauthorized' });
    await check;
    expect(auth.status()).toBe('anonymous');
    expect(auth.principal()).toBeNull();
    expect(queryClient.getQueryData(['departments'])).toBeUndefined();
    expect(navigate).toHaveBeenCalledWith('/sign-in');
  });

  it.each([
    ['ended session', () => ({ body: { code: 'AUTHENTICATION_REQUIRED' }, status: 401 })],
    ['user switch', () => ({ body: timo, status: 200 })],
  ])('leaves nothing the previous principal heard in the page: %s (SPEC-04-AC-110, AC-125)', async (_name, answer) => {
    const announcer = TestBed.inject(LiveAnnouncer);
    const said = () => document.querySelector('.cdk-live-announcer-element')?.textContent ?? '';
    await announcer.announce('Mara-scoped shift, 2 of 3 assigned', 'polite');
    expect(said()).toContain('2 of 3');
    void announcer.announce('Mara-scoped selection still pending', 'polite');
    const check = auth.revalidate();
    const { body, status } = answer();
    (await next('/auth/session')).flush(body, { status, statusText: '' });
    await check;
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(said()).toBe('');
  });

  it('keeps the current view when the check fails for another reason', async () => {
    const check = auth.revalidate();
    (await next('/auth/session')).flush({ code: 'SERVICE_UNAVAILABLE' }, { status: 503, statusText: 'Service Unavailable' });
    await check;
    expect(auth.status()).toBe('authenticated');
    expect(auth.principal()?.displayName).toBe('Mara Klein (demo)');
  });

  it('ignores a late result after the user left the authenticated state', async () => {
    const check = auth.revalidate();
    const pending = await next('/auth/session');
    auth.status.set('anonymous');
    pending.flush(timo);
    await check;
    expect(auth.status()).toBe('anonymous');
    expect(auth.principal()?.displayName).not.toBe('Timo Jung (demo)');
  });

  it('re-reads the session when the tab becomes visible or focused, one request at a time', async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
      (await next('/auth/session')).flush(timo);
      await vi.waitFor(() => expect(auth.principal()?.displayName).toBe('Timo Jung (demo)'));
    } finally {
      Reflect.deleteProperty(document, 'visibilityState');
    }
  });

  describe('a slow check that outlives a sign-out and sign-in in the same tab', () => {
    let held: TestRequest;
    let signedIn: Promise<boolean>;

    beforeEach(async () => {
      void auth.revalidate();
      held = await next('/auth/session');
      const signedOut = auth.logout();
      (await next('/auth/logout')).flush(null, { status: 204, statusText: 'No Content' });
      (await next('/auth/csrf')).flush(null, { status: 204, statusText: 'No Content' });
      expect(await signedOut).toBe(true);
      signedIn = auth.login('timo', 'demo-pass-2026');
      (await next('/auth/login')).flush(null, { status: 204, statusText: 'No Content' });
      (await next('/auth/csrf')).flush(null, { status: 204, statusText: 'No Content' });
      (await next('/auth/session')).flush(timo);
      expect(await signedIn).toBe(true);
      queryClient.setQueryData(['departments'], ['Timo-scoped cache']);
    });

    it('ignores the stale session it started with', async () => {
      held.flush(mara);
      await vi.waitFor(() => expect(auth.principal()?.displayName).toBe('Timo Jung (demo)'));
      await Promise.resolve();
      expect(auth.principal()?.displayName).toBe('Timo Jung (demo)');
      expect(queryClient.getQueryData(['departments'])).toEqual(['Timo-scoped cache']);
    });

    it('ignores a stale 401 instead of signing the new user out', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
      held.flush({ code: 'AUTHENTICATION_REQUIRED' }, { status: 401, statusText: 'Unauthorized' });
      await Promise.resolve(); await Promise.resolve();
      expect(auth.status()).toBe('authenticated');
      expect(auth.principal()?.displayName).toBe('Timo Jung (demo)');
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  it('never shows the previous principal data to a mounted view after a user switch', async () => {
    const responses: Record<number, (value: string[]) => void> = {};
    let calls = 0;
    const observer = new QueryObserver<string[]>(queryClient, {
      queryKey: ['coverage'],
      queryFn: () => new Promise<string[]>((resolve) => { responses[++calls] = resolve; }),
    });
    const seen: (string[] | undefined)[] = [];
    const unsubscribe = observer.subscribe((result) => seen.push(result.data));
    await vi.waitFor(() => expect(calls).toBe(1));
    responses[1](['Mara coverage']);
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toEqual(['Mara coverage']));
    void observer.refetch();
    await vi.waitFor(() => expect(calls).toBe(2));

    seen.length = 0;
    const check = auth.revalidate();
    (await next('/auth/session')).flush(timo);
    await check;
    responses[2](['Mara coverage, late']);
    await vi.waitFor(() => expect(calls).toBe(3));
    responses[3](['Timo coverage']);
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toEqual(['Timo coverage']));
    expect(seen.filter((data) => data?.some((item) => item.startsWith('Mara')))).toEqual([]);
    unsubscribe();
  });

  it('does not re-read the session while signed out', async () => {
    auth.status.set('anonymous');
    await auth.revalidate();
    http.expectNone((request) => request.url.endsWith('/auth/session'));
  });
});
