import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { AuthSession } from '../../shared/api/auth-session';
import { API_MODE } from '../../shared/mode/api-mode';
import { SignIn } from './sign-in';

function render() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTanStackQuery(() => new QueryClient()), { provide: API_MODE, useValue: 'live' }],
  });
  const auth = TestBed.inject(AuthSession);
  auth.status.set('anonymous');
  const fixture = TestBed.createComponent(SignIn);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const type = async (selector: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { auth, el, type, button: () => el.querySelector<HTMLButtonElement>('button.primary-button')! };
}

describe('SignIn submit state (SPEC-02 R3)', () => {
  it('disables the button until both fields are filled, and enables it after (AC-4, AC-7)', async () => {
    const { el, type, button } = render();
    expect(button().disabled).toBe(true);
    await type('#username', 'mara');
    expect(button().disabled).toBe(true);
    await type('#password', 'demo-pass-2026');
    expect(button().disabled).toBe(false);
    await type('#username', '   ');
    expect(button().disabled).toBe(true);
    expect(el.querySelector('.field-error')?.textContent?.trim()).toBe('');
  });

  it('says what is too long and keeps the button disabled (AC-4)', async () => {
    const { el, type, button } = render();
    await type('#username', 'x'.repeat(101));
    await type('#password', 'demo');
    expect(button().disabled).toBe(true);
    expect(el.textContent).toContain('Username must be 100 characters or fewer.');
    await type('#username', 'mara');
    await type('#password', 'y'.repeat(201));
    expect(button().disabled).toBe(true);
    expect(el.textContent).toContain('Password must be 200 characters or fewer.');
  });

  it('takes over autofilled values that came without an input event, and Enter then signs in (SPEC-02-AC-59)', async () => {
    const { auth, el, button } = render();
    const login = vi.spyOn(auth, 'login').mockResolvedValue(false);
    el.querySelector<HTMLInputElement>('#username')!.value = 'mara';
    const password = el.querySelector<HTMLInputElement>('#password')!;
    password.value = 'demo-pass-2026';
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(button().disabled).toBe(false);
    password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(login).toHaveBeenCalledWith('mara', 'demo-pass-2026');
  });

  it('lets Enter sign in at once, before the next look at the fields', async () => {
    const { auth, el } = render();
    const login = vi.spyOn(auth, 'login').mockResolvedValue(false);
    el.querySelector<HTMLInputElement>('#username')!.value = 'mara';
    const password = el.querySelector<HTMLInputElement>('#password')!;
    password.value = 'demo-pass-2026';
    password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(login).toHaveBeenCalledTimes(1);
  });

  it('does not sign in again for a held Enter or an IME confirmation (SPEC-02-AC-57)', async () => {
    const { auth, el, type } = render();
    const login = vi.spyOn(auth, 'login').mockResolvedValue(false);
    await type('#username', 'mara');
    await type('#password', 'demo-pass-2026');
    const password = el.querySelector<HTMLInputElement>('#password')!;
    password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }));
    password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
    expect(login).not.toHaveBeenCalled();
    password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(login).toHaveBeenCalledTimes(1);
  });

  it('sends no login request for an invalid form, also by the form submit that Enter causes', async () => {
    const { auth, el, type } = render();
    const login = vi.spyOn(auth, 'login').mockResolvedValue(false);
    await type('#username', 'mara');
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(login).not.toHaveBeenCalled();
    await type('#password', 'demo-pass-2026');
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(login).toHaveBeenCalledWith('mara', 'demo-pass-2026');
  });
});

describe('while a sign-in is pending (SPEC-02-AC-8, -9, -56)', () => {
  it('says so in the disabled button, adds no visible line, and takes no second submit', async () => {
    const { auth, el, type, button } = render();
    const login = vi.spyOn(auth, 'login').mockImplementation(() => { auth.busy.set(true); return new Promise<boolean>(() => undefined); });
    await type('#username', 'mara');
    await type('#password', 'demo-pass-2026');
    const status = () => el.querySelector('form [role=status]')!;
    expect(status().textContent).toBe('');
    const submit = () => el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    submit();
    submit();
    el.querySelector<HTMLInputElement>('#password')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    expect(login).toHaveBeenCalledTimes(1);
    expect(button().disabled).toBe(true);
    expect(button().textContent!.trim()).toBe('Signing in…');
    // Announced to a screen reader, taking no room on screen.
    expect(status().textContent).toBe('Signing in…');
    expect(status().classList).toContain('sr-only');
    expect(el.textContent).not.toContain('Please wait');
  });

  it('stays pending after success until the next page is there', async () => {
    const { auth, button } = render();
    auth.status.set('authenticated');
    TestBed.tick();
    expect(button().disabled).toBe(true);
    expect(button().textContent!.trim()).toBe('Signing in…');
  });
});

describe('an earlier failure while the next attempt runs', () => {
  it('stays on screen until the new answer, and the same failure is announced again', async () => {
    const { auth, el, type } = render();
    const http = TestBed.inject(HttpTestingController);
    await type('#username', 'mara');
    await type('#password', 'wrong');
    const alert = () => [...el.querySelectorAll('form app-inline-message')];
    const settle = async () => { await new Promise((resolve) => setTimeout(resolve)); TestBed.tick(); };
    const submit = async () => { el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); await settle(); };
    const refuse = async () => {
      http.match((r) => r.url.endsWith('/auth/csrf')).forEach((r) => r.flush(null, { status: 204, statusText: 'No Content' }));
      await settle();
      http.expectOne((r) => r.url.endsWith('/auth/login')).flush({ code: 'AUTHENTICATION_FAILED' }, { status: 401, statusText: 'Unauthorized' });
      await settle();
    };
    await submit();
    await refuse();
    const first = alert();
    expect(first).toHaveLength(1);
    await submit();
    expect(auth.busy()).toBe(true);
    expect(alert(), 'nothing disappears while the attempt runs').toEqual(first);
    await refuse();
    expect(alert()).toHaveLength(1);
    // A new element, so that a screen reader says it again.
    expect(alert()[0]).not.toBe(first[0]);
  });
});

describe('a refused or failed sign-in (SPEC-02 R4)', () => {
  const values = (el: HTMLElement) => ['#username', '#password'].map((id) => el.querySelector<HTMLInputElement>(id)!.value);
  const settle = async () => { await new Promise((resolve) => setTimeout(resolve)); TestBed.tick(); };

  it.each([
    [401, 'AUTHENTICATION_FAILED', 'Sign-in failed', 'Check your username and password, then try again.'],
    [403, 'CSRF_INVALID', 'Your security token expired', 'It has been refreshed. Select Sign in to retry.'],
    [403, 'ACCESS_DENIED', 'Access denied', 'Sign-in is not allowed. Contact your administrator if you need access.'],
    [503, 'SERVICE_TEMPORARILY_UNAVAILABLE', 'The service is unavailable', 'Your sign-in status could not be confirmed.'],
  ])('shows %i %s as an alert with a title and a text, and keeps what was typed (AC-60–63)', async (status, code, title, text) => {
    const { auth, el, type } = render();
    const http = TestBed.inject(HttpTestingController);
    const csrf = async () => { http.match((r) => r.url.endsWith('/auth/csrf')).forEach((r) => r.flush(null, { status: 204, statusText: 'No Content' })); await settle(); };
    await type('#username', 'mara');
    await type('#password', 'demo-pass-2026');
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    await csrf();
    http.expectOne((r) => r.url.endsWith('/auth/login')).flush({ code }, { status, statusText: 'Refused' });
    await settle();
    await csrf();
    const message = el.querySelector('app-inline-message')!;
    expect(message.getAttribute('role')).toBe('alert');
    // A `title` attribute on the host would show the whole box a browser tooltip that repeats the heading.
    expect(message.hasAttribute('title')).toBe(false);
    expect(message.querySelector('b')!.textContent).toBe(title);
    expect(message.querySelector('.text')!.textContent).toBe(text);
    if (status === 503) {
      // The session is unknown, so the fields are hidden until Retry has answered (AC-27).
      expect(el.querySelector('form')).toBeNull();
      vi.spyOn(auth, 'retryRestore').mockImplementation(async () => { auth.error.set(null); auth.status.set('anonymous'); });
      message.querySelector('button')!.click();
      await settle();
    }
    expect(values(el)).toEqual(['mara', 'demo-pass-2026']);
  });
});
