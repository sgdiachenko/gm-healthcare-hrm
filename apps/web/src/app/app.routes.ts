import { inject } from '@angular/core';
import { Routes, Router } from '@angular/router';
import { AuthSession } from './shared/api/auth-session';
import { SignIn } from './features/auth/sign-in';
import { SessionLanding } from './features/auth/session-landing';

export const routes: Routes = [
  { path: 'sign-in', component: SignIn, canActivate: [async () => {
    const auth = inject(AuthSession);
    const router = inject(Router);
    await auth.initialize();
    return auth.status() === 'authenticated' || auth.status() === 'signout-unconfirmed'
      ? router.parseUrl('/home') : true;
  }] },
  { path: 'home', component: SessionLanding, canActivate: [async () => {
    const auth = inject(AuthSession);
    const router = inject(Router);
    await auth.initialize();
    return auth.status() === 'anonymous' ? router.parseUrl('/sign-in') : true;
  }] },
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: '**', redirectTo: 'home' },
];
