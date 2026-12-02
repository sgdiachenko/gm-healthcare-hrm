import { inject } from '@angular/core';
import { CanActivateFn, Routes, Router } from '@angular/router';
import { AuthSession } from './shared/api/auth-session';
import { SignIn } from './features/auth/sign-in';
import { SessionLanding } from './features/auth/session-landing';
import { Shell } from './shell/shell';

/** Display navigation only: the server stays the authorization boundary (ADR-0006). */
export const authenticatedGuard: CanActivateFn = async () => {
  const auth = inject(AuthSession);
  const router = inject(Router);
  await auth.initialize();
  return auth.status() === 'anonymous' ? router.parseUrl('/sign-in') : true;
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
      { path: '', pathMatch: 'full', redirectTo: 'home' },
    ],
  },
  { path: '**', redirectTo: 'home' },
];
