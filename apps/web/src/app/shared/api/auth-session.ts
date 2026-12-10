import { LiveAnnouncer } from '@angular/cdk/a11y';
import { DOCUMENT, DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { hashKey, injectQuery, QueryClient, skipToken, type Query } from '@tanstack/angular-query';
import { GMHealthcareHRMAPIService } from './generated/client/hrm-api';
import type { Session } from './generated/client/model';
import { GetSession200Response } from './generated/zod/hrm-api.zod';
import { API_MODE } from '../mode/api-mode';
import { ReturnTarget } from './return-target';

export type AuthStatus = 'checking' | 'anonymous' | 'authenticated' | 'error' | 'signout-unconfirmed';
export type AuthError = 'credentials' | 'csrf' | 'access' | 'unavailable' | null;
/** Why principal-scoped state is dropped: the user signed out, the session ended, or another principal took over. */
export type PrincipalDiscard = 'signed-out' | 'session-ended' | 'replaced';

/** The only query that survives a principal change. Every other query is principal-scoped. */
export const authSessionKey = ['auth', 'session'] as const;
const authSessionHash = hashKey(authSessionKey);
const principalScoped = (query: Query) => query.queryHash !== authSessionHash;
const roleSet = (session: Session) => [...session.roles].sort().join(',');
const samePrincipal = (a: Session, b: Session) => a.userId === b.userId && roleSet(a) === roleSet(b);

@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly client = inject(GMHealthcareHRMAPIService);
  private readonly router = inject(Router);
  private readonly queryClient = inject(QueryClient);
  private readonly apiMode = inject(API_MODE);
  private readonly returnTarget = inject(ReturnTarget);
  private readonly announcer = inject(LiveAnnouncer);
  // TanStack never fetches the session itself: the adapter reads it and writes it with setQueryData,
  // so every write passes the principal check in applySession().
  private readonly sessionQuery = injectQuery<Session | null>(() => ({
    queryKey: authSessionKey,
    queryFn: skipToken,
    retry: false,
    staleTime: 0,
  }));
  readonly status = signal<AuthStatus>('checking');
  readonly principal = computed<Session | null>(() => this.sessionQuery.data() ?? null);
  readonly error = signal<AuthError>(null);
  readonly busy = signal(false);
  private initialized?: Promise<void>;
  private revalidating?: Promise<void>;
  /** Bumped by every login, logout, restore, clear and principal change; late answers of an earlier epoch are ignored. */
  private epoch = 0;
  private csrfReady = false;
  private readonly discardListeners = new Set<(cause: PrincipalDiscard) => void>();

  constructor() {
    // Another tab or browser can end or replace this cookie session; re-read it when this tab becomes active.
    const document = inject(DOCUMENT);
    const view = document.defaultView;
    const check = () => { if (document.visibilityState === 'visible') void this.revalidate(); };
    document.addEventListener('visibilitychange', check);
    view?.addEventListener('focus', check);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', check);
      view?.removeEventListener('focus', check);
    });
  }

  initialize(): Promise<void> { return this.initialized ??= this.restore(); }

  private async restore(): Promise<void> {
    this.newEpoch();
    this.status.set('checking');
    try {
      await this.csrf();
      if (this.apiMode === 'mock') { this.status.set('anonymous'); return; }
      await this.readSession();
    } catch (error) {
      if (this.code(error) === 'AUTHENTICATION_REQUIRED') this.clear();
      else this.status.set('error');
    }
  }

  async retryRestore(): Promise<void> {
    const shown = this.router.url;
    this.initialized = undefined;
    await this.initialize();
    if (this.status() === 'anonymous') {
      this.returnTarget.retain(shown);
      await this.router.navigateByUrl('/sign-in');
    }
  }

  private async csrf(): Promise<void> {
    await firstValueFrom(this.client.getCsrfToken());
    this.csrfReady = true;
  }

  private async fetchSession(): Promise<Session> {
    return GetSession200Response.parse(await firstValueFrom(this.client.getSession()));
  }

  private applySession(next: Session): void {
    // SPEC-02-AC-22: discard the previous principal's cache before the new principal is rendered.
    // Mounted views are reset so they refetch under the new cookie instead of keeping the old data.
    // A role change for the same user also changes what data is in scope, so it counts as a new principal.
    const previous = this.principal();
    if (previous && !samePrincipal(previous, next)) {
      this.epoch += 1;
      this.discard('replaced');
      this.clearPrincipal({ resetActive: true });
    }
    else if (!previous) this.clearPrincipal();
    this.queryClient.setQueryData(authSessionKey, next);
    this.status.set('authenticated');
    this.error.set(null);
  }

  private async readSession(): Promise<void> { this.applySession(await this.fetchSession()); }

  /** Re-reads the server session while signed in; applies the result only if no login or logout started meanwhile. */
  revalidate(): Promise<void> {
    if (this.revalidating) return this.revalidating;
    if (this.status() !== 'authenticated' || this.busy()) return Promise.resolve();
    const started = this.epoch;
    const stillCurrent = () => this.epoch === started && this.status() === 'authenticated' && !this.busy();
    this.revalidating = (async () => {
      try {
        const next = await this.fetchSession();
        if (stillCurrent()) this.applySession(next);
      } catch (error) {
        // Other failures keep the current view; the next protected request reports them.
        if (this.code(error) === 'AUTHENTICATION_REQUIRED' && stillCurrent()) this.handleProtectedError(error);
      } finally { this.revalidating = undefined; }
    })();
    return this.revalidating;
  }

  async login(username: string, password: string): Promise<boolean> {
    if (this.busy()) return false;
    this.newEpoch();
    // An earlier failure stays on screen until this attempt has its answer, so that the form does not move.
    this.busy.set(true);
    try {
      if (!this.csrfReady) await this.csrf();
      await firstValueFrom(this.client.login({ username, password }, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }));
      this.clearPrincipal();
      this.csrfReady = false;
      await this.csrf();
      await this.readSession();
      this.error.set(null);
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
    this.newEpoch();
    this.busy.set(true);
    this.returnTarget.discard();
    this.discard('signed-out');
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
    if (code === 'AUTHENTICATION_REQUIRED') {
      // Not after the user's own sign-out: that view is not one to return to.
      if (this.status() !== 'signout-unconfirmed') this.returnTarget.retain(this.router.url);
      this.clear();
      void this.router.navigateByUrl('/sign-in');
    }
    else if (code === 'ACCESS_DENIED') this.error.set('access');
    else { this.error.set('unavailable'); this.status.set('error'); }
  }

  /** Lets a feature drop what it holds for the principal outside the query cache; returns the way to stop listening. */
  onPrincipalDiscard(listener: (cause: PrincipalDiscard) => void): () => void {
    this.discardListeners.add(listener);
    return () => this.discardListeners.delete(listener);
  }

  /** A rejected write left a stale CSRF token behind; the next write needs a new one. A failure shows with that write. */
  async refreshCsrf(): Promise<void> {
    this.csrfReady = false;
    try { await this.csrf(); } catch { /* read again before the next sign-in or sign-out */ }
  }

  /** Identifies the authentication state a request was sent under. */
  authEpoch(): number { return this.epoch; }

  private newEpoch(): void { this.epoch += 1; this.revalidating = undefined; }

  /**
   * Drops principal-scoped state. In-flight fetches are cancelled so they cannot land afterwards. On a user switch,
   * queries with mounted observers are reset (and refetch as the new user); otherwise they are removed, because
   * sign-out and an ended session route away from protected views and a refetch would only answer 401.
   * The session query is emptied, not removed: its observer drives principal().
   */
  private clearPrincipal({ resetActive = false } = {}): void {
    if (resetActive) {
      // Reset first: cancelling would revert mounted views to the previous principal's data before the reset.
      void this.queryClient.resetQueries({ predicate: principalScoped, type: 'active' });
      void this.queryClient.cancelQueries({ predicate: principalScoped, type: 'inactive' });
      this.queryClient.removeQueries({ predicate: principalScoped, type: 'inactive' });
    } else {
      void this.queryClient.cancelQueries({ predicate: principalScoped });
      this.queryClient.removeQueries({ predicate: principalScoped });
    }
    this.queryClient.getMutationCache().clear();
    // The live region outlives the views; an empty announcement also drops one that is still pending.
    void this.announcer.announce('');
    this.queryClient.setQueryData<Session | null>(authSessionKey, null);
  }
  private clear(): void { this.newEpoch(); this.discard('session-ended'); this.clearPrincipal(); this.status.set('anonymous'); this.error.set(null); }
  private discard(cause: PrincipalDiscard): void { for (const listener of this.discardListeners) listener(cause); }
  private code(error: unknown): string | undefined {
    if (!(error instanceof HttpErrorResponse)) return undefined;
    const body = error.error as { code?: unknown } | null;
    return typeof body?.code === 'string' ? body.code : undefined;
  }
}
