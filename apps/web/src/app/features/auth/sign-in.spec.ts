import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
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
