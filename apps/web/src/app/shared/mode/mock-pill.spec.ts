import { ComponentFixture, TestBed } from '@angular/core/testing';
import { API_MODE, ApiMode } from './api-mode';
import { MOCK_PILL_NAME, MOCK_PILL_TIP, MockPill } from './mock-pill';

function render(mode: ApiMode): ComponentFixture<MockPill> {
  TestBed.configureTestingModule({ providers: [{ provide: API_MODE, useValue: mode }] });
  const fixture = TestBed.createComponent(MockPill);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  return fixture;
}

describe('MockPill', () => {
  afterEach(() => document.body.replaceChildren());

  it('renders nothing in live mode (SPEC-03-AC-17, -48)', () => {
    const fixture = render('live');
    expect(fixture.nativeElement.querySelector('.pill')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('');
  });

  it('shows the short "Mock data" label with the full disclosure as its accessible name (SPEC-03-AC-16)', () => {
    const fixture = render('mock');
    const pill = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.pill')!;
    expect(pill.textContent?.trim()).toBe('Mock data');
    expect(pill.getAttribute('aria-label')).toBe(MOCK_PILL_NAME);
    expect(pill.getAttribute('role')).toBe('status');
    expect(pill.tabIndex).toBe(0);
  });

  it('shows the tooltip on focus and Escape dismisses it without moving focus (SPEC-03-AC-16, -49)', () => {
    const fixture = render('mock');
    const pill = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.pill')!;
    pill.focus();
    fixture.detectChanges();
    expect(pill.querySelector('.tip')?.textContent?.trim()).toBe(MOCK_PILL_TIP);
    pill.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(pill.querySelector('.tip')).toBeNull();
    expect(document.activeElement).toBe(pill);
  });

  it('shows the tooltip on hover', () => {
    const fixture = render('mock');
    const pill = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.pill')!;
    pill.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(pill.querySelector('.tip')).not.toBeNull();
  });
});
