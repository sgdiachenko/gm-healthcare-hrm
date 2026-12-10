import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthSession } from '../../shared/api/auth-session';
import { ReadFailure } from '../../shared/api/read-failure';
import { ICU, NIGHT, icuShifts, icuWorkload } from '../../shared/api/examples.testing';
import { MANAGER, READER, WEEK, fakeApi, mount, ready } from './page-harness.testing';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('coverage page frame and states (S9)', () => {
  afterEach(() => { document.body.replaceChildren(); document.body.style.overflow = ''; });

  it('orders context row, summary and calendar, with the week label on one line and one time statement (AC-140, AC-145, AC-341)', async () => {
    const m = await mount();
    await ready(m);
    const order = ['.cv-context', 'app-week-summary', 'app-calendar-region'].map((s) => m.q(s)!);
    expect(order[0]!.compareDocumentPosition(order[1]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(order[1]!.compareDocumentPosition(order[2]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(text(m.q('.cv-week .label'))).toBe('30 Nov – 6 Dec 2026 · Week 49');
    expect(text(m.el)).not.toMatch(/Europe\/Berlin/);
    expect(m.all('.time').filter((n) => /Berlin time/.test(text(n)))).toHaveLength(1);
    expect(text(m.q('.cv-week'))).toMatch(/^Current week .*Week 49/);
    expect(m.all('.cv-week button').map((b) => b.getAttribute('aria-label') ?? text(b))).toEqual(['Current week', 'Previous week', 'Next week']);
  });

  it('shows the four summary figures from the server counts and workload (AC-56–58, AC-129–130, AC-151, AC-152)', async () => {
    const m = await mount();
    await ready(m);
    await m.until(() => expect(text(m.q('app-week-summary'))).toContain('Coverage'));
    const summary = text(m.q('app-week-summary'));
    const assigned = icuShifts.reduce((n, s) => n + s.assignedHeadcount, 0), required = icuShifts.reduce((n, s) => n + s.requiredHeadcount, 0);
    expect(summary).toContain(`${assigned} assigned of ${required} required`);
    expect(summary).toContain(`${icuShifts.filter((s) => s.staffingGap > 0).length === 3 ? '3' : ''} open`.trim());
    expect(summary).toContain('in 3 of 10 shifts');
    expect(summary).toContain('planned, not worked');
    expect(m.q('app-week-summary section')!.classList.contains('compact')).toBe(false);
    expect(m.all('app-week-summary .fig').map((f) => text(f.querySelector('.lab')))).toEqual(['Coverage', 'Staffing gaps', 'Planned workload', 'Staff above the weekly limit']);
  });

  it('is a compact strip of the same figures in 600–1279 and at short height (AC-150)', async () => {
    const m = await mount({ width: 1024, height: 800 });
    await ready(m);
    expect(m.q('app-week-summary section')!.classList.contains('compact')).toBe(true);
    expect(m.all('app-week-summary .fig .lab')).toHaveLength(4);
  });

  it('shows loading instead of zero counts while shifts are pending (AC-102)', async () => {
    const api = fakeApi();
    api.shifts.mockImplementation(() => new Promise(() => undefined));
    const m = await mount({ api });
    await m.until(() => expect(m.q('app-calendar-region app-region-state .loading')).not.toBeNull());
    expect(m.q('app-calendar-region app-region-state [role=status]')).not.toBeNull();
    expect(text(m.q('app-week-summary'))).not.toMatch(/\b0 open|0 \/ 0|0 assigned/);
    expect(m.q('.cv-week')).not.toBeNull(); // selectors stay operable (AC-224)
  });

  it('shows an error with retry for a failed shifts read and keeps the workload figures (AC-103–105, AC-154, AC-229)', async () => {
    const api = fakeApi();
    api.shifts.mockRejectedValue(new ReadFailure('unavailable', 'ab12cd34'));
    const m = await mount({ api });
    await m.until(() => expect(m.controller.shifts.isError()).toBe(true));
    const alert = m.q('app-calendar-region [role=alert]')!;
    expect(text(alert)).toContain('The weekly shift plan did not load');
    expect(text(alert)).toContain('Support reference: ab12cd34');
    expect([...alert.querySelectorAll('p, button:not(app-support-reference button), app-support-reference')].map((n) => n.tagName)).toEqual(['P', 'P', 'BUTTON', 'APP-SUPPORT-REFERENCE']);
    await m.until(() => expect(text(m.q('app-week-summary'))).toContain('planned, not worked'));
    expect(text(m.q('app-week-summary'))).toContain('Not shown');
    expect(text(m.q('app-week-summary'))).toContain('Shift figures are not shown.');
    api.shifts.mockResolvedValue(icuShifts);
    (alert.querySelector('button') as HTMLButtonElement).click();
    await m.until(() => expect(m.q('app-calendar-region app-week-grid')).not.toBeNull());
  });

  it('moves focus to the region heading when retry removes its own button (AC-230)', async () => {
    const api = fakeApi();
    api.shifts.mockRejectedValueOnce(new ReadFailure('unavailable'));
    const m = await mount({ api });
    await m.until(() => expect(m.controller.shifts.isError()).toBe(true));
    const retry = m.q<HTMLButtonElement>('app-calendar-region [role=alert] button')!;
    retry.focus();
    retry.click();
    await m.until(() => expect(document.activeElement).toBe(m.q('#cal-title')));
  });

  it('keeps shown data marked possibly out of date after a failed refetch, with retry above it (AC-106, AC-237)', async () => {
    const m = await mount();
    await ready(m);
    m.api.shifts.mockRejectedValue(new ReadFailure('unavailable'));
    void m.controller.shifts.refetch();
    await m.until(() => expect(m.controller.shifts.isRefetchError()).toBe(true));
    const stale = m.q('app-calendar-region .stale')!;
    expect(text(stale)).toContain('may be out of date');
    expect(stale.querySelector('button')).not.toBeNull();
    expect(m.q('app-calendar-region app-week-grid')).not.toBeNull();
    expect(stale.compareDocumentPosition(m.q('app-calendar-region app-week-grid')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows the neutral not-available state with an action, no data and the context row (AC-44, AC-45, AC-231–233)', async () => {
    const m = await mount({ url: `/coverage?department=2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e&week=${WEEK}` });
    await m.until(() => expect(m.q('[role=alert]')).not.toBeNull());
    expect(text(m.q('[role=alert]'))).toContain('This department or shift is not available.');
    expect(text(m.q('[role=alert]'))).not.toMatch(/exist|permission|denied/i);
    expect(m.q('app-week-summary')).toBeNull();
    expect(m.q('app-calendar-region')).toBeNull();
    expect(m.q('.cv-panel')).toBeNull();
    expect(m.q('.cv-context')).not.toBeNull();
    expect(text(m.q('.cv-dept mat-select'))).toBe('Choose a department');
    (m.q('[role=alert] button') as HTMLButtonElement).click();
    await m.until(() => expect(m.controller.page()).toBe('ready'));
    expect(m.query()['department']).toBe(m.controller.departments.data()![0]!.id);
  });

  it('shows a single permitted department as labelled text instead of a selector (AC-368)', async () => {
    const api = fakeApi();
    api.departments.mockResolvedValue([{ id: ICU, name: 'Intensive Care Unit' }]);
    const m = await mount({ api });
    await ready(m);
    expect(text(m.q('.cv-dept.one .lab'))).toBe('Department');
    expect(text(m.q('.cv-dept.one .name'))).toBe('Intensive Care Unit');
    expect(m.q('.cv-dept mat-select, .cv-dept .chev, .cv-dept [tabindex]')).toBeNull();
    expect(m.q('.cv-dept.one .lab')!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('keeps the selector for two departments, and for one that is not the one in the URL (AC-367, AC-368)', async () => {
    const m = await mount();
    await ready(m);
    expect(m.q('.cv-dept mat-select')).not.toBeNull();
    expect(m.q('.cv-dept.one')).toBeNull();
    TestBed.resetTestingModule();
    document.body.replaceChildren();
    const api = fakeApi();
    api.departments.mockResolvedValue([{ id: ICU, name: 'Intensive Care Unit' }]);
    const other = await mount({ api, url: `/coverage?department=2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e&week=${WEEK}` });
    await other.until(() => expect(other.q('[role=alert]')).not.toBeNull());
    expect(other.q('.cv-dept mat-select')).not.toBeNull();
    expect(other.q('.cv-dept.one')).toBeNull();
  });

  it('shows "No department available" without a department-scoped request (AC-46)', async () => {
    const api = fakeApi();
    api.departments.mockResolvedValue([]);
    const m = await mount({ api, url: '/coverage' });
    await m.until(() => expect(text(m.q('[role=alert]'))).toContain('No department available'));
    expect(api.shifts).not.toHaveBeenCalled();
  });

  it('shows not-available-in-mock when the mock has no example (AC-116)', async () => {
    const api = fakeApi();
    api.departments.mockRejectedValue(new ReadFailure('not-in-mock'));
    const m = await mount({ api, url: '/coverage' });
    await m.until(() => expect(text(m.q('[role=alert]'))).toContain('Not available in the mock'));
  });

  it('says the department is view only for a read-only role and offers no selection (AC-74, AC-236)', async () => {
    const m = await mount({ roles: READER });
    await ready(m);
    expect(text(m.q('.cv-note'))).toBe('Intensive Care Unit is view only.');
  });

  it('shows no view-only note to a staffing manager', async () => {
    const m = await mount({ roles: MANAGER });
    await ready(m);
    expect(m.q('.cv-note')).toBeNull();
  });

  it('shows the no-shifts state without notice, with "not planned" figures and team hours still available (AC-109, AC-156, AC-301, AC-302, AC-327)', async () => {
    const m = await mount({ url: `/coverage?department=${ICU}&week=2026-12-07` });
    await ready(m);
    await m.until(() => expect(m.all('.none')).toHaveLength(21));
    expect(m.all('app-week-summary .fig').every((f) => text(f).includes('Not planned'))).toBe(true);
    expect(text(m.q('app-week-summary'))).not.toMatch(/covered|\b0 open/i);
    expect(m.q('app-calendar-region [role=alert], app-calendar-region [role=status]')).toBeNull();
    expect(text(m.q('.cv-panel'))).toContain('Team hours');
    await m.until(() => expect(m.q('.cv-panel .group')).not.toBeNull());
  });

  it('counts the staff above the weekly limit from the workload entries and names the limit when shared (AC-129, AC-130, AC-297)', async () => {
    const api = fakeApi();
    api.workload.mockResolvedValue({ ...icuWorkload, employees: icuWorkload.employees.map((e, i) => ({ ...e, weeklyPlannedLimitMinutes: 2100, plannedMinutes: i < 2 ? 2160 : i === 2 ? 2100 : Math.min(e.plannedMinutes, 1000) })) });
    const m = await mount({ api });
    await ready(m);
    const tile = m.all('app-week-summary .fig')[3]!;
    await m.until(() => expect(text(tile)).toContain('2'));
    expect(text(tile)).toContain('over 35 h per week');
    expect(tile.querySelector('svg')).not.toBeNull();
  });

  it('shows no count and no limit while the workload is pending or failed (AC-131)', async () => {
    const api = fakeApi();
    api.workload.mockRejectedValue(new ReadFailure('unavailable'));
    const m = await mount({ api });
    await m.until(() => expect(m.controller.workload.isError()).toBe(true));
    const tile = m.all('app-week-summary .fig')[3]!;
    expect(text(tile)).toContain('Not loaded');
    expect(text(tile)).not.toMatch(/\d/);
    expect(text(m.q('app-week-summary'))).toContain('Workload did not load');
  });

  it('labels weeks of two years and week 53 (AC-145)', async () => {
    const m = await mount({ url: `/coverage?department=${ICU}&week=2026-12-28` });
    await m.until(() => expect(text(m.q('.cv-week .label'))).toBe('28 Dec 2026 – 3 Jan 2027 · Week 53'));
  });

  it('keeps the week selector operable and clears the shift on a week change (AC-47, AC-48, AC-224)', async () => {
    const m = await mount({ url: `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}` });
    await ready(m);
    (m.byText('.cv-week button', /Next week/) ?? m.q('[aria-label="Next week"]'))!.click();
    await m.until(() => expect(m.query()).toEqual({ department: ICU, week: '2026-12-07' }));
  });
});

describe('coverage page with an unconfirmed session', () => {
  afterEach(() => document.body.replaceChildren());

  it('shows the session failure with a manual retry instead of loading or an empty department (SPEC-02-AC-27, -42)', async () => {
    const m = await mount();
    await ready(m);
    const auth = TestBed.inject(AuthSession);
    const retry = vi.spyOn(auth, 'retryRestore').mockResolvedValue();
    auth.status.set('error');
    await m.until(() => expect(text(m.q('[role=alert]'))).toContain('Your session status could not be confirmed.'));
    expect(text(m.el)).not.toMatch(/Loading departments|No department/);
    expect(m.q('mat-select')).toBeNull();
    (m.byText('[role=alert] button', 'Retry') as HTMLButtonElement).click();
    expect(retry).toHaveBeenCalledOnce();
  });
});
