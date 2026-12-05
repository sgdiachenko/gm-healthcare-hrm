import { Component, OnDestroy, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { AuthSession } from '../../shared/api/auth-session';
import { ReturnTarget } from '../../shared/api/return-target';
import { API_MODE } from '../../shared/mode/api-mode';
import { MockPill } from '../../shared/mode/mock-pill';

@Component({ selector: 'app-sign-in', imports: [FormField, MockPill], templateUrl: './sign-in.html', styleUrl: './sign-in.css' })
export class SignIn implements OnDestroy {
  protected readonly auth = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly returnTarget = inject(ReturnTarget);
  protected readonly mock = inject(API_MODE) === 'mock';
  protected readonly model = signal({ username: '', password: '' });
  protected readonly loginForm = form(this.model, (path) => {
    required(path.username, { message: 'Enter your username.' });
    validate(path.username, ({ value }) => value().trim() ? undefined : { kind: 'blank', message: 'Enter your username.' });
    required(path.password, { message: 'Enter your password.' });
  });
  protected readonly reveal = signal(false);
  protected readonly submitted = signal(false);

  ngOnDestroy(): void { this.model.update((value) => ({ ...value, password: '' })); }
  protected usernameError(): string | null {
    if (!this.submitted()) return null;
    if (!this.model().username.trim()) return 'Enter your username.';
    if (this.model().username.length > 100) return 'Username must be 100 characters or fewer.';
    return this.loginForm.username().errors()[0]?.message ?? null;
  }
  protected passwordError(): string | null {
    if (!this.submitted()) return null;
    if (!this.model().password) return 'Enter your password.';
    if (this.model().password.length > 200) return 'Password must be 200 characters or fewer.';
    return this.loginForm.password().errors()[0]?.message ?? null;
  }
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.auth.busy()) return;
    this.submitted.set(true);
    if (this.usernameError() || this.passwordError()) return;
    await submit(this.loginForm, async () => {
      const { username, password } = this.model();
      const success = await this.auth.login(username.trim(), password);
      if (success) {
        this.model.update((value) => ({ ...value, password: '' }));
        await this.router.navigateByUrl(this.returnTarget.consume());
      }
    });
  }
  protected async retry(): Promise<void> {
    await this.auth.retryRestore();
    if (this.auth.status() === 'authenticated') await this.router.navigateByUrl(this.returnTarget.consume());
  }
}
