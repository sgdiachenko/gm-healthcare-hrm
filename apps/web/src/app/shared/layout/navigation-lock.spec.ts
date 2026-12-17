import { TestBed } from '@angular/core/testing';
import { NavigationLock } from './navigation-lock';

describe('NavigationLock', () => {
  it('stays held while any writer holds it; one writer going idle releases only its own hold', () => {
    const lock = TestBed.inject(NavigationLock);
    expect(lock.held()).toBe(false);
    lock.hold('remove', true);
    lock.hold('confirm', true);
    lock.hold('confirm', false);
    expect(lock.held()).toBe(true);
    lock.hold('confirm', false);
    expect(lock.held(), 'an idle writer reporting again changes nothing').toBe(true);
    lock.hold('remove', false);
    expect(lock.held()).toBe(false);
  });
});
