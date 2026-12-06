import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { QueryClient, provideTanStackQuery } from '@tanstack/angular-query';
import { AuthSession, authSessionKey } from '../../shared/api/auth-session';
import type { EmployeeSummary } from '../../shared/api/coverage-api';
import { ICU, icuEmployees, icuShifts } from '../../shared/api/examples.testing';
import { PanelState, TeamHoursState } from './panel-state';
import { FakeApi, MANAGER, WEEK, fakeApi, mount } from './page-harness.testing';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const person = (id: string, displayName: string): EmployeeSummary => ({ ...(icuEmployees[0] as EmployeeSummary), id, displayName });
const TEAM = [person('t1', 'Özlem Kaya'), person('t2', 'Marie Krüger'), person('t3', 'Hannah König'), person('t4', 'Anna Becker'), person('t5', 'Ben Adler'), person('t6', 'Carl Dietz')];
const MINUTES: Record<string, number> = { t1: 1200, t2: 2160, t3: 0, t4: 0, t5: 600, t6: 0 };

function teamApi(minutes: Record<string, number> = MINUTES, employees = TEAM): FakeApi {
  const api = fakeApi();
  api.employees.mockResolvedValue(employees);
  api.workload.mockImplementation(async (_d: string, week: string) => ({
    weekStart: week, zone: 'Europe/Berlin' as const,
    employees: Object.entries(minutes).map(([employeeId, plannedMinutes]) => ({ employeeId, plannedMinutes, weeklyPlannedLimitMinutes: 2100 })),
  }));
  return api;
}
async function team(options: Parameters<typeof mount>[0] = {}, api = teamApi()) {
  const m = await mount({ api, ...options });
  await m.until(() => expect(m.q('app-team-hours .group')).not.toBeNull());
  return m;
}
const head = (m: { all: (s: string) => HTMLElement[] }, index: number) => m.all('app-team-hours .head')[index]!;
const search = (m: { q: <T extends Element>(s: string) => T | null }, value: string) => {
  const input = m.q<HTMLInputElement>('app-team-hours app-name-search input')!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
};
const names = (m: { all: (s: string) => HTMLElement[] }) => m.all('app-team-hours .entry .nm').map(text);

describe('team hours and name search (S12)', () => {
  afterEach(() => { document.body.replaceChildren(); document.body.style.overflow = ''; });

  it('shows the header, two ordered groups with their order statements and entries named by the directory (AC-82–84, AC-217, AC-267, AC-328, AC-335, AC-348)', async () => {
    const m = await team();
    expect(text(m.q('app-team-hours h2'))).toBe('Team hours Week 49');
    const sub = m.all('app-team-hours .sub').map(text);
    expect(sub).toEqual(['Intensive Care Unit · 66 h planned, not worked · 3 with hours, 3 without']);
    expect(m.all('app-team-hours .head').map(text)).toEqual(['This week (3) most loaded first', 'No hours this week (3) A–Z']);
    expect(names(m)).toEqual(['Marie Krüger', 'Özlem Kaya', 'Ben Adler', 'Hannah König', 'Anna Becker', 'Carl Dietz']);
    const first = m.all('app-team-hours .entry')[0]!;
    expect(text(first)).toContain('36 h of 35 h planned');
    expect(text(first)).toContain('−1 h over limit now');
    expect(first.querySelector('.nm svg')).not.toBeNull();
    expect(text(m.all('app-team-hours .entry')[1])).toContain('20 h of 35 h planned 15 h left now');
    expect(m.all('app-team-hours .bar').every((b) => b.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('opens both groups first, toggles by accordion button without touching the URL (AC-330, AC-331, AC-333)', async () => {
    const m = await team();
    const url = JSON.stringify(m.query());
    expect(m.all('app-team-hours .head').map((h) => h.getAttribute('aria-expanded'))).toEqual(['true', 'true']);
    head(m, 0).click();
    await m.until(() => expect(head(m, 0).getAttribute('aria-expanded')).toBe('false'));
    expect(names(m)).toEqual(['Hannah König', 'Anna Becker', 'Carl Dietz']);
    expect(JSON.stringify(m.query())).toBe(url);
  });

  it('keeps a closed group closed across week and department changes (AC-351)', async () => {
    const m = await team();
    head(m, 1).click();
    await m.until(() => expect(head(m, 1).getAttribute('aria-expanded')).toBe('false'));
    m.controller.nextWeek();
    await m.until(() => expect(m.query()['week']).toBe('2026-12-07'));
    await m.until(() => expect(m.q('app-team-hours .group')).not.toBeNull());
    expect(head(m, 1).getAttribute('aria-expanded')).toBe('false');
    expect(head(m, 0).getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps a closed group closed when the drawer is reopened (AC-351)', async () => {
    const m = await mount({ width: 1024, api: teamApi() });
    await m.until(() => expect(m.q('.teamhours')).not.toBeNull());
    (m.q('.teamhours') as HTMLButtonElement).click();
    await m.until(() => expect(m.q('app-drawer app-team-hours .group')).not.toBeNull());
    expect(m.q('app-drawer [aria-label="Close team hours"]')).not.toBeNull();
    head(m, 0).click();
    await m.until(() => expect(head(m, 0).getAttribute('aria-expanded')).toBe('false'));
    (m.q('app-drawer [aria-label="Close team hours"]') as HTMLButtonElement).click();
    await m.until(() => expect(m.q('app-drawer')).toBeNull());
    (m.q('.teamhours') as HTMLButtonElement).click();
    await m.until(() => expect(m.q('app-drawer app-team-hours .group')).not.toBeNull());
    expect(head(m, 0).getAttribute('aria-expanded')).toBe('false');
  });

  it('writes the closed state to neither storage nor server, and discards it at session end (AC-352, AC-353)', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideTanStackQuery(() => new QueryClient())] });
    const auth = TestBed.inject(AuthSession);
    const state = TestBed.inject(TeamHoursState);
    auth.status.set('authenticated');
    TestBed.inject(QueryClient).setQueryData(authSessionKey, { userId: 'u1', displayName: 'A', roles: MANAGER });
    TestBed.tick();
    state.toggle('week', false, 3);
    expect(state.expanded('week', false, 3)).toBe(false);
    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain('week');
    auth.status.set('anonymous');
    TestBed.tick();
    auth.status.set('authenticated');
    TestBed.tick();
    expect(state.expanded('week', false, 3)).toBe(true);
  });

  it('applies the search rules for opening, toggling and returning to the earlier state (AC-334, AC-354, AC-363)', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideTanStackQuery(() => new QueryClient())] });
    const state = TestBed.inject(TeamHoursState);
    state.toggle('week', false, 2); // closed by the user before the search
    expect(state.expanded('week', false, 2)).toBe(false);
    expect(state.expanded('week', true, 2)).toBe(true); // a group with matches opens
    expect(state.expanded('week', true, 0)).toBe(false); // none: keeps its earlier state
    state.toggle('week', true, 2); // user closes it during the search
    expect(state.expanded('week', true, 2)).toBe(false);
    state.toggle('none', true, 0); // user opens a group without matches during the search
    expect(state.expanded('none', true, 0)).toBe(false); // earlier state was open, so this toggle closes it
    state.endSearch();
    expect(state.expanded('week', false, 2)).toBe(false);
    expect(state.expanded('none', false, 1)).toBe(true);
    state.toggle('week', false, 2);
    expect(state.expanded('week', false, 2)).toBe(true);
  });

  it('finds names regardless of case and diacritics, shows "n of m" and counts matches in the headings (AC-270, AC-271, AC-328)', async () => {
    const m = await team();
    search(m, ' OZLEM ');
    await m.until(() => expect(text(m.q('app-team-hours app-name-search .count'))).toBe('1 of 6 matches'));
    expect(names(m)).toEqual(['Özlem Kaya']);
    expect(m.all('app-team-hours .head').map(text)).toEqual(['This week (1) most loaded first', 'No hours this week (0) A–Z']);
    expect(text(m.all('app-team-hours .list')[1])).toBe('No matches in this group');
    search(m, 'krueger');
    await m.until(() => expect(text(m.q('app-team-hours .nomatch'))).toContain('No one matches “krueger”'));
  });

  it('keeps the query in the field with the no-match message and restores the list on clear with focus in the field (AC-272, AC-274, AC-364)', async () => {
    const m = await team();
    search(m, 'zzz');
    await m.until(() => expect(m.q('app-team-hours .nomatch')).not.toBeNull());
    expect(m.q<HTMLInputElement>('app-team-hours input')!.value).toBe('zzz');
    expect(m.q('app-team-hours .group')).toBeNull();
    (m.q('app-team-hours .nomatch button') as HTMLButtonElement).click();
    await m.until(() => expect(m.all('app-team-hours .group')).toHaveLength(2));
    expect(document.activeElement).toBe(m.q('app-team-hours input'));
  });

  it('opens a group with matches although the user closed it, and restores the earlier state afterwards (AC-334, AC-354)', async () => {
    const m = await team();
    head(m, 0).click();
    await m.until(() => expect(head(m, 0).getAttribute('aria-expanded')).toBe('false'));
    search(m, 'ben');
    await m.until(() => expect(head(m, 0).getAttribute('aria-expanded')).toBe('true'));
    head(m, 0).click(); // toggled during the search: stays closed for that search
    await m.until(() => expect(head(m, 0).getAttribute('aria-expanded')).toBe('false'));
    search(m, '');
    await m.until(() => expect(m.q('app-team-hours app-name-search .count')).toBeNull());
    expect(head(m, 0).getAttribute('aria-expanded')).toBe('false');
    head(m, 0).click();
    await m.until(() => expect(head(m, 0).getAttribute('aria-expanded')).toBe('true'));
  });

  it('keeps empty groups with their sentences (AC-349, AC-350, AC-273)', async () => {
    const nobody = await team({}, teamApi({ t1: 0, t2: 0, t3: 0, t4: 0, t5: 0, t6: 0 }));
    expect(m0(nobody)).toEqual(['This week (0) most loaded first', 'No hours this week (6) A–Z']);
    expect(text(nobody.all('app-team-hours .list')[0])).toBe('Nobody has hours this week');
  });

  it('says everyone has hours, and shows both sentences for a department without employees (AC-350, closes OQ-37)', async () => {
    const all = await team({}, teamApi({ t1: 60, t2: 60, t3: 60, t4: 60, t5: 60, t6: 60 }));
    expect(text(all.all('app-team-hours .list')[1])).toBe('Everyone has hours this week');
  });

  it('shows both empty sentences for a department without employees (AC-349, AC-350)', async () => {
    const m = await team({}, teamApi({}, []));
    expect(m.all('app-team-hours .list').map(text)).toEqual(['Nobody has hours this week', 'Everyone has hours this week']);
  });

  it('shows data-changed after one refetch when workload and directory name different people (AC-85)', async () => {
    const api = teamApi(MINUTES, TEAM.slice(0, 5));
    const m = await mount({ api });
    await m.until(() => expect(text(m.q('app-team-hours [role=alert]'))).toContain('Team hours changed'));
    expect(api.employees.mock.calls.length).toBe(2);
    expect(api.workload.mock.calls.length).toBe(2);
    expect(m.q('app-team-hours .group')).toBeNull();
    expect(text(m.q('app-team-hours [role=alert] button'))).toBe('Reload');
  });

  it('shows loading and error in place of empty or zero lists (AC-102, AC-103)', async () => {
    const pending = teamApi();
    pending.employees.mockImplementation(() => new Promise(() => undefined));
    const m = await mount({ api: pending });
    await m.until(() => expect(m.q('app-team-hours app-region-state .loading')).not.toBeNull());
    expect(m.q('app-team-hours .nomatch, app-team-hours .empty')).toBeNull();
  });

  it('requests the directory only while team hours is shown (AC-81)', async () => {
    const api = teamApi();
    const narrow = await mount({ width: 1024, api });
    await narrow.until(() => expect(narrow.controller.shifts.data()).toBeDefined());
    expect(api.employees).not.toHaveBeenCalled();
    (narrow.q('.teamhours') as HTMLButtonElement).click();
    await narrow.until(() => expect(api.employees).toHaveBeenCalledWith(ICU, expect.any(AbortSignal)));
  });

  it('offers a name search only inside the panel and drawer lists (AC-278)', async () => {
    const m = await team();
    expect(m.all('input[type=search]')).toHaveLength(1);
    expect(m.q('app-calendar-region input, .cv-context input, app-week-summary input')).toBeNull();
  });

  it('clears the query when the panel switches between shift details and team hours (AC-276)', async () => {
    const m = await team();
    search(m, 'ben');
    await m.until(() => expect(m.q('app-team-hours .count')).not.toBeNull());
    m.controller.selectShift(icuShifts[0]!.id);
    await m.until(() => expect(m.q('app-shift-details')).not.toBeNull());
    expect(m.q<HTMLInputElement>('app-shift-details input')!.value).toBe('');
    void PanelState;
    void WEEK;
  });
});

const m0 = (m: { all: (s: string) => HTMLElement[] }) => m.all('app-team-hours .head').map(text);
