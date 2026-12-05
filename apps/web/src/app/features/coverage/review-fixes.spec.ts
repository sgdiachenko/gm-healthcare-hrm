/* Regression tests of the S18 review findings. */
import { ReadFailure } from '../../shared/api/read-failure';
import { NIGHT, icuShifts, icuWorkload } from '../../shared/api/examples.testing';
import { ICU, WEEK, fakeApi, mount, ready } from './page-harness.testing';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const url = `/coverage?department=${ICU}&week=${WEEK}&shift=${NIGHT}`;

describe('review findings', () => {
  afterEach(() => { document.body.replaceChildren(); document.body.style.overflow = ''; });

  it('keeps the tab and the search when a refetch changes the selected shift (SPEC-04-AC-249, -276)', async () => {
    const api = fakeApi();
    const m = await mount({ api, url });
    await ready(m);
    await m.until(() => expect(m.q('#tab-candidates')).not.toBeNull());
    m.q<HTMLButtonElement>('#tab-candidates')!.click();
    await m.until(() => expect(m.q('input[type=search]')).not.toBeNull());
    const search = m.q<HTMLInputElement>('input[type=search]')!;
    search.value = 'an';
    search.dispatchEvent(new Event('input'));
    const bumped = icuShifts.map((shift) => (shift.id === NIGHT ? { ...shift, version: '99' } : shift));
    api.shifts.mockResolvedValue(bumped);
    const before = api.candidates.getMockImplementation()!;
    api.candidates.mockImplementation(async (department, shift) => ({ ...(await before(department, shift)), shiftVersion: '99' }));
    await Promise.all([m.controller.shifts.refetch(), m.controller.candidates.refetch()]);
    await m.until(() => expect(m.controller.shift()?.version).toBe('99'));
    expect(m.q('#tab-candidates')!.getAttribute('aria-selected')).toBe('true');
    expect(m.q<HTMLInputElement>('input[type=search]')!.value).toBe('an');
  });

  it('releases the page scroll when it is destroyed with the drawer open', async () => {
    const m = await mount({ url, width: 1024 });
    await ready(m);
    await m.until(() => expect(document.body.style.overflow).toBe('hidden'));
    await m.router.navigateByUrl('/home');
    await m.until(() => expect(m.router.url).toBe('/home'));
    expect(document.body.style.overflow).toBe('');
  });

  it('shows not-available when the directory answers 404, and stays there (SPEC-04-AC-44)', async () => {
    const api = fakeApi();
    api.employees.mockRejectedValue(new ReadFailure('not-found'));
    const m = await mount({ api });
    await m.until(() => expect(m.controller.page()).toBe('not-available'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    m.harness.detectChanges();
    expect(m.controller.page()).toBe('not-available');
    expect(m.q('app-calendar-region')).toBeNull();
    for (const width of [1024, 390, 1280]) {
      m.vp.set(width, 800);
      await new Promise((resolve) => setTimeout(resolve, 20));
      m.harness.detectChanges();
      expect(m.controller.page(), `${width}`).toBe('not-available');
      expect(m.q('app-calendar-region, app-phone-overview')).toBeNull();
    }
    expect(api.employees).toHaveBeenCalledTimes(1);
  });

  it('refetches once, then says over-limit information is not loaded when the workload lacks an assignee (SPEC-04-AC-293)', async () => {
    const api = fakeApi();
    const assignee = icuShifts.find((shift) => shift.assignedEmployees.length)!.assignedEmployees[0]!.id;
    api.workload.mockResolvedValue({ ...icuWorkload, employees: icuWorkload.employees.filter((entry) => entry.employeeId !== assignee) });
    const m = await mount({ api });
    await m.until(() => expect(text(m.q('app-week-summary'))).toContain('Over-limit information is not loaded'));
    expect(api.workload).toHaveBeenCalledTimes(2);
    expect(text(m.q('app-week-summary #f-over')?.parentElement)).toContain('Not loaded');
    expect(m.all('.nm.over')).toHaveLength(0);
  });

  it('opens the first department again after a refusal, without reusing the cached 404', async () => {
    const api = fakeApi();
    api.shifts.mockRejectedValueOnce(new ReadFailure('not-found'));
    const m = await mount({ api, url: `/coverage?department=${ICU}&week=${WEEK}` });
    await m.until(() => expect(m.controller.page()).toBe('not-available'));
    api.departments.mockResolvedValue([{ id: ICU, name: 'Intensive Care Unit' }]);
    (m.byText('button', 'Open the first available department') as HTMLButtonElement).click();
    await m.until(() => expect(m.controller.page()).toBe('ready'));
    await m.until(() => expect(m.all('app-shift-element').length).toBeGreaterThan(0));
  });
});
