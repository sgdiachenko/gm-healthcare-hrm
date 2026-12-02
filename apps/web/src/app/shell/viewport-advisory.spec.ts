import { TestBed } from '@angular/core/testing';
import { ADVISORY_DISMISSED_KEY, ViewportAdvisory } from './viewport-advisory';

function stubMatchMedia(matches: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: () => ({ matches, addEventListener: () => undefined, removeEventListener: () => undefined }),
  });
}

function render() {
  const fixture = TestBed.createComponent(ViewportAdvisory);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('ViewportAdvisory', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('shows a labelled, non-alert region below 1024 CSS px (SPEC-03-AC-30)', () => {
    stubMatchMedia(true);
    const { el } = render();
    const region = el.querySelector('section')!;
    expect(region.getAttribute('role')).toBe('region');
    expect(region.getAttribute('aria-label')).toContain('1024 px');
    expect(el.querySelector('[role="alert"]')).toBeNull();
    expect(el.textContent).toContain('at least 1024 px wide');
  });

  it('is absent at 1024 CSS px and wider (SPEC-03-AC-33)', () => {
    stubMatchMedia(false);
    expect(render().el.querySelector('section')).toBeNull();
  });

  it('stores one non-personal boolean on dismissal and stays hidden after reload (SPEC-03-AC-32)', () => {
    stubMatchMedia(true);
    const first = render();
    first.el.querySelector('button')!.click();
    first.fixture.detectChanges();
    expect(first.el.querySelector('section')).toBeNull();
    expect(localStorage.getItem(ADVISORY_DISMISSED_KEY)).toBe('true');
    expect(localStorage.length).toBe(1);
    expect(render().el.querySelector('section')).toBeNull();
  });

  it('treats a throwing storage read as not dismissed (SPEC-03-AC-43)', () => {
    stubMatchMedia(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(render().el.querySelector('section')).not.toBeNull();
  });

  it('hides for the page and raises no error when the storage write throws (SPEC-03-AC-43)', () => {
    stubMatchMedia(true);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    const { fixture, el } = render();
    expect(() => el.querySelector('button')!.click()).not.toThrow();
    fixture.detectChanges();
    expect(el.querySelector('section')).toBeNull();
  });
});
