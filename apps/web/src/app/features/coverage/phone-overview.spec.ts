import { TestBed } from '@angular/core/testing';
import { ReadFailure } from '../../shared/api/read-failure';
import { ICU, NIGHT, icuShifts, icuWorkload } from '../../shared/api/examples.testing';
import { READER, WEEK, fakeApi, mount } from './page-harness.testing';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const phone = async (options: Parameters<typeof mount>[0] = {}) => {
  const m = await mount({ width: 390, height: 844, ...options });
  await m.until(() => expect(m.q('app-phone-overview')).not.toBeNull());
  return m;
};

describe('phone overview (S13)', () => {
  afterEach(() => { document.body.replaceChildren(); document.body.style.overflow = ''; });

  it('renders only the phone content: no grid, summary tiles, panel, drawer or search (AC-99, AC-278)', async () => {
    const m = await phone();
    await m.until(() => expect(m.all('.card')).toHaveLength(10));
    for (const selector of ['app-week-grid', 'app-day-view', 'app-week-summary', '.cv-panel', 'app-drawer', 'input[type=search]', '.teamhours', '[role=tablist]']) {
      expect(m.q(selector), selector).toBeNull();
    }
    expect(text(m.el)).not.toMatch(/Candidates|Team hours|Planned workload|limit|Eligible|assign (to|candidate)/i);
  });

  it('sends no candidates or directory request, with a URL shift as well, but reads the workload (AC-296)', async () => {
    const m = await phone({ url: `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}` });
    await m.until(() => expect(m.all('.card')).toHaveLength(10));
    await m.until(() => expect(m.controller.workload.data()).toBeDefined());
    expect(m.api.candidates).not.toHaveBeenCalled();
    expect(m.api.employees).not.toHaveBeenCalled();
    expect(m.api.workload).toHaveBeenCalled();
  });

  it('shows the free-slots block with the Berlin time statement beside it, no "this week" (AC-303, AC-362)', async () => {
    const m = await phone();
    await m.until(() => expect(m.q('.free')).not.toBeNull());
    expect(text(m.q('.free strong'))).toBe('3 free slots');
    expect(text(m.q('.free .time'))).toBe('Berlin time (CET)');
    expect(text(m.q('.free'))).not.toMatch(/this week/i);
    expect(m.all('.time').filter((n) => /Berlin time/.test(text(n)))).toHaveLength(1);
  });

  it('lists every shift in server order with date, interval, type, headcount and gap or covered in text (AC-97, AC-246)', async () => {
    const m = await phone();
    await m.until(() => expect(m.all('.card')).toHaveLength(10));
    const cards = m.all('.card');
    expect(cards.map((c) => c.querySelector('.head')!.getAttribute('aria-expanded'))).toEqual(Array(10).fill('false'));
    expect(text(cards[0]!.querySelector('.head'))).toContain('Mon 30 Nov · Early 08:00–16:00');
    expect(text(cards[1]!.querySelector('.head'))).toContain('Mon 30 Nov · Night 22:00–06:00 · Ends 1 Dec');
    expect(text(cards[1]!.querySelector('.head'))).toContain('2 / 3 Gap 1');
    expect(text(cards[0]!.querySelector('.head'))).toContain('Covered');
    expect(cards[1]!.classList.contains('gap')).toBe(true);
    expect(cards[0]!.querySelector('.head svg:last-child')).not.toBeNull();
  });

  it('expands only the URL shift with its names and free slots, and collapses it on tap while removing the URL value (AC-98, AC-132, AC-133, AC-244)', async () => {
    const m = await phone({ url: `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}` });
    await m.until(() => expect(m.all('.detail')).toHaveLength(1));
    expect(m.all('.head[aria-expanded=true]')).toHaveLength(1);
    expect(text(m.q('.detail p'))).toBe('1 free slot');
    expect(m.all('.detail .names li').map(text)).toEqual(['David Wagner', 'Greta Neumann']);
    (m.q('.head[aria-expanded=true]') as HTMLButtonElement).click();
    await m.until(() => expect(m.all('.detail')).toHaveLength(0));
    expect(m.query()['shift']).toBeUndefined();
    (m.all('.head')[1] as HTMLButtonElement).click();
    await m.until(() => expect(m.query()['shift']).toBe(NIGHT));
    expect(m.all('.detail')).toHaveLength(1);
  });

  it('marks over-limit shifts on the card and lists over-limit people first with a text and icon (AC-294, AC-295)', async () => {
    const api = fakeApi();
    const greta = icuShifts[1]!.assignedEmployees[1]!;
    api.workload.mockResolvedValue({ ...icuWorkload, employees: icuWorkload.employees.map((e) => (e.employeeId === greta.id ? { ...e, plannedMinutes: e.weeklyPlannedLimitMinutes + 30 } : e)) });
    const m = await phone({ api, url: `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}` });
    await m.until(() => expect(m.all('.detail .names li')).toHaveLength(2));
    await m.until(() => expect(m.q('.names li.over')).not.toBeNull());
    expect(m.all('.detail .names li').map(text)).toEqual(['Greta Neumann over limit', 'David Wagner']);
    expect(m.q('.names li.over svg')).not.toBeNull();
    expect(text(m.all('.card')[1]!.querySelector('.head .over'))).toContain('1 over limit');
    expect(text(m.all('.card')[1]!.querySelector('.head'))).toContain('2 / 3 Gap 1');
  });

  it('shows no mark but states the information is not loaded, with retry, when the workload fails (AC-292)', async () => {
    const api = fakeApi();
    api.workload.mockRejectedValue(new ReadFailure('unavailable'));
    const m = await phone({ api });
    await m.until(() => expect(text(m.q('.info'))).toContain('Over-limit information is not loaded'));
    expect(m.q('.info button')).not.toBeNull();
    expect(m.all('.over')).toHaveLength(0);
  });

  it('shows the not-planned warning with a previous-week action, no numbers and no cards in a week without shifts (AC-228, AC-300, AC-301, AC-303)', async () => {
    const m = await phone({ url: `/coverage?department=${ICU}&week=2026-12-07` });
    await m.until(() => expect(m.q('.warn')).not.toBeNull());
    expect(text(m.q('.warn'))).toContain('Shifts for this week are not planned yet, so coverage is unknown.');
    expect(m.q('.free')).toBeNull();
    expect(m.all('.card')).toHaveLength(0);
    expect(text(m.q('app-phone-overview'))).not.toMatch(/covered|free slot|\d+ \/ \d+/i);
    (m.q('.warn button') as HTMLButtonElement).click();
    await m.until(() => expect(m.query()['week']).toBe(WEEK));
  });

  it('keeps the tablet-or-computer line after the state content in every state (AC-101, AC-243)', async () => {
    const loading = fakeApi();
    loading.shifts.mockImplementation(() => new Promise(() => undefined));
    const m = await phone({ api: loading });
    await m.until(() => expect(m.q('app-phone-overview .loading')).not.toBeNull());
    expect(text(m.q('app-phone-overview .note'))).toBe('For schedule work, use a tablet or a computer.');
    expect(m.q('app-phone-overview .loading')!.compareDocumentPosition(m.q('app-phone-overview .note')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows an error with retry and the line after it (AC-103, AC-243)', async () => {
    const api = fakeApi();
    api.shifts.mockRejectedValue(new ReadFailure('unavailable', '0badf00d'));
    const m = await phone({ api });
    await m.until(() => expect(m.q('app-phone-overview [role=alert]')).not.toBeNull());
    expect(text(m.q('app-phone-overview [role=alert]'))).toContain('Support reference: 0badf00d');
    expect(m.q('app-phone-overview .note')).not.toBeNull();
  });

  it('puts department, then week row with "Today, current week", range without year and "Week n" (AC-242, AC-342, AC-343)', async () => {
    const m = await phone();
    await m.until(() => expect(m.q('.cv-week')).not.toBeNull());
    expect(m.all('.cv-context > *').map((n) => n.className.split(' ')[0])).toEqual(['cv-dept', 'cv-week']);
    const today = m.q('.cv-week button')!;
    expect(text(today)).toBe('Today');
    expect(today.getAttribute('aria-label')).toBe('Today, current week');
    expect(text(m.q('.cv-week .label'))).toBe('30 Nov – 6 Dec Week 49');
    expect(m.all('.cv-week button').map((b) => b.getAttribute('aria-label') ?? text(b))).toEqual(['Today, current week', 'Previous week', 'Next week']);
  });

  it('shows both years for a week spanning two years (AC-344)', async () => {
    const m = await phone({ url: `/coverage?department=${ICU}&week=2026-12-28` });
    await m.until(() => expect(text(m.q('.cv-week .label'))).toBe('28 Dec 2026 – 3 Jan 2027 Week 53'));
  });

  it('shows the same content for both roles (AC phone table)', async () => {
    const manager = await phone();
    await manager.until(() => expect(manager.all('.card')).toHaveLength(10));
    const managerText = text(manager.q('app-phone-overview'));
    document.body.replaceChildren();
    TestBed.resetTestingModule();
    const reader = await phone({ roles: READER });
    await reader.until(() => expect(reader.all('.card')).toHaveLength(10));
    expect(text(reader.q('app-phone-overview'))).toBe(managerText);
  });
});
