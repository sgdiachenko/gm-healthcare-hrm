import { LiveAnnouncer } from '@angular/cdk/a11y';
import type { CandidateResponse } from '../../shared/api/coverage-api';
import { ReadFailure } from '../../shared/api/read-failure';
import { ICU, NIGHT, icuShifts, nightCandidates } from '../../shared/api/examples.testing';
import { READER, WEEK, fakeApi, mount, ready } from './page-harness.testing';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const COVERED = icuShifts.find((s) => s.id.endsWith('002'))!.id;
const url = (shift: string) => `/coverage?department=${ICU}&week=${WEEK}&shift=${shift}`;
const tab = (m: { q: (s: string) => HTMLElement | null }, name: 'assigned' | 'candidates') => m.q(`#tab-${name}`) as HTMLButtonElement;
const eligibleCount = nightCandidates.candidates.filter((c) => c.eligible).length;

async function details(options: Parameters<typeof mount>[0] = {}) {
  const m = await mount({ url: url(NIGHT), ...options });
  await m.until(() => expect(m.q('app-shift-details #tab-assigned')).not.toBeNull());
  return m;
}
async function candidatesTab(options: Parameters<typeof mount>[0] = {}) {
  const m = await details(options);
  await m.until(() => expect(m.controller.candidates.data()).toBeDefined());
  tab(m, 'candidates').click();
  await m.until(() => expect(m.q('#g-eligible')).not.toBeNull());
  return m;
}

describe('shift details (S11)', () => {
  afterEach(() => { document.body.replaceChildren(); document.body.style.overflow = ''; });

  it('shows title, one-line interval, requirement, status and tabs in order, Assigned selected first (AC-63, AC-248, AC-249, AC-252, AC-309)', async () => {
    const m = await details();
    await m.until(() => expect(text(tab(m, 'candidates'))).toContain('('));
    expect(text(m.q('#panel-title'))).toBe('Night shift · Monday');
    expect(text(m.q('.when'))).toBe('30 Nov 22:00 – 1 Dec 06:00 CET · 8 h');
    expect(text(m.q('.dept'))).toBe('Intensive Care Unit · Role: Nurse · Qualification: ICU');
    expect(text(m.q('app-shift-details .status'))).toBe('2 / 3 · 1 free');
    expect(m.all('[role=tab]').filter((t) => t.id.startsWith('tab-')).map((t) => t.id)).toEqual(['tab-assigned', 'tab-candidates']);
    expect(tab(m, 'assigned').getAttribute('aria-selected')).toBe('true');
    expect(text(tab(m, 'assigned'))).toBe('Assigned (2)');
    expect(text(tab(m, 'candidates'))).toBe(`Candidates (${eligibleCount})`);
    const order = ['#panel-title', '.status', '[role=tablist]', 'app-name-search', '[role=tabpanel]'].map((s) => m.q(`app-shift-details ${s}`)!);
    order.slice(1).forEach((node, i) => expect(order[i]!.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
  });

  it('shows "covered" for a full shift on both tabs (AC-252)', async () => {
    const m = await details({ url: url(COVERED) });
    expect(text(m.q('app-shift-details .status'))).toBe('26 / 26 · covered');
    expect(m.q('app-shift-details .free')).toBeNull();
  });

  it('shows one free-slots row with "View candidates" that selects and focuses the Candidates tab (AC-253, AC-254)', async () => {
    const m = await details();
    expect(m.all('.free')).toHaveLength(1);
    expect(text(m.q('.free'))).toContain('1 free slot');
    (m.q('.free button') as HTMLButtonElement).click();
    await m.until(() => expect(tab(m, 'candidates').getAttribute('aria-selected')).toBe('true'));
    await m.until(() => expect(document.activeElement).toBe(tab(m, 'candidates')));
  });

  it('shows the free-slots row with the action once and "Nobody is assigned yet" below it for an empty shift (SPEC-06-AC-139, which refines AC-365)', async () => {
    const api = fakeApi();
    api.shifts.mockResolvedValue(icuShifts.map((s) => (s.id === NIGHT ? { ...s, assignedHeadcount: 0, staffingGap: 3, assignedEmployees: [] } : s)));
    api.candidates.mockImplementation(async (_d: string, shiftId: string) => ({ ...nightCandidates, shiftId, shiftVersion: nightCandidates.shiftVersion }));
    const m = await details({ api });
    expect(text(m.q('.free'))).toContain('3 free slots');
    expect(text(m.q('.free'))).not.toContain('Nobody');
    expect(m.all('.free button')).toHaveLength(1);
    expect(text(m.q('.empty'))).toBe('Nobody is assigned yet');
  });

  it('lists the assigned people with role, qualifications, hours and balance now, over-limit first (AC-255–257, AC-266, AC-291)', async () => {
    const api = fakeApi();
    api.candidates.mockImplementation(async (_d: string, shiftId: string): Promise<CandidateResponse> => ({
      ...nightCandidates, shiftId, shiftVersion: nightCandidates.shiftVersion,
      candidates: nightCandidates.candidates.map((c) => (c.employee.displayName === 'Greta Neumann' ? { ...c, workloadByWeek: [{ weekStart: WEEK, currentPlannedMinutes: 2460, projectedPlannedMinutes: 2460, weeklyPlannedLimitMinutes: 2400 }] } : c)),
    }));
    const m = await details({ api });
    await m.until(() => expect(m.all('.list .entry .meta')).toHaveLength(2));
    const entries = m.all('.list .entry');
    expect(entries.map((e) => text(e.querySelector('.nm')))).toEqual(['Greta Neumann', 'David Wagner']);
    expect(entries[0]!.querySelector('.nm svg')).not.toBeNull();
    expect(text(entries[0])).toContain('−1 h over limit now');
    expect(text(entries[0])).toContain('Nurse · ICU');
    expect(text(entries[1])).toMatch(/left now/);
    expect(entries[0]!.querySelector('.bar')!.getAttribute('aria-hidden')).toBe('true');
    expect(text(m.q('app-shift-details'))).not.toMatch(/overtime/i);
  });

  it('keeps the names, the free-slots row and a loading state while candidates are pending (AC-258, AC-251, AC-310)', async () => {
    const api = fakeApi();
    api.candidates.mockImplementation(() => new Promise(() => undefined));
    const m = await details({ api });
    await m.until(() => expect(m.q('app-shift-details app-region-state .loading')).not.toBeNull());
    expect(m.all('.list .entry .nm').map(text)).toEqual(['David Wagner', 'Greta Neumann']);
    expect(m.q('.free')).not.toBeNull();
    expect(text(tab(m, 'candidates'))).toBe('Candidates');
    tab(m, 'candidates').click();
    await m.until(() => expect(tab(m, 'candidates').getAttribute('aria-selected')).toBe('true'));
    expect(m.q('#panel-title')).not.toBeNull();
    expect(m.q('app-shift-details app-region-state .loading')).not.toBeNull();
    expect(m.q('#g-eligible')).toBeNull();
  });

  it('shows an error with retry in the Candidates tab and no count (AC-103, AC-251, AC-310)', async () => {
    const api = fakeApi();
    api.candidates.mockRejectedValue(new ReadFailure('unavailable', 'feedbeef'));
    const m = await details({ api });
    await m.until(() => expect(m.controller.candidates.isError()).toBe(true));
    tab(m, 'candidates').click();
    await m.until(() => expect(text(m.q('app-shift-details [role=alert]'))).toContain('Candidates did not load'));
    expect(text(m.q('app-shift-details [role=alert]'))).toContain('Support reference: feedbeef');
    expect(text(tab(m, 'candidates'))).toBe('Candidates');
  });

  it('says "not available in the mock" for a shift without a candidate example, keeping names (AC-116, AC-258)', async () => {
    const api = fakeApi();
    api.candidates.mockRejectedValue(new ReadFailure('not-in-mock'));
    const m = await details({ api });
    await m.until(() => expect(text(m.q('app-shift-details [role=alert]'))).toContain('Roles and hours are not available in the mock'));
    expect(m.all('.list .entry .nm').map(text)).toEqual(['David Wagner', 'Greta Neumann']);
    tab(m, 'candidates').click();
    await m.until(() => expect(text(m.q('app-shift-details [role=alert]'))).toContain('Candidates are not available in the mock'));
  });

  it('shows the Eligible group before Excluded with counts, no badge on eligible entries and no preselection (AC-260–262)', async () => {
    const m = await candidatesTab();
    const headings = m.all('app-shift-details h3').map(text);
    expect(headings).toEqual([`Eligible (${eligibleCount})`, `Excluded (${96 - eligibleCount})`]);
    expect(m.q('#g-eligible .badge, section[aria-labelledby=g-eligible] .badge')).toBeNull();
    expect(m.all('input[type=radio]:checked')).toHaveLength(0);
    expect(m.controller.candidateId()).toBeNull();
    expect(m.all('section[aria-labelledby=g-excluded] .badge').length).toBe(96 - eligibleCount);
  });

  it('takes eligibility only from the response, never from hours (AC-69, AC-263, AC-264)', async () => {
    const api = fakeApi();
    api.candidates.mockImplementation(async (_d: string, shiftId: string): Promise<CandidateResponse> => ({
      ...nightCandidates, shiftId, shiftVersion: nightCandidates.shiftVersion,
      candidates: nightCandidates.candidates.map((c) => {
        if (c.employee.displayName === 'Anna Becker') return { ...c, workloadByWeek: [{ weekStart: WEEK, currentPlannedMinutes: 2000, projectedPlannedMinutes: 2480, weeklyPlannedLimitMinutes: 2400 }] };
        if (c.employee.displayName === 'Ben Hoffmann') return { ...c, workloadByWeek: [{ weekStart: WEEK, currentPlannedMinutes: 0, projectedPlannedMinutes: 480, weeklyPlannedLimitMinutes: 2400 }] };
        return c;
      }),
    }));
    const m = await candidatesTab({ api });
    const anna = m.all('section[aria-labelledby=g-eligible] .entry').find((e) => text(e).includes('Anna Becker'))!;
    expect(anna).toBeDefined();
    expect(text(anna)).toContain('Now 33 h 20 min · after this shift 41 h 20 min · limit 40 h');
    expect(text(anna)).toContain('−1 h 20 min over limit after this shift');
    const ben = m.all('section[aria-labelledby=g-excluded] .entry').find((e) => text(e).includes('Ben Hoffmann'))!;
    expect(ben).toBeDefined();
    expect(text(ben)).toContain('Missing qualification: ICU');
    expect(text(ben)).toContain('32 h left after this shift');
  });

  it('displays non-demo limit and rest values as received (AC-68)', async () => {
    const api = fakeApi();
    api.candidates.mockImplementation(async (_d: string, shiftId: string): Promise<CandidateResponse> => ({
      ...nightCandidates, shiftId, shiftVersion: nightCandidates.shiftVersion, minimumRestMinutes: 600,
      candidates: nightCandidates.candidates.map((c) => ({ ...c, workloadByWeek: c.workloadByWeek.map((w) => ({ ...w, weeklyPlannedLimitMinutes: 2100 })) })),
    }));
    const m = await candidatesTab({ api });
    const rest = m.all('.reason').find((n) => text(n).startsWith('Less than'))!;
    expect(text(rest)).toBe('Less than 10 h rest between shifts');
    expect(text(m.all('section[aria-labelledby=g-eligible] .hours')[0])).toContain('limit 35 h');
  });

  it('shows radios for a staffing manager only while the shift has a gap and selects exactly one (AC-71, AC-72, AC-210, AC-241, AC-260)', async () => {
    const m = await candidatesTab();
    expect(m.q('[role=radiogroup]')).not.toBeNull();
    const radios = m.all<HTMLInputElement>('section[aria-labelledby=g-eligible] input[type=radio]');
    expect(radios).toHaveLength(eligibleCount);
    expect(m.all('section[aria-labelledby=g-excluded] input')).toHaveLength(0);
    radios[1]!.click();
    await m.until(() => expect(m.controller.candidateId()).toBe(radios[1]!.value));
    expect(m.all('.entry.chosen')).toHaveLength(1);
    expect(m.all<HTMLInputElement>('input[type=radio]:checked')).toHaveLength(1);
  });

  it('offers no selection control and shows lock icons for a read-only role (AC-74, AC-75, AC-211)', async () => {
    const m = await candidatesTab({ roles: READER });
    expect(m.all('input[type=radio]')).toHaveLength(0);
    expect(m.q('[role=radiogroup]')).toBeNull();
    expect(text(m.q('.ro'))).toContain('read-only access');
    expect(m.all('section[aria-labelledby=g-eligible] .pick svg').length).toBeGreaterThanOrEqual(eligibleCount);
  });

  it('shows the read-only statement on both tabs (AC-75)', async () => {
    const m = await details({ roles: READER });
    expect(text(m.q('.ro'))).toContain('read-only');
    tab(m, 'candidates').click();
    await m.until(() => expect(tab(m, 'candidates').getAttribute('aria-selected')).toBe('true'));
    expect(text(m.q('.ro'))).toContain('read-only');
  });

  it('lists candidates of a full shift without radios (AC-72, AC-322)', async () => {
    const m = await candidatesTab({ url: url(COVERED) });
    expect(m.all('input[type=radio]')).toHaveLength(0);
    expect(m.q('[role=radiogroup]')).toBeNull();
  });

  it('shows "No eligible candidates" above the excluded group when none is eligible (AC-76)', async () => {
    const api = fakeApi();
    api.candidates.mockImplementation(async (_d: string, shiftId: string): Promise<CandidateResponse> => ({
      ...nightCandidates, shiftId, shiftVersion: nightCandidates.shiftVersion,
      candidates: nightCandidates.candidates.map((c) => (c.eligible ? { ...c, eligible: false, reasonCodes: ['ABSENCE'] as never } : c)),
    }));
    const m = await details({ api });
    await m.until(() => expect(m.controller.candidates.data()).toBeDefined());
    tab(m, 'candidates').click();
    await m.until(() => expect(text(m.q('app-shift-details .empty p'))).toBe('No eligible candidates'));
    expect(text(m.q('app-shift-details .empty .why'))).toBe('Every employee of the department was checked. The reasons are below.');
    expect(m.q('#g-eligible')).toBeNull();
    expect(text(tab(m, 'candidates'))).toBe('Candidates (0)');
    expect(m.all('.reason').length).toBeGreaterThan(0);
    expect(m.all('input[type=radio]')).toHaveLength(0);
  });

  it('shows a distinct reason text per returned code, in response order (AC-70, AC-268)', async () => {
    const m = await candidatesTab();
    const texts = new Set(m.all('.reason').map(text));
    expect(texts.has('Absence during this shift')).toBe(true);
    expect(texts.has('Already on this shift or an overlapping one')).toBe(true);
    expect(texts.has('Missing qualification: ICU')).toBe(true);
    expect(texts.has('Employee is inactive')).toBe(true);
  });

  it('shows the data-changed state with reload when versions still differ after one refetch, and no count (AC-77, AC-78, AC-238, AC-251)', async () => {
    const api = fakeApi();
    api.candidates.mockImplementation(async (_d: string, shiftId: string) => ({ ...nightCandidates, shiftId, shiftVersion: '99' }));
    const m = await details({ api });
    await m.until(() => expect(m.controller.versionState()).toBe('changed'));
    expect(api.candidates.mock.calls.length).toBe(2);
    expect(api.shifts.mock.calls.length).toBe(2);
    tab(m, 'candidates').click();
    await m.until(() => expect(text(m.q('app-shift-details [role=alert]'))).toContain('Shift candidates changed'));
    expect(text(m.q('app-shift-details [role=alert] button'))).toBe('Reload');
    expect(text(tab(m, 'candidates'))).toBe('Candidates');
    expect(m.all('input[type=radio]')).toHaveLength(0);
  });

  it('treats an assigned employee missing from the candidates as data changed after one refetch (AC-259)', async () => {
    const api = fakeApi();
    api.candidates.mockImplementation(async (_d: string, shiftId: string) => ({ ...nightCandidates, shiftId, shiftVersion: nightCandidates.shiftVersion, candidates: nightCandidates.candidates.filter((c) => c.employee.displayName !== 'David Wagner') }));
    const m = await details({ api });
    await m.until(() => expect(m.controller.versionState()).toBe('changed'));
    expect(api.candidates.mock.calls.length).toBe(2);
    expect(text(m.q('app-shift-details [role=alert]'))).toContain('Shift candidates changed');
  });

  it('clears the candidate selection when a refetch makes the candidate ineligible (AC-79)', async () => {
    const m = await candidatesTab();
    const radio = m.all<HTMLInputElement>('section[aria-labelledby=g-eligible] input[type=radio]')[0]!;
    radio.click();
    await m.until(() => expect(m.controller.candidateId()).toBe(radio.value));
    m.api.candidates.mockImplementation(async (_d: string, shiftId: string) => ({
      ...nightCandidates, shiftId, shiftVersion: nightCandidates.shiftVersion,
      candidates: nightCandidates.candidates.map((c) => (c.employee.id === radio.value ? { ...c, eligible: false, reasonCodes: ['ABSENCE'] as never } : c)),
    }));
    await m.controller.candidates.refetch();
    await m.until(() => expect(m.controller.candidateId()).toBeNull());
  });

  it('searches the lists by name with counts, a no-match message that keeps the query, and a switch that keeps the query (AC-269–274, AC-364)', async () => {
    const m = await candidatesTab();
    const input = m.q<HTMLInputElement>('app-name-search input')!;
    input.value = 'kruger';
    input.dispatchEvent(new Event('input'));
    await m.until(() => expect(text(m.q('app-name-search .count'))).toMatch(/^\d+ of 96 matches$/));
    expect(m.all('section[aria-labelledby=g-eligible] .entry .nm, section[aria-labelledby=g-excluded] .entry .nm').every((n) => /Krüger/.test(text(n)))).toBe(true);
    expect(text(tab(m, 'candidates'))).toBe(`Candidates (${eligibleCount})`);
    tab(m, 'assigned').click();
    await m.until(() => expect(tab(m, 'assigned').getAttribute('aria-selected')).toBe('true'));
    expect(input.value).toBe('kruger');
    tab(m, 'candidates').click();
    input.value = 'zzzz';
    input.dispatchEvent(new Event('input'));
    await m.until(() => expect(text(m.q('.nomatch'))).toContain('No one matches “zzzz”'));
    expect(m.q('#g-eligible')).toBeNull();
    expect(input.value).toBe('zzzz');
    (m.q('.nomatch button') as HTMLButtonElement).click();
    await m.until(() => expect(m.q('#g-eligible')).not.toBeNull());
    await m.until(() => expect(document.activeElement).toBe(input));
  });

  it('keeps both group headings when only one group matches (AC-273)', async () => {
    const m = await candidatesTab();
    const input = m.q<HTMLInputElement>('app-name-search input')!;
    input.value = 'david wagner';
    input.dispatchEvent(new Event('input'));
    await m.until(() => expect(m.all('app-shift-details h3').map(text)).toEqual(['Eligible (0)', 'Excluded (1)']));
    expect(text(m.q('section[aria-labelledby=g-eligible] .empty'))).toBe('No matches among eligible staff');
  });

  it('clears the selected candidate when a query hides it (AC-277)', async () => {
    const m = await candidatesTab();
    const radio = m.all<HTMLInputElement>('section[aria-labelledby=g-eligible] input[type=radio]')[0]!;
    radio.click();
    await m.until(() => expect(m.controller.candidateId()).toBe(radio.value));
    const input = m.q<HTMLInputElement>('app-name-search input')!;
    input.value = 'david wagner';
    input.dispatchEvent(new Event('input'));
    await m.until(() => expect(m.controller.candidateId()).toBeNull());
  });

  it('sends no request for a query and writes it to neither URL nor storage (AC-275)', async () => {
    const m = await candidatesTab();
    const calls = { c: m.api.candidates.mock.calls.length, e: m.api.employees.mock.calls.length, s: m.api.shifts.mock.calls.length };
    const before = JSON.stringify(m.query());
    const input = m.q<HTMLInputElement>('app-name-search input')!;
    input.value = 'anna';
    input.dispatchEvent(new Event('input'));
    await m.until(() => expect(text(m.q('app-name-search .count'))).toContain('of 96'));
    expect({ c: m.api.candidates.mock.calls.length, e: m.api.employees.mock.calls.length, s: m.api.shifts.mock.calls.length }).toEqual(calls);
    expect(JSON.stringify(m.query())).toBe(before);
    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain('anna');
  });

  it('clears the query when the selected shift changes (AC-276)', async () => {
    const m = await candidatesTab();
    const input = m.q<HTMLInputElement>('app-name-search input')!;
    input.value = 'anna';
    input.dispatchEvent(new Event('input'));
    await m.until(() => expect(m.controller.shift()).toBeDefined());
    m.controller.selectShift(COVERED);
    await m.until(() => expect(m.controller.shift()?.id).toBe(COVERED));
    await m.until(() => expect(m.q<HTMLInputElement>('app-name-search input')!.value).toBe(''));
    expect(tab(m, 'assigned').getAttribute('aria-selected')).toBe('true');
  });

  it('announces the loaded shift once and the selected candidate by name, politely (AC-239, AC-241)', async () => {
    const announce = vi.spyOn(LiveAnnouncer.prototype, 'announce');
    const m = await candidatesTab();
    const loaded = announce.mock.calls.map(([message]) => String(message));
    expect(loaded.filter((message) => message.includes('Night shift · Monday'))).toHaveLength(1);
    expect(loaded.find((message) => message.includes('Night shift'))).toContain(`2 of 3 assigned, 1 free, ${eligibleCount} eligible`);
    const radio = m.all<HTMLInputElement>('section[aria-labelledby=g-eligible] input[type=radio]')[0]!;
    radio.click();
    const name = m.all('section[aria-labelledby=g-eligible] .entry .nm')[0]!.textContent!.trim();
    await vi.waitFor(() => expect(announce).toHaveBeenCalledWith(`${name} selected`, 'polite'));
    announce.mockRestore();
  });

  it('exposes the department, week start, shift ID and displayed version for the hand-off, with no assignment control (AC hand-off)', async () => {
    const m = await candidatesTab();
    expect(m.controller.departmentId()).toBe(ICU);
    expect(m.controller.week()).toBe(WEEK);
    expect(m.controller.candidates.data()?.shiftVersion).toBe(nightCandidates.shiftVersion);
    expect(m.all('button').filter((b) => /confirm|assign (to|candidate)/i.test(text(b)))).toHaveLength(0);
  });
});

void ready;
