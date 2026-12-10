import { Component, ElementRef, OnDestroy, afterNextRender, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { AuthSession } from '../../shared/api/auth-session';
import { ReturnTarget } from '../../shared/api/return-target';
import { API_MODE } from '../../shared/mode/api-mode';
import { MockPill } from '../../shared/mode/mock-pill';
import { InlineMessage } from '../../shared/ui/inline-message';

@Component({ selector: 'app-sign-in', imports: [FormField, InlineMessage, MockPill], templateUrl: './sign-in.html', styleUrl: './sign-in.css' })
export class SignIn implements OnDestroy {
  protected readonly auth = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly returnTarget = inject(ReturnTarget);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private watcher: number | undefined;
  protected readonly mock = inject(API_MODE) === 'mock';
  protected readonly model = signal({ username: '', password: '' });
  protected readonly loginForm = form(this.model, (path) => {
    required(path.username, { message: 'Enter your username.' });
    validate(path.username, ({ value }) => value().trim() ? undefined : { kind: 'blank', message: 'Enter your username.' });
    required(path.password, { message: 'Enter your password.' });
  });
  protected readonly reveal = signal(false);
  /** Counts the refused attempts: each one renders its message anew, so that the same text is announced again. */
  protected readonly refusals = signal(0);
  /** A sign-in is running, or has succeeded and the next page is still loading: the button stays as it is. */
  protected readonly pending = computed(() => this.auth.busy() || this.auth.status() === 'authenticated');
  /** Both fields filled and within their limits: only then can the form be submitted (SPEC-02 R3). */
  protected readonly valid = computed(() => {
    const { username, password } = this.model();
    return !!username.trim() && username.length <= 100 && !!password && password.length <= 200;
  });

  constructor() {
    // Browsers and password managers may fill the fields without an `input` event; read them in that case (SPEC-02-AC-59).
    afterNextRender(() => {
      this.syncFilledFields();
      this.watcher = window.setInterval(() => this.syncFilledFields(), 250);
    });
  }

  ngOnDestroy(): void {
    window.clearInterval(this.watcher);
    this.model.update((value) => ({ ...value, password: '' }));
  }

  /** Takes over what a field holds when the form model is still empty for it. */
  private syncFilledFields(): void {
    // Not while a login runs or after it has succeeded: the model's cleared password must not be copied back.
    if (this.auth.busy() || this.auth.status() === 'authenticated') return;
    const username = this.host.nativeElement.querySelector<HTMLInputElement>('#username');
    const password = this.host.nativeElement.querySelector<HTMLInputElement>('#password');
    const current = this.model();
    const next = { username: current.username || username?.value || '', password: current.password || password?.value || '' };
    if (next.username !== current.username || next.password !== current.password) this.model.set(next);
  }

  /** Enter in a field submits a valid form even when the browser's own implicit submission is blocked by the disabled button. */
  protected enter(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    // A held key repeats and an IME confirms with Enter: neither is a submit.
    if ((event as KeyboardEvent).repeat || (event as KeyboardEvent).isComposing) return;
    this.syncFilledFields();
    void this.submit(event);
  }
  protected usernameError(): string | null { return this.model().username.length > 100 ? 'Username must be 100 characters or fewer.' : null; }
  protected passwordError(): string | null { return this.model().password.length > 200 ? 'Password must be 200 characters or fewer.' : null; }
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.pending() || !this.valid()) return;
    await submit(this.loginForm, async () => {
      const { username, password } = this.model();
      const success = await this.auth.login(username.trim(), password);
      if (!success) this.refusals.update((count) => count + 1);
      else {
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
