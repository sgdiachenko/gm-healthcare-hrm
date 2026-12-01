import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { injectQuery, QueryClient } from '@tanstack/angular-query';
import { GMHealthcareHRMAPIService } from './generated/client/hrm-api';
import type { Session } from './generated/client/model';
import { GetSession200Response } from './generated/zod/hrm-api.zod';
import { environment } from '../../../environments/environment';

export type AuthStatus = 'checking' | 'anonymous' | 'authenticated' | 'error' | 'signout-unconfirmed';
export type AuthError = 'credentials' | 'csrf' | 'access' | 'unavailable' | null;

@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly client = inject(GMHealthcareHRMAPIService);
  private readonly router = inject(Router);
  private readonly queryClient = inject(QueryClient);
  private readonly sessionQuery = injectQuery(() => ({
    queryKey: ['auth', 'session'] as const,
    queryFn: async () => GetSession200Response.parse(await firstValueFrom(this.client.getSession())),
    enabled: false,
    retry: false,
    staleTime: 0,
  }));
  readonly status = signal<AuthStatus>('checking');
  readonly principal = computed<Session | null>(() => this.sessionQuery.data() ?? null);
  readonly error = signal<AuthError>(null);
  readonly busy = signal(false);
  private initialized?: Promise<void>;
  private csrfReady = false;

  initialize(): Promise<void> { return this.initialized ??= this.restore(); }

  private async restore(): Promise<void> {
    this.status.set('checking');
    try {
      await this.csrf();
      if (environment.mock) { this.status.set('anonymous'); return; }
      await this.readSession();
    } catch (error) {
      if (this.code(error) === 'AUTHENTICATION_REQUIRED') this.clear();
      else this.status.set('error');
    }
  }

  async retryRestore(): Promise<void> {
    this.initialized = undefined;
    await this.initialize();
    if (this.status() === 'anonymous') await this.router.navigateByUrl('/sign-in');
  }

  private async csrf(): Promise<void> {
    await firstValueFrom(this.client.getCsrfToken());
    this.csrfReady = true;
  }

  private async readSession(): Promise<void> {
    const previousUserId = this.principal()?.userId;
    const result = await this.sessionQuery.refetch();
    if (result.error) throw result.error;
    const next = result.data;
    if (!next) throw new Error('Session response is empty');
    if (previousUserId !== next.userId) this.clearPrincipal();
    // A different principal is refetched after the previous cache is discarded.
    this.queryClient.setQueryData(['auth', 'session'], next);
    this.status.set('authenticated');
    this.error.set(null);
  }

  async login(username: string, password: string): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true); this.error.set(null);
    try {
      if (!this.csrfReady) await this.csrf();
      await firstValueFrom(this.client.login({ username, password }, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }));
      this.clearPrincipal();
      this.csrfReady = false;
      await this.csrf();
      await this.readSession();
      return true;
    } catch (error) {
      const code = this.code(error);
      if (code === 'CSRF_INVALID') {
        this.csrfReady = false;
        try { await this.csrf(); } catch { this.status.set('error'); this.error.set('unavailable'); return false; }
        this.error.set('csrf');
      } else if (code === 'AUTHENTICATION_FAILED') this.error.set('credentials');
      else if (code === 'ACCESS_DENIED') this.error.set('access');
      else { this.status.set('error'); this.error.set('unavailable'); }
      return false;
    } finally { this.busy.set(false); }
  }

  async logout(): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.clearPrincipal(); this.status.set('signout-unconfirmed');
    try {
      if (!this.csrfReady) await this.csrf();
      await firstValueFrom(this.client.logout());
      this.csrfReady = false;
      this.status.set('anonymous');
      this.error.set(null);
      try { await this.csrf(); }
      catch { this.csrfReady = false; }
      return true;
    } catch (error) {
      if (this.code(error) === 'CSRF_INVALID') {
        this.csrfReady = false;
        try { await this.csrf(); this.error.set('csrf'); }
        catch { this.error.set('unavailable'); }
      } else this.error.set('unavailable');
      return false;
    } finally { this.busy.set(false); }
  }

  handleProtectedError(error: unknown): void {
    const code = this.code(error);
    if (code === 'AUTHENTICATION_REQUIRED') { this.clear(); void this.router.navigateByUrl('/sign-in'); }
    else if (code === 'ACCESS_DENIED') this.error.set('access');
    else { this.error.set('unavailable'); this.status.set('error'); }
  }

  private clearPrincipal(): void {
    this.queryClient.removeQueries();
  }
  private clear(): void { this.clearPrincipal(); this.status.set('anonymous'); this.error.set(null); }
  private code(error: unknown): string | undefined {
    if (!(error instanceof HttpErrorResponse)) return undefined;
    const body = error.error as { code?: unknown } | null;
    return typeof body?.code === 'string' ? body.code : undefined;
  }
}
