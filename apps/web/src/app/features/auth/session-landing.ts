import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthSession } from '../../shared/api/auth-session';
import { environment } from '../../../environments/environment';

@Component({ selector: 'app-session-landing', templateUrl: './session-landing.html', styleUrl: './session-landing.css' })
export class SessionLanding {
  protected readonly auth = inject(AuthSession);
  private readonly router = inject(Router);
  protected readonly mock = environment.mock;
  protected async signOut(): Promise<void> {
    if (await this.auth.logout()) await this.router.navigateByUrl('/sign-in');
  }
  protected async retry(): Promise<void> { await this.auth.retryRestore(); }
}
