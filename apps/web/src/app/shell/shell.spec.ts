import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { AuthSession, AuthStatus, authSessionKey } from '../shared/api/auth-session';
import { API_MODE, ApiMode } from '../shared/mode/api-mode';
import { AppTitleStrategy } from './app-title-strategy';
import { Shell, initialsOf } from './shell';

@Component({ template: '' })
class Page {}

function setup(status: AuthStatus, options: { name?: string; mode?: ApiMode } = {}) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(), provideTanStackQuery(() => new QueryClient()),
      provideRouter([{ path: 'home', title: 'Home', component: Page }, { path: 'plain', component: Page }, { path: 'sign-in', component: Page }]),
      { provide: TitleStrategy, useExisting: AppTitleStrategy },
      { provide: API_MODE, useValue: options.mode ?? 'live' },
    ],
  });
  const auth = TestBed.inject(AuthSession);
  auth.status.set(status);
  if (status === 'authenticated') {
    TestBed.inject(QueryClient).setQueryData(authSessionKey, { userId: 'u1', displayName: options.name ?? 'Mara Klein (demo)', roles: ['STAFFING_MANAGER'] });
  }
  const fixture = TestBed.createComponent(Shell);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, auth, router: TestBed.inject(Router) };
}

const signOutButtons = (el: HTMLElement) => [...el.querySelectorAll('button')].filter((b) => /sign out|signing out/i.test(b.textContent ?? ''));

describe('Shell', () => {
  afterEach(() => document.body.replaceChildren());

  it('has one header, one main, an empty sidebar region with no nav, and a skip link first (SPEC-03-AC-5..7)', () => {
    const { el } = setup('authenticated');
    expect(el.querySelectorAll('header').length).toBe(1);
    expect(el.querySelectorAll('main').length).toBe(1);
    const sidebar = el.querySelector('[data-region="sidebar"]')!;
    expect(sidebar.children.length).toBe(0);
    expect(el.querySelector('nav')).toBeNull();
    const firstLink = el.querySelector('a')!;
    expect(firstLink.getAttribute('href')).toBe('#main');
    expect(firstLink.textContent).toContain('Skip to main content');
  });

  it('shows the logo link as "GM HWM, home" to the default destination (SPEC-03-AC-8)', () => {
    const { el } = setup('authenticated');
    const brand = el.querySelector<HTMLAnchorElement>('.brand')!;
    expect(brand.getAttribute('aria-label')).toBe('GM HWM, home');
    expect(brand.getAttribute('href')).toBe('/coverage');
  });

  it('renders the route title as the single h1 and none when the route has no title (SPEC-03-AC-24, -25)', async () => {
    const { fixture, el, router } = setup('authenticated');
    await router.navigateByUrl('/home');
    fixture.detectChanges();
    expect(el.querySelector('header h1')?.textContent).toBe('Home');
    await router.navigateByUrl('/plain');
    fixture.detectChanges();
    expect(el.querySelector('h1')).toBeNull();
  });

  it('shows display name and role as text, never as markup, and no department (SPEC-03-AC-11, -14)', () => {
    const { el } = setup('authenticated', { name: '<img src=x onerror=alert(1)>' });
    expect(el.querySelector('header img[src="x"]')).toBeNull();
    expect(el.querySelector('.name')?.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(el.querySelector('.role')?.textContent).toBe('Staffing manager');
    expect(el.querySelector('.who')?.getAttribute('aria-label')).toBe('<img src=x onerror=alert(1)>, Staffing manager');
    expect(el.textContent).not.toMatch(/department/i);
  });

  it('shows a decorative initials avatar before the name and an icon on the Sign out button (SPEC-03-AC-11, -13)', () => {
    const { el } = setup('authenticated');
    const avatar = el.querySelector('.who .avatar')!;
    expect(avatar.textContent?.trim()).toBe('MK');
    expect(avatar.getAttribute('aria-hidden')).toBe('true');
    const icon = signOutButtons(el)[0].querySelector('svg')!;
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(signOutButtons(el)[0].textContent?.trim()).toBe('Sign out');
  });

  it('derives initials from the first and last name and ignores a parenthetical', () => {
    expect(initialsOf('Mara Klein (demo)')).toBe('MK');
    expect(initialsOf('Anna Maria Becker')).toBe('AB');
    expect(initialsOf('Ida')).toBe('I');
    expect(initialsOf('<img src=x>')).toBe('IS');
    expect(initialsOf('')).toBe('');
  });

  it('shows exactly one direct Sign out button for a confirmed session (SPEC-03-AC-13)', () => {
    expect(signOutButtons(setup('authenticated').el).length).toBe(1);
  });

  it.each<AuthStatus>(['checking', 'error', 'signout-unconfirmed'])('hides identity and Sign out in %s (SPEC-03-AC-12)', (status) => {
    const { el } = setup(status);
    expect(el.querySelector('.who')).toBeNull();
    expect(signOutButtons(el).length).toBe(0);
  });

  it('calls logout once and goes to /sign-in on success (SPEC-03-AC-20)', async () => {
    const { el, auth, router, fixture } = setup('authenticated');
    const logout = vi.spyOn(auth, 'logout').mockResolvedValue(true);
    signOutButtons(el)[0].click();
    await fixture.whenStable();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(router.url).toBe('/sign-in');
  });

  it('stays put when sign-out is not confirmed (SPEC-03-AC-23, unit part)', async () => {
    const { el, auth, router, fixture } = setup('authenticated');
    vi.spyOn(auth, 'logout').mockResolvedValue(false);
    await router.navigateByUrl('/home');
    signOutButtons(el)[0].click();
    await fixture.whenStable();
    expect(router.url).toBe('/home');
  });

  it('disables the button and says "Signing out…" while pending (SPEC-03-AC-21)', () => {
    const { el, auth, fixture } = setup('authenticated');
    auth.busy.set(true);
    fixture.detectChanges();
    const button = signOutButtons(el)[0];
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Signing out…');
  });

  it('keeps a disabled "Signing out…" button without identity while the request is pending, then hides it (SPEC-03-AC-12, -21)', () => {
    const { el, auth, fixture } = setup('signout-unconfirmed');
    expect(signOutButtons(el).length).toBe(0);
    auth.busy.set(true);
    fixture.detectChanges();
    const button = signOutButtons(el)[0];
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Signing out…');
    expect(el.querySelector('.who')).toBeNull();
    auth.busy.set(false);
    fixture.detectChanges();
    expect(signOutButtons(el).length).toBe(0);
  });

  it('shows the unconfirmed sign-out notice with a retry on any route, not while the request is pending (SPEC-03-AC-23)', async () => {
    const { fixture, el, auth, router } = setup('signout-unconfirmed');
    await router.navigateByUrl('/plain');
    fixture.detectChanges();
    const notice = el.querySelector('main section.unconfirmed')!;
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.querySelector('h2')?.textContent).toBe('Could not confirm sign-out');
    const retry = notice.querySelector('button')!;
    expect(retry.textContent).toBe('Retry sign-out');
    const logout = vi.spyOn(auth, 'logout').mockResolvedValue(false);
    retry.click();
    expect(logout).toHaveBeenCalledTimes(1);
    auth.busy.set(true);
    fixture.detectChanges();
    expect(el.querySelector('main section.unconfirmed')).toBeNull();
  });

  it('shows no unconfirmed notice for a confirmed session or other states (SPEC-03-AC-23)', () => {
    expect(setup('authenticated').el.querySelector('.unconfirmed')).toBeNull();
    TestBed.resetTestingModule();
    document.body.replaceChildren();
    expect(setup('error').el.querySelector('.unconfirmed')).toBeNull();
  });

  it('shows the Mock pill only in mock and nothing about the mode in live (SPEC-03-AC-16, -17, -48)', () => {
    const live = setup('authenticated', { mode: 'live' }).el;
    expect(live.querySelector('app-mock-pill .pill')).toBeNull();
    expect(live.textContent).not.toMatch(/mock|live api|api mode/i);
    TestBed.resetTestingModule();
    document.body.replaceChildren();
    const mock = setup('authenticated', { mode: 'mock' }).el;
    expect(mock.querySelector('header app-mock-pill .pill')?.textContent?.trim()).toBe('Mock data');
  });

  it('activating the skip link moves focus to main (SPEC-03-AC-28)', () => {
    const { el } = setup('authenticated');
    el.querySelector<HTMLAnchorElement>('a.skip')!.click();
    expect(document.activeElement).toBe(el.querySelector('#main'));
  });

  it('does not steal focus the user already placed before the first render completes (SPEC-03-AC-27)', async () => {
    const { fixture, router } = setup('authenticated');
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    await router.navigateByUrl('/home');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(input);
  });

  it('moves focus to the h1 after navigation, or to the first heading in main when the route has no title (SPEC-03-AC-26)', async () => {
    const { fixture, el, router } = setup('authenticated');
    await router.navigateByUrl('/home');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('page-title');
    const heading = document.createElement('h2');
    heading.textContent = 'Fallback';
    el.querySelector('#main')!.appendChild(heading);
    await router.navigateByUrl('/plain');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(heading);
  });

  it('offers no control that changes the API mode (SPEC-03-AC-18)', () => {
    const { el } = setup('authenticated', { mode: 'mock' });
    expect(el.querySelectorAll('select, input[type="checkbox"], [role="switch"]').length).toBe(0);
    expect([...el.querySelectorAll('button, a')].some((control) => /mode|mock|live/i.test(control.textContent ?? ''))).toBe(false);
  });

  it('leaves focus where it is when only the query parameters change (SPEC-03-AC-53)', async () => {
    const { fixture, el, router } = setup('authenticated');
    await router.navigateByUrl('/home?week=2026-11-30');
    fixture.detectChanges();
    await fixture.whenStable();
    const control = el.querySelector<HTMLButtonElement>('button.signout')!;
    control.focus();
    await router.navigateByUrl('/home?week=2026-12-07');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(control);
    await router.navigateByUrl('/plain');
    await router.navigateByUrl('/home');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(el.querySelector('#page-title'));
  });
});
