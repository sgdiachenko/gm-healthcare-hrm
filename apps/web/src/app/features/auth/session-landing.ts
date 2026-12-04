import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthSession } from '../../shared/api/auth-session';

/** Temporary protected landing. Frame, title, identity, Sign out and the unconfirmed sign-out notice live in the shell. */
@Component({ selector: 'app-session-landing', imports: [RouterLink], templateUrl: './session-landing.html', styleUrl: './session-landing.css' })
export class SessionLanding {
  protected readonly auth = inject(AuthSession);
  protected async retry(): Promise<void> { await this.auth.retryRestore(); }
}
