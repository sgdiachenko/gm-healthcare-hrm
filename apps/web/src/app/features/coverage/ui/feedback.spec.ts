import { Component, Type, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BUSY_SLOW_NOTICE_MS, BusyLayer } from './busy-layer';
import { InlineMessage, Tone } from '../../../shared/ui/inline-message';
import { NOTIFICATION_AUTOCLOSE_MS } from './notification-card';
import { NotificationRegion } from './notification-region';
import { Notifications } from './notifications';
import { RegionState } from './region-state';
import { COPIED_FEEDBACK_MS, SupportReference } from './support-reference';

const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';
const text = (node: Element | null | undefined) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

function render<T>(type: Type<T>, inputs: Record<string, unknown> = {}): { fixture: ComponentFixture<T>; el: HTMLElement; tick: (ms?: number) => Promise<void> } {
  const fixture = TestBed.createComponent(type);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  const tick = async (ms = 0) => { fixture.detectChanges(); await vi.advanceTimersByTimeAsync(ms); fixture.detectChanges(); };
  return { fixture, el: fixture.nativeElement as HTMLElement, tick };
}

const clipboard = (writeText: (value: string) => Promise<void>) => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('support reference (SPEC-05-AC-119–121)', () => {
  it('shows 8 characters and copies all 32, with the check and "Copied" for 2 s', async () => {
    const writeText = vi.fn(async () => undefined);
    clipboard(writeText);
    const { el, tick } = render(SupportReference, { traceId: TRACE });
    expect(text(el)).toBe('Support reference: 4bf92f35');
    const button = el.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Copy full support reference');
    button.click();
    await tick();
    expect(writeText).toHaveBeenCalledWith(TRACE);
    expect(text(el.querySelector('[role=status]'))).toBe('Copied');
    expect(el.querySelector('app-icon')!.getAttribute('data-name')).toBe('check');
    await tick(COPIED_FEEDBACK_MS - 1);
    expect(text(el.querySelector('[role=status]'))).toBe('Copied');
    await tick(1);
    expect(text(el.querySelector('[role=status]'))).toBe('');
    expect(el.querySelector('app-icon')!.getAttribute('data-name')).toBe('copy');
    expect(COPIED_FEEDBACK_MS).toBe(2000);
  });

  it('says nothing was copied when the clipboard refuses', async () => {
    clipboard(async () => { throw new Error('denied'); });
    const { el, tick } = render(SupportReference, { traceId: TRACE });
    el.querySelector('button')!.click();
    await tick();
    expect(text(el.querySelector('[role=status]'))).toBe('');
    expect(el.querySelector('app-icon')!.getAttribute('data-name')).toBe('copy');
  });

  it('is what a region error shows, after the retry action (SPEC-05-AC-151, SPEC-04-AC-229)', () => {
    const { el } = render(RegionState, { kind: 'alert', title: 'Workload did not load', reference: TRACE });
    const reference = el.querySelector('app-support-reference')!;
    expect(text(reference)).toBe('Support reference: 4bf92f35');
    expect(reference.querySelector('button')!.getAttribute('aria-label')).toBe('Copy full support reference');
    expect(reference.previousElementSibling!.textContent).toContain('Retry');
  });
});

describe('inline message (SPEC-05-AC-108, -109)', () => {
  it.each<[Tone, string]>([['warning', 'warning'], ['error', 'error'], ['success', 'check'], ['information', 'info']])('%s shows the %s icon, as drawn', (tone, icon) => {
    const { el } = render(InlineMessage, { tone, title: 'Title', text: 'Text' });
    expect(el.querySelector('app-icon')!.getAttribute('data-name')).toBe(icon);
  });

  it.each<[Tone, string]>([['warning', 'alert'], ['error', 'alert'], ['success', 'status'], ['information', 'status']])('%s has role %s, no close control, and stays', async (tone, role) => {
    const { el, tick } = render(InlineMessage, { tone, title: 'Title', text: 'Text' });
    expect(el.getAttribute('role')).toBe(role);
    await tick(60_000);
    expect(el.querySelector('button')).toBeNull();
    expect(text(el)).toBe('TitleText');
  });
});

describe('busy layer (SPEC-05-AC-126)', () => {
  it('adds the slow line once after 10 s and keeps it', async () => {
    const { el, tick } = render(BusyLayer, { text: 'Saving the assignment…', noticesSlowness: true });
    expect(el.getAttribute('role')).toBe('status');
    await tick(BUSY_SLOW_NOTICE_MS - 1);
    expect(text(el)).toBe('Saving the assignment…');
    await tick(1);
    await tick(30_000);
    expect(el.querySelectorAll('.slow').length).toBe(1);
    // Both lines are one group, apart from the spinner, as drawn.
    expect(el.querySelector('.lines > .text + .slow')).not.toBeNull();
    expect(text(el.querySelector('.slow'))).toBe('This is taking longer than usual.');
    expect(BUSY_SLOW_NOTICE_MS).toBe(10_000);
  });

  it('has no slow line while updating the figures', async () => {
    const { el, tick } = render(BusyLayer, { text: 'Updating the figures…' });
    await tick(30_000);
    expect(el.querySelector('.slow')).toBeNull();
  });
});

describe('notifications (SPEC-05-AC-129, -132–135, -149)', () => {
  @Component({ imports: [NotificationRegion], template: '<h1 tabindex="-1">Shift coverage</h1><button id="origin">origin</button><app-notification-region />' })
  class Host {}

  function setup() {
    const view = render(Host);
    const store = TestBed.inject(Notifications);
    const cards = () => [...view.el.querySelectorAll<HTMLElement>('app-notification-card')];
    const add = async (title: string, visible = signal(true), dispose?: () => void) => { store.add({ title, line: 'line', resultVisible: visible, ...(dispose ? { dispose } : {}) }); await view.tick(); };
    return { ...view, store, cards, add };
  }

  it('closes after 8 s, newest lowest, without taking focus', async () => {
    const { cards, add, tick } = setup();
    const before = document.activeElement;
    await add('first');
    await add('second');
    expect(cards().map((card) => text(card.querySelector('b')))).toEqual(['first', 'second']);
    expect(cards()[0]!.getAttribute('role')).toBe('status');
    expect(document.activeElement).toBe(before);
    await tick(NOTIFICATION_AUTOCLOSE_MS - 1);
    expect(cards().length).toBe(2);
    await tick(1);
    expect(cards().length).toBe(0);
    expect(NOTIFICATION_AUTOCLOSE_MS).toBe(8000);
  });

  it('pauses while hovered or focused and keeps the time already counted', async () => {
    const { cards, add, tick } = setup();
    await add('first');
    await tick(5000);
    cards()[0]!.dispatchEvent(new Event('pointerenter'));
    await tick(20_000);
    cards()[0]!.querySelector('button')!.focus();
    cards()[0]!.dispatchEvent(new Event('pointerleave'));
    await tick(20_000);
    expect(cards().length).toBe(1);
    cards()[0]!.querySelector('button')!.blur();
    await tick(2999);
    expect(cards().length).toBe(1);
    await tick(1);
    expect(cards().length).toBe(0);
  });

  it('counts only while the result is visible on the page', async () => {
    const { cards, add, tick } = setup();
    const visible = signal(false);
    await add('first', visible);
    await tick(60_000);
    expect(cards().length).toBe(1);
    visible.set(true);
    await tick(NOTIFICATION_AUTOCLOSE_MS);
    expect(cards().length).toBe(0);
  });

  it('dismisses only its own notification and moves focus below, above, to the origin, then the heading', async () => {
    const { el, cards, add, tick } = setup();
    const disposed = vi.fn();
    await add('a', signal(true), disposed);
    await add('b');
    await add('c');
    const dismiss = (title: string) => cards().find((card) => text(card.querySelector('b')) === title)!.querySelector('button')!;
    const origin = el.querySelector<HTMLElement>('#origin')!;
    origin.focus();
    dismiss('a').focus();
    dismiss('a').click();
    await tick();
    expect(disposed).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(dismiss('b'));
    dismiss('c').focus();
    dismiss('c').click();
    await tick();
    expect(document.activeElement).toBe(dismiss('b'));
    dismiss('b').click();
    await tick();
    expect(document.activeElement).toBe(origin);
    await add('d');
    origin.focus();
    dismiss('d').focus();
    origin.remove();
    dismiss('d').click();
    await tick();
    expect(document.activeElement).toBe(el.querySelector('h1'));
  });
});

describe('a warning notification (SPEC-04-AC-119)', () => {
  it('is an alert with the warning icon and stays until it is dismissed', async () => {
    const { el, tick } = render(NotificationRegion);
    TestBed.inject(Notifications).add({ tone: 'warning', title: 'Shift not available', line: 'The shift in this link is not available.', resultVisible: signal(true) });
    await tick();
    await tick(60_000);
    const card = el.querySelector('app-notification-card')!;
    expect(card.getAttribute('role')).toBe('alert');
    expect(card.querySelector('app-icon')!.getAttribute('data-name')).toBe('warning');
    card.querySelector('button')!.click();
    await tick();
    expect(el.querySelector('app-notification-card')).toBeNull();
  });
});
