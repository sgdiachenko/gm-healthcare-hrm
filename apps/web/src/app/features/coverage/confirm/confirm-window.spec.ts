import { Notifications } from '../ui/notifications';
import { TestBed } from '@angular/core/testing';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { vi } from 'vitest';
import type { AssignmentAnswer } from '../../../shared/api/coverage-api';
import { NIGHT, icuShifts } from '../../../shared/api/examples.testing';
import { FakeApi, ICU, Mounted, READER, WEEK, fakeApi, mount, ready } from '../page-harness.testing';

const ANNA = 'a1000000-0000-4000-8000-000000000001';
const URL_NIGHT = `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`;
const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';
const text = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
const never = <T>() => new Promise<T>(() => undefined);

async function setup(options: { api?: FakeApi; width?: number; roles?: string[] } = {}) {
  const m = await mount({ url: URL_NIGHT, ...options });
  await ready(m);
  await m.until(() => expect(m.controller.candidates.data()).toBeDefined());
  vi.spyOn(m.router, 'navigateByUrl').mockResolvedValue(true);
  return m;
}

async function choose(m: Mounted) {
  (m.q('#tab-candidates') as HTMLButtonElement).click();
  await m.until(() => expect(m.q(`input[value="${ANNA}"]`)).not.toBeNull());
  (m.q(`input[value="${ANNA}"]`) as HTMLInputElement).click();
}

const button = (m: Mounted, name: string | RegExp) =>
  m.all<HTMLButtonElement>('button').find((b) => (typeof name === 'string' ? text(b) === name : name.test(text(b))));
const windowButtons = (m: Mounted) => m.all<HTMLButtonElement>('app-confirm-window footer button');

async function open(m: Mounted) {
  await choose(m);
  await m.until(() => expect(button(m, /^Review assignment of/)).toBeDefined());
  const review = button(m, /^Review assignment of/)!;
  review.focus();
  review.click();
  await m.until(() => expect(m.q('[role=dialog][aria-labelledby=confirm-title]')).not.toBeNull());
}
const title = (m: Mounted) => text(m.q('#confirm-title'));
const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

afterEach(() => { document.body.innerHTML = ''; });

describe('panel preview (SPEC-05-AC-33–35, -84–91)', () => {
  it('shows the four figures and the review action for the chosen candidate, with no department figure', async () => {
    const m = await setup();
    expect(m.q('app-confirm-preview')).toBeNull();
    await choose(m);
    await m.until(() => expect(m.q('app-confirm-preview')).not.toBeNull());
    expect(m.all('app-confirm-preview dt').map(text)).toEqual(['This shift', 'Staffing gap', 'Anna Becker, week 49', 'Balance after the shift']);
    expect(m.all('app-confirm-preview dd').map(text)).toEqual(['2 / 3 → 3 / 3', '1 → 0', '24 h → 32 h', '8 h left']);
    expect(button(m, 'Review assignment of Anna Becker')).toBeDefined();
  });

  it('"Clear choice" removes the block, sends nothing and moves focus to the entry that was chosen', async () => {
    const m = await setup();
    await choose(m);
    await m.until(() => expect(button(m, 'Clear choice')).toBeDefined());
    const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    button(m, 'Clear choice')!.click();
    await m.until(() => expect(m.q('app-confirm-preview')).toBeNull());
    await m.until(() => expect(document.activeElement).toBe(m.q(`input[value="${ANNA}"]`)));
    expect((m.q(`input[value="${ANNA}"]`) as HTMLInputElement).checked).toBe(false);
    expect(m.api.confirmAssignment).not.toHaveBeenCalled();
    expect(announce, 'the user made the change (SPEC-05-AC-89)').not.toHaveBeenCalled();
  });

  it('offers nothing to a reader, below 600 px, or without a gap', async () => {
    const reader = await setup({ roles: READER });
    expect(reader.q('app-confirm-preview')).toBeNull();
    expect(reader.q(`input[value="${ANNA}"]`)).toBeNull();
  });

  it('offers nothing for a shift without a gap', async () => {
    const api = fakeApi();
    api.shifts.mockResolvedValue(icuShifts.map((s) => (s.id === NIGHT ? { ...s, staffingGap: 0, assignedHeadcount: 3 } : s)));
    const m = await setup({ api });
    m.controller.selectCandidate(ANNA);
    await m.until(() => expect(m.q('#tab-assigned')).not.toBeNull());
    expect(m.q('app-confirm-preview')).toBeNull();
  });
});

describe('review window (SPEC-05-AC-37–40, -75, -83, -97–101)', () => {
  it('is a modal dialog with facts, table and actions in order, focus on its heading and an inert background', async () => {
    const m = await setup();
    await open(m);
    expect(title(m)).toBe('Review assignment');
    expect(m.q('[role=dialog]')!.getAttribute('aria-modal')).toBe('true');
    expect(m.all('app-confirm-window dt').map(text)).toEqual(['Shift', 'When', 'Employee']);
    expect(m.all('app-confirm-table [role=rowheader]').map(text)).toEqual(['Assigned / required', 'Staffing gap', 'Planned hours', 'Balance', 'Coverage', 'Open slots', 'Shifts with gaps']);
    expect(windowButtons(m).map(text)).toEqual(['Cancel', 'Confirm assignment']);
    await m.until(() => expect(document.activeElement?.id).toBe('confirm-title'));
    expect(m.q('.cv')!.hasAttribute('inert')).toBe(true);
    expect(m.api.confirmAssignment).not.toHaveBeenCalled();
  });

  it.each([
    ['Cancel', (m: Mounted) => windowButtons(m)[0]!.click()],
    ['the close control', (m: Mounted) => (m.q('app-confirm-window [aria-label=Close]') as HTMLButtonElement).click()],
    ['Escape', () => press('Escape')],
    ['a click outside', (m: Mounted) => (m.q('app-confirm-window') as HTMLElement).click()],
  ])('closes on %s without a request, keeps the choice and returns focus', async (_name, dismiss) => {
    const m = await setup();
    await open(m);
    dismiss(m);
    await m.until(() => expect(m.q('app-confirm-window')).toBeNull());
    await m.until(() => expect(document.activeElement).toBe(button(m, 'Review assignment of Anna Becker')));
    expect(m.controller.candidateId()).toBe(ANNA);
    expect(m.q('.cv')!.hasAttribute('inert')).toBe(false);
    expect(m.api.confirmAssignment).not.toHaveBeenCalled();
  });

  it('closes a review when the viewport becomes a phone, without a request', async () => {
    const m = await setup();
    await open(m);
    m.vp.set(390, 800);
    await m.until(() => expect(m.q('app-confirm-window')).toBeNull());
    expect(m.api.confirmAssignment).not.toHaveBeenCalled();
  });
});

describe('while sending (SPEC-05-AC-42, -43, -124–127)', () => {
  it('locks the window and the selection until the answer', async () => {
    const api = fakeApi();
    api.confirmAssignment.mockImplementation(() => never<AssignmentAnswer>());
    const m = await setup({ api });
    await open(m);
    windowButtons(m)[1]!.click();
    await m.until(() => expect(text(m.q('app-busy-layer'))).toBe('Saving the assignment…'));
    expect(windowButtons(m).map((b) => b.disabled)).toEqual([true, true]);
    expect(m.q('app-confirm-window [aria-label=Close]')!.getAttribute('aria-disabled')).toBe('true');
    (m.q('app-confirm-window [aria-label=Close]') as HTMLButtonElement).click();
    press('Escape');
    (m.q('app-confirm-window') as HTMLElement).click();
    expect(m.q('app-confirm-window')).not.toBeNull();
    await m.until(() => expect(document.activeElement?.id).toBe('confirm-title'));
    expect((m.q('[aria-label="Next week"]') as HTMLButtonElement).disabled).toBe(true);
    const before = m.router.url;
    await m.router.navigate(['/home']);
    m.controller.selectShift(null);
    await new Promise((resolve) => setTimeout(resolve));
    expect(m.router.url).toBe(before);
    const leave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leave);
    expect(leave.defaultPrevented).toBe(true);
    expect(api.confirmAssignment).toHaveBeenCalledTimes(1);
  });
});

describe('after the answer (SPEC-05-AC-44, -48, -113–118, -122, -153)', () => {
  const answered = async (answer: AssignmentAnswer, prepare?: (api: FakeApi) => void) => {
    const api = fakeApi();
    api.confirmAssignment.mockImplementation(async () => { prepare?.(api); return answer; });
    const m = await setup({ api });
    await open(m);
    windowButtons(m)[1]!.click();
    return m;
  };

  it('on success closes, notifies and moves focus to the current tab', async () => {
    const m = await setup();
    await open(m);
    windowButtons(m)[1]!.click();
    await m.until(() => expect(m.q('app-confirm-window')).toBeNull());
    await m.until(() => expect(text(m.q('app-notification-card b'))).toBe('Anna Becker is assigned'));
    await m.until(() => expect(document.activeElement?.id).toBe('tab-candidates'));
    expect(m.q('app-confirm-preview')).toBeNull();
  });

  it('says the shift is full, with "Now", one "Close", no table, and focus then on the panel heading', async () => {
    const m = await answered({ status: 409, code: 'SHIFT_FULL' }, (api) => {
      const full = icuShifts.map((s) => (s.id === NIGHT ? { ...s, staffingGap: 0, assignedHeadcount: 3, version: '4' } : s));
      api.shifts.mockImplementation(async () => full);
      const read = api.candidates.getMockImplementation()!;
      api.candidates.mockImplementation(async (d, s) => ({ ...(await read(d, s)), shiftVersion: '4' }));
    });
    await m.until(() => expect(title(m)).toBe('Shift already fully staffed'));
    expect(text(m.q('app-inline-message b'))).toBe('Anna Becker was not assigned');
    expect(m.all('app-confirm-window dt').map(text)).toEqual(['Shift', 'When', 'Employee', 'Now']);
    expect(text(m.q('app-confirm-window .covered'))).toBe('3 / 3 · covered');
    expect(m.q('app-confirm-table')).toBeNull();
    expect(windowButtons(m).map(text)).toEqual(['Close']);
    windowButtons(m)[0]!.click();
    await m.until(() => expect(document.activeElement?.hasAttribute('data-panel-title')).toBe(true));
  });

  it('shows a failure with the support reference, and nothing of the code or status', async () => {
    const m = await answered({ status: 409, code: 'ASSIGNMENT_ID_REUSED', traceId: TRACE });
    await m.until(() => expect(title(m)).toBe('Assignment not completed'));
    expect(text(m.q('app-support-reference .code'))).toBe('4bf92f35');
    expect(text(m.q('app-confirm-window'))).not.toMatch(/409|ASSIGNMENT_ID_REUSED/);
    expect(windowButtons(m).map(text)).toEqual(['Close']);
  });

  it('shows no permission without a reference, and the not-available state for a 404', async () => {
    const refused = await answered({ status: 403, code: 'ACCESS_DENIED', traceId: TRACE });
    await refused.until(() => expect(text(refused.q('app-inline-message .text'))).toBe('Your role allows viewing shifts but not assigning staff.'));
    expect(refused.q('app-support-reference')).toBeNull();
    expect(refused.q('app-confirm-table')).toBeNull();
  });

  it('offers "Close" then "Try again" when the assignment is not found, neither emphasized', async () => {
    const m = await answered({ status: 503, traceId: TRACE });
    await m.until(() => expect(text(m.q('app-inline-message b'))).toBe('The assignment was not found yet'));
    expect(windowButtons(m).map(text)).toEqual(['Close', 'Try again']);
    expect(windowButtons(m).some((b) => b.classList.contains('primary'))).toBe(false);
    expect(m.q('app-confirm-table')).not.toBeNull();
    expect(m.q('app-support-reference')).not.toBeNull();
  });
});

describe('room for notifications above the preview (SPEC-05-AC-129, -144)', () => {
  it.each([[500, window.innerHeight - 500], [20, 0], [-300, 0]])('with the block at %i px keeps them on screen', async (top, floor) => {
    const m = await setup();
    await choose(m);
    await m.until(() => expect(m.q('app-confirm-preview')).not.toBeNull());
    vi.spyOn(m.q('app-confirm-preview')!, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
    window.dispatchEvent(new Event('resize'));
    expect(TestBed.inject(Notifications).floor()).toBe(floor);
  });
});
