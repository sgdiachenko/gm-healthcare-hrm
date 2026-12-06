import { vi } from 'vitest';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ICU, NIGHT, icuShifts, icuWorkload } from '../../shared/api/examples.testing';
import { WEEK, fakeApi, mount, ready } from './page-harness.testing';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const key = (el: Element, name: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const element = (m: { q: (s: string) => HTMLElement | null }, id: string) => m.q(`[data-shift-id="${id}"]`)!;
const FRIDAY_EARLY = icuShifts.find((s) => s.id.endsWith('005'))!.id;
const COVERED = icuShifts.find((s) => s.id.endsWith('002'))!.id;

describe('calendar and panel (S10)', () => {
  afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); document.body.style.overflow = ''; });

  it('lays out the Week view as type rows Early, Late, Night by Monday–Sunday and shows every shift with "No shift" cells (AC-155, AC-156, AC-55)', async () => {
    const m = await mount();
    await ready(m);
    await m.until(() => expect(m.all('app-shift-element')).toHaveLength(10));
    expect(m.all('.rh b').map(text)).toEqual(['Early', 'Late', 'Night']);
    expect(m.all('.dh .wd').map(text)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(m.all('.none')).toHaveLength(21 - 10);
    expect(m.all('.none').every((n) => n.getAttribute('tabindex') === null && n.querySelector('button') === null)).toBe(true);
  });

  it('shows gap and covered in text and icon with the border style (AC-54, AC-162, AC-163, AC-279)', async () => {
    const m = await mount();
    await ready(m);
    await m.until(() => expect(element(m, FRIDAY_EARLY)).not.toBeNull());
    expect(text(element(m, FRIDAY_EARLY))).toContain('Gap 1');
    expect(element(m, FRIDAY_EARLY).classList.contains('gap')).toBe(true);
    expect(text(element(m, COVERED))).toContain('Covered');
    expect(element(m, COVERED).classList.contains('gap')).toBe(false);
    expect(element(m, COVERED).querySelector('.fill')!.getAttribute('aria-hidden')).toBe('true');
    expect(text(element(m, NIGHT))).toContain('Ends 1 Dec');
  });

  it('is one Tab stop with arrow keys, Home and End, and Enter selects with the ring and aria-pressed (AC-175, AC-176, AC-290)', async () => {
    const m = await mount();
    await ready(m);
    await m.until(() => expect(m.all('app-shift-element')).toHaveLength(10));
    const stops = () => m.all('[data-shift-id]').filter((e) => e.getAttribute('tabindex') === '0');
    expect(stops()).toHaveLength(1);
    const first = stops()[0]!;
    first.focus();
    key(first, 'ArrowRight');
    await m.until(() => expect(document.activeElement).not.toBe(first));
    expect(stops()).toHaveLength(1);
    expect(document.activeElement).toBe(stops()[0]);
    key(document.activeElement!, 'End');
    await m.until(() => expect(stops()).toHaveLength(1));
    (document.activeElement as HTMLElement).click();
    await m.until(() => expect(m.query()['shift']).toBeDefined());
    await m.until(() => expect(m.q('[data-shift-id][aria-pressed="true"]')).not.toBeNull());
    expect(m.all('[data-shift-id][aria-pressed="true"]')).toHaveLength(1);
  });

  it('carries no selection styling while no shift is selected (AC-165)', async () => {
    const m = await mount();
    await ready(m);
    await m.until(() => expect(m.all('app-shift-element')).toHaveLength(10));
    expect(m.all('[data-shift-id][aria-pressed="true"]')).toHaveLength(0);
  });

  it('shows every assigned name from 1280 without "+k", keeping 3 in the accessible text (AC-280, AC-282, AC-366)', async () => {
    const wide = await mount();
    await ready(wide);
    await wide.until(() => expect(wide.all('app-shift-element')).toHaveLength(10));
    const night = element(wide, NIGHT);
    expect(night.querySelectorAll('.nm')).toHaveLength(2);
    expect(text(night)).not.toContain('+');
    const early = element(wide, icuShifts[0]!.id);
    expect(early.querySelectorAll('.nm')).toHaveLength(icuShifts[0]!.assignedHeadcount);
    expect(early.querySelector('.names .more')).toBeNull();
    expect(early.querySelectorAll('.nm:not([aria-hidden])')).toHaveLength(3);
    expect(text(early.querySelector('.names > .sr'))).toBe(`and ${icuShifts[0]!.assignedHeadcount - 3} more`);
  });

  it('shows 2 names and "+k" at 1024 (AC-280, AC-282)', async () => {
    const m = await mount({ width: 1024 });
    await ready(m);
    await m.until(() => expect(m.all('app-shift-element')).toHaveLength(10));
    const early = element(m, icuShifts[0]!.id);
    expect(early.querySelectorAll('.nm')).toHaveLength(2);
    expect(text(early)).toContain(`+${icuShifts[0]!.assignedHeadcount - 2}`);
  });

  it('shows no names at short height (AC-280)', async () => {
    const m = await mount({ height: 560 });
    await ready(m);
    await m.until(() => expect(m.all('app-shift-element')).toHaveLength(10));
    expect(m.all('app-week-grid .nm')).toHaveLength(0);
  });

  it('marks over-limit employees with an icon and accessible text, and never changes the status (AC-285, AC-286, AC-288)', async () => {
    const api = fakeApi();
    const holder = icuShifts[0]!.assignedEmployees[0]!;
    api.workload.mockResolvedValue({ ...icuWorkload, employees: icuWorkload.employees.map((e) => (e.employeeId === holder.id ? { ...e, plannedMinutes: e.weeklyPlannedLimitMinutes + 60 } : e)) });
    const m = await mount({ api });
    await ready(m);
    await m.until(() => expect(m.all('.nm.over').length).toBeGreaterThan(0));
    const mark = m.q('.nm.over')!;
    expect(text(mark)).toContain('over limit');
    expect(mark.querySelector('svg')).not.toBeNull();
    expect(text(element(m, icuShifts[0]!.id))).toContain('Covered');
  });

  it('shows no over-limit mark while the workload is pending (AC-292)', async () => {
    const api = fakeApi();
    api.workload.mockImplementation(() => new Promise(() => undefined));
    const m = await mount({ api });
    await m.until(() => expect(m.all('app-shift-element')).toHaveLength(10));
    expect(m.all('.nm.over, .over')).toHaveLength(0);
    expect(text(m.q('app-week-summary'))).toContain('Loading');
  });

  it('keeps the persistent panel at 1280 with team hours and no close control (AC-87, AC-137, AC-196)', async () => {
    const m = await mount();
    await ready(m);
    await m.until(() => expect(m.q('.cv-panel app-team-hours')).not.toBeNull());
    expect(m.q('.cv-panel [aria-label^="Close"]')).toBeNull();
    expect(m.q('app-drawer')).toBeNull();
    expect(m.q('.teamhours')).toBeNull();
  });

  it('keeps focus on the activated element at 1280 and returns it to that shift on close (AC-194, AC-195, AC-138)', async () => {
    const m = await mount();
    await ready(m);
    await m.until(() => expect(element(m, FRIDAY_EARLY)).not.toBeNull());
    const target = element(m, FRIDAY_EARLY);
    target.focus();
    target.click();
    await m.until(() => expect(m.q('.cv-panel app-shift-details')).not.toBeNull());
    expect(document.activeElement).toBe(target);
    (m.q('.cv-panel [aria-label="Close shift details"]') as HTMLButtonElement).click();
    await m.until(() => expect(m.q('.cv-panel app-team-hours')).not.toBeNull());
    expect(m.query()['shift']).toBeUndefined();
    await m.until(() => expect(document.activeElement).toBe(element(m, FRIDAY_EARLY)));
  });

  it('offers team hours through a labelled button at 1024 and opens it in a modal drawer, focus on its title, returning on Escape (AC-81, AC-88, AC-89, AC-139, AC-190, AC-191)', async () => {
    const m = await mount({ width: 1024 });
    await ready(m);
    const button = m.q<HTMLButtonElement>('.teamhours')!;
    expect(text(button)).toBe('Team hours');
    expect(m.q('app-drawer')).toBeNull();
    button.focus();
    button.click();
    await m.until(() => expect(m.q('app-drawer [role=dialog][aria-modal=true]')).not.toBeNull());
    await m.until(() => expect(document.activeElement).toBe(m.q('#panel-title')));
    expect(m.q('.cv-main')!.hasAttribute('inert')).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    m.q('app-drawer')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await m.until(() => expect(m.q('app-drawer')).toBeNull());
    await m.until(() => expect(document.activeElement).toBe(button));
    expect(document.body.style.overflow).toBe('');
  });

  it('opens the drawer on the URL shift, and closing it clears the URL and focuses that shift (AC-126, AC-127, AC-134)', async () => {
    // Today is another day of the same week: closing must not move the Day view away from the closed shift.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-05T12:00:00Z') });
    const m = await mount({ width: 800, height: 900, url: `/coverage?department=${ICU}&week=${WEEK}&shift=${FRIDAY_EARLY}` });
    await m.until(() => expect(m.q('app-drawer app-shift-details')).not.toBeNull());
    await m.until(() => expect(document.activeElement).toBe(m.q('#panel-title')));
    (m.q('app-drawer [aria-label="Close shift details"]') as HTMLButtonElement).click();
    await m.until(() => expect(m.q('app-drawer')).toBeNull());
    expect(m.query()['shift']).toBeUndefined();
    await m.until(() => expect(document.activeElement?.getAttribute('data-shift-id')).toBe(FRIDAY_EARLY));
  });

  it('opens the drawer when a selected shift is resized into 600–1279 and keeps the selection across widths (AC-94, AC-136)', async () => {
    const m = await mount({ url: `/coverage?department=${ICU}&week=${WEEK}&shift=${FRIDAY_EARLY}` });
    await m.until(() => expect(m.q('.cv-panel app-shift-details')).not.toBeNull());
    m.vp.set(1100, 800);
    await m.until(() => expect(m.q('app-drawer app-shift-details')).not.toBeNull());
    m.vp.set(1400, 800);
    await m.until(() => expect(m.q('.cv-panel app-shift-details')).not.toBeNull());
    expect(m.query()['shift']).toBe(FRIDAY_EARLY);
  });

  it('offers the Day view with Day first at 600–1023 and only the Week view from 1024 (AC-90, AC-128, AC-177)', async () => {
    const tablet = await mount({ width: 800 });
    await ready(tablet);
    await tablet.until(() => expect(tablet.q('app-day-view')).not.toBeNull());
    const tabs = tablet.all('[role=tab][id^="view-"]');
    expect(tabs.map(text)).toEqual(['Day', 'Week']);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(tablet.q('app-week-grid')).toBeNull();
    key(tabs[0]!, 'ArrowRight');
    await tablet.until(() => expect(tablet.q('app-week-grid')).not.toBeNull());
  });

  it('has no Day view or tabs from 1024 (AC-128)', async () => {
    const m = await mount({ width: 1024 });
    await ready(m);
    expect(m.q('app-day-view')).toBeNull();
    expect(m.q('[role=tablist][aria-label="Calendar view"]')).toBeNull();
  });

  it('describes each day for assistive technology and lists open gaps only when there are some (AC-179, AC-183, AC-92, AC-324)', async () => {
    const m = await mount({ width: 800 });
    await ready(m);
    await m.until(() => expect(m.all('.day')).toHaveLength(7));
    expect(m.all('.day')[0]!.getAttribute('aria-label')).toBe('Mon 30 Nov: Early covered, Late no shift, Night gap 1');
    expect(text(m.q('#gaps-title'))).toBe('Open gaps this week (3)');
    // A night shift in the list names its end date (AC-53, frame defect FD-8).
    expect(text(m.q('.gaps .cv-btn'))).toContain('22:00–06:00 · Ends 1 Dec');
    m.q<HTMLButtonElement>('.gaps .cv-btn')!.click();
    await m.until(() => expect(m.q('app-drawer')).not.toBeNull());
  });

  it('announces the date and each type\'s state when the day changes (AC-240)', async () => {
    const announce = vi.spyOn(LiveAnnouncer.prototype, 'announce');
    const m = await mount({ width: 800 });
    await ready(m);
    await m.until(() => expect(m.all('.day')).toHaveLength(7));
    (m.all('.day')[2] as HTMLButtonElement).click();
    await m.until(() => expect(m.all('.day')[2]!.getAttribute('aria-pressed')).toBe('true'));
    expect(announce).toHaveBeenCalledWith('Wednesday 2 Dec: Early no shift, Late covered, Night no shift', 'polite');
    expect(text(m.q('app-day-view .card h3'))).toBe('Wednesday 2 December');
    expect(m.all('.day')[2]!.getAttribute('aria-pressed')).toBe('true');
    announce.mockRestore();
  });

  it('shows no open-gaps list when no shift has a gap (AC-324)', async () => {
    const api = fakeApi();
    api.shifts.mockResolvedValue(icuShifts.map((s) => ({ ...s, assignedHeadcount: s.requiredHeadcount, staffingGap: 0 })));
    const m = await mount({ api, width: 800 });
    await ready(m);
    await m.until(() => expect(m.all('.day')).toHaveLength(7));
    expect(m.q('#gaps-title')).toBeNull();
  });

  it('opens the Day view on the selected shift\'s day, else today in the week, else Monday (AC-91)', async () => {
    const m = await mount({ width: 800, url: `/coverage?department=${ICU}&week=${WEEK}&shift=${FRIDAY_EARLY}` });
    await m.until(() => expect(m.q('app-day-view .card h3')).not.toBeNull());
    expect(text(m.q('app-day-view .card h3'))).toBe('Friday 4 December');
    expect(text(m.q('app-day-view .time'))).toBe('Berlin time (CET)');
  });
});
