import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, Routes, TitleStrategy } from '@angular/router';
import { AppTitleStrategy } from './app-title-strategy';

@Component({ template: '' })
class Page {}

function setup(routes: Routes) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes), { provide: TitleStrategy, useExisting: AppTitleStrategy }] });
  return { router: TestBed.inject(Router), strategy: TestBed.inject(AppTitleStrategy), title: TestBed.inject(Title) };
}

describe('AppTitleStrategy', () => {
  it('sets "{title} - GM HWM" and exposes the title for the header (SPEC-03-AC-24)', async () => {
    const { router, strategy, title } = setup([{ path: 'home', title: 'Home', component: Page }]);
    await router.navigateByUrl('/home');
    expect(title.getTitle()).toBe('Home - GM HWM');
    expect(strategy.pageTitle()).toBe('Home');
  });

  it('applies the same rule to the sign-in route', async () => {
    const { router, title } = setup([{ path: 'sign-in', title: 'Sign in', component: Page }]);
    await router.navigateByUrl('/sign-in');
    expect(title.getTitle()).toBe('Sign in - GM HWM');
  });

  it('falls back to "GM HWM" with no header title when the route has none (SPEC-03-AC-25)', async () => {
    const { router, strategy, title } = setup([{ path: 'plain', component: Page }]);
    await router.navigateByUrl('/plain');
    expect(title.getTitle()).toBe('GM HWM');
    expect(strategy.pageTitle()).toBe('');
  });

  it('updates on every navigation', async () => {
    const { router, strategy, title } = setup([
      { path: 'a', title: 'Alpha', component: Page },
      { path: 'b', component: Page },
    ]);
    await router.navigateByUrl('/a');
    await router.navigateByUrl('/b');
    expect(strategy.pageTitle()).toBe('');
    expect(title.getTitle()).toBe('GM HWM');
  });
});
