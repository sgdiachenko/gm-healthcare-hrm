// SPEC-04 coverage acceptance on the live build with the API answered by request interception (evidence mode:
// browser-mock, intercepted). Needs `npm run start -- --port 4201`; no backend.
import assert from 'node:assert/strict';
import {
  CARDIOLOGY, FRIDAY_EARLY, ICU, NEXT_WEEK, NIGHT, READER, WEDNESDAY_LATE, WEEK,
  browserMockIds, check, coverageUrl, data, exampleSet, largeSet, launch, loaded, open, overLimitSet, report, shiftId,
} from './support.mjs';

const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4201/';
const browser = await launch();
const COVERED = shiftId('2');
const shifts = data.shifts;
const night = shifts.find((shift) => shift.id === NIGHT);
const sum = (list, key) => list.reduce((total, entry) => total + entry[key], 0);
const gapShifts = shifts.filter((shift) => shift.staffingGap > 0);

const text = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();
const content = async (locator) => ((await locator.textContent()) ?? '').replace(/\s+/g, ' ').trim();
const box = (locator) => locator.evaluate((element) => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; });
const active = (page) => page.evaluate(() => { const e = document.activeElement; return { id: e?.id ?? '', tag: e?.tagName ?? '', shift: e?.getAttribute('data-shift-id') ?? null, label: e?.getAttribute('aria-label') ?? '', text: (e?.textContent ?? '').replace(/\s+/g, ' ').trim() }; });
const query = (page) => Object.fromEntries(new URL(page.url()).searchParams);
const until = async (read, expected, message) => {
  let value;
  for (let step = 0; step < 100; step += 1) {
    value = await read();
    if (typeof expected === 'function' ? expected(value) : JSON.stringify(value) === JSON.stringify(expected)) return value;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  assert.fail(`${message ?? 'condition'}: last value ${JSON.stringify(value)}, expected ${typeof expected === 'function' ? expected : JSON.stringify(expected)}`);
};
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const shiftEl = (page, id) => page.locator(`[data-shift-id="${id}"]`);
/** Records everything the CDK live announcer says. */
const recordAnnouncements = (page) => page.evaluate(() => {
  window.__said = [];
  new MutationObserver(() => { const node = document.querySelector('.cdk-live-announcer-element'); const said = node?.textContent?.trim(); if (said && window.__said.at(-1) !== said) window.__said.push(said); })
    .observe(document.body, { subtree: true, childList: true, characterData: true });
});
const said = (page) => page.evaluate(() => window.__said);

/** One page per scene; closed whatever happens inside. */
async function scene(options, body) {
  const session = await open(browser, base, options);
  try {
    await body(session.page, session.control, session);
    assert.deepEqual(session.control.errors, [], 'no page errors');
  } finally { await session.close(); }
}
const at = (ids, title, options, body) => check(ids, title, () => scene(options, async (page, control, session) => { await loaded(page); await body(page, control, session); }));
const raw = (ids, title, options, body) => check(ids, title, () => scene(options, body));

// ---- route, landing, selection ------------------------------------------------------------------------------------
await at(['AC-368'], 'one permitted department is labelled text, on desktop and phone, with no control to focus', { departments: [data.departments[1]] }, async (page) => {
  for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    const field = page.locator('.cv-dept.one');
    await field.waitFor();
    assert.equal(await text(field), 'Department Intensive Care Unit', String(size.width));
    assert.equal(await page.locator('.cv-dept mat-select, .cv-dept .chev, .cv-dept button, .cv-dept [tabindex]').count(), 0);
    assert.equal(await overflowX(page), 0);
  }
});

await raw(['AC-36'], '/ and the retired /home lead to /coverage, a titled child of the shell', { target: null }, async (page) => {
  await page.goto(new URL('home', base).href);
  await page.locator('app-calendar-region, app-region-state').first().waitFor();
  assert.equal(new URL(page.url()).pathname, '/coverage');
  assert.equal(await text(page.locator('header h1')), 'Shift coverage');
  assert.equal(await page.title(), 'Shift coverage - GM HWM');
  assert.equal(await page.locator('main app-coverage-page').count(), 1);
});
await at(['AC-47', 'AC-143', 'AC-340'], 'week navigation: current, previous, range, next in reading and focus order', { target: {} }, async (page) => {
  const parts = await page.locator('.cv-week > *').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-label') ?? node.textContent.trim()));
  assert.deepEqual(parts, ['Current week', 'Previous week', '30 Nov – 6 Dec 2026 · Week 49', 'Next week']);
  await page.locator('.cv-dept mat-select').focus();
  for (const name of ['Current week', 'Previous week', 'Next week']) {
    await page.keyboard.press('Tab');
    const now = await active(page);
    assert.equal(now.label || now.text, name);
  }
});
await at(['AC-337', 'AC-338', 'AC-339'], 'week controls keep their width, share the department line or wrap left-aligned, label stays 240 px', {}, async (page) => {
  const dept = await box(page.locator('.cv-dept mat-select')), week = await box(page.locator('.cv-week')), line = await box(page.locator('.cv-context'));
  assert.ok(week.width < line.width - dept.width, 'controls do not stretch');
  assert.ok(Math.abs((week.y + week.height) - (dept.y + dept.height)) <= 1, 'same line at 1280');
  const next = await box(page.getByRole('button', { name: 'Next week' }));
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByText('7 – 13 Dec 2026 · Week 50').first().waitFor();
  assert.equal(Math.round((await box(page.locator('.cv-week .label'))).width), 240);
  assert.equal(Math.round((await box(page.getByRole('button', { name: 'Next week' }))).x), Math.round(next.x), 'buttons keep their positions');
});
await check(['AC-376'], 'at 600–1023 the week controls stand at the right, on the department row where both fit, else right-aligned below', async () => {
  for (const width of [1013, 706, 640]) await scene({ width, height: 900 }, async (page) => {
    await loaded(page);
    const dept = await box(page.locator('.cv-dept mat-select')), week = await box(page.locator('.cv-week')), line = await box(page.locator('.cv-context'));
    assert.ok(line.right - week.right <= 1, `week controls at the right at ${width}`);
    assert.ok(Math.abs((week.y + week.height) - (dept.y + dept.height)) <= 1, `same row as the department at ${width}`);
    assert.equal((await text(page.locator('.cv-week > button').first())), 'Today');
    assert.equal(await page.locator('.cv-week > button').first().getAttribute('aria-label'), 'Today, current week');
    assert.equal(await overflowX(page), 0);
  });
  await scene({ width: 600, height: 960 }, async (page) => {
    await loaded(page);
    const week = await box(page.locator('.cv-week')), dept = await box(page.locator('.cv-dept mat-select')), line = await box(page.locator('.cv-context'));
    assert.ok(line.right - week.right <= 1, 'right-aligned at 600');
    assert.ok(week.y >= dept.bottom || Math.abs((week.y + week.height) - (dept.y + dept.height)) <= 1, 'on the department row or the next one');
  });
});
await at(['AC-370', 'AC-371', 'AC-224'], 'the shown week stays, dimmed and inert, until the next one has answered; no skeleton after the first display', {}, async (page, control) => {
  const before = await page.locator('app-shift-element').count();
  assert.ok(before > 0);
  control.answer.shifts = { delay: 900 };
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByText('7 – 13 Dec 2026 · Week 50').first().waitFor();
  await until(() => page.locator('app-calendar-region').getAttribute('aria-busy'), 'true', 'busy as soon as the read is under way');
  assert.equal(await page.locator('.cv').getAttribute('aria-busy'), null, 'the controls of the page are not marked busy');
  assert.equal(await page.locator('app-calendar-region').getAttribute('inert'), '', 'inert together with busy');
  await until(() => page.locator('.cv.refreshing').count(), 1, 'the layer shows after a quarter of a second');
  assert.equal(await page.locator('app-shift-element').count(), before, 'the shown week stays');
  assert.equal(await page.locator('app-region-state .loading').count(), 0, 'no skeleton');
  assert.equal(await page.locator('app-calendar-region').getAttribute('inert'), '');
  const layer = page.locator('app-calendar-region app-refresh-layer');
  assert.equal(await layer.count(), 1, 'a layer with a spinner over the calendar');
  assert.equal(await layer.locator('.spin').count(), 1);
  assert.equal(await layer.getAttribute('aria-hidden'), 'true');
  const status = page.locator('.cv-status');
  await until(() => text(status), 'Loading the new week', 'the status text');
  assert.equal(await status.evaluate((node) => node.closest('[inert]') === null), true, 'the status text is outside every inert region');
  const [area, region] = [await box(layer), await box(page.locator('app-calendar-region'))];
  assert.ok(Math.abs(area.width - region.width) <= 1 && Math.abs(area.height - region.height) <= 1, 'the layer covers the calendar');
  assert.notEqual(await layer.evaluate((node) => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)', 'semi-transparent');
  assert.ok(Number(await page.locator('app-week-summary').evaluate((node) => getComputedStyle(node).opacity)) < 1, 'the summary is dimmed');
  const request = control.requests.length;
  await shiftEl(page, NIGHT).click({ force: true, trial: false }).catch(() => undefined);
  assert.equal(query(page).shift, undefined, 'a shift of the kept week cannot be selected');
  assert.equal(await page.getByRole('button', { name: 'Next week' }).isDisabled(), false, 'navigation stays operable');
  assert.ok(control.requests.length >= request);
  await until(() => page.locator('.cv.refreshing').count(), 0, 'refreshing ends');
  assert.equal(await page.locator('app-calendar-region').getAttribute('aria-busy'), null);
  assert.equal(await page.locator('app-calendar-region').getAttribute('inert'), null);
  assert.equal(await page.locator('app-shift-element').count(), 0, 'the new week replaces it');
});
await at(['AC-372'], 'a failing next week replaces the kept week at once', {}, async (page, control) => {
  control.answer.shifts = 503;
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByRole('alert').filter({ hasText: 'The weekly shift plan did not load' }).waitFor();
  assert.equal(await page.locator('app-shift-element').count(), 0);
  assert.equal(await page.locator('.cv.refreshing').count(), 0);
});
await at(['AC-379'], 'leaving a week before it was shown cancels its reads and keeps nothing of it; a shown week stays cached', {}, async (page, control) => {
  control.answer.shifts = { delay: 900 };
  control.answer.workload = { delay: 900 };
  const cancelled = [];
  page.on('requestfailed', (request) => { const url = new URL(request.url()); if (url.pathname.endsWith('/shifts')) cancelled.push(url.searchParams.get('weekStart')); });
  const seen = [];
  page.on('request', (request) => { const url = new URL(request.url()); if (url.pathname.endsWith('/shifts')) seen.push(url.searchParams.get('weekStart')); });
  await page.getByRole('button', { name: 'Next week' }).click();
  await until(() => seen.includes(NEXT_WEEK), true, 'the next week is asked for');
  await page.getByRole('button', { name: 'Next week' }).click();
  await until(() => cancelled.includes(NEXT_WEEK), true, 'the read of the week that was left is cancelled');
  const asked = seen.filter((week) => week === NEXT_WEEK).length;
  await page.getByRole('button', { name: 'Previous week' }).click();
  await until(() => seen.filter((week) => week === NEXT_WEEK).length > asked, true, 'the left week is asked for again, as nothing of it was kept');
  assert.equal(cancelled.includes(WEEK), false, 'the week that was shown is not cancelled');
});
await check(['AC-377'], 'a long name in team hours is truncated on one line, hours stay beside it, the full name shows in a tooltip at once', async () => {
  const long = 'Maximiliane Schulte-Bergmannshoff-Wolkenstein-Rodenstein';
  const set = exampleSet();
  set.employees = set.employees.map((employee, index) => (index === 0 ? { ...employee, displayName: long } : employee));
  await scene({ width: 1280, height: 800, set }, async (page) => {
    await loaded(page);
    const row = page.locator('app-team-hours .entry').filter({ hasText: 'Maximiliane' }).first();
    await row.waitFor();
    const name = row.locator('.txt');
    const style = await name.evaluate((node) => { const s = getComputedStyle(node); return { overflow: s.textOverflow, white: s.whiteSpace, truncated: node.scrollWidth > node.clientWidth }; });
    assert.deepEqual(style, { overflow: 'ellipsis', white: 'nowrap', truncated: true });
    assert.equal(await text(name), long, 'the full name stays in the text');
    const [n, hours] = [await box(name), await box(row.locator('.hrs'))];
    assert.ok(hours.y < n.y + n.height && hours.x >= n.right - 1, 'the hours stay on the name line');
    assert.equal(await overflowX(page), 0);
    await name.hover();
    await page.locator('.mat-mdc-tooltip').waitFor({ timeout: 1500 });
    assert.equal(await text(page.locator('.mat-mdc-tooltip')), long);
    await page.mouse.move(5, 400);
    await page.locator('.mat-mdc-tooltip').waitFor({ state: 'detached', timeout: 3000 });
    const short = page.locator('app-team-hours .entry .txt').filter({ hasText: /^(?!Maximiliane)/ }).first();
    await short.hover();
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.mat-mdc-tooltip').count(), 0, 'no tooltip for a name that fits');
  });
});
await check(['AC-377', 'AC-378'], 'a long name in the Assigned and Candidates entries is truncated on one line with a tooltip; the balance stands at the right', async () => {
  const long = 'Maximiliane Schulte-Bergmannshoff-Wolkenstein-Rodenstein';
  const set = structuredClone(exampleSet());
  const assigned = set.shifts.find((shift) => shift.id === NIGHT).assignedEmployees[0];
  assigned.displayName = long;
  for (const list of Object.values(set.candidates)) for (const candidate of list.candidates) if (candidate.employee.id === assigned.id) candidate.employee.displayName = long;
  await scene({ width: 1280, height: 800, set, target: { shift: NIGHT } }, async (page) => {
    const panel = page.locator('app-shift-details');
    await panel.locator('app-person-entry').first().waitFor();
    for (const tab of ['Assigned', 'Candidates']) {
      if (tab === 'Candidates') await panel.locator('#tab-candidates').click();
      const name = panel.locator('app-person-entry .txt', { hasText: 'Maximiliane' }).first();
      await name.waitFor();
      const style = await name.evaluate((node) => { const s = getComputedStyle(node); return { overflow: s.textOverflow, white: s.whiteSpace, truncated: node.scrollWidth > node.clientWidth }; });
      assert.deepEqual(style, { overflow: 'ellipsis', white: 'nowrap', truncated: true }, tab);
      assert.equal(await text(name), long, `${tab}: the full name stays in the text`);
      const entry = panel.locator('app-person-entry').filter({ has: page.locator('.txt', { hasText: 'Maximiliane' }) }).first();
      // The list can still settle after the data arrives, so the line is measured until it holds.
      await until(async () => {
        const [nameBox, metaBox] = [await box(name), await box(entry.locator('.meta'))];
        const badge = (await entry.locator('.badge').count()) ? await box(entry.locator('.badge')) : null;
        return metaBox.y < nameBox.y + nameBox.height && metaBox.x >= nameBox.right - 1 && (!badge || badge.y < nameBox.y + nameBox.height);
      }, true, `${tab}: role and reason badge stay on the name line`);
      assert.equal(await overflowX(page), 0);
      const hours = entry.locator('.hours');
      if (await hours.count()) {
        await until(async () => { const [line, balance] = [await box(hours), await box(hours.locator('> span').last())]; return line.right - balance.right <= 2; }, true, `${tab}: the balance stands at the right edge of the hours line`);
      }
      await name.hover();
      await page.locator('.mat-mdc-tooltip').waitFor({ timeout: 1500 });
      assert.equal(await text(page.locator('.mat-mdc-tooltip')), long, tab);
      await page.mouse.move(5, 400);
      await page.locator('.mat-mdc-tooltip').waitFor({ state: 'detached', timeout: 3000 });
    }
  });
});
await at(['AC-374'], 'the order statement of a team hours group stands at the right edge of its heading', {}, async (page) => {
  await page.locator('app-team-hours .group .head').first().waitFor();
  assert.equal(await page.locator('app-team-hours .group .order app-icon[data-name=sort]').count(), 2, 'a sort icon before each order statement');
  const icons = await page.locator('app-team-hours .group .order app-icon').evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().right)));
  assert.equal(new Set(icons).size, 1, 'the sort icons stand at the same right edge');
  const head = await box(page.locator('app-team-hours .group .head').first()), order = await box(page.locator('app-team-hours .group .order').first());
  assert.ok(head.right - order.right <= 6, `order statement at the right edge (${head.right - order.right}px)`);
});
await raw(['AC-44', 'AC-45', 'AC-231', 'AC-232'], 'a department outside the permitted list is not available, with a way out', { target: { department: '9f000000-0000-4000-8000-000000000009' } }, async (page, control) => {
  const alert = page.getByRole('alert');
  await alert.waitFor();
  assert.match(await text(alert), /Not available This department or shift is not available\./);
  assert.equal(await page.locator('app-week-summary, app-calendar-region, .cv-panel').count(), 0);
  assert.equal(await page.locator('.cv-context').count(), 1);
  assert.equal(await text(page.locator('.cv-dept mat-select')), 'Choose a department');
  assert.equal((await active(page)).tag === 'BUTTON', false, 'focus is not moved to the state');
  assert.ok(!control.requests.includes('shifts'));
  await alert.getByRole('button', { name: 'Open the first available department' }).click();
  await until(() => query(page).department, CARDIOLOGY);
  assert.equal(query(page).shift, undefined);
});
await raw(['AC-44', 'AC-105'], 'a 404 shift read is the same neutral state and shows no data or server detail', { answer: { shifts: 404 }, target: {} }, async (page) => {
  await page.getByRole('alert').waitFor();
  assert.match(await text(page.getByRole('alert')), /Not available/);
  assert.doesNotMatch(await text(page.locator('main')), /internal detail|NOT_FOUND|Coverage \d/);
});
await raw(['AC-46'], 'no permitted department: titled state and no department-scoped request', { departments: [], target: {} }, async (page, control) => {
  await page.getByRole('alert').waitFor();
  assert.match(await text(page.getByRole('alert')), /No department available/);
  assert.deepEqual(control.requests.filter((name) => ['shifts', 'workload', 'candidates', 'employees'].includes(name)), []);
});

// ---- summary and calendar -----------------------------------------------------------------------------------------
await at(['AC-58', 'AC-149', 'AC-151', 'AC-152', 'AC-297'], 'four labelled figures in one row from 1280; planned hours without rounding loss', {}, async (page) => {
  const figures = page.locator('app-week-summary .fig');
  assert.deepEqual(await page.locator('app-week-summary .lab').allInnerTexts(), ['Coverage', 'Staffing gaps', 'Planned workload', 'Staff above the weekly limit']);
  const tops = await figures.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
  assert.equal(new Set(tops).size, 1);
  for (let index = 0; index < 4; index += 1) assert.equal(await figures.nth(index).locator('.lab, .val, .qual').count(), 3);
  assert.match(await content(figures.nth(0)), new RegExp(`${sum(shifts, 'assignedHeadcount')} assigned of ${sum(shifts, 'requiredHeadcount')} required`));
  assert.match(await content(figures.nth(1)), new RegExp(`${sum(shifts, 'staffingGap')} open`));
  const minutes = sum(data.workload.employees, 'plannedMinutes');
  assert.equal(await text(figures.nth(2).locator('.val')), `${(minutes / 60).toLocaleString('en-GB')} h`);
  assert.doesNotMatch(await content(page.locator('app-week-summary')), /\bworked\b(?<!not worked)/);
  assert.equal(await figures.nth(1).locator('svg').count(), 1);
  assert.equal(await figures.nth(3).locator('svg').count(), 0, 'no warning at zero above the limit');
});
await check(['AC-150'], 'compact strip at 600–1279 and at short height', async () => {
  for (const size of [{ width: 1024, height: 768 }, { width: 1280, height: 560 }]) await scene(size, async (page) => {
    await loaded(page);
    assert.equal(await page.locator('app-week-summary .sum.compact').count(), 1);
    assert.deepEqual(await page.locator('app-week-summary .lab').allInnerTexts(), ['Coverage', 'Gaps', 'Planned', 'Over 40 h']);
    for (const figure of await page.locator('app-week-summary .fig').all()) assert.ok((await box(figure)).height <= 24, 'each figure is one line, not a tile');
  });
});
await raw(['AC-104', 'AC-154', 'AC-103'], 'a failed shifts read keeps workload figures and replaces only the shift figures', { answer: { shifts: 503 }, target: {} }, async (page) => {
  await page.getByText('The weekly shift plan did not load').waitFor();
  await page.getByText('Shift figures are not shown.').waitFor();
  const values = await page.locator('app-week-summary .val').allInnerTexts();
  assert.deepEqual(values.slice(0, 2), ['–', '–']);
  assert.match(values[2], /\d+ h/);
});
await at(['AC-53', 'AC-54', 'AC-162', 'AC-163', 'AC-279', 'AC-289', 'AC-246'], 'each shift element states interval, type, counts and status in text, icon, border and a hidden fill bar', {}, async (page) => {
  for (const shift of shifts) {
    const element = shiftEl(page, shift.id);
    const all = await content(element);
    assert.match(all, /(Early|Late|Night) \d\d:\d\d–\d\d:\d\d/);
    assert.ok(all.includes(`${shift.assignedHeadcount} / ${shift.requiredHeadcount}`));
    assert.ok(all.includes(shift.staffingGap > 0 ? `Gap ${shift.staffingGap}` : 'Covered'));
    assert.equal(await element.evaluate((node) => getComputedStyle(node).borderTopStyle), shift.staffingGap > 0 ? 'dashed' : 'solid');
    assert.equal(await element.locator('.status svg').count(), 1);
    assert.equal(await element.locator('.fill[aria-hidden=true]').count(), 1);
  }
  const element = shiftEl(page, NIGHT);
  assert.match(await text(element), /Ends 1 Dec/);
  assert.ok((await box(element.locator('.end'))).y >= (await box(element.locator('.status'))).bottom - 1);
});
await at(['AC-55', 'AC-168'], 'several shifts of one type on one day stack in server order', { set: { ...exampleSet(), shifts: [...shifts, { ...night, id: shiftId('f1'), startsAt: '2026-11-30T22:00:00Z', endsAt: '2026-12-01T06:00:00Z' }] } }, async (page) => {
  assert.equal(await page.locator('app-shift-element').count(), shifts.length + 1);
  const cell = page.locator('app-week-grid .cell').filter({ has: shiftEl(page, NIGHT) });
  assert.deepEqual(await cell.locator('[data-shift-id]').evaluateAll((nodes) => nodes.map((node) => node.dataset.shiftId)), [NIGHT, shiftId('f1')]);
  assert.ok((await box(shiftEl(page, shiftId('f1')))).y >= (await box(shiftEl(page, NIGHT))).bottom);
});
await at(['AC-155', 'AC-156'], 'grid of type column and Monday–Sunday with Early, Late, Night rows; empty cells are inert', {}, async (page) => {
  assert.deepEqual((await page.locator('app-week-grid .dh').allInnerTexts()).map((day) => day.slice(0, 3)), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  assert.deepEqual(await page.locator('app-week-grid .rh b').allInnerTexts(), ['Early', 'Late', 'Night']);
  const none = page.locator('app-week-grid .none');
  assert.equal(await none.count(), 21 - shifts.length);
  assert.equal(await none.first().innerText(), 'No shift');
  assert.match(await none.first().evaluate((node) => getComputedStyle(node).backgroundImage), /gradient/);
  assert.equal(await page.locator('app-week-grid .none[tabindex], app-week-grid .none button').count(), 0);
});
await check(['AC-158', 'AC-128'], 'from 1024 only the Week view, seven equal columns without horizontal scroll', async () => {
  for (const width of [1024, 1280, 1920]) await scene({ width, height: 800 }, async (page) => {
    await loaded(page);
    assert.equal(await page.locator('#view-day').count(), 0);
    const widths = await page.locator('app-week-grid .dh').evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().width));
    assert.ok(Math.max(...widths) - Math.min(...widths) <= 1, `equal columns ${widths}`);
    assert.equal(await page.locator('app-week-grid .scroller').evaluate((node) => node.scrollWidth - node.clientWidth), 0);
  });
});
await at(['AC-160', 'AC-369', 'AC-186'], 'sticky headers, an edge shadow without text only while days are hidden, Monday position after a week change', { width: 640, height: 500 }, async (page) => {
  await page.locator('#view-week').click();
  const scroller = page.locator('app-week-grid .scroller');
  const shadow = () => page.locator('app-week-grid .frame').evaluate((node) => getComputedStyle(node, '::after').backgroundImage);
  await until(shadow, (value) => value.includes('gradient'), 'edge shadow while days are hidden');
  assert.doesNotMatch(await text(page.locator('app-week-grid')), /Scroll/);
  const corner = await box(page.locator('app-week-grid .corner'));
  await scroller.evaluate((node) => { node.scrollLeft = node.scrollWidth; node.scrollTop = node.scrollHeight; });
  await until(shadow, 'none', 'no shadow at the end');
  const after = await box(page.locator('app-week-grid .corner'));
  assert.ok(Math.abs(after.x - corner.x) <= 1 && Math.abs(after.y - corner.y) <= 1, 'header and type column stay');
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByRole('button', { name: 'Previous week' }).click();
  await shiftEl(page, NIGHT).waitFor({ state: 'attached' });
  await until(() => scroller.evaluate((node) => node.scrollLeft), 0, 'Monday position');
});
await at(['AC-165', 'AC-290', 'AC-375'], 'selection on the cell\'s own border and state only on the selected shift', {}, async (page) => {
  assert.equal(await page.locator('[data-shift-id].sel, [data-shift-id][aria-pressed=true]').count(), 0);
  await shiftEl(page, NIGHT).click();
  await page.locator('#panel-title', { hasText: 'Night shift' }).waitFor();
  assert.equal(await shiftEl(page, NIGHT).getAttribute('aria-pressed'), 'true');
  // AC-375: the cell's own border carries the selection and keeps its style; nothing is drawn over it.
  const border = await shiftEl(page, NIGHT).evaluate((node) => { const s = getComputedStyle(node); return { width: s.borderTopWidth, style: s.borderTopStyle, color: s.borderTopColor, shadow: s.boxShadow }; });
  assert.deepEqual(border, { width: '2px', style: 'dashed', color: 'rgb(23, 85, 173)', shadow: 'none' }, 'a selected gap element keeps its dashed border');
  assert.equal(await page.locator('[data-shift-id][aria-pressed=true]').count(), 1);
  assert.doesNotMatch(await content(shiftEl(page, NIGHT)), /Selected/);
  await page.getByRole('button', { name: 'Close shift details' }).click();
  await until(() => page.locator('[data-shift-id][aria-pressed=true]').count(), 0);
});
await check(['AC-173', 'AC-346'], 'no document scroll from 1280x560; at 1280x800 all three rows fit', async () => {
  for (const size of [{ width: 1280, height: 560 }, { width: 1280, height: 800 }, { width: 1920, height: 1080 }]) await scene({ ...size, target: { shift: NIGHT } }, async (page) => {
    await loaded(page);
    await page.locator('app-shift-details .entry').first().waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight), 0, `document at ${size.width}x${size.height}`);
    if (size.height === 800) assert.equal(await page.locator('app-week-grid .scroller').evaluate((node) => node.scrollHeight - node.clientHeight), 0, 'grid rows fit');
  });
});
await at(['AC-175', 'AC-176'], 'one Tab stop; arrows move, Home and End go to the row ends, Enter and Space select', {}, async (page) => {
  assert.equal(await page.locator('app-week-grid [data-shift-id][tabindex="0"]').count(), 1);
  const first = page.locator('app-week-grid [data-shift-id][tabindex="0"]');
  await first.focus();
  const start = (await active(page)).shift;
  await page.keyboard.press('End');
  const end = (await active(page)).shift;
  assert.notEqual(end, start);
  await page.keyboard.press('Home');
  assert.equal((await active(page)).shift, start);
  await page.keyboard.press('ArrowRight');
  const second = (await active(page)).shift;
  assert.notEqual(second, start);
  await page.keyboard.press('Enter');
  await until(() => query(page).shift, second);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');
  await until(() => query(page).shift, start);
  await page.keyboard.press('Tab');
  assert.equal((await active(page)).shift, null, 'one stop');
});
await check(['AC-366'], 'from 1280 a shift with nobody assigned keeps its status and end date at the bottom', async () => {
  const set = exampleSet();
  const empty = { ...set, shifts: set.shifts.map((s) => (s.id === WEDNESDAY_LATE ? { ...s, assignedHeadcount: 0, assignedEmployees: [], staffingGap: s.requiredHeadcount } : s)) };
  await scene({ width: 1280, height: 800, set: empty }, async (page) => {
    await loaded(page);
    const element = shiftEl(page, WEDNESDAY_LATE);
    const [whole, status] = [await box(element), await box(element.locator('.status'))];
    const below = whole.bottom - status.bottom;
    assert.ok(below <= 24, `the status ends ${below} px above the bottom of its element`);
  });
});

await check(['AC-280', 'AC-282', 'AC-366'], 'from 1280 every name is listed and the mouse wheel scrolls it inside the element', async () => {
  for (const size of [{ width: 1280, height: 800 }, { width: 1920, height: 1080 }]) await scene(size, async (page) => {
    await loaded(page);
    const busy = shiftEl(page, WEDNESDAY_LATE), list = busy.locator('.list');
    const before = await box(busy), status = await box(busy.locator('.status'));
    assert.equal(await busy.locator('.more').count(), 0);
    assert.ok(await list.evaluate((node) => node.scrollHeight > node.clientHeight), 'the names overflow their list');
    assert.ok(status.bottom <= before.bottom, 'the status stays in the element');
    await list.hover();
    await page.mouse.wheel(0, 200);
    await until(() => list.evaluate((node) => node.scrollTop > 0), true, 'wheel scrolls the names');
    assert.equal((await box(busy)).height, before.height);
    assert.equal(query(page).shift, undefined, 'scrolling selects nothing');
    await list.click();
    await until(() => query(page).shift, WEDNESDAY_LATE, 'a click on the names selects the shift');
    await list.evaluate((node) => { node.scrollTop = 0; });
    await busy.focus();
    await page.keyboard.press('PageDown');
    await until(() => list.evaluate((node) => node.scrollTop > 0), true, 'Page Down scrolls the names of the focused element');
  });
});
await check(['AC-280', 'AC-308'], 'N names by width and height; a long name truncates with the full name kept', async () => {
  const long = 'Maximiliane Hohenzollern-Sigmaringen-Wittgenstein';
  const set = { ...exampleSet(), shifts: shifts.map((shift) => (shift.id === NIGHT ? { ...shift, assignedEmployees: [{ ...shift.assignedEmployees[0], displayName: long }, shift.assignedEmployees[1]] } : shift)) };
  for (const [size, count] of [[{ width: 1280, height: 800 }, shifts.find((shift) => shift.id === WEDNESDAY_LATE).assignedHeadcount], [{ width: 1024, height: 768 }, 2], [{ width: 1280, height: 560 }, 0]]) await scene({ ...size, set }, async (page) => {
    await loaded(page);
    const busy = shiftEl(page, WEDNESDAY_LATE);
    assert.equal(await busy.locator('.names .nm').count(), count, `${size.width}x${size.height}`);
    if (count === 0) return;
    const short = shiftEl(page, NIGHT).locator('.short').first();
    assert.equal(await short.evaluate((node) => getComputedStyle(node).textOverflow), 'ellipsis');
    assert.ok(await short.evaluate((node) => node.scrollWidth > node.clientWidth), 'truncated');
    assert.ok((await content(shiftEl(page, NIGHT))).includes(long));
  });
});
await check(['AC-140', 'AC-346'], 'from 1024 the calendar fills the height left, cells are filled, week controls stand right, panel controls are spaced', async () => {
  for (const size of [{ width: 1920, height: 1080 }, { width: 1280, height: 800 }, { width: 1024, height: 768 }]) await scene(size, async (page) => {
    await loaded(page);
    const grid = await box(page.locator('app-week-grid .scroller'));
    assert.ok(size.height - grid.bottom <= 24, `calendar ends ${size.height - grid.bottom} px above the bottom at ${size.width}`);
    for (const id of [NIGHT, COVERED]) {
      const cell = await box(page.locator('app-week-grid .cell').filter({ has: shiftEl(page, id) })), element = await box(shiftEl(page, id));
      assert.ok(cell.width - element.width <= 8 && cell.height - element.height <= 8, `element fills its cell ${element.width}x${element.height} in ${cell.width}x${cell.height}`);
    }
    const week = await box(page.locator('.cv-week')), line = await box(page.locator('.cv-context'));
    assert.ok(line.right - week.right <= 1, 'week controls at the right');
    if (size.width < 1280) return;
    await shiftEl(page, NIGHT).click();
    const panel = page.locator('app-shift-details');
    await panel.locator('.entry').first().waitFor();
    const tabs = await box(panel.getByRole('tablist')), field = await box(panel.locator('app-name-search .field')), body = await box(panel.locator('.body'));
    assert.ok(field.y - tabs.bottom >= 8 && body.y - field.bottom >= 8, 'gaps around the search field');
  });
});

// ---- panel and drawer ---------------------------------------------------------------------------------------------
await at(['AC-86', 'AC-87', 'AC-137', 'AC-140', 'AC-187', 'AC-196'], 'one persistent 380 px panel beside the calendar: team hours, or shift details', {}, async (page) => {
  const panel = page.locator('.cv-panel');
  await panel.locator('app-team-hours .entry').first().waitFor();
  assert.equal(await panel.locator('app-team-hours').count(), 1);
  assert.equal(await panel.locator('app-shift-details').count(), 0);
  assert.equal(await panel.getByRole('button', { name: /Close/ }).count(), 0);
  assert.equal(Math.round((await box(panel)).width), 380);
  const context = await box(page.locator('.cv-context')), summary = await box(page.locator('app-week-summary')), calendar = await box(page.locator('app-calendar-region')), side = await box(panel);
  assert.ok(context.bottom <= summary.y && summary.bottom <= calendar.y);
  assert.ok(side.x >= calendar.right && Math.abs(side.y - context.y) <= 1, `panel level with the context row ${side.y} ${context.y}`);
  await shiftEl(page, NIGHT).click();
  await panel.locator('app-shift-details').waitFor();
  assert.equal(await panel.locator('app-team-hours').count(), 0);
  assert.equal(Math.round((await box(panel)).width), 380);
});
await at(['AC-193', 'AC-269', 'AC-336', 'AC-332'], 'title, close, search and group headings stay in view while the panel body scrolls', {}, async (page) => {
  const team = page.locator('app-team-hours');
  await team.locator('.entry').first().waitFor();
  const body = team.locator('.body');
  const search = await box(team.locator('app-name-search'));
  await body.evaluate((node) => { node.scrollTop = 600; });
  assert.equal(Math.round((await box(team.locator('app-name-search'))).y), Math.round(search.y));
  const heading = team.locator('.group .head').first();
  assert.ok(Math.abs((await box(heading)).y - (await box(body)).y) <= 2, 'group heading is sticky');
  await team.locator('.group .head').nth(1).scrollIntoViewIfNeeded();
  await body.evaluate((node) => { node.scrollTop = node.scrollHeight; });
  assert.equal(await team.locator('.entry').count(), data.workload.employees.length);
  assert.equal(await team.getByRole('button', { name: /more/i }).count(), 0);
  const last = await box(team.locator('.entry').last()), frame = await box(body);
  assert.ok(last.bottom <= frame.bottom + 1, 'last entry reachable');
  await team.locator('.entry').first().evaluate((node) => node.setAttribute('tabindex', '0'));
  await shiftEl(page, NIGHT).click();
  const details = page.locator('app-shift-details');
  await details.locator('.entry').first().waitFor();
  await details.locator('#tab-candidates').click();
  await details.locator('.body').evaluate((node) => { node.scrollTop = 800; });
  const view = await box(page.locator('.cv-panel'));
  for (const selector of ['#panel-title', '[aria-label="Close shift details"]', 'app-name-search']) assert.ok((await box(details.locator(selector))).y >= view.y - 1, selector);
});
await at(['AC-194', 'AC-195', 'AC-89'], 'selection keeps focus on the element; closing the panel returns it', {}, async (page) => {
  await shiftEl(page, NIGHT).click();
  await page.locator('app-shift-details #panel-title').waitFor();
  assert.equal((await active(page)).shift, NIGHT);
  await page.getByRole('button', { name: 'Close shift details' }).click();
  await until(async () => (await active(page)).shift, NIGHT);
});
await at(['AC-81', 'AC-88', 'AC-139', 'AC-188', 'AC-190', 'AC-191', 'AC-192', 'AC-89'], 'the 1024 drawer: closed by default, 420 px at the right over a scrim, focus on its title, inert behind, scrim and Escape return', { width: 1024, height: 768 }, async (page) => {
  assert.equal(await page.locator('app-drawer').count(), 0);
  const button = page.getByRole('button', { name: 'Team hours', exact: true });
  assert.equal(await page.locator('app-week-summary .teamhours').count(), 0);
  assert.notEqual(await button.evaluate((node) => getComputedStyle(node).borderTopStyle), 'none');
  await button.click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('app-team-hours .entry').first().waitFor();
  const frame = await box(dialog);
  assert.equal(Math.round(frame.width), 420);
  assert.equal(Math.round(frame.right), 1024);
  assert.equal(await page.locator('app-drawer .scrim').count(), 1);
  await until(async () => (await active(page)).id, 'panel-title');
  assert.equal(await dialog.getAttribute('aria-labelledby'), 'panel-title');
  assert.equal(await page.locator('.cv-main').getAttribute('inert'), '');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).overflow), 'hidden');
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => !!document.activeElement.closest('app-drawer')), 'Tab stays inside');
  }
  await page.keyboard.press('Escape');
  await until(() => page.locator('app-drawer').count(), 0);
  await until(async () => (await active(page)).text, 'Team hours');
  await button.click();
  await dialog.waitFor();
  await page.mouse.click(100, 400);
  await until(() => page.locator('app-drawer').count(), 0, 'scrim closes');
  await until(async () => (await active(page)).text, 'Team hours');
});
await check(['AC-189'], 'the drawer is 560 px, or the viewport, at 600–1023', async () => {
  for (const [width, expected] of [[1023, 560], [768, 560], [600, 560]]) await scene({ width, height: 900, target: { shift: NIGHT } }, async (page) => {
    const frame = await box(page.getByRole('dialog'));
    assert.equal(Math.round(frame.width), Math.min(expected, width));
    assert.equal(Math.round(frame.right), width);
  });
});
await raw(['AC-126', 'AC-127'], 'a URL shift opens the drawer; closing focuses its calendar element', { width: 800, height: 900, target: { shift: FRIDAY_EARLY } }, async (page) => {
  await page.getByRole('dialog').locator('#panel-title').waitFor();
  await page.getByRole('button', { name: 'Close shift details' }).click();
  await until(async () => (await active(page)).shift, FRIDAY_EARLY);
});
await at(['AC-94', 'AC-136'], 'crossing 600, 1024 and 1280 keeps department, week and shift; the drawer opens when resized in', { target: { shift: FRIDAY_EARLY } }, async (page) => {
  for (const [width, drawer] of [[1100, 1], [800, 1], [390, 0], [1400, 0], [1000, 1]]) {
    await page.setViewportSize({ width, height: 800 });
    await until(() => page.locator('app-drawer app-shift-details').count(), drawer, `drawer at ${width}`);
    assert.deepEqual(query(page), { department: ICU, week: WEEK, shift: FRIDAY_EARLY });
  }
});

// ---- Day view, jump to gap ----------------------------------------------------------------------------------------
await check(['AC-90', 'AC-177'], 'Day and Week tabs at 600–1023, Day first and default, arrow keys', async () => {
  await scene({ width: 768, height: 1024 }, async (page) => {
    await loaded(page);
    const tabs = page.getByRole('tablist', { name: 'Calendar view' }).getByRole('tab');
    assert.deepEqual(await tabs.allInnerTexts(), ['Day', 'Week']);
    assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');
    await tabs.first().focus();
    await page.keyboard.press('ArrowRight');
    await page.locator('app-week-grid').waitFor();
    await until(async () => (await active(page)).id, 'view-week');
    await page.keyboard.press('ArrowLeft');
    await page.locator('app-day-view').waitFor();
  });
});
await at(['AC-92', 'AC-179', 'AC-180', 'AC-182', 'AC-240', 'AC-304', 'AC-305', 'AC-341'], 'day picker of seven shaped markers, named states, rows per type and an announcement', { width: 768, height: 1024 }, async (page) => {
  const days = page.locator('app-day-view .day');
  assert.equal(await days.count(), 7);
  assert.equal(await days.first().getAttribute('aria-label'), 'Mon 30 Nov: Early covered, Late no shift, Night gap 1');
  const shapes = await days.first().locator('.marks [data-mark]').allTextContents();
  assert.equal(new Set(shapes).size, 3, 'three shapes');
  await recordAnnouncements(page);
  await days.first().click();
  await days.nth(4).click();
  await page.locator('app-day-view h3', { hasText: 'Friday 4 December' }).waitFor();
  assert.equal(await days.nth(4).getAttribute('aria-pressed'), 'true');
  assert.equal(await days.nth(4).evaluate((node) => getComputedStyle(node).borderTopWidth), '2px');
  assert.equal(await days.first().evaluate((node) => getComputedStyle(node).borderTopWidth), '1px');
  await until(async () => (await said(page)).at(-1) ?? '', (value) => value.startsWith('Friday 4 Dec: Early'));
  const rows = page.locator('app-day-view .card li');
  assert.deepEqual((await rows.allInnerTexts()).map((row) => row.match(/Early|Late|Night/)[0]), ['Early', 'Late', 'Night']);
  assert.equal(await rows.nth(2).innerText().then((value) => value.replace(/\s+/g, ' ')), 'Night No shift');
  assert.equal(await rows.nth(2).locator('button, [tabindex]').count(), 0);
  assert.equal(await rows.first().locator('button').count(), 1);
  assert.match(await text(rows.first()), /Early \d\d:\d\d–\d\d:\d\d \d+ \/ \d+ Gap \d+/);
  assert.equal((await content(page.locator('app-calendar-region'))).match(/Berlin time \(CET\)/g).length, 1);
});
await at(['AC-93', 'AC-183'], 'open gaps this week, in server order, and picking one shows its day with the shift selected', { width: 768, height: 1024 }, async (page) => {
  const gaps = page.locator('app-day-view .gaps');
  assert.equal(await text(gaps.locator('h3')), `OPEN GAPS THIS WEEK (${gapShifts.length})`);
  const rows = await gaps.locator('button').allInnerTexts();
  assert.equal(rows.length, gapShifts.length);
  rows.forEach((row, index) => assert.match(row, new RegExp(`(Early|Late|Night) \\d\\d:\\d\\d–\\d\\d:\\d\\d( · Ends \\d+ \\w{3})?\\s+${gapShifts[index].assignedHeadcount} / ${gapShifts[index].requiredHeadcount}`)));
  await gaps.locator('button').nth(1).click();
  await page.getByRole('dialog').locator('#panel-title').waitFor();
  assert.equal(query(page).shift, gapShifts[1].id);
  assert.equal(await page.locator(`app-day-view [data-shift-id="${gapShifts[1].id}"][aria-pressed=true]`).count(), 1);
});
await check(['AC-306', 'AC-323', 'AC-324'], 'Day rows keep two names at short height; no gaps list without gaps or shifts', async () => {
  await scene({ width: 640, height: 400 }, async (page) => {
    await loaded(page);
    const row = page.locator('app-day-view app-shift-element').first();
    assert.equal(await row.locator('.names .nm').count(), 2);
    assert.match(await content(row), /\+\d+/);
  });
  for (const set of [{ ...exampleSet(), shifts: shifts.map((shift) => ({ ...shift, staffingGap: 0 })) }, { ...exampleSet(), shifts: [] }]) await scene({ width: 768, height: 1024, set }, async (page) => {
    await page.locator('app-day-view .day').first().waitFor();
    assert.equal(await page.locator('app-day-view .gaps').count(), 0);
    assert.equal(await page.locator('app-day-view .day').count(), 7);
  });
});
await at(['AC-184', 'AC-185'], 'one jump-to-gap control per gap shift selects it and scrolls it into view', { width: 640, height: 640 }, async (page) => {
  await page.locator('#view-week').click();
  const jumps = page.locator('.jump button');
  await until(() => jumps.count(), gapShifts.length);
  assert.match(await jumps.last().innerText(), /^\s*\w{3} (Early|Late|Night)$/);
  await jumps.last().click();
  await page.getByRole('dialog').waitFor();
  assert.equal(query(page).shift, gapShifts.at(-1).id);
  const element = await box(shiftEl(page, gapShifts.at(-1).id)), frame = await box(page.locator('app-week-grid .scroller'));
  assert.ok(element.x >= frame.x - 1 && element.right <= frame.right + 1, 'scrolled into view');
});

// ---- shift details ------------------------------------------------------------------------------------------------
const details = (ids, title, options, body) => at(ids, title, { target: { shift: NIGHT }, ...options }, async (page, control) => {
  await page.locator('app-shift-details #tab-candidates', { hasText: '(' }).waitFor();
  await body(page, control, page.locator('app-shift-details'));
});
await details(['AC-63', 'AC-64', 'AC-201', 'AC-252', 'AC-309', 'AC-248', 'AC-250', 'AC-255', 'AC-256', 'AC-266', 'AC-341'], 'header, tabs, search, then statements before entries; assigned entries with role, hours and balance now', {}, async (page, _control, panel) => {
  assert.equal(await text(panel.locator('#panel-title')), 'Night shift · Monday');
  assert.equal(await text(panel.locator('.when')), '30 Nov 22:00 – 1 Dec 06:00 CET · 8 h');
  assert.equal(await text(panel.locator('.dept')), 'Intensive Care Unit · Role: Nurse · Qualification: ICU');
  assert.equal(await text(panel.locator('.status')), '2 / 3 · 1 free');
  assert.equal(await panel.locator('.status svg').count(), 1);
  const tops = [];
  for (const selector of ['#panel-title', '.when', '.dept', '.status', '[role=tablist]', 'app-name-search', '.free', '.entry >> nth=0']) tops.push((await box(panel.locator(selector))).y);
  assert.deepEqual(tops, [...tops].sort((a, b) => a - b));
  const tabs = panel.getByRole('tablist').getByRole('tab');
  assert.equal(await tabs.first().innerText(), `Assigned (${night.assignedHeadcount})`);
  assert.equal(await tabs.last().innerText(), `Candidates (${data.night.candidates.filter((c) => c.eligible).length})`);
  assert.deepEqual((await panel.locator('.entry .nm').allInnerTexts()).sort(), night.assignedEmployees.map((e) => e.displayName).sort());
  for (const entry of await panel.locator('.entry').all()) {
    assert.match(await text(entry), /Nurse · ICU \d.* of 40 h planned this week .* (left|over limit) now/);
    assert.equal(await entry.locator('.bar').count(), 1);
  }
  assert.equal((await content(page.locator('app-calendar-region'))).match(/Berlin time \(CET\)/g).length, 1);
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await until(async () => (await active(page)).id, 'tab-candidates');
  assert.equal(await panel.locator('.status').count(), 1);
});
await details(['AC-253', 'AC-254', 'AC-365'], 'one free-slots row leads to the Candidates tab', {}, async (page, _control, panel) => {
  assert.equal(await panel.locator('.free').count(), 1);
  assert.match(await text(panel.locator('.free')), /1 free slot View candidates/);
  await panel.getByRole('button', { name: 'View candidates' }).click();
  await until(async () => (await active(page)).id, 'tab-candidates');
});
await details(['AC-365'], 'an empty shift says nobody is assigned, with the action once', { set: { ...exampleSet(), shifts: shifts.map((s) => (s.id === NIGHT ? { ...s, assignedHeadcount: 0, staffingGap: 3, assignedEmployees: [] } : s)) } }, async (_page, _control, panel) => {
  await panel.getByText('Nobody is assigned yet').waitFor();
  assert.equal(await panel.getByRole('button', { name: 'View candidates' }).count(), 1);
});
await details(['AC-65', 'AC-71', 'AC-72', 'AC-207', 'AC-210', 'AC-212', 'AC-213', 'AC-241', 'AC-261', 'AC-262', 'AC-263', 'AC-266', 'AC-239'], 'candidates in two groups in server order, one radio choice, hours in words, announcements', {}, async (page, _control, panel) => {
  await panel.locator('#tab-candidates').click();
  await panel.locator('#g-eligible').waitFor();
  const eligible = data.night.candidates.filter((c) => c.eligible), excluded = data.night.candidates.filter((c) => !c.eligible);
  assert.deepEqual(await panel.locator('h3').allTextContents(), [`Eligible (${eligible.length})`, `Excluded (${excluded.length})`]);
  const names = await panel.locator('.entry .nm').allInnerTexts();
  assert.deepEqual(names, [...eligible, ...excluded].map((c) => c.employee.displayName));
  assert.equal(await panel.getByRole('radiogroup').count(), 1);
  assert.equal(await panel.getByRole('radio').count(), eligible.length);
  assert.equal(await panel.getByRole('radio', { checked: true }).count(), 0);
  assert.equal(await panel.locator('.entry').nth(eligible.length).locator('input').count(), 0);
  assert.equal(await panel.locator('.entry').first().locator('.badge').count(), 0);
  assert.match(await text(panel.locator('.entry').first()), /Nurse · ICU Now [\d h min]+ · after this shift [\d h min]+ · limit 40 h .*(left|over limit) after this shift/);
  assert.equal(await panel.locator('.bar:not([aria-hidden=true])').count(), 0);
  await recordAnnouncements(page);
  await panel.getByRole('radio').first().check();
  await panel.getByRole('radio').nth(1).check();
  assert.equal(await panel.getByRole('radio', { checked: true }).count(), 1);
  // The page renders after the check: wait for the mark to reach the chosen entry before measuring it.
  await until(() => panel.locator('.entry').nth(1).evaluate((node) => node.classList.contains('chosen')), true, 'second entry chosen');
  assert.equal(await panel.locator('.entry.chosen').count(), 1);
  assert.equal(await panel.locator('.entry.chosen').evaluate((node) => getComputedStyle(node).borderTopWidth), '2px');
  await until(async () => (await said(page)).at(-1) ?? '', `${eligible[1].employee.displayName} selected`);
});
await raw(['AC-239', 'AC-224', 'AC-102'], 'loading keeps department and week operable; one announcement when candidates load', { width: 1280, height: 800, answer: { candidates: 'hang' }, target: { shift: NIGHT } }, async (page, control) => {
  await page.locator('app-shift-details app-region-state .loading').waitFor();
  assert.notEqual(await page.locator('.cv-dept mat-select').getAttribute('aria-disabled'), 'true');
  await page.getByRole('button', { name: 'Next week' }).click();
  await until(() => query(page).week, NEXT_WEEK);
  delete control.answer.candidates;
  await recordAnnouncements(page);
  await page.getByRole('button', { name: 'Previous week' }).click();
  await shiftEl(page, FRIDAY_EARLY).click();
  await until(async () => (await said(page)).filter((line) => /eligible$/.test(line)), (lines) => lines.length === 1 && lines[0].startsWith('Intensive Care Unit, Early shift · Friday, '), 'one announcement');
});
await check(['AC-102', 'AC-224'], 'every pending region shows loading, never zero, empty or no data', async () => {
  for (const operation of ['departments', 'shifts', 'workload', 'employees']) await scene({ answer: { [operation]: 'hang' }, target: {} }, async (page) => {
    await page.locator('app-region-state .loading').first().waitFor();
    const empty = operation === 'shifts' || operation === 'departments' ? /\b0 open|No shift\b/ : /No hours(?! this week \()|No one matches|Nobody has hours/;
    assert.doesNotMatch(await text(page.locator('main')), empty, operation);
    if (operation !== 'departments') assert.equal(await page.getByRole('button', { name: 'Next week' }).isDisabled(), false);
  });
});
await check(['AC-103', 'AC-104', 'AC-105', 'AC-229', 'AC-230', 'AC-231'], 'each failed region: title, explanation, retry, support reference; focus goes to the region', async () => {
  const cases = [
    ['departments', {}, 'Departments did not load', null],
    ['shifts', {}, 'The weekly shift plan did not load', 'cal-title'],
    ['workload', {}, 'Workload did not load', 'sum-title'],
    ['employees', {}, 'Team hours did not load', 'panel-title'],
    ['candidates', { shift: NIGHT }, 'Candidates did not load', 'panel-title'],
  ];
  for (const [operation, target, title, heading] of cases) for (const status of [503, ...(operation === 'shifts' ? [500, 'abort'] : [])]) await scene({ answer: { [operation]: status }, target }, async (page, control) => {
    if (operation === 'candidates') await page.locator('#tab-candidates').click();
    const alert = page.getByRole('alert').filter({ hasText: title });
    await alert.waitFor();
    const parts = (await alert.locator('p, button.cv-btn, app-support-reference').allInnerTexts()).map((part) => part.replace(/\s+/g, ' ').trim());
    assert.equal(parts[0], title);
    assert.ok(parts[1].length > 10);
    assert.equal(parts[2], 'Retry');
    if (typeof status === 'number' && operation !== 'departments') assert.equal(parts[3], 'Support reference: feedbeef');
    assert.doesNotMatch(await text(page.locator('main')), /internal detail|SERVICE_TEMPORARILY/);
    if (operation === 'workload') assert.ok(await shiftEl(page, NIGHT).count(), 'shifts keep their data');
    if (operation === 'candidates') assert.match(await text(page.locator('app-calendar-region')), /Covered/);
    delete control.answer[operation];
    await alert.getByRole('button', { name: 'Retry' }).click();
    await until(() => alert.count(), 0);
    if (heading) await until(async () => (await active(page)).id, heading, `focus after ${operation} retry`);
    else assert.notEqual((await active(page)).tag, '');
  });
});
await at(['AC-237'], 'a failed refetch marks the region out of date above the kept data', {}, async (page, control) => {
  control.answer.shifts = 503;
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  const marker = page.locator('app-calendar-region app-region-state .stale');
  await marker.waitFor({ timeout: 8000 });
  assert.match(await text(marker), /This plan may be out of date\. Retry/);
  assert.ok((await box(marker)).bottom <= (await box(page.locator('app-week-grid'))).y + 1);
  assert.equal(await page.locator('app-shift-element').count(), shifts.length);
});
await details(['AC-76'], 'no eligible candidate: said above the excluded list with reasons and no action', { set: { ...exampleSet(), candidates: { [NIGHT]: { ...data.night, candidates: data.night.candidates.filter((c) => !c.eligible) } } } }, async (page, _control, panel) => {
  await panel.locator('#tab-candidates').click();
  const empty = panel.getByText('No eligible candidates');
  assert.ok((await box(empty)).bottom <= (await box(panel.locator('#g-excluded'))).y);
  assert.ok(await panel.locator('.reason').count());
  assert.equal(await panel.locator('.body input, .body button').count(), 0);
});
await at(['AC-72', 'AC-322'], 'a covered shift lists candidates without radios', { target: { shift: COVERED } }, async (page) => {
  const panel = page.locator('app-shift-details');
  await panel.locator('#tab-candidates', { hasText: '(' }).click();
  await panel.locator('.entry').first().waitFor();
  assert.equal(await panel.getByRole('radio').count(), 0);
  assert.match(await text(panel.locator('.status')), /26 \/ 26 · covered/);
});
await details(['AC-74', 'AC-75', 'AC-211', 'AC-236', 'AC-248', 'AC-201'], 'read-only by role: notes on view and both tabs, locks instead of radios', { roles: READER }, async (page, _control, panel) => {
  assert.match(await text(page.locator('.cv-note')), /Intensive Care Unit is view only/);
  assert.ok((await box(page.locator('.cv-note'))).y >= (await box(page.locator('.cv-context'))).bottom);
  assert.equal(await panel.getByRole('tab').count(), 2);
  for (const name of ['assigned', 'candidates']) {
    await panel.locator(`#tab-${name}`).click();
    await panel.locator(`#tab-${name}[aria-selected=true]`).waitFor();
    assert.match(await text(panel.locator('.ro')), /read-only access/);
  }
  await panel.locator('#g-eligible').waitFor();
  assert.equal(await panel.getByRole('radio').count(), 0);
  assert.equal(await panel.locator('.pick > app-icon svg').count(), data.night.candidates.filter((c) => c.eligible).length);
  assert.equal(await page.getByRole('button', { name: /assign|select/i }).count(), 0);
});
await check(['AC-258', 'AC-310'], 'pending and failed candidates keep header, tabs, names and free slots', async () => {
  for (const [answer, state] of [['hang', '.loading'], [503, '.alert']]) await scene({ answer: { candidates: answer }, target: { shift: NIGHT } }, async (page) => {
    const panel = page.locator('app-shift-details');
    await panel.locator(state).waitFor();
    assert.equal(await panel.locator('.entry .nm').count(), 2);
    assert.equal(await panel.locator('.free').count(), 1);
    assert.equal(await panel.locator('.entry .bar').count(), 0);
    await panel.locator('#tab-candidates').click();
    await panel.locator(`.body ${state}`).waitFor();
    assert.equal(await panel.locator('#panel-title, [role=tablist]').count(), 2);
  });
});
await check(['AC-238'], 'data-changed states name candidates or team hours and offer reload', async () => {
  await scene({ target: { shift: NIGHT }, answer: { candidates: (body) => ({ ...body, shiftVersion: `${body.shiftVersion}7` }) } }, async (page) => {
    await page.locator('#tab-candidates').click();
    const alert = page.locator('app-shift-details [role=alert]');
    await alert.waitFor();
    assert.match(await text(alert), /Shift candidates changed .* Reload/);
  });
  await scene({ answer: { employees: (body) => body.slice(1) }, target: {} }, async (page) => {
    const alert = page.locator('app-team-hours [role=alert]');
    await alert.waitFor();
    assert.match(await text(alert), /Team hours changed .* Reload/);
  });
});

// ---- search and team hours ----------------------------------------------------------------------------------------
await details(['AC-269', 'AC-271', 'AC-272', 'AC-273', 'AC-274', 'AC-364', 'AC-250', 'AC-278'], 'search counts, group no-match lines, the message with clear, focus back in the field', {}, async (page, _control, panel) => {
  const field = panel.getByRole('searchbox');
  const assigned = await panel.locator('#tab-assigned').innerText(), candidates = await panel.locator('#tab-candidates').innerText();
  await field.fill('david');
  assert.equal(await text(panel.locator('.count')), `1 of ${night.assignedHeadcount} matches`);
  await panel.locator('#tab-candidates').click();
  await panel.locator('#g-eligible').waitFor();
  assert.match(await text(panel.locator('.count')), new RegExp(`\\d+ of ${data.night.candidates.length} matches`));
  assert.equal(await panel.locator('#tab-assigned').innerText(), assigned);
  assert.equal(await panel.locator('#tab-candidates').innerText(), candidates);
  const only = data.night.candidates.find((c) => c.eligible).employee.displayName;
  await field.fill(only);
  await panel.getByText('No matches among excluded staff').waitFor();
  assert.match(await text(panel.locator('#g-excluded')), /Excluded \(0\)/i);
  await panel.getByText('No matches among excluded staff').waitFor();
  await field.fill('zzzz');
  await panel.locator('.nomatch').waitFor();
  assert.match(await text(panel.locator('.nomatch')), /No one matches “zzzz” Check the spelling or clear the search\. Clear search/);
  assert.equal(await panel.locator('h3, .entry').count(), 0);
  assert.equal(await field.inputValue(), 'zzzz');
  await panel.locator('.nomatch button').click();
  await until(async () => (await active(page)).label, 'Search candidates by name');
  await until(() => panel.locator('.entry').count(), (count) => count > 1, 'full list restored');
  assert.equal(await page.locator('input[type=search]').count(), 1, 'search only in the panel');
});
await at(['AC-82', 'AC-84', 'AC-217', 'AC-267', 'AC-328', 'AC-330', 'AC-335', 'AC-348', 'AC-334', 'AC-273', 'AC-266'], 'team hours: header, two accordion groups with their order, entries with hours and balance now', {}, async (page) => {
  const team = page.locator('app-team-hours');
  await team.locator('.entry').first().waitFor();
  const withHours = data.workload.employees.filter((e) => e.plannedMinutes > 0).length, without = data.workload.employees.length - withHours;
  assert.equal(await team.locator('.entry').count(), data.workload.employees.length);
  const header = await text(team.locator('.top'));
  assert.match(header, new RegExp(`Team hours Week 49 Intensive Care Unit · [\\d,]+ h planned, not worked · ${withHours} with hours, ${without} without`, 'i'));
  assert.doesNotMatch(header, /first|A–Z/);
  const heads = team.locator('.group .head');
  assert.deepEqual(await heads.allTextContents().then((all) => all.map((h) => h.replace(/\s+/g, ' ').trim())), [`This week (${withHours}) most loaded first`, `No hours this week (${without}) A–Z`]);
  assert.equal(await heads.first().getAttribute('aria-expanded'), 'true');
  assert.match(await text(team.locator('.entry').first()), /\S+ \S+ .* of 40 h planned .* (left|over limit) now/);
  assert.equal(await team.locator('.entry').first().locator('.bar').count(), 1);
  await heads.first().click();
  await until(() => heads.first().getAttribute('aria-expanded'), 'false');
  await until(() => team.locator('.entry').count(), without);
  const hidden = data.employees.find((e) => e.id === data.workload.employees.find((w) => w.plannedMinutes > 0).employeeId).displayName;
  await team.getByRole('searchbox').fill(hidden);
  await until(() => heads.first().getAttribute('aria-expanded'), 'true');
  await team.getByText('No matches in this group').waitFor();
  assert.match(await heads.last().innerText(), /No hours this week \(0\)/i);
});
await check(['AC-349', 'AC-350'], 'empty groups keep their heading and say why', async () => {
  for (const [minutes, empty, line] of [[0, 0, 'Nobody has hours this week'], [480, 1, 'Everyone has hours this week']]) await scene({ set: { ...exampleSet(), workload: { ...data.workload, employees: data.workload.employees.map((e) => ({ ...e, plannedMinutes: minutes })) } } }, async (page) => {
    const group = page.locator('app-team-hours .group').nth(empty);
    await group.getByText(line).waitFor();
    assert.match(await group.locator('.head').innerText(), /\(0\)/);
  });
});

// ---- no shifts, states of the whole view --------------------------------------------------------------------------
await raw(['AC-301', 'AC-302', 'AC-327', 'AC-109', 'AC-224'], 'an unplanned week: not-planned figures, no banner, no gap or covered claim, team hours still there', { target: { week: NEXT_WEEK }, set: exampleSet(), answer: { shifts: () => [] } }, async (page) => {
  await page.locator('app-week-grid .none').first().waitFor();
  await page.locator('app-team-hours .entry').first().waitFor();
  assert.deepEqual(await page.locator('app-week-summary .qual').allInnerTexts(), ['Not planned', 'Not planned', 'Not planned', 'Not planned']);
  assert.deepEqual(await page.locator('app-week-summary .val').allInnerTexts(), ['–', '–', '–', '–']);
  assert.doesNotMatch(await text(page.locator('.cv-main')), /not planned yet|Covered|\d+ \/ \d+|free slot|Gap/);
  assert.equal(await page.locator('app-week-summary svg, app-calendar-region app-region-state').count(), 0);
});
await check(['AC-147', 'AC-148'], 'context row and summary wrap in order without horizontal scroll; Tab order through the view', async () => {
  for (const size of [{ width: 1280, height: 800 }, { width: 890, height: 626 }, { width: 640, height: 400 }]) await scene(size, async (page) => {
    await loaded(page);
    assert.equal(await overflowX(page), 0);
    const order = await page.evaluate(() => [...document.querySelectorAll('.cv-dept, .cv-week, app-week-summary, .teamhours')].map((node) => node.classList[0] || node.tagName.toLowerCase()));
    assert.ok(order.indexOf('cv-dept') < order.indexOf('cv-week'));
    await page.locator('.cv-dept mat-select').focus();
    const stops = [];
    for (let step = 0; step < 14; step += 1) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => { const e = document.activeElement; return e.closest('.cv-week') ? 'week' : e.classList.contains('teamhours') ? 'team' : e.id.startsWith('view-') ? 'switch' : e.closest('app-calendar-region') ? 'calendar' : e.closest('.cv-panel') ? 'panel' : 'other'; }));
      if (stops.at(-1) === 'panel') break;
    }
    const seen = stops.filter((stop, index) => stop !== stops[index - 1] && stop !== 'other');
    const expected = size.width >= 1280 ? ['week', 'calendar', 'panel'] : size.width >= 1024 ? ['week', 'team', 'calendar'] : ['week', 'team', 'switch', 'calendar'];
    assert.deepEqual(seen.slice(0, expected.length), expected, `${size.width}: ${seen}`);
  });
});

// ---- control sizes, text wrapping, motion -------------------------------------------------------------------------
await check(['AC-197'], 'single-line controls are 32 px from 600 and 40 below; content-sized ones are never lower', async () => {
  const measure = async (page, selectors, expected, where) => {
    for (const selector of selectors) for (const node of await page.locator(selector).all()) {
      if (!(await node.isVisible())) continue;
      const frame = await box(node);
      assert.equal(Math.round(frame.height), expected, `${where} ${selector}`);
      if (!(await node.innerText().catch(() => '')).trim() && !/select|app-name-search/.test(selector)) assert.ok(frame.width >= expected - 0.5, `${where} ${selector} width ${frame.width}`);
    }
  };
  await scene({ target: { shift: NIGHT } }, async (page) => { await loaded(page); await page.locator('#tab-candidates', { hasText: '(' }).waitFor(); await measure(page, ['.cv-dept mat-select', '.cv-week button', '.cv-panel [role=tab]', 'app-name-search .field', '.cv-panel .close', '.free button'], 32, '1280'); });
  await scene({ width: 768, height: 1024, target: {} }, async (page) => {
    await loaded(page); await measure(page, ['.teamhours', '[role=tablist] [role=tab]'], 32, '768');
    for (const node of await page.locator('app-day-view .day, app-day-view .gaps button, app-day-view .el').all()) assert.ok((await box(node)).height >= 31.5);
    await page.locator('#view-week').click(); await measure(page, ['.jump button'], 32, '768');
  });
  await scene({ answer: { shifts: 503 }, target: {} }, async (page) => { await page.getByRole('alert').waitFor(); await measure(page, ['app-region-state .cv-btn'], 32, 'retry'); });
  await scene({ width: 390, height: 844 }, async (page) => {
    await loaded(page); await measure(page, ['.cv-dept mat-select', '.cv-week button'], 40, '390');
    for (const node of await page.locator('app-phone-overview .head').all()) assert.ok((await box(node)).height >= 40);
  });
});
await check(['AC-307'], 'long names, departments, reasons and hours wrap without ellipsis or clipping', async () => {
  const long = 'Maximiliane Hohenzollern-Sigmaringen-Wittgensteinerstraßenbauer';
  const rename = (e) => (e.id === night.assignedEmployees[0].id ? { ...e, displayName: long } : e);
  const set = { ...exampleSet(), shifts: shifts.map((s) => ({ ...s, assignedEmployees: s.assignedEmployees.map(rename) })), employees: data.employees.map(rename), candidates: { [NIGHT]: { ...data.night, candidates: data.night.candidates.map((c) => ({ ...c, employee: rename(c.employee) })) } } };
  const unclipped = async (page, selector) => {
    await page.locator(selector).first().waitFor();
    const bad = await page.locator(selector).evaluateAll((nodes) => nodes.filter((node) => node.getClientRects().length && (node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflowX !== 'visible' || getComputedStyle(node).textOverflow === 'ellipsis' && getComputedStyle(node).whiteSpace === 'nowrap' || node.getBoundingClientRect().right > node.closest('aside, app-day-view, app-phone-overview').getBoundingClientRect().right + 1)).map((node) => node.textContent.slice(0, 60)));
    assert.deepEqual(bad, [], selector);
  };
  await scene({ set, target: { shift: NIGHT } }, async (page) => { await unclipped(page, '.cv-panel .nm, .cv-panel .hours, .cv-panel .dept'); await page.locator('#tab-candidates').click(); await unclipped(page, '.cv-panel .nm, .cv-panel .hours, .cv-panel .reason'); });
  await scene({ set, width: 640, height: 900 }, async (page) => unclipped(page, 'app-day-view .nm, app-day-view .short'));
  await scene({ set, width: 360, height: 800, target: { shift: NIGHT } }, async (page) => unclipped(page, 'app-phone-overview .names li'));
});
await check(['AC-226'], 'skeletons do not animate with reduced motion', async () => {
  for (const [motion, expected] of [['reduce', 'none'], ['no-preference', 'pulse']]) await scene({ answer: { shifts: 'hang' }, target: {}, context: { reducedMotion: motion } }, async (page) => {
    // The calendar's skeleton: the earlier departments skeleton leaves the document while it is being read.
    const bar = page.locator('app-calendar-region app-region-state .bar').first();
    await bar.waitFor();
    assert.match(await bar.evaluate((node) => getComputedStyle(node).animationName), new RegExp(expected));
  });
});

// ---- phone overview -----------------------------------------------------------------------------------------------
const phone = { width: 390, height: 844 };
await at(['AC-95', 'AC-97', 'AC-99', 'AC-101', 'AC-242', 'AC-244', 'AC-245', 'AC-246', 'AC-303', 'AC-362', 'AC-342', 'AC-343', 'AC-345', 'AC-341', 'AC-278'], 'phone overview: one column, week row on one line, free slots with time, a card per shift, one closing line', { ...phone, target: {} }, async (page, control) => {
  const view = page.locator('app-phone-overview');
  const tops = [];
  for (const locator of [page.locator('.cv-dept'), page.locator('.cv-week'), view.locator('.free'), view.locator('.cards'), view.locator('.note')]) tops.push((await box(locator)).y);
  assert.deepEqual(tops, [...tops].sort((a, b) => a - b));
  const today = page.getByRole('button', { name: 'Today, current week' });
  assert.equal(await today.innerText(), 'Today');
  assert.match(await text(page.locator('.cv-week .label')), /^30 Nov – 6 Dec Week 49$/);
  for (const width of [360, 390, 599]) {
    await page.setViewportSize({ width, height: 800 });
    const centres = await page.locator('.cv-week > *').evaluateAll((nodes) => nodes.map((node) => { const r = node.getBoundingClientRect(); return r.top + r.height / 2; }));
    assert.ok(Math.max(...centres) - Math.min(...centres) <= 2, `one row at ${width}`);
    assert.equal(await overflowX(page), 0);
    const label = page.locator('.cv-week .label');
    assert.equal(await label.evaluate((node) => getComputedStyle(node).textAlign), 'center');
  }
  assert.equal(await text(view.locator('.free strong')), `${sum(shifts, 'staffingGap')} free slots`);
  assert.doesNotMatch(await text(view.locator('.free')), /this week/i);
  assert.equal(await view.locator('.free .time').innerText(), 'Berlin time (CET)');
  assert.equal((await content(page.locator('main'))).match(/Berlin time/g).length, 1);
  const cards = view.locator('.card');
  assert.equal(await cards.count(), shifts.length);
  for (const [index, shift] of shifts.entries()) {
    const card = cards.nth(index);
    assert.match(await text(card), new RegExp(`(Early|Late|Night) \\d\\d:\\d\\d–\\d\\d:\\d\\d.* ${shift.assignedHeadcount} / ${shift.requiredHeadcount} (Gap ${shift.staffingGap}|Covered)`));
    assert.equal(await card.getByRole('button').count(), 1);
    assert.equal(await card.getByRole('button').getAttribute('aria-expanded'), 'false');
    assert.equal(await card.locator('.head > app-icon').count(), 1);
    assert.equal(await card.evaluate((node) => getComputedStyle(node).borderTopStyle), shift.staffingGap > 0 ? 'dashed' : 'solid');
  }
  assert.equal(await text(view.locator('.note')), 'For schedule work, use a tablet or a computer.');
  assert.equal(await page.locator('app-week-grid, app-week-summary, app-team-hours, app-shift-details, input').count(), 0);
  assert.doesNotMatch(await text(view), /Candidates|planned|limit \d/);
  assert.deepEqual(control.requests.filter((name) => ['candidates', 'employees'].includes(name)), []);
});
await at(['AC-98', 'AC-132', 'AC-133'], 'a shared shift is the one expanded card; tapping toggles it and the URL', { ...phone, target: { shift: NIGHT } }, async (page) => {
  const open = page.locator('app-phone-overview .head[aria-expanded=true]');
  assert.equal(await open.count(), 1);
  const detail = page.locator('app-phone-overview .detail');
  assert.match(await text(detail), /1 free slot David Wagner Greta Neumann/);
  await open.click();
  await until(() => detail.count(), 0);
  assert.equal(query(page).shift, undefined);
  await page.locator('app-phone-overview .head').first().click();
  await detail.waitFor();
  assert.equal(query(page).shift, shifts[0].id);
  await page.reload();
  await loaded(page);
  assert.equal(await open.count(), 1);
});
await raw(['AC-300', 'AC-228', 'AC-243', 'AC-101'], 'an unplanned phone week warns, offers the previous week, and the closing line follows every state', { ...phone, target: { week: NEXT_WEEK }, answer: { shifts: (body, url) => (url.searchParams.get('weekStart') === NEXT_WEEK ? [] : body) } }, async (page, control) => {
  const warning = page.locator('app-phone-overview .warn');
  await warning.waitFor();
  assert.match(await text(warning), /not planned yet, so coverage is unknown/);
  assert.equal(await warning.locator('svg').count(), 1);
  const follows = async (selector) => assert.ok((await box(page.locator(selector).first())).bottom <= (await box(page.getByText('For schedule work, use a tablet or a computer.'))).y, selector);
  await follows('app-phone-overview .warn');
  await warning.getByRole('button', { name: 'Previous week' }).click();
  await until(() => query(page).week, WEEK);
  await page.locator('app-phone-overview .cards').waitFor();
  control.answer.shifts = 'hang';
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByRole('button', { name: 'Next week' }).click();
  // The cached week shows at once; the next one (not cached) is read, so that week stays on screen, dimmed.
  await page.locator('.cv.refreshing').waitFor();
  await follows('app-phone-overview .warn');
  control.answer.shifts = 503;
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByRole('alert').waitFor();
  await follows('[role=alert]');
});
await raw(['AC-243'], 'the closing line follows the not-available state on the phone', { ...phone, target: {}, answer: { shifts: 404 } }, async (page) => {
  await page.getByRole('alert').waitFor();
  const line = page.getByText('For schedule work, use a tablet or a computer.');
  assert.equal(await line.count(), 1, 'the line is shown');
  assert.ok((await box(line)).y >= (await box(page.getByRole('alert'))).bottom);
});

// ---- over limit ---------------------------------------------------------------------------------------------------
await check(['AC-292'], 'without workload there is no over-limit mark and the views say it is not loaded', async () => {
  for (const answer of ['hang', 503]) {
    await scene({ answer: { workload: answer }, target: {} }, async (page) => {
      await loaded(page);
      assert.equal(await page.locator('app-shift-element .over').count(), 0);
      assert.match(await text(page.locator('app-week-summary .fig').nth(3)), /Not loaded|Loading/);
    });
    await scene({ ...phone, answer: { workload: answer }, target: {} }, async (page) => {
      await loaded(page);
      assert.match(await text(page.locator('app-phone-overview .info')), /Over-limit information is not loaded\. Retry/);
      assert.equal(await page.locator('app-phone-overview .over').count(), 0);
    });
  }
});
await check(['AC-285', 'AC-286', 'AC-287', 'AC-291', 'AC-294', 'AC-295', 'AC-297'], 'over-limit marks on names, +k, counts, entries, phone cards and the summary', async () => {
  const set = overLimitSet();
  const limit = new Set(set.workload.employees.filter((e) => e.plannedMinutes > e.weeklyPlannedLimitMinutes).map((e) => e.employeeId));
  const overIn = (id) => set.shifts.find((s) => s.id === id).assignedEmployees.filter((e) => limit.has(e.id));
  for (const [size, n] of [[{ width: 1280, height: 800 }, Number.POSITIVE_INFINITY], [{ width: 1024, height: 768 }, 2], [{ width: 1280, height: 560 }, 0]]) await scene({ ...size, set }, async (page) => {
    await loaded(page);
    await page.locator('app-shift-element .over').first().waitFor();
    for (const id of [WEDNESDAY_LATE, FRIDAY_EARLY]) {
      const element = shiftEl(page, id), count = overIn(id).length;
      assert.equal(await element.locator('.nm.over').count(), Math.min(count, n));
      for (const name of await element.locator('.nm.over').all()) {
        assert.equal(await name.locator('svg').count(), 1);
        assert.match(await content(name), /over limit/);
        assert.notEqual(await name.evaluate((node) => getComputedStyle(node).color), 'rgb(23, 35, 52)');
      }
      if (count > n) {
        const mark = element.locator(n === 0 ? '.count .over' : '.names .over:not(.nm)');
        assert.equal(await content(mark), `${count - n} over limit`);
        assert.equal(await mark.locator('svg').count(), 1);
      }
    }
    assert.equal(await page.locator('app-week-summary .fig').nth(3).locator('svg').count(), 1);
  });
  await scene({ set, target: { shift: WEDNESDAY_LATE } }, async (page) => {
    const entry = page.locator('app-shift-details .entry').first();
    await entry.locator('.nm svg').waitFor();
    assert.match(await text(entry), /over limit now/);
    await page.getByRole('button', { name: 'Close shift details' }).click();
    const team = page.locator('app-team-hours .entry.over').first();
    await team.waitFor();
    assert.equal(await team.locator('.nm svg').count(), 1);
    assert.match(await text(team), /over limit now/);
  });
  await scene({ ...phone, set, target: { shift: FRIDAY_EARLY } }, async (page) => {
    await loaded(page);
    const card = page.locator('app-phone-overview .card').filter({ has: page.locator('.head[aria-expanded=true]') });
    await card.locator('.head .over svg').waitFor();
    assert.match(await content(card.locator('.head .over')), /over limit/);
    const rows = await card.locator('.names li').evaluateAll((nodes) => nodes.map((node) => [node.classList.contains('over'), node.textContent.includes('over limit'), !!node.querySelector('svg')]));
    const count = overIn(FRIDAY_EARLY).length;
    assert.deepEqual(rows.map((r) => r[0]), rows.map((_, i) => i < count));
    assert.ok(rows.slice(0, count).every((r) => r[1] && r[2]));
  });
});

// ---- NFR-1 to NFR-5 -----------------------------------------------------------------------------------------------
const { AxeBuilder } = await import('@axe-core/playwright');
const sizes = [[1920, 1080], [1440, 900], [1280, 800], [1280, 560], [1024, 768], [890, 626], [768, 1024], [600, 960], [640, 400]];
const phones = [[390, 844], [360, 800]];
async function audit(page, label) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  // The name list of a calendar element is no Tab stop: the element is, and Page Up/Down scroll the list (AC-175, AC-366).
  const violations = result.violations
    .map((rule) => ({ ...rule, nodes: rule.id === 'scrollable-region-focusable' ? rule.nodes.filter((node) => !/\.names[^ ]* > \.list[^ ]*$/.test(node.target.join(' '))) : rule.nodes }))
    .filter((rule) => rule.nodes.length > 0);
  assert.deepEqual(violations.map((rule) => `${rule.id}: ${rule.nodes.slice(0, 4).map((node) => node.target.join(' ')).join(', ')}`), [], label);
  assert.equal(await overflowX(page), 0, `${label}: document scrolls sideways`);
}
for (const [width, height] of [...sizes, ...phones]) {
  const isPhone = width < 600;
  const states = [
    ['loading', { answer: { shifts: 'hang', workload: 'hang' }, target: {} }, (page) => page.locator('.loading').first().waitFor()],
    ['data', { target: {} }, loaded],
    ['empty', { target: { week: NEXT_WEEK } }, (page) => page.locator('.none, .warn').first().waitFor()],
    ['error', { answer: { shifts: 503, workload: 503 }, target: {} }, (page) => page.getByRole('alert').first().waitFor()],
    ...(isPhone ? [['expanded', { target: { shift: NIGHT }, set: overLimitSet() }, (page) => page.locator('.detail').waitFor()]] : [
      ['read-only', { roles: READER, target: { shift: NIGHT } }, (page) => page.locator('app-shift-details .entry .bar').first().waitFor()],
      ['no-eligible', { target: { shift: NIGHT }, set: { ...exampleSet(), candidates: { [NIGHT]: { ...data.night, candidates: data.night.candidates.filter((c) => !c.eligible) } } } }, async (page) => { await page.locator('#tab-candidates', { hasText: '(0)' }).click(); }],
      ['drawer or panel candidates', { target: { shift: NIGHT }, set: overLimitSet() }, async (page) => { await page.locator('#tab-candidates', { hasText: '(' }).click(); await page.locator('#g-eligible').waitFor(); }],
      ['team hours', { target: {} }, async (page) => { await loaded(page); if (width < 1280) await page.locator('.teamhours').click(); await page.locator('app-team-hours .entry').first().waitFor(); }],
    ]),
  ];
  await check(['NFR-1', 'NFR-2', 'NFR-3'], `axe WCAG 2.2 AA (target size included) and no sideways scroll at ${width}x${height}`, async () => {
    const failures = [];
    for (const [state, options, wait] of states) {
      try { await scene({ width, height, ...options }, async (page) => { await wait(page); await audit(page, `${width}x${height} ${state}`); }); } catch (error) { failures.push(`${state}: ${error.message.slice(0, 500)}`); }
    }
    assert.deepEqual(failures, []);
  });
}
await check(['NFR-2'], '200% zoom at 1280 (emulated: 640 CSS px at device scale 2) keeps every control reachable', async () => {
  await scene({ width: 640, height: 400, context: { deviceScaleFactor: 2 }, target: {} }, async (page) => {
    await loaded(page);
    assert.equal(await overflowX(page), 0);
    for (const locator of [page.locator('.teamhours'), page.locator('#view-week'), page.getByRole('button', { name: 'Next week' }), page.locator('app-day-view .gaps button').last()]) await locator.click({ trial: true });
  });
});
await at(['NFR-4'], 'keyboard operates department, week, shift, tab, search, candidate, panel and groups, with visible focus below the header', {}, async (page) => {
  const visible = async () => {
    const state = await page.evaluate(() => { const e = document.activeElement; if (e === document.body) return null; const target = e.type === 'search' ? e.closest('.field') : e; const s = getComputedStyle(target); return { ring: s.outlineStyle !== 'none' || s.boxShadow !== 'none', top: e.getBoundingClientRect().top, header: document.querySelector('header').getBoundingClientRect().bottom, name: e.outerHTML.slice(0, 90), inHeader: !!e.closest('header') || e.classList.contains('skip') }; });
    if (!state) return; // past the last control: the browser's own stop
    assert.ok(state.ring, `focus ring on ${state.name}`);
    if (!state.inHeader) assert.ok(state.top >= state.header - 1, `under the header: ${state.name}`);
  };
  const tabTo = async (selector) => {
    for (let step = 0; step < 60; step += 1) {
      await page.keyboard.press('Tab');
      await visible();
      if (await page.evaluate((s) => document.activeElement.matches(s), selector)) return;
    }
    assert.fail(`not reachable: ${selector}`);
  };
  await page.locator('app-team-hours .entry').first().waitFor();
  await tabTo('.cv-dept mat-select');
  await page.keyboard.press('Enter');
  await page.locator('.cv-dept-panel mat-option').first().waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.cv-dept-panel').waitFor({ state: 'detached' });
  await page.keyboard.press('Enter');
  await page.locator('.cv-dept-panel mat-option').first().waitFor();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await until(() => query(page).department, CARDIOLOGY, 'keyboard department choice');
  await page.keyboard.press('Enter');
  await page.locator('.cv-dept-panel mat-option').first().waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await until(() => query(page).department, ICU, 'keyboard department return');
  await page.locator('[data-shift-id]').first().waitFor();
  await tabTo('[aria-label="Next week"]');
  await page.keyboard.press('Enter');
  await until(() => query(page).week, NEXT_WEEK, 'keyboard next week');
  await page.keyboard.press('Shift+Tab');
  assert.equal((await active(page)).label, 'Previous week');
  await page.keyboard.press('Enter');
  await until(() => query(page).week, WEEK, 'keyboard previous week');
  await page.locator('[data-shift-id]').first().waitFor();
  await tabTo('[data-shift-id]');
  for (let step = 0; step < 3 && (await active(page)).shift !== NIGHT; step += 1) await page.keyboard.press('ArrowDown');
  assert.equal((await active(page)).shift, NIGHT, 'arrows reach the Monday night shift');
  await page.keyboard.press('Enter');
  await page.locator('app-shift-details #tab-candidates', { hasText: '(' }).waitFor();
  await tabTo('#tab-assigned');
  assert.equal(await page.locator('#tab-assigned').getAttribute('aria-selected'), 'true');
  await page.keyboard.press('ArrowRight');
  await page.locator('#g-eligible').waitFor();
  await tabTo('input[type=search]');
  await tabTo('input[type=radio]');
  await page.keyboard.press('Space');
  assert.equal(await page.getByRole('radio', { checked: true }).count(), 1);
  await page.locator('[aria-label="Close shift details"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('app-team-hours .group .head').first().waitFor();
  await tabTo('app-team-hours .group .head');
  await page.keyboard.press('Enter');
  await until(() => page.locator('app-team-hours .group .head').first().getAttribute('aria-expanded'), 'false');
});
await check(['NFR-4'], 'day buttons and a region retry work by keyboard, with the selected day exposed', async () => {
  const tabTo = async (page, selector) => {
    for (let step = 0; step < 60; step += 1) {
      await page.keyboard.press('Tab');
      if (await page.evaluate((s) => document.activeElement.matches(s), selector)) {
        assert.ok(await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; }), `focus ring on ${selector}`);
        return;
      }
    }
    assert.fail(`not reachable: ${selector}`);
  };
  await scene({ width: 768, height: 1024, target: {} }, async (page) => {
    await page.locator('app-day-view .day').first().waitFor();
    await tabTo(page, 'app-day-view .day[aria-pressed=false]');
    const label = (await active(page)).label;
    await page.keyboard.press('Enter');
    await until(() => page.locator('app-day-view .day[aria-pressed=true]').getAttribute('aria-label'), label);
    assert.equal(await page.locator('app-day-view .day[aria-pressed=true]').count(), 1);
  });
  await scene({ answer: { shifts: 503 }, target: {} }, async (page, control) => {
    const alert = page.getByRole('alert').filter({ hasText: 'The weekly shift plan did not load' });
    await alert.waitFor();
    await tabTo(page, 'app-calendar-region app-region-state button');
    delete control.answer.shifts;
    await page.keyboard.press('Enter');
    await shiftEl(page, NIGHT).waitFor();
  });
});
await details(['NFR-5'], 'result counts and a cleared selection are announced without moving focus; errors are alerts', {}, async (page, _control, panel) => {
  await panel.locator('#tab-candidates').click();
  await panel.getByRole('radio').first().check();
  await recordAnnouncements(page);
  await panel.getByRole('searchbox').fill('zzzz');
  await panel.locator('.count[role=status]').waitFor();
  await until(async () => (await said(page)).at(-1) ?? '', 'The selected candidate was cleared.');
  assert.equal((await active(page)).label, 'Search candidates by name');
});

await browser.close();
report([...browserMockIds('specs/2026-12-03-shift-coverage-read.md', 'SPEC-04').filter((id) => !['AC-36', 'AC-113', 'AC-116', 'AC-299', 'AC-313', 'AC-314', 'AC-316', 'AC-318', 'AC-319', 'AC-320', 'AC-359', 'AC-360', 'AC-361'].includes(id)), 'NFR-1', 'NFR-2', 'NFR-3', 'NFR-4', 'NFR-5']);
