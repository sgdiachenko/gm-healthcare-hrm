import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { AuthSession } from '../../shared/api/auth-session';
import { API_MODE, ApiMode } from '../../shared/mode/api-mode';
import { SignIn } from './sign-in';

function render(mode: ApiMode): HTMLElement {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTanStackQuery(() => new QueryClient()), { provide: API_MODE, useValue: mode }],
  });
  TestBed.inject(AuthSession).status.set('anonymous');
  const fixture = TestBed.createComponent(SignIn);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SignIn mode text', () => {
  it('shows the Mock pill and the explanation sentence, without the old label, in mock (SPEC-03-AC-19, -47)', () => {
    const el = render('mock');
    expect(el.querySelectorAll('app-mock-pill .pill').length).toBe(1);
    const row = el.querySelector('.demo-note .mock-row')!;
    expect(row.querySelector('.pill')?.textContent?.trim()).toBe('Mock data');
    expect(row.textContent).toContain('Demo environment. All staff records are synthetic. Session and responses are simulated.');
    expect(el.textContent).toContain('Session and responses are simulated. This demo does not prove persistence or authorization.');
    expect(el.textContent).not.toContain('Mock demo mode');
    expect(el.textContent).not.toMatch(/API mode:|API:/);
  });

  it('shows no mode indicator at all in live (SPEC-03-AC-17, -48)', () => {
    const el = render('live');
    expect(el.querySelector('app-mock-pill .pill')).toBeNull();
    expect(el.textContent).not.toMatch(/mock|live api mode|api mode|API:/i);
    expect(el.textContent).toContain('Demo environment. All staff records are synthetic.');
  });
});
