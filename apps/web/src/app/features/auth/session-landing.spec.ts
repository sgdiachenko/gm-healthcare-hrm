import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { AuthSession, AuthStatus, authSessionKey } from '../../shared/api/auth-session';
import { SessionLanding } from './session-landing';

function render(status: AuthStatus) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTanStackQuery(() => new QueryClient())] });
  const auth = TestBed.inject(AuthSession);
  auth.status.set(status);
  if (status === 'authenticated') TestBed.inject(QueryClient).setQueryData(authSessionKey, { userId: 'u1', displayName: 'Mara Klein (demo)', roles: ['STAFFING_MANAGER'] });
  const fixture = TestBed.createComponent(SessionLanding);
  fixture.detectChanges();
  return { auth, fixture, el: fixture.nativeElement as HTMLElement };
}

describe('SessionLanding inside the shell', () => {
  it('has no own header, main, h1, brand, mode label, guidance or Sign out (SPEC-03-AC-38, -39)', () => {
    const { el } = render('authenticated');
    expect(el.querySelector('header, main, h1, img')).toBeNull();
    expect(el.textContent).not.toMatch(/mock|live api|screen at least 1024/i);
    expect([...el.querySelectorAll('button')].some((b) => /sign out/i.test(b.textContent ?? ''))).toBe(false);
  });

  it('keeps the welcome message and role as h2 (SPEC-03-AC-39, -44)', () => {
    const { el } = render('authenticated');
    expect(el.querySelector('h2')?.textContent).toBe('Welcome, Mara Klein (demo)');
    expect(el.textContent).toContain('Role: STAFFING_MANAGER');
  });

  it('keeps the connection state as h2 with its action and leaves the unconfirmed sign-out notice to the shell (SPEC-03-AC-39, -40)', () => {
    const error = render('error').el;
    expect(error.querySelector('h2')?.textContent).toBe('Connection unavailable');
    expect(error.querySelector('button')?.textContent).toBe('Retry');
    TestBed.resetTestingModule();
    const unconfirmed = render('signout-unconfirmed').el;
    expect(unconfirmed.textContent).not.toContain('Could not confirm sign-out');
    expect(unconfirmed.textContent).not.toContain('Mara Klein');
  });

  it('links to shift coverage (SPEC-04-AC-37)', () => {
    expect(render('authenticated').el.querySelector('a')?.getAttribute('href')).toBe('/coverage');
  });

  it('shows access denied without signing out (SPEC-03-AC-41)', () => {
    const { auth, fixture, el } = render('authenticated');
    auth.error.set('access');
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toBe('Access denied.');
    expect(auth.status()).toBe('authenticated');
    expect(el.querySelector('h2')?.textContent).toContain('Welcome');
  });
});
