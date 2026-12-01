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
});
