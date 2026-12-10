import { authenticatedGuard, routes } from './app.routes';
import { SignIn } from './features/auth/sign-in';
import { Shell } from './shell/shell';

describe('routes', () => {
  const layout = routes.find((route) => route.component === Shell);

  it('mounts every authenticated route under one guarded layout route (SPEC-03-AC-1, -2)', () => {
    expect(layout).toBeDefined();
    expect(layout!.canActivate?.length).toBe(1);
    expect(layout!.canActivateChild?.length).toBe(1);
    const coverage = layout!.children!.find((route) => route.path === 'coverage')!;
    expect(coverage.title).toBe('Shift coverage');
    expect(layout!.children!.some((route) => route.path === 'home')).toBe(false);
    expect(layout!.children!.find((route) => route.path === '')).toMatchObject({ pathMatch: 'full', redirectTo: 'coverage' });
    // Authentication stays on the layout; a child may only hold the navigation lock of SPEC-05-AC-43.
    for (const child of layout!.children!) expect(child.canActivate ?? []).not.toContain(authenticatedGuard);
  });

  it('keeps sign-in outside the shell with the same title rule (SPEC-03-AC-1)', () => {
    const signIn = routes.find((route) => route.path === 'sign-in')!;
    expect(signIn.component).toBe(SignIn);
    expect(signIn.title).toBe('Sign in');
    expect(layout!.children!.some((route) => route.component === SignIn)).toBe(false);
  });
});
