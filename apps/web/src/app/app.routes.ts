import { inject } from '@angular/core';
import { CanActivateFn, Routes, Router } from '@angular/router';
import { AuthSession } from './shared/api/auth-session';
import { ReturnTarget } from './shared/api/return-target';
import { SignIn } from './features/auth/sign-in';
import { SessionLanding } from './features/auth/session-landing';
import { Shell } from './shell/shell';

/** Display navigation only: the server stays the authorization boundary (ADR-0006). */
export const authenticatedGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthSession);
  const router = inject(Router);
  const returnTarget = inject(ReturnTarget);
  await auth.initialize();
  if (auth.status() !== 'anonymous') return true;
  returnTarget.retain(state.url);
  return router.parseUrl('/sign-in');
};

export const signInGuard: CanActivateFn = async () => {
  const auth = inject(AuthSession);
  const router = inject(Router);
  await auth.initialize();
  return auth.status() === 'authenticated' || auth.status() === 'signout-unconfirmed'
    ? router.parseUrl('/home') : true;
};

export const routes: Routes = [
  { path: 'sign-in', title: 'Sign in', component: SignIn, canActivate: [signInGuard] },
  {
    path: '',
    component: Shell,
    canActivate: [authenticatedGuard],
    canActivateChild: [authenticatedGuard],
    children: [
      { path: 'home', title: 'Home', component: SessionLanding },
      { path: 'coverage', title: 'Shift coverage', loadComponent: () => import('./features/coverage/coverage-page').then((m) => m.CoveragePage) },
      { path: '', pathMatch: 'full', redirectTo: 'home' },
    ],
  },
  { path: '**', redirectTo: 'home' },
];
