import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { SignIn } from './features/auth/sign-in';
import { AuthSession } from './shared/api/auth-session';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, SignIn],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTanStackQuery(() => new QueryClient())],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('keeps the button disabled for an empty sign-in and sends no login request', async () => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('anonymous');
    const login = vi.spyOn(auth, 'login');
    const fixture = TestBed.createComponent(SignIn);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.primary-button')!.disabled).toBe(true);
    expect(login).not.toHaveBeenCalled();
  });

  it('rejects an overlong username before calling the API', async () => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('anonymous');
    const login = vi.spyOn(auth, 'login');
    const fixture = TestBed.createComponent(SignIn);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const username = root.querySelector<HTMLInputElement>('#username')!;
    const password = root.querySelector<HTMLInputElement>('#password')!;
    username.value = 'x'.repeat(101);
    username.dispatchEvent(new Event('input', { bubbles: true }));
    password.value = 'demo-password';
    password.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(root.textContent).toContain('Username must be 100 characters or fewer.');
    expect(login).not.toHaveBeenCalled();
  });

  it('rejects an overlong password before calling the API', async () => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('anonymous');
    const login = vi.spyOn(auth, 'login');
    const fixture = TestBed.createComponent(SignIn);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const username = root.querySelector<HTMLInputElement>('#username')!;
    const password = root.querySelector<HTMLInputElement>('#password')!;
    username.value = 'mara';
    username.dispatchEvent(new Event('input', { bubbles: true }));
    password.value = 'x'.repeat(201);
    password.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(root.textContent).toContain('Password must be 200 characters or fewer.');
    expect(login).not.toHaveBeenCalled();
  });

  it('allows only one pending submit and clears the password after success', async () => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('anonymous');
    let completeLogin!: (value: boolean) => void;
    const login = vi.spyOn(auth, 'login').mockImplementation(() => {
      auth.busy.set(true);
      return new Promise<boolean>((resolve) => { completeLogin = resolve; });
    });
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SignIn);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const username = root.querySelector<HTMLInputElement>('#username')!;
    const password = root.querySelector<HTMLInputElement>('#password')!;
    username.value = 'mara';
    username.dispatchEvent(new Event('input', { bubbles: true }));
    password.value = 'demo-pass-2026';
    password.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    const submit = () => root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    submit();
    await Promise.resolve();
    submit();
    expect(login).toHaveBeenCalledTimes(1);
    completeLogin(true);
    await fixture.whenStable();
    expect(password.value).toBe('');
  });

  it('clears the password when the sign-in component is destroyed', async () => {
    const auth = TestBed.inject(AuthSession);
    auth.status.set('anonymous');
    const fixture = TestBed.createComponent(SignIn);
    fixture.detectChanges();
    const password = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#password')!;
    password.value = 'demo-pass-2026';
    password.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    const formState = fixture.componentInstance as unknown as { model: () => { password: string } };
    expect(formState.model().password).toBe('demo-pass-2026');
    fixture.destroy();
    expect(formState.model().password).toBe('');
  });
});
