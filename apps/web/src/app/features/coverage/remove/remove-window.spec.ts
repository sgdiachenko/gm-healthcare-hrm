import { vi } from 'vitest';
import { NIGHT } from '../../../shared/api/examples.testing';
import { Mounted, READER, ICU, WEEK, fakeApi, mount, ready } from '../page-harness.testing';
import { RemoveController } from './remove-controller';

const DAVID = 'a1000000-0000-4000-8000-000000000004';
const URL_NIGHT = `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`;
/** The night shift starts at 21:00 UTC on 30 November; the client clock is an hour before. */
const BEFORE_START = '2026-11-30T20:00:00Z';
const text = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function setup(options: { roles?: string[]; width?: number } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.parse(BEFORE_START));
  const api = fakeApi();
  const m = await mount({ url: URL_NIGHT, api, ...options });
  await ready(m);
  if ((options.width ?? 1280) >= 600) await m.until(() => expect(m.controller.candidates.data()).toBeDefined());
  vi.spyOn(m.router, 'navigateByUrl').mockResolvedValue(true);
  return m;
}

const radio = (m: Mounted) => m.q<HTMLInputElement>(`input[name=assigned][value="${DAVID}"]`);
const button = (m: Mounted, name: string) => m.all<HTMLButtonElement>('button').find((b) => text(b) === name);
const footer = (m: Mounted) => m.all<HTMLButtonElement>('app-remove-window footer button');
const combobox = (m: Mounted) => m.q('app-remove-window [role=combobox]')!;
const key = (target: Element, name: string) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

async function review(m: Mounted) {
  await m.until(() => expect(radio(m)).not.toBeNull());
  radio(m)!.click();
  await m.until(() => expect(button(m, 'Review removal')).toBeDefined());
  button(m, 'Review removal')!.click();
  await m.until(() => expect(m.q('[role=dialog][aria-labelledby=remove-title]')).not.toBeNull());
}

afterEach(() => { document.body.innerHTML = ''; vi.useRealTimers(); });

describe('the Assigned list as a removal choice (SPEC-06-AC-117, -118, -127–-129)', () => {
  it('is a radio group named "Assigned people" for a staffing manager, with no separate removal control', async () => {
    const m = await setup();
    await m.until(() => expect(radio(m)).not.toBeNull());
    expect(m.q('[role=radiogroup]')!.getAttribute('aria-label')).toBe('Assigned people');
    expect(button(m, 'Review removal')).toBeUndefined();
    expect(m.all('input[name=assigned]').length).toBeGreaterThan(1);
  });

  it('opens the card on choice with one line and two actions, sends nothing and opens no window', async () => {
    const m = await setup();
    await m.until(() => expect(radio(m)).not.toBeNull());
    radio(m)!.click();
    await m.until(() => expect(button(m, 'Review removal')).toBeDefined());
    expect(text(m.q('app-confirm-card .line'))).toMatch(/^If removed, this shift \d+ \/ \d+ → \d+ \/ \d+$/);
    expect(m.all('app-confirm-card button').map(text)).toEqual(['Clear choice', 'Review removal']);
    expect(m.q('app-remove-window')).toBeNull();
    expect(m.api.removeAssignment).not.toHaveBeenCalled();
  });

  it('"Clear choice" closes the card, sends nothing and returns focus to the entry', async () => {
    const m = await setup();
    await m.until(() => expect(radio(m)).not.toBeNull());
    radio(m)!.click();
    await m.until(() => expect(button(m, 'Clear choice')).toBeDefined());
    button(m, 'Clear choice')!.click();
    await m.until(() => expect(document.activeElement).toBe(radio(m)));
    expect(radio(m)!.checked).toBe(false);
    expect(m.api.removeAssignment).not.toHaveBeenCalled();
  });

  it('lists the entries view-only for a reader', async () => {
    const m = await setup({ roles: READER });
    await m.until(() => expect(m.q('.list .entry')).not.toBeNull());
    expect(m.q('input[name=assigned]')).toBeNull();
  });

  it('lists the entries view-only below 600 px', async () => {
    const m = await setup({ width: 500 });
    expect(m.q('input[name=assigned]')).toBeNull();
  });
});

describe('the retry action (SPEC-06-AC-148, -151, owner decision 2026-12-16)', () => {
  it('"Try again" is the Primary action, "Close" the secondary one', async () => {
    const m = await setup();
    await review(m);
    const remove = m.harness.routeDebugElement!.injector.get(RemoveController);
    m.api.removeAssignment.mockImplementation(async () => ({ status: 0 }));
    m.api.assignment.mockImplementation(async () => ({ status: 404 }));
    combobox(m).focus();
    key(combobox(m), 'ArrowDown');
    key(combobox(m), 'Enter');
    await m.until(() => expect(footer(m)[1]!.disabled).toBe(false));
    remove.confirm();
    await m.until(() => expect(footer(m).map(text)).toEqual(['Close', 'Try again']));
    expect(footer(m).map((b) => b.classList.contains('primary'))).toEqual([false, true]);
  });
});

describe('the removal window (SPEC-06-AC-119–-121, -126, -140–-145)', () => {
  it('opens as a modal with the facts, the table, the reason and a disabled confirmation with its hint', async () => {
    const m = await setup();
    await review(m);
    expect(text(m.q('#remove-title'))).toBe('Review removal');
    expect(m.q('[role=dialog]')!.getAttribute('aria-modal')).toBe('true');
    expect(m.all('app-remove-window dt').map(text)).toEqual(['Shift', 'When', 'Employee']);
    expect(footer(m).map(text)).toEqual(['Cancel', 'Confirm removal']);
    expect(footer(m)[1]!.disabled).toBe(true);
    expect(combobox(m).getAttribute('aria-label')).toBe('Reason, required');
    expect(text(m.q('app-remove-window .hint'))).toBe('Choose a reason to continue.');
    expect(combobox(m).getAttribute('aria-describedby')).toBe(m.q('app-remove-window .hint')!.id);
    expect(m.all('app-remove-window textarea, app-remove-window input[type=text]')).toHaveLength(0);
    await m.until(() => expect(document.activeElement?.id).toBe('remove-title'));
  });

  it('sends nothing when the disabled confirmation is activated', async () => {
    const m = await setup();
    await review(m);
    footer(m)[1]!.click();
    expect(m.api.removeAssignment).not.toHaveBeenCalled();
    expect(m.q('app-remove-window [role=alert]')).toBeNull();
  });

  it('works as a select-only combobox: Down opens, Escape closes the list only, Enter chooses', async () => {
    const m = await setup();
    await review(m);
    combobox(m).focus();
    key(combobox(m), 'ArrowDown');
    await m.until(() => expect(combobox(m).getAttribute('aria-expanded')).toBe('true'));
    expect(m.all('app-remove-window [role=option]').map(text)).toEqual(['Unavailable', 'Mistaken assignment', 'Other']);
    expect(m.q('app-remove-window .hint')).not.toBeNull();
    key(combobox(m), 'Escape');
    await m.until(() => expect(combobox(m).getAttribute('aria-expanded')).toBe('false'));
    expect(m.q('app-remove-window')).not.toBeNull();
    key(combobox(m), 'Enter');
    key(combobox(m), 'ArrowDown');
    key(combobox(m), 'End');
    key(combobox(m), 'Enter');
    await m.until(() => expect(text(combobox(m))).toBe('Other'));
    expect(m.q('app-remove-window .hint')).toBeNull();
    expect(footer(m)[1]!.disabled).toBe(false);
  });

  it('closes by Cancel and keeps the choice and its open card', async () => {
    const m = await setup();
    await review(m);
    footer(m)[0]!.click();
    await m.until(() => expect(m.q('app-remove-window')).toBeNull());
    expect(radio(m)!.checked).toBe(true);
    expect(button(m, 'Review removal')).toBeDefined();
    expect(m.api.removeAssignment).not.toHaveBeenCalled();
  });

  it('sends one request with the chosen reason and ends with the notification and the entry gone', async () => {
    const m = await setup();
    await review(m);
    combobox(m).focus();
    key(combobox(m), 'ArrowDown');
    key(combobox(m), 'Enter');
    await m.until(() => expect(footer(m)[1]!.disabled).toBe(false));
    footer(m)[1]!.click();
    await m.until(() => expect(m.q('app-remove-window')).toBeNull());
    expect(m.api.removeAssignment).toHaveBeenCalledTimes(1);
    expect(m.api.removeAssignment.mock.calls[0]![2]).toMatchObject({ reasonCategory: 'UNAVAILABLE' });
    await m.until(() => expect(text(m.q('app-notification-region [role=status] b'))).toBe('David Wagner is removed'));
  });
});
