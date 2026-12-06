import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { ReturnTarget } from './return-target';

describe('return target (SPEC-02 R1)', () => {
  let target: ReturnTarget;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    TestBed.inject(Router);
    target = TestBed.inject(ReturnTarget);
  });

  it.each([
    'https://example.org/coverage', '//example.org', '/\\example.org', '%2F%2Fexample.org', 'javascript:alert(1)',
    '/sign-in', '/nowhere', '/', '', 'coverage', '/\t/example.org', '/coverage/extra',
  ])('discards %j and opens shift coverage (AC-41, AC-44)', (candidate) => {
    target.retain(candidate);
    expect(target.consume()).toBe('/coverage');
  });

  it('keeps path and query unchanged, drops a fragment and is used once (AC-40, AC-46)', () => {
    target.retain('/coverage?department=a&week=2026-11-30&shift=b#top');
    expect(target.consume()).toBe('/coverage?department=a&week=2026-11-30&shift=b');
    expect(target.consume()).toBe('/coverage');
  });

  it('keeps the first retained route when more offers follow (AC-45)', () => {
    target.retain('/coverage?week=2026-11-30');
    target.retain('/sign-in');
    target.retain('/home');
    expect(target.consume()).toBe('/coverage?week=2026-11-30');
  });

  it('forgets it on request (AC-47)', () => {
    target.retain('/coverage');
    target.discard();
    expect(target.consume()).toBe('/coverage');
  });
});
