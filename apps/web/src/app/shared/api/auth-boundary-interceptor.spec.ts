import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { authBoundaryInterceptor } from './auth-boundary-interceptor';
import { AuthSession } from './auth-session';

describe('authenticated API boundary', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [
    provideHttpClient(withInterceptors([authBoundaryInterceptor])),
    provideHttpClientTesting(),
    provideRouter([{ path: 'sign-in', redirectTo: '' }]),
    provideTanStackQuery(() => new QueryClient({ defaultOptions: { queries: { retry: false } } })),
  ] }));

  it('clears authenticated state on AUTHENTICATION_REQUIRED', () => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('authenticated');
    TestBed.inject(HttpClient).get('/api/v1/departments').subscribe({ error: () => {} });
    TestBed.inject(HttpTestingController).expectOne('/api/v1/departments')
      .flush({ code: 'AUTHENTICATION_REQUIRED' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.status()).toBe('anonymous');
  });

  it('keeps authenticated state on ACCESS_DENIED', () => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('authenticated');
    TestBed.inject(HttpClient).get('/api/v1/departments').subscribe({ error: () => {} });
    TestBed.inject(HttpTestingController).expectOne('/api/v1/departments')
      .flush({ code: 'ACCESS_DENIED' }, { status: 403, statusText: 'Forbidden' });
    expect(auth.status()).toBe('authenticated');
    expect(auth.error()).toBe('access');
  });

  it('leaves the session alone when a request of an earlier auth epoch answers 401 or 403 (SPEC-04-AC-111)', async () => {
    const auth = TestBed.inject(AuthSession);
    const http = TestBed.inject(HttpTestingController);
    auth.status.set('authenticated');
    for (const url of ['/api/v1/first', '/api/v1/second']) TestBed.inject(HttpClient).get(url).subscribe({ error: () => {} });
    const stale = http.expectOne('/api/v1/first');
    const staleDenied = http.expectOne('/api/v1/second');
    const restored = auth.retryRestore(); // a new auth epoch begins while both requests are in flight
    http.expectOne('/api/v1/auth/csrf').flush(null, { status: 204, statusText: 'No Content' });
    const session = await vi.waitFor(() => http.expectOne('/api/v1/auth/session'));
    session.flush({ userId: '0b7c1f9e-5d1a-4c3b-9a51-6f0d2b8e4a11', displayName: 'Mara Klein (demo)', roles: ['STAFFING_MANAGER'] });
    await restored;
    stale.flush({ code: 'AUTHENTICATION_REQUIRED' }, { status: 401, statusText: 'Unauthorized' });
    staleDenied.flush({ code: 'ACCESS_DENIED' }, { status: 403, statusText: 'Forbidden' });
    expect(auth.status()).toBe('authenticated');
    expect(auth.error()).toBeNull();
    expect(auth.principal()?.displayName).toBe('Mara Klein (demo)');
  });

  it.each(['CSRF_INVALID', 'ACCESS_DENIED'])('leaves a write refused with %s to the code that sent it (SPEC-05-AC-56)', (code) => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('authenticated');
    TestBed.inject(HttpClient).post('/api/v1/shifts/x/assignments', {}).subscribe({ error: () => {} });
    TestBed.inject(HttpTestingController).expectOne('/api/v1/shifts/x/assignments').flush({ code }, { status: 403, statusText: 'Forbidden' });
    expect(auth.status()).toBe('authenticated');
    expect(auth.error()).toBeNull();
  });

  it('ends the session on a write answered 401 (SPEC-05-AC-57)', () => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('authenticated');
    TestBed.inject(HttpClient).post('/api/v1/shifts/x/assignments', {}).subscribe({ error: () => {} });
    TestBed.inject(HttpTestingController).expectOne('/api/v1/shifts/x/assignments').flush({ code: 'AUTHENTICATION_REQUIRED' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.status()).toBe('anonymous');
  });
});
