// SPEC-04-AC-113, AC-116, AC-299, AC-313, AC-314 and the mock-only shell criteria against the labelled MSW mock
// (evidence mode: browser-mock). Needs `npm run start:mock`. The pages are reached inside the app, never by `goto`.
import assert from 'node:assert/strict';
import { ICU, NEXT_WEEK, data, check, launch, report, shiftId } from './support.mjs';

const base = process.env.HRM_MOCK_URL ?? 'http://127.0.0.1:4200/';
const browser = await launch();
const sum = (list, key) => list.reduce((total, entry) => total + entry[key], 0);
const text = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();

/** Picks a department in the Angular Material select by its ID's name. */
async function chooseDepartment(page, id) {
  await page.locator('.cv-dept mat-select').click();
  await page.locator('.cv-dept-panel mat-option').filter({ hasText: data.departments.find((entry) => entry.id === id).name }).click();
}

/** Signs in on the mock, opens coverage from the landing page and selects the ICU. */
async function coverage({ width = 1280, height = 800, exampleSet = 'default', department = ICU, scenarios, now } = {}) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript(([set, answers]) => {
    localStorage.setItem('hrm.mockExampleSet', set);
    if (answers) localStorage.setItem('hrm.mockScenarios', JSON.stringify(answers));
  }, [exampleSet, scenarios]);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  if (now) await page.clock.setFixedTime(new Date(now));
  await page.goto(base);
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill('demo-password');
  await page.getByLabel('Password', { exact: true }).press('Enter');
  await page.locator('app-calendar-region, app-phone-overview, app-region-state').first().waitFor();
  if (department) await chooseDepartment(page, department);
  return { page, context };
}
const scene = async (options, body) => { const { page, context } = await coverage(options); try { await body(page); } finally { await context.close(); } };
const figures = (page) => page.locator('app-week-summary .val').allInnerTexts().then((values) => values.map((value) => value.replace(/\s+/g, ' ').trim()));

await check(['AC-113'], 'the coverage view keeps the mock disclosure and claims no guarantee', () => scene({}, async (page) => {
  await page.locator('app-shift-element').first().waitFor();
  assert.equal(await text(page.locator('header app-mock-pill .pill')), 'Mock data');
  assert.doesNotMatch(await text(page.locator('main')), /saved|persisted|authori[sz]ed|guarantee|confirmed by the server/i);
}));
await check(['AC-116'], 'a selection without a mock example says so and shows no other data', async () => {
  await scene({ department: null }, async (page) => {
    await page.getByText('The weekly shift plan is not available in the mock').waitFor();
    assert.equal(await page.locator('app-shift-element').count(), 0);
    assert.doesNotMatch(await text(page.locator('app-week-summary')), /\d/);
  });
  await scene({}, async (page) => {
    await page.locator('app-shift-element').first().waitFor();
    await page.getByRole('button', { name: 'Previous week' }).click();
    await page.getByText(/not available in the mock/i).first().waitFor();
    assert.equal(await page.locator('app-shift-element').count(), 0);
  });
  await scene({}, async (page) => {
    await page.locator(`[data-shift-id="${shiftId('2')}"]`).click();
    await page.getByText('Roles and hours are not available in the mock').waitFor();
    assert.equal(await page.locator('app-shift-details .bar').count(), 0);
  });
});
await check(['AC-313'], 'week 2026-11-30 shows one pre-confirmation state', () => scene({}, async (page) => {
  await page.locator('app-shift-element').first().waitFor();
  assert.equal(await page.locator('app-shift-element').count(), 10);
  const minutes = sum(data.workload.employees, 'plannedMinutes');
  const assigned = data.shifts.reduce((total, s) => total + s.assignedHeadcount * (Date.parse(s.endsAt) - Date.parse(s.startsAt)) / 60000, 0);
  assert.equal(minutes, assigned, 'workload equals the elapsed minutes of the assignments');
  await page.locator('app-week-summary .val', { hasText: ' h' }).waitFor();
  const [cover, gaps, hours] = await figures(page);
  assert.ok(cover.endsWith(`${sum(data.shifts, 'assignedHeadcount')} / ${sum(data.shifts, 'requiredHeadcount')}`), cover);
  assert.equal(gaps, `${sum(data.shifts, 'staffingGap')} open`);
  assert.equal(hours, `${(minutes / 60).toLocaleString('en-GB')} h`);
}));
await check(['AC-314'], 'week 2026-12-07 has no shifts and no planned minutes', () => scene({}, async (page) => {
  await page.locator('app-shift-element').first().waitFor();
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByText('Week 50').first().waitFor();
  await page.locator('app-team-hours .entry').first().waitFor();
  assert.equal(await page.locator('app-shift-element').count(), 0);
  assert.deepEqual(await page.locator('app-week-summary .qual').allInnerTexts(), ['Not planned', 'Not planned', 'Not planned', 'Not planned']);
  assert.match(await text(page.locator('app-team-hours .top')), /0 h planned, not worked · 0 with hours/);
  assert.equal(new URL(page.url()).searchParams.get('week'), NEXT_WEEK);
}));
await check(['AC-299'], 'the over-limit example set shows the marks at all four sizes', async () => {
  const limit = new Set(data.overWorkload.employees.filter((e) => e.plannedMinutes > e.weeklyPlannedLimitMinutes).map((e) => e.employeeId));
  const counts = data.shifts.map((s) => s.assignedEmployees.filter((e) => limit.has(e.id)).length);
  assert.ok(counts.includes(1) && counts.some((count) => count > 3), `example set shape ${counts}`);
  for (const [width, height] of [[1280, 800], [1024, 768], [1280, 560]]) await scene({ width, height, exampleSet: 'overLimit' }, async (page) => {
    await page.locator('app-shift-element .over').first().waitFor();
    assert.ok(await page.locator('app-shift-element .over svg').count() > 0);
    assert.equal(await page.locator('app-week-summary .fig').nth(3).locator('svg').count(), 1);
    if (height === 560) assert.ok(await page.locator('app-shift-element .count .over').count() > 0);
    else if (width === 1024) assert.ok(await page.locator('app-shift-element .names .over:not(.nm)').count() > 0);
    await page.locator(`[data-shift-id="${shiftId('3')}"]`).click();
    const entry = page.locator('app-shift-details .entry').first();
    await entry.locator('.nm svg').waitFor();
    assert.match(await text(entry), /over limit now/);
  });
  await scene({ width: 390, height: 844, exampleSet: 'overLimit' }, async (page) => {
    await page.locator('app-phone-overview .head .over').first().waitFor();
    await page.locator('app-phone-overview .head').filter({ has: page.locator('.over') }).first().click();
    await page.locator('app-phone-overview .names li.over svg').first().waitFor();
  });
});
await check(['SPEC-03-AC-50', 'SPEC-03-AC-67'], 'shell controls in page order with the mock pill, which fits the header', () => scene({ width: 640, height: 800 }, async (page) => {
  await page.locator('app-week-summary').waitFor();
  for (const width of [640, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const fit = await page.evaluate(() => { const header = document.querySelector('header'), pill = header.querySelector('.pill').getBoundingClientRect(); const others = [...header.querySelectorAll('.brand, h1, .who, .signout')].map((node) => node.getBoundingClientRect()); return { overflow: header.scrollWidth - header.clientWidth, lines: pill.height <= 28, clear: others.every((r) => r.right <= pill.left + 0.5 || r.left >= pill.right - 0.5) }; });
    assert.deepEqual(fit, { overflow: 0, lines: true, clear: true }, `pill at ${width}`);
  }
  await page.evaluate(() => { document.activeElement?.blur(); document.body.setAttribute('tabindex', '-1'); document.body.focus(); document.body.removeAttribute('tabindex'); });
  const order = [];
  for (let step = 0; step < 4; step += 1) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate(() => { const e = document.activeElement; return e.classList.contains('skip') ? 'skip' : e.classList.contains('brand') ? 'logo' : e.classList.contains('pill') ? 'pill' : e.classList.contains('signout') ? 'signout' : e.tagName; }));
  }
  assert.deepEqual(order, ['skip', 'logo', 'pill', 'signout']);
}));

/** Chooses Anna Becker for the Monday night shift and activates "Confirm assignment". */
async function confirmAnna(page) {
  await page.locator(`[data-shift-id="${shiftId('1')}"]`).click();
  await page.locator('#tab-candidates').click();
  await page.getByRole('radio', { name: /Anna Becker/ }).check();
  await page.getByRole('button', { name: 'Review assignment', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm assignment' }).click();
}
await check(['SPEC-05-AC-45', 'SPEC-05-AC-68'], 'a mock confirmation succeeds, moves the week reads to the after-state, and only the header pill says mock', () => scene({}, async (page) => {
  await page.locator('app-shift-element').first().waitFor();
  await confirmAnna(page);
  await page.getByText('Anna Becker is assigned').waitFor();
  await page.locator('app-week-summary .val', { hasText: '243' }).waitFor();
  await page.locator('#tab-assigned').filter({ hasText: '3' }).waitFor();
  assert.equal(await text(page.locator('header app-mock-pill .pill')), 'Mock data');
  assert.doesNotMatch(await text(page.locator('main')), /\bmock\b/i);
}));
await check(['SPEC-05-AC-59', 'SPEC-05-AC-61', 'SPEC-05-AC-63'], 'a confirmation that never answers is checked after 15 s and offers "Try again"', () => scene({ scenarios: { confirmAssignment: 'never-answers', getAssignment: '404:resourceNotFound' } }, async (page) => {
  await page.locator('app-shift-element').first().waitFor();
  const started = Date.now();
  await confirmAnna(page);
  await page.getByText('This is taking longer than usual.').waitFor({ timeout: 13000 });
  await page.getByText('The assignment was not found yet').waitFor({ timeout: 10000 });
  assert.ok(Date.now() - started >= 15000, 'not before the 15 s wait');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByText('Saving the assignment').waitFor();
}));

await check(['SPEC-06-AC-101', 'SPEC-06-AC-102'], 'a mock removal succeeds with the reason, moves the week to the after-state, and only the header pill says mock', () => scene({ now: '2026-11-29T09:00:00Z' }, async (page) => {
  await page.locator('app-shift-element').first().waitFor();
  await page.locator(`[data-shift-id="${shiftId('1')}"]`).click();
  await page.getByRole('radio', { name: /David Wagner/ }).check();
  await page.getByRole('button', { name: 'Review removal', exact: true }).click();
  assert.doesNotMatch(await text(page.locator('app-remove-window')), /\bmock\b/i);
  await page.getByRole('combobox', { name: 'Reason, required' }).click();
  await page.getByRole('option', { name: 'Unavailable' }).click();
  await page.getByRole('button', { name: 'Confirm removal' }).click();
  await page.getByText('David Wagner is removed').waitFor();
  await page.locator('#tab-assigned').filter({ hasText: '1' }).waitFor();
  assert.equal(await text(page.locator('header app-mock-pill .pill')), 'Mock data');
  assert.doesNotMatch(await text(page.locator('app-notification-region')), /\bmock\b/i);
}));

await browser.close();
report(['AC-113', 'AC-116', 'AC-299', 'AC-313', 'AC-314']);
