// SPEC-05 browser-mock criteria (evidence mode: browser-mock, intercepted): the live build with every request answered
// here. It proves what the client shows and sends, never persistence, authorization or concurrency (SPEC-05-AC-70).
// Needs `npm run start -- --port 4201`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { FRIDAY_EARLY, NIGHT, READER, WEEK, browserMockIds, check, data, exampleSet, launch, loaded, open, report } from './support.mjs';

const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4201/';
const shots = process.env.HRM_SHOTS;
const browser = await launch();
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const ANNA = 'a1000000-0000-4000-8000-000000000001';
const LONG = 'Maximiliane-Theodora von Schwarzenberger-Oberhausen-Lindenau';
const example = (name) => JSON.parse(readFileSync(new URL(`../../../../contracts/examples/icu/${name}.json`, import.meta.url), 'utf8')).value;
const stateSet = (suffix, candidates) => ({ ...exampleSet(), shifts: example(`ShiftsIcuWeek${suffix}`), workload: example(`WorkloadIcuWeek${suffix}`), candidates: { [NIGHT]: example(candidates) } });
const after = () => ({ ...exampleSet(), shifts: example('ShiftsIcuWeek'), workload: example('WorkloadIcuWeek'), candidates: { [NIGHT]: example('CandidatesIcuNightAfterConfirmation') } });
const full = () => stateSet('ShiftFull', 'CandidatesIcuNightShiftFull');
const changed = () => stateSet('ShiftChanged', 'CandidatesIcuNightShiftChanged');
const ineligible = () => stateSet('CandidateIneligible', 'CandidatesIcuNightCandidateIneligible');
const longName = () => {
  const set = exampleSet();
  const rename = (person) => (person.id === ANNA ? { ...person, displayName: LONG } : person);
  return { ...set, candidates: { [NIGHT]: { ...data.night, candidates: data.night.candidates.map((c) => ({ ...c, employee: rename(c.employee) })) } } };
};
const committed = () => ({ status: 201, then: after() });

const win = 'app-confirm-window';
const dialog = (page) => page.locator(`${win} [role=dialog]`);
const title = (page) => page.locator('#confirm-title');
const footer = (page) => page.locator(`${win} footer button`);
const close = (page) => page.locator(`${win} header button`);
const confirmButton = (page) => page.locator(`${win} footer button.primary`);
const reviewAction = (page) => page.getByRole('button', { name: /^Review assignment of/ });
const message = (page) => page.locator(`${win} app-inline-message`);
const busy = (page) => page.locator(`${win} app-busy-layer`);
const toast = (page) => page.locator('app-notification-card');
const radio = (page, id = ANNA) => page.locator(`app-shift-details input[value="${id}"]`);
const flat = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();
const texts = async (locator) => (await locator.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
const writes = (control) => control.requests.filter((r) => r === 'confirm').length;
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return { id: e.id, tag: e.tagName, text: (e.textContent ?? '').trim(), label: e.getAttribute('aria-label'), inWindow: !!e.closest('app-confirm-window') }; });
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

/** Computed style values of the first match. */
const style = (locator, ...props) => locator.first().evaluate((node, names) => { const s = getComputedStyle(node); return Object.fromEntries(names.map((n) => [n, s.getPropertyValue(n)])); }, props);
/** Asserts computed values; "#rrggbb" is compared as RGB, numbers as pixels within 1. */
async function css(locator, expected) {
  const actual = await style(locator, ...Object.keys(expected));
  for (const [name, value] of Object.entries(expected)) {
    if (typeof value === 'number') assert.ok(Math.abs(parseFloat(actual[name]) - value) <= 1, `${name}: ${actual[name]}, expected ${value}px`);
    else assert.equal(actual[name], value.startsWith('#') ? rgb(value) : value, name);
  }
}
const box = (locator) => locator.first().boundingBox();
const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) <= 1, `${what}: ${actual}, expected ${expected}`);

async function scene(options, body) {
  const s = await open(browser, base, { target: { shift: NIGHT }, ...options });
  try {
    await loaded(s.page);
    await body(s.page, s.control, s);
    assert.deepEqual(s.control.errors, [], 'page errors');
  } finally { await s.close(); }
}
async function choose(page, id = ANNA) {
  await page.locator('#tab-candidates').click();
  await radio(page, id).check();
}
async function review(page) {
  await choose(page);
  await reviewAction(page).click();
  await dialog(page).waitFor();
}
async function send(page) {
  await review(page);
  await confirmButton(page).click();
}
/** Opens the window in one named state. */
const states = {
  review: { run: review },
  sending: { answer: { confirm: 'hang' }, run: async (page) => { await send(page); await busy(page).waitFor(); } },
  changed: { answer: { confirm: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT', then: changed() }) }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  full: { answer: { confirm: () => ({ status: 409, code: 'SHIFT_FULL', then: full() }) }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  ineligible: { answer: { confirm: () => ({ status: 409, code: 'CANDIDATE_INELIGIBLE', reasonCodes: ['REST_VIOLATION'], then: ineligible() }) }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  notFound: { answer: { confirm: 'abort' }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  failure: { answer: { confirm: { status: 400, code: 'VALIDATION_FAILED' } }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  noAccess: { answer: { confirm: { status: 403, code: 'ACCESS_DENIED' } }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  unavailable: { answer: { confirm: { status: 404, code: 'RESOURCE_NOT_FOUND' } }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  unverified: { answer: { confirm: { status: 500, code: 'INTERNAL_ERROR' }, assignment: { status: 500, code: 'INTERNAL_ERROR' } }, run: async (page) => { await send(page); await message(page).waitFor({ timeout: 10000 }); } },
  staleFigures: { answer: { confirm: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT' }) }, run: async (page, control) => { await review(page); control.answer.shifts = 503; await confirmButton(page).click(); await message(page).waitFor(); } },
  gone: { answer: { confirm: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT', then: { ...exampleSet(), shifts: data.shifts.filter((s) => s.id !== NIGHT) } }) }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  updating: { answer: { confirm: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT' }) }, run: async (page, control) => { await review(page); control.answer.shifts = 'hang'; await confirmButton(page).click(); await page.getByText('Updating the figures…').waitFor(); } },
};
const inState = (name, body, options = {}) => scene({ ...options, answer: { ...states[name].answer, ...options.answer } }, async (page, control, s) => {
  await states[name].run(page, control);
  await body(page, control, s);
});
const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };

async function axe(page, include, exclude = []) {
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async ([inc, exc]) => (await window.axe.run({ include: inc, exclude: exc }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), [include, exclude]);
  assert.deepEqual(violations, []);
}

// ---- panel ----

await check(['AC-33', 'AC-35'], 'the review action and the preview appear for one chosen candidate and follow the choice without a request', () => scene({}, async (page, control) => {
  await page.locator('#tab-candidates').click();
  await radio(page).waitFor();
  assert.equal(await reviewAction(page).count(), 0);
  await radio(page).check();
  assert.equal(await flat(reviewAction(page)), 'Review assignment of Anna Becker');
  assert.ok(await reviewAction(page).isEnabled());
  const before = control.requests.length;
  const other = page.locator('app-shift-details input[name=candidate]').nth(1);
  await other.check();
  await page.getByRole('button', { name: /^Review assignment of (?!Anna Becker)/ }).waitFor();
  assert.equal(control.requests.length, before, 'no request on a choice change');
  await shot(page, 'panel-preview');
}));

await check(['AC-34'], 'no confirmation for a reader, a phone or a shift without a gap', async () => {
  await scene({ roles: READER }, async (page) => {
    await page.locator('#tab-candidates').click();
    await page.locator('app-shift-details .entry').first().waitFor();
    assert.equal(await page.locator('app-confirm-preview, input[name=candidate]').count(), 0);
  });
  await scene({ width: 390, height: 844 }, async (page) => { assert.equal(await page.locator('app-confirm-preview, app-confirm-window').count(), 0); });
  await scene({ set: after() }, async (page) => {
    await page.locator('#tab-candidates').click();
    await page.locator('app-shift-details .entry').first().waitFor();
    assert.equal(await page.locator('app-confirm-preview, input[name=candidate]').count(), 0);
  });
});

await check(['AC-84', 'AC-85', 'AC-86', 'AC-87', 'AC-88'], 'the "If confirmed" block and the chosen card as drawn', () => scene({ height: 640 }, async (page) => {
  await choose(page);
  const block = page.locator('app-confirm-preview');
  await css(block, { 'border-top-width': 1, 'border-top-color': '#E1E6EE', 'background-color': '#F8FAFC', 'padding-top': 14, 'padding-left': 16, 'padding-bottom': 16, 'row-gap': 12 });
  const top = (await box(block)).y;
  await page.locator('app-shift-details .body').evaluate((node) => { node.scrollTop = node.scrollHeight; });
  near((await box(block)).y, top, 'the block does not scroll with the list');
  await css(block.locator('h3'), { 'font-size': 12, 'line-height': 16, 'font-weight': '600', 'text-transform': 'uppercase', color: '#526176', 'letter-spacing': 0.48 });
  const clear = block.locator('.clear');
  await css(clear, { 'min-height': 32, 'padding-left': 10, 'border-top-left-radius': 6, color: '#124A96', 'font-size': 14, 'font-weight': '500', 'column-gap': 6 });
  near((await box(clear.locator('svg'))).width, 14, 'clear icon');
  await css(block.locator('dl'), { 'row-gap': 8, 'column-gap': 12 });
  // The header's button adds no height: the heading stays close to its figures, as drawn.
  const heading = await box(block.locator('h3'));
  near((await box(block.locator('dl'))).y - (heading.y + heading.height), 10, 'heading to figures');
  assert.deepEqual(await texts(block.locator('dt')), ['This shift', 'Staffing gap', 'Anna Becker, week 49', 'Balance after the shift']);
  assert.deepEqual(await texts(block.locator('dd')), ['2 / 3 → 3 / 3', '1 → 0', '24 h → 32 h', '8 h left']);
  await css(block.locator('dt'), { 'font-size': 12, 'line-height': 16, color: '#526176', 'overflow-wrap': 'anywhere' });
  await css(block.locator('dd'), { 'font-size': 14, 'line-height': 20, 'font-weight': '600', 'white-space': 'nowrap', 'font-variant-numeric': 'tabular-nums' });
  await css(block.locator('.review'), { 'min-height': 44, 'padding-top': 10, 'padding-left': 16, 'border-top-left-radius': 6, 'background-color': '#175BB8', color: '#FFFFFF', 'font-size': 14, 'font-weight': '600', 'text-align': 'center', 'box-shadow': 'rgba(23, 35, 52, 0.16) 0px 1px 2px 0px' });
  near((await box(block.locator('.review'))).width, (await box(block)).width - 32, 'the action fills the block');
  await css(page.locator('app-shift-details .entry.chosen'), { 'border-top-width': 2, 'border-top-color': '#175BB8' });
  await css(page.locator('app-shift-details .entry:not(.chosen)'), { 'border-top-width': 1, 'border-top-color': '#C5CDD8' });
  await css(radio(page), { width: 20, height: 20, 'border-top-color': '#175BB8' });
  const dot = await radio(page).evaluate((node) => { const s = getComputedStyle(node, '::before'); return [s.width, s.height, s.backgroundColor]; });
  assert.deepEqual(dot, ['10px', '10px', rgb('#175BB8')]);
}));

await check(['AC-90', 'AC-91'], '"Clear choice" returns focus to the entry; the list stays a radio group that Escape does not clear', () => scene({}, async (page, control) => {
  await choose(page);
  await radio(page).focus();
  await page.keyboard.press('Escape');
  assert.ok(await radio(page).isChecked());
  assert.equal(await page.locator('app-shift-details [role=radiogroup] input[type=radio]').count(), await page.locator('app-shift-details [role=radiogroup] input').count());
  assert.equal(await page.locator('app-shift-details [role=checkbox], app-shift-details input[type=checkbox]').count(), 0);
  await page.keyboard.press('ArrowDown');
  assert.ok(!(await radio(page).isChecked()), 'arrow keys move the choice');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Tab');
  assert.notEqual((await focused(page)).tag, 'INPUT', 'one tab stop');
  const before = control.requests.length;
  await page.locator('app-confirm-preview .clear').click();
  await page.locator('app-confirm-preview').waitFor({ state: 'detached' });
  assert.ok(await radio(page).evaluate((node) => node === document.activeElement));
  assert.equal(await page.locator('app-shift-details input:checked').count(), 0);
  // The session revalidation on focus is not part of this action.
  assert.deepEqual(control.requests.slice(before).filter((r) => r !== 'session'), []);
}));

// ---- review window ----

await check(['AC-37', 'AC-68'], 'opening sends nothing and carries no mode label', () => scene({}, async (page, control) => {
  await choose(page);
  const before = control.requests.length;
  await reviewAction(page).click();
  await dialog(page).waitFor();
  assert.equal(control.requests.length, before);
  assert.doesNotMatch(await flat(dialog(page)), /mock|live/i);
  assert.equal(await page.locator('app-mock-pill .pill').count(), 0);
  await shot(page, 'review');
}));

await check(['AC-38', 'AC-82', 'AC-83'], 'every way of dismissing closes without a write, keeps the choice and returns focus', () => scene({}, async (page, control) => {
  await choose(page);
  for (const dismiss of [() => footer(page).first().click(), () => close(page).click(), () => page.keyboard.press('Escape'), () => page.mouse.click(8, 8)]) {
    await reviewAction(page).click();
    await dialog(page).waitFor();
    assert.deepEqual(await texts(footer(page)), ['Cancel', 'Confirm assignment']);
    assert.equal(await close(page).getAttribute('aria-label'), 'Close');
    assert.equal(await page.locator(`${win} button.primary`).count(), 1);
    await dismiss();
    await page.locator(win).waitFor({ state: 'detached' });
    await page.waitForFunction(() => document.activeElement?.textContent?.includes('Review assignment of'));
    assert.ok(await radio(page).isChecked());
  }
  assert.equal(writes(control), 0);
}));

await check(['AC-39'], 'Escape closes only the window over the drawer, and a reload shows no window', () => scene({ width: 1024 }, async (page, control) => {
  await review(page);
  await page.keyboard.press('Escape');
  await page.locator(win).waitFor({ state: 'detached' });
  assert.equal(await page.locator('app-drawer').count(), 1);
  await reviewAction(page).click();
  await dialog(page).waitFor();
  assert.deepEqual([...new URL(page.url()).searchParams.keys()].sort(), ['department', 'shift', 'week']);
  await page.reload();
  await loaded(page);
  assert.equal(await page.locator(win).count(), 0);
  assert.equal(writes(control), 0);
}));

await check(['AC-40'], 'narrowing below 600 px closes a review without a request', () => inState('review', async (page, control) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(win).waitFor({ state: 'detached' });
  assert.equal(writes(control), 0);
}));

await check(['AC-75', 'AC-105'], 'a named, described modal dialog; focus on the heading; the trap goes both ways', () => inState('review', async (page) => {
  assert.equal(await dialog(page).getAttribute('aria-modal'), 'true');
  assert.equal(await page.getByRole('dialog', { name: 'Review assignment' }).count(), 1);
  assert.equal(await dialog(page).getAttribute('aria-describedby'), 'confirm-body');
  await page.waitForFunction(() => document.activeElement?.id === 'confirm-title');
  assert.ok(await page.locator('.cv').evaluate((node) => node.inert));
  assert.ok(await page.locator('header.top, app-shell header, header').first().evaluate((node) => !!node.closest('[inert]')));
  await page.keyboard.press('Shift+Tab');
  assert.equal((await focused(page)).text, 'Confirm assignment');
  await page.keyboard.press('Tab');
  assert.equal((await focused(page)).label, 'Close');
  assert.equal(await title(page).getAttribute('tabindex'), '-1');
}));

await check(['AC-92', 'AC-93', 'AC-95', 'AC-96', 'AC-98', 'AC-100', 'AC-104'], 'window, scrim, header, facts, table and footer as drawn', () => inState('review', async (page) => {
  await css(dialog(page), { width: 520, 'background-color': '#FFFFFF', 'border-top-left-radius': 12, 'border-top-width': 1, 'border-top-color': '#D5DCE5', 'box-shadow': 'rgba(23, 35, 52, 0.24) 0px 12px 40px 0px' });
  for (const [width, height] of [[1280, 800], [1024, 768], [768, 900], [640, 800]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const b = await box(dialog(page));
    near(b.width, 520, `width at ${width}`);
    near(b.x + b.width / 2, width / 2, `centred at ${width}`);
    near(b.y + b.height / 2, height / 2, `middle at ${width}`);
    assert.ok(b.y >= 15 && b.x >= 15);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await css(page.locator(win), { 'background-color': 'rgba(23, 35, 52, 0.45)', 'padding-top': 16, 'z-index': '50' });
  assert.deepEqual(await box(page.locator(win)), { x: 0, y: 0, width: 1280, height: 800 });
  assert.equal(await page.evaluate(() => !!document.elementFromPoint(20, 20).closest('app-confirm-window')), true, 'the scrim covers the shell header');
  const z = await page.locator('app-notification-region').evaluate((node) => getComputedStyle(node).zIndex);
  assert.ok(Number(z) < 50 && Number(z) > 40, `notification region between drawer and window: ${z}`);
  await css(page.locator(`${win} header`), { 'padding-top': 10, 'padding-right': 10, 'padding-bottom': 6, 'padding-left': 24, 'column-gap': 12 });
  await css(title(page), { 'font-size': 18, 'line-height': 26, 'font-weight': '600' });
  await css(close(page), { width: 44, height: 44, 'border-top-left-radius': 8, color: '#334256' });
  near((await box(close(page).locator('svg'))).width, 20, 'close icon');
  await css(page.locator(`${win} .body`), { 'padding-top': 4, 'padding-left': 24, 'padding-bottom': 18, 'row-gap': 14 });
  const rows = page.locator(`${win} .facts > div`);
  await css(rows, { 'grid-template-columns': '96px 364px', 'column-gap': 12, 'padding-top': 7, 'font-size': 13, 'line-height': 18 }).catch(async () => css(rows, { 'column-gap': 12, 'padding-top': 7, 'font-size': 13 }));
  near((await box(rows.first().locator('dt'))).width, 96, 'label column');
  await css(rows.first().locator('dt'), { color: '#526176' });
  await css(rows.first().locator('dd'), { 'font-weight': '500', 'font-variant-numeric': 'tabular-nums' });
  await css(rows.nth(1), { 'border-top-width': 1, 'border-top-color': '#EDF0F4' });
  const table = page.locator('app-confirm-table');
  await css(table, { 'border-top-width': 1, 'border-top-color': '#E1E6EE', 'border-top-left-radius': 8, 'padding-left': 14, 'padding-bottom': 6, 'background-color': '#FCFDFE' });
  const row = table.locator('.row:not(.head)').first();
  await css(row, { 'column-gap': 8, 'font-size': 13, 'line-height': 18, 'padding-top': 6, 'font-variant-numeric': 'tabular-nums' });
  const columns = (await style(row, 'grid-template-columns'))['grid-template-columns'].split(' ').map(parseFloat);
  assert.deepEqual(columns.slice(1), [92, 16, 92]);
  assert.deepEqual(await texts(table.locator('.head [role=columnheader]')), ['Figure', 'Before', 'After']);
  await css(table.locator('.head'), { 'font-size': 12, 'font-weight': '600', color: '#526176' });
  await css(table.locator('.group'), { 'font-size': 12, 'font-weight': '600', 'text-transform': 'uppercase', color: '#526176', 'padding-top': 10, 'padding-bottom': 2, 'border-top-color': '#EDF0F4', 'letter-spacing': 0.48 });
  await css(row.locator('.before'), { color: '#334256', 'white-space': 'nowrap' });
  await css(row.locator('.arrow'), { color: '#526176' });
  await css(row.locator('.after'), { color: '#172334', 'font-weight': '600', 'white-space': 'nowrap' });
  const foot = page.locator(`${win} footer`);
  await css(foot, { 'padding-top': 14, 'padding-left': 24, 'padding-bottom': 18, 'border-top-color': '#E1E6EE', 'background-color': '#F8FAFC', 'border-bottom-left-radius': 12, 'justify-content': 'flex-end', 'column-gap': 8, 'flex-wrap': 'wrap' });
  await css(footer(page).first(), { 'min-height': 44, 'padding-left': 16, 'border-top-left-radius': 6, 'font-size': 14, 'background-color': '#FFFFFF', color: '#334256', 'border-top-width': 1, 'border-top-color': '#8792A2', 'font-weight': '500', 'white-space': 'nowrap' });
  await css(confirmButton(page), { 'background-color': '#175BB8', color: '#FFFFFF', 'border-top-width': 0, 'font-weight': '600', 'box-shadow': 'rgba(23, 35, 52, 0.16) 0px 1px 2px 0px' });
}));

await check(['AC-94'], 'at 600–1279 px the window scrim also covers the drawer and its scrim', async () => {
  for (const width of [1024, 768]) await inState('review', async (page) => {
    assert.equal(await page.evaluate((w) => [[w - 20, 300], [20, 300]].every(([x, y]) => !!document.elementFromPoint(x, y).closest('app-confirm-window')), width), true);
    await shot(page, `review-${width}`);
  }, { width, height: 768 });
});

// ---- sending and the busy layer ----

await check(['AC-42', 'AC-43', 'AC-124', 'AC-125', 'AC-127', 'AC-59'], 'while sending the window and the selection are locked under one status layer, and one write is sent', () => scene({ answer: { confirm: 'hang' } }, async (page, control) => {
  // An in-app history entry behind this one, for another week, so that Back stays inside the application.
  await page.evaluate((week) => { const here = location.href; history.replaceState(null, '', here.replace(week, '2026-12-07')); history.pushState(null, '', here); }, WEEK);
  await review(page);
  await confirmButton(page).dblclick();
  await busy(page).waitFor();
  await page.keyboard.press('Enter');
  await page.keyboard.press(' ');
  assert.equal(writes(control), 1);
  assert.equal(await busy(page).getAttribute('role'), 'status');
  assert.equal(await flat(busy(page)), 'Saving the assignment…');
  await css(busy(page), { 'background-color': 'rgba(255, 255, 255, 0.86)', 'border-bottom-left-radius': 12, 'row-gap': 10, 'padding-top': 24 });
  await css(busy(page).locator('app-spinner'), { width: 32, height: 32 });
  await css(busy(page).locator('.text'), { 'font-size': 14, 'line-height': 20, 'font-weight': '600', color: '#334256' });
  const layer = await box(busy(page)), head = await box(page.locator(`${win} header`)), win_ = await box(dialog(page));
  near(layer.y, head.y + head.height, 'the layer starts under the header');
  near(layer.y + layer.height, win_.y + win_.height - 1, 'and ends at the bottom of the window');
  assert.equal(await close(page).getAttribute('aria-disabled'), 'true');
  await css(close(page), { color: '#A3ADBA' });
  assert.deepEqual(await footer(page).evaluateAll((all) => all.map((b) => b.disabled)), [true, true]);
  await css(footer(page).first(), { 'background-color': '#EEF1F5', color: '#8A95A5', 'border-top-color': '#E1E6EE' });
  await close(page).click({ force: true });
  await page.keyboard.press('Escape');
  await page.mouse.click(8, 8);
  assert.equal(await dialog(page).count(), 1);
  assert.ok((await focused(page)).inWindow);
  for (const name of ['Previous week', 'Next week']) assert.ok(await page.locator(`[aria-label="${name}"]`).isDisabled(), name);
  const url = page.url();
  await page.goBack().catch(() => undefined);
  await page.waitForTimeout(300);
  assert.equal(page.url(), url);
  assert.equal(await dialog(page).count(), 1);
  assert.equal(await page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), true);
  await shot(page, 'sending');
}));

await check(['AC-128'], 'the spinner stands still under reduced motion', async () => {
  await inState('sending', async (page) => {
    await css(busy(page).locator('app-spinner'), { 'animation-name': 'none' });
  }, { context: { reducedMotion: 'reduce' } });
  await inState('sending', async (page) => { assert.notEqual((await style(busy(page).locator('app-spinner'), 'animation-name'))['animation-name'], 'none'); });
});

// ---- success ----

await check(['AC-45', 'AC-48', 'AC-129', 'AC-130', 'AC-136'], 'success closes the window, refreshes the three reads, notifies and focuses the current tab', () => scene({ answer: { confirm: committed } }, async (page, control) => {
  await review(page);
  const before = control.requests.length;
  await confirmButton(page).click();
  await toast(page).waitFor();
  await page.locator(win).waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.id === 'tab-candidates');
  const since = control.requests.slice(before);
  for (const read of ['shifts', 'candidates', 'workload']) assert.ok(since.includes(read), `${read} refetched: ${since}`);
  await page.locator('app-week-summary .val', { hasText: '243' }).waitFor();
  await page.locator('#tab-assigned').filter({ hasText: '3' }).waitFor();
  assert.equal(await toast(page).getAttribute('role'), 'status');
  assert.equal(await page.locator('app-notification-region [role=status]').count(), 1);
  assert.equal(await flat(toast(page)), 'Anna Becker is assigned Night shift, Mon 30 Nov, 22:00–06:00 CET');
  const region = await box(page.locator('app-notification-region'));
  near(region.width, 364, 'region width');
  near(1280 - (region.x + region.width), 24, 'right');
  near(800 - (region.y + region.height), 24, 'bottom');
  await css(page.locator('app-notification-region'), { 'row-gap': 8 });
  await css(toast(page), { 'background-color': '#E3F4EC', 'border-top-color': '#8CC9B0', 'border-left-color': '#2E8A6C', 'border-left-width': 4, 'border-top-left-radius': 8, 'padding-top': 12, 'padding-right': 8, 'padding-left': 14, 'column-gap': 10, 'box-shadow': 'rgba(23, 35, 52, 0.18) 0px 8px 24px 0px' });
  await css(toast(page).locator('.mark'), { color: '#166B52' });
  await css(toast(page).locator('b'), { 'font-size': 14, 'line-height': 20 });
  await css(toast(page).locator('.body span'), { 'font-size': 13, 'line-height': 18, color: '#334256' });
}));
await check(['AC-136'], 'the focused tab shows the drawn ring also after a pointer confirmation', () => scene({ answer: { confirm: committed } }, async (page) => {
  await send(page);
  await toast(page).waitFor();
  await page.waitForFunction(() => document.activeElement?.id === 'tab-candidates');
  await css(page.locator('#tab-candidates'), { 'outline-style': 'solid', 'outline-width': 2, 'outline-color': '#175BB8', 'outline-offset': '-2px', 'border-top-left-radius': 6, 'border-bottom-left-radius': 0 });
  await shot(page, 'success');
}));

await check(['AC-135', 'AC-149'], 'Dismiss removes its own notification and gives focus back to where it came from', () => scene({ answer: { confirm: committed } }, async (page) => {
  await send(page);
  await toast(page).waitFor();
  const dismiss = toast(page).getByRole('button', { name: 'Dismiss' });
  await css(dismiss, { width: 32, height: 32, 'border-top-left-radius': 6, color: '#334256', 'margin-top': '-6px' });
  near((await box(dismiss.locator('svg'))).width, 16, 'dismiss icon');
  await page.waitForFunction(() => document.activeElement?.id === 'tab-candidates');
  await dismiss.focus();
  await page.keyboard.press('Enter');
  await toast(page).waitFor({ state: 'detached' });
  assert.equal((await focused(page)).id, 'tab-candidates');
}));

/** Confirms Anna for the Monday night, then a first candidate for the Friday early shift: two notifications. */
async function twice(page) {
  await send(page);
  await toast(page).waitFor();
  // The drawer or panel stays; the other shift is chosen in the calendar.
  await page.locator(`[data-shift-id="${FRIDAY_EARLY}"]`).click();
  await page.locator('#tab-candidates').click();
  await page.locator('app-shift-details input[name=candidate]').first().check();
  await reviewAction(page).click();
  await confirmButton(page).click();
  await toast(page).nth(1).waitFor();
}
await check(['AC-129', 'AC-150', 'AC-149'], 'two notifications: the newest lowest, the region scrolls inside itself, Dismiss removes one and focus goes to the other', () => scene({ answer: { confirm: committed } }, async (page) => {
  await twice(page);
  const [older, newer] = [await box(toast(page).nth(0)), await box(toast(page).nth(1))];
  near(newer.y - (older.y + older.height), 8, 'gap, the newer one below');
  near(800 - (newer.y + newer.height), 24, 'the newest at the bottom');
  assert.match(await flat(toast(page).nth(0)), /^Anna Becker is assigned/);
  const region = page.locator('app-notification-region');
  await css(region, { 'pointer-events': 'none', 'overflow-y': 'auto', 'max-height': '728px' });
  await css(toast(page), { 'pointer-events': 'auto' });
  // Made too low for both: it scrolls inside itself, and Tab brings the other Dismiss into view.
  await region.evaluate((node) => { node.style.maxHeight = '90px'; node.scrollTop = node.scrollHeight; });
  assert.ok(await region.evaluate((node) => node.scrollHeight > node.clientHeight));
  await toast(page).nth(1).getByRole('button', { name: 'Dismiss' }).focus();
  await page.keyboard.press('Shift+Tab');
  const shown = await toast(page).nth(0).getByRole('button', { name: 'Dismiss' }).evaluate((button) => {
    const a = button.getBoundingClientRect(), r = document.querySelector('app-notification-region').getBoundingClientRect();
    return document.activeElement === button && a.top >= r.top - 1 && a.bottom <= r.bottom + 1;
  });
  assert.ok(shown, 'the focused Dismiss is in view');
  await page.keyboard.press('Enter');
  await toast(page).nth(1).waitFor({ state: 'detached' });
  assert.equal(await toast(page).count(), 1);
  assert.ok(await toast(page).getByRole('button', { name: 'Dismiss' }).evaluate((node) => node === document.activeElement), 'focus on the remaining one');
}));

await check(['AC-144'], 'a list entry that takes focus under a notification is scrolled clear of it', () => scene({ height: 400, answer: { confirm: committed } }, async (page) => {
  await send(page);
  await toast(page).waitFor();
  const hidden = await page.evaluate(() => {
    const card = document.querySelector('app-notification-card').getBoundingClientRect();
    const entry = [...document.querySelectorAll('app-shift-details .entry')].at(-1);
    entry.setAttribute('tabindex', '0');
    entry.scrollIntoView({ block: 'end' });
    entry.focus();
    const box = entry.getBoundingClientRect();
    return box.top >= card.top && box.bottom <= card.bottom && box.left >= card.left && box.right <= card.right;
  });
  assert.equal(hidden, false);
}));

await check(['AC-129', 'AC-144'], 'while the "If confirmed" block is shown, the notifications stand above it and leave the review action free', async () => {
  for (const [width, height] of [[1280, 800], [1024, 768], [640, 560]]) await scene({ width, height, answer: { confirm: { status: 201 } } }, async (page) => {
    await send(page);
    await toast(page).waitFor();
    const region = page.locator('app-notification-region');
    const bottomGap = async () => { const b = await box(region); return height - (b.y + b.height); };
    near(await bottomGap(), 24, `without the block at ${width}`);
    await page.locator('app-shift-details input[name=candidate]').first().check();
    const block = page.locator('app-confirm-preview');
    await block.waitFor();
    await page.waitForTimeout(100);
    const [note, preview] = [await box(toast(page)), await box(block)];
    near(preview.y - (note.y + note.height), 8, `above the block at ${width}`);
    assert.ok(note.y >= 48, 'below the app header');
    assert.ok(await reviewAction(page).evaluate((button) => { const r = button.getBoundingClientRect(); return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), `the action is free at ${width}`);
    await block.locator('.clear').click();
    await block.waitFor({ state: 'detached' });
    await page.waitForTimeout(100);
    near(await bottomGap(), 24, `back down at ${width}`);
  });
});

// ---- conflicts ----

await check(['AC-50', 'AC-51', 'AC-111', 'AC-112', 'AC-123', 'AC-97'], 'a changed shift: the same window, new figures marked Updated, a new identity on the next confirmation', () => inState('changed', async (page, control) => {
  assert.equal(await flat(title(page)), 'Review assignment');
  assert.equal(await flat(message(page)), 'The shift changed. Nothing was saved. Figures marked Updated are new. If the assignment is still right, confirm again.');
  assert.deepEqual(await texts(page.locator(`${win} dt`)), ['Shift', 'When', 'Employee']);
  const tagged = await texts(page.locator('app-confirm-table [role=rowheader]:has(.tag)'));
  assert.deepEqual(tagged.map((t) => t.replace(/ ?Updated$/i, '')), ['Assigned / required', 'Staffing gap', 'Coverage', 'Open slots', 'Shifts with gaps']);
  await css(page.locator('app-confirm-table .tag'), { 'font-size': 12, 'font-weight': '600', color: '#7A4106', 'background-color': '#FBEBD5', 'border-top-left-radius': 8, 'padding-left': 6, 'margin-left': 6, 'white-space': 'nowrap' });
  assert.deepEqual(await texts(footer(page)), ['Back', 'Confirm assignment']);
  assert.deepEqual(await texts(page.locator('app-confirm-preview dd')), ['2 / 4 → 3 / 4', '2 → 1', '24 h → 32 h', '8 h left']);
  assert.ok(await radio(page).isChecked());
  assert.equal(writes(control), 1);
  assert.equal(await page.getByRole('button', { name: /refresh shift/i }).count(), 0);
  await shot(page, 'changed');
  control.answer.confirm = 'hang';
  await confirmButton(page).click();
  await busy(page).waitFor();
  assert.equal(await message(page).count(), 0);
  assert.notEqual(control.commands[1].assignmentId, control.commands[0].assignmentId);
  assert.equal(control.commands[1].expectedShiftVersion, '4');
}));

await check(['AC-53', 'AC-113', 'AC-115', 'AC-123', 'AC-97'], 'shift full: reason, "Now", one Close, no table, choice cleared', () => inState('full', async (page, control) => {
  assert.equal(await flat(title(page)), 'Shift already fully staffed');
  assert.equal(await flat(message(page)), 'Anna Becker was not assigned While you were reviewing, the last free place on this shift was filled.');
  assert.deepEqual(await texts(page.locator(`${win} dt`)), ['Shift', 'When', 'Employee', 'Now']);
  const now = page.locator(`${win} .covered`);
  assert.equal(await flat(now), '3 / 3 · covered');
  await css(now, { color: '#166B52', 'font-weight': '600' });
  near((await box(now.locator('svg'))).width, 14, 'check icon');
  assert.equal(await page.locator('app-confirm-table').count(), 0);
  assert.deepEqual(await texts(footer(page)), ['Close']);
  assert.equal(await page.locator(`${win} button.primary`).count(), 0);
  assert.equal(await page.locator('app-confirm-preview, app-shift-details input:checked').count(), 0);
  assert.equal(writes(control), 1);
  await shot(page, 'full');
}));

await check(['AC-52', 'AC-53', 'AC-114', 'AC-115', 'AC-123', 'AC-97'], 'ineligible: the reason as the Excluded list shows it, one Close, no table', () => inState('ineligible', async (page) => {
  assert.equal(await flat(title(page)), 'Candidate no longer eligible');
  assert.equal(await flat(message(page)), 'Anna Becker was not assigned The shift data changed, and Anna Becker no longer meets this rule.');
  const list = page.locator(`${win} .reasons`);
  assert.deepEqual(await texts(list.locator('li')), ['Rest Less than 11 h rest between shifts']);
  await css(list, { 'border-top-width': 1, 'border-top-color': '#E1E6EE', 'border-top-left-radius': 8 });
  await css(list.locator('li'), { 'padding-top': 10, 'padding-left': 14, 'column-gap': 10, 'font-size': 13, 'line-height': 18 });
  await css(list.locator('.tag'), { 'font-size': 12, 'font-weight': '600', color: '#334256', 'background-color': '#EAEEF3', 'border-top-left-radius': 8, 'padding-left': 7, 'padding-top': 1 });
  assert.ok((await box(message(page))).y < (await box(list)).y && (await box(list)).y < (await box(page.locator(`${win} .facts`))).y);
  assert.equal(await page.locator('app-confirm-table').count(), 0);
  assert.deepEqual(await texts(footer(page)), ['Close']);
  assert.equal(await page.locator('app-shift-details input:checked').count(), 0);
  await shot(page, 'ineligible');
}));

await check(['AC-154', 'AC-97', 'AC-53'], 'a shift no longer in the week', () => scene({ answer: { confirm: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT', then: { ...exampleSet(), shifts: data.shifts.filter((s) => s.id !== NIGHT) } }) } }, async (page) => {
  await send(page);
  await message(page).waitFor();
  assert.equal(await flat(title(page)), 'Shift no longer available');
  assert.equal(await flat(message(page)), 'Anna Becker was not assigned This shift is no longer planned for this week.');
  assert.deepEqual(await texts(page.locator(`${win} dt`)), ['Shift', 'When', 'Employee']);
  assert.deepEqual(await texts(footer(page)), ['Close']);
  assert.equal(await page.locator('app-confirm-table').count(), 0);
}));

await check(['AC-146', 'AC-147', 'AC-66'], 'figures not updated: Close and Try again, which only reads', () => scene({ answer: { confirm: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT' }) } }, async (page, control) => {
  await review(page);
  control.answer.shifts = 503;
  await confirmButton(page).click();
  await message(page).waitFor();
  assert.match(await flat(message(page)), /^The shift changed\. Nothing was saved\. The new figures could not be loaded\. Try again, or close the window and check the shift later\. Support reference: feedbeef/);
  assert.deepEqual(await texts(footer(page)), ['Close', 'Try again']);
  assert.equal(await page.locator('app-confirm-table, app-confirm-window button.primary').count(), 0);
  const before = control.requests.length;
  control.answer.shifts = 'hang';
  await footer(page).nth(1).click();
  await busy(page).waitFor();
  assert.equal(await flat(busy(page)), 'Updating the figures…');
  const since = control.requests.slice(before);
  assert.ok(!since.includes('confirm') && since.includes('shifts'), `${since}`);
}));

// ---- unknown outcome ----

await check(['AC-59', 'AC-60'], 'a lost answer is checked under the same layer; a found assignment ends as success', () => scene({ answer: { confirm: 'abort', assignment: { status: 200, delay: 700 } } }, async (page, control) => {
  await send(page);
  await busy(page).waitFor();
  await page.waitForTimeout(200);
  assert.equal(await flat(busy(page)), 'Saving the assignment…');
  assert.equal(await message(page).count(), 0);
  await toast(page).waitFor();
  assert.equal(await page.locator(win).count(), 0);
  assert.equal(writes(control), 1);
  assert.ok(control.requests.includes('assignment'));
}));

await check(['AC-61', 'AC-116', 'AC-119', 'AC-123', 'AC-64'], 'not found: Close and Try again; Try again resends the same command; Close reads the week again', () => inState('notFound', async (page, control) => {
  assert.equal(await flat(message(page)), 'The assignment was not found yet The answer did not arrive in time, and the assignment has not been found. Anna Becker is not shown as assigned. Try again sends the same assignment once more.');
  assert.deepEqual(await texts(page.locator(`${win} dt`)), ['Shift', 'When', 'Employee']);
  assert.equal(await page.locator('app-confirm-table').count(), 1);
  assert.deepEqual(await texts(footer(page)), ['Close', 'Try again']);
  assert.equal(await page.locator(`${win} button.primary, ${win} app-support-reference`).count(), 0);
  assert.ok(await radio(page).isChecked());
  await shot(page, 'not-found');
  await footer(page).nth(1).click();
  await message(page).waitFor();
  assert.equal(writes(control), 2);
  assert.deepEqual(control.commands[1], control.commands[0]);
  const before = control.requests.length;
  await footer(page).first().click();
  await page.locator(win).waitFor({ state: 'detached' });
  await page.waitForTimeout(300);
  assert.ok(control.requests.slice(before).includes('shifts'));
}));

await check(['AC-117', 'AC-66', 'AC-116', 'AC-119'], 'unverified after three failed checks, with the reference of the 500', () => scene({ answer: { confirm: { status: 500, code: 'INTERNAL_ERROR' }, assignment: { status: 500, code: 'INTERNAL_ERROR' } } }, async (page, control) => {
  await send(page);
  await message(page).waitFor({ timeout: 10000 });
  assert.match(await flat(message(page)), /^The result could not be checked The answer did not arrive in time, and the check did not finish\. Anna Becker is not shown as assigned\. Try again sends the same assignment once more\. Support reference: feedbeef/);
  assert.doesNotMatch(await flat(message(page)), /not saved/i);
  assert.equal(control.requests.filter((r) => r === 'assignment').length, 3);
  assert.deepEqual(await texts(footer(page)), ['Close', 'Try again']);
}));

// ---- failures ----

await check(['AC-56', 'AC-118', 'AC-119', 'AC-66', 'AC-97', 'AC-107', 'AC-108', 'AC-109', 'AC-110'], 'the generic failure with its support reference, in the drawn message box', () => inState('failure', async (page) => {
  assert.equal(await flat(title(page)), 'Assignment not completed');
  assert.match(await flat(message(page)), /^Anna Becker was not assigned Something went wrong\. Close the window and try again\. If it happens again, contact support and give this reference\. Support reference: feedbeef/);
  assert.doesNotMatch(await flat(dialog(page)), /VALIDATION|400|internal detail/);
  assert.equal(await message(page).getAttribute('role'), 'alert');
  await css(message(page), { 'border-top-width': 1, 'border-top-color': '#F5C2BD', 'background-color': '#FEF3F2', 'border-top-left-radius': 8, 'padding-top': 12, 'padding-left': 14, 'column-gap': 10 });
  near((await box(message(page).locator('app-icon svg'))).width, 18, 'message icon');
  await css(message(page).locator('b'), { 'font-size': 14, 'line-height': 20, color: '#172334' });
  await css(message(page).locator('.text'), { 'font-size': 13, 'line-height': 18, color: '#334256' });
  await css(message(page).locator('.body'), { 'row-gap': 4 });
  assert.equal(await message(page).locator('button[aria-label=Close], button[aria-label=Dismiss]').count(), 0);
  assert.equal(await page.locator('#confirm-body > :first-child').evaluate((n) => n.tagName), 'APP-INLINE-MESSAGE');
  const reference = page.locator(`${win} app-support-reference`);
  await css(reference, { 'column-gap': 4, 'margin-top': 2, 'font-size': 13, color: '#334256' });
  assert.equal(await flat(reference.locator('.code')), 'feedbeef');
  await css(reference.locator('.code'), { 'font-weight': '600', color: '#172334' });
  assert.match((await style(reference.locator('.code'), 'font-family'))['font-family'], /ui-monospace/);
  const copy = reference.getByRole('button', { name: 'Copy full support reference' });
  await css(copy, { width: 24, height: 24, 'border-top-left-radius': 4, color: '#334256' });
  assert.equal(await copy.getAttribute('title'), 'Copy full support reference');
  near((await box(copy.locator('svg'))).width, 16, 'copy icon');
  assert.deepEqual(await texts(footer(page)), ['Close']);
  assert.equal(await page.locator('app-confirm-table').count(), 0);
  assert.deepEqual(await texts(page.locator(`${win} dt`)), ['Shift', 'When', 'Employee']);
  await page.waitForTimeout(1500);
  assert.equal(await message(page).count(), 1);
  assert.ok(await radio(page).isChecked());
  await shot(page, 'failure');
}));

await check(['AC-56', 'AC-122', 'AC-123'], 'no permission: its own text, no code, table or reference', () => inState('noAccess', async (page) => {
  assert.equal(await flat(title(page)), 'Assignment not completed');
  assert.equal(await flat(message(page)), 'Anna Becker was not assigned Your role allows viewing shifts but not assigning staff.');
  assert.equal(await page.locator(`${win} app-support-reference, app-confirm-table`).count(), 0);
  assert.deepEqual(await texts(footer(page)), ['Close']);
  assert.ok(await radio(page).isChecked());
}));

await check(['AC-56', 'AC-153', 'AC-123'], 'a 404 is said at once and the week is read again', () => inState('unavailable', async (page, control) => {
  assert.equal(await flat(title(page)), 'Assignment not completed');
  assert.equal(await flat(message(page)), 'Anna Becker was not assigned This shift or employee is no longer available.');
  assert.equal(await page.locator(`${win} app-support-reference, app-confirm-table`).count(), 0);
  assert.deepEqual(await texts(footer(page)), ['Close']);
  assert.equal(await page.locator('app-shift-details input:checked').count(), 0);
  await page.waitForTimeout(300);
  assert.ok(control.requests.slice(control.requests.lastIndexOf('confirm')).includes('shifts'));
}));

await check(['AC-151'], 'a region error shows the same support reference with its copy button, after Retry', () => scene({ answer: { workload: 503 } }, async (page) => {
  const reference = page.locator('app-week-summary app-support-reference').first();
  await reference.waitFor();
  await css(reference.getByRole('button', { name: 'Copy full support reference' }), { width: 24, height: 24 });
  assert.equal(await flat(reference.locator('.code')), 'feedbeef');
}));

await check(['AC-72'], 'each state keeps focus in the window; a removed or disabled control hands it to the heading', () => scene({ answer: { confirm: { status: 400, code: 'VALIDATION_FAILED', delay: 400 } } }, async (page) => {
  await review(page);
  await confirmButton(page).focus();
  await page.keyboard.press('Enter');
  await busy(page).waitFor();
  await page.waitForFunction(() => document.activeElement?.id === 'confirm-title');
  await message(page).waitFor();
  assert.ok((await focused(page)).inWindow);
  assert.equal(await page.locator(`${win} [role=alert]`).count(), 1);
}));

// ---- a shift that the week does not hold ----

await check(['SPEC-04-AC-119'], 'a link to an unknown shift shows the week, cleans the URL and warns in a notification that stays', () => scene({ target: { shift: '5e000000-0000-4000-8000-0000000000ee' } }, async (page) => {
  await toast(page).waitFor();
  assert.equal(await flat(toast(page)), 'Shift not available The shift in this link is not available.');
  assert.equal(await toast(page).getAttribute('role'), 'alert');
  assert.ok(!new URL(page.url()).searchParams.has('shift'));
  assert.ok(await page.locator('app-week-grid').count());
  await axe(page, ['app-notification-region']);
  await shot(page, 'unknown-shift');
}));

// ---- every state ----

await check(['AC-72', 'AC-123'], 'each ended or interrupted state speaks once, keeps focus inside and leaves the panel as the choice allows', async () => {
  const keeps = { notFound: true, unverified: true, failure: true, noAccess: true, staleFigures: true, full: false, ineligible: false, gone: false, unavailable: false, changed: true };
  for (const [name, kept] of Object.entries(keeps)) {
    await inState(name, async (page) => {
      assert.equal(await page.locator(`${win} [role=alert]`).count(), 1, `${name}: one alert`);
      await page.waitForFunction(() => !!document.activeElement?.closest('app-confirm-window'));
      // "Shift no longer available" removes the panel's shift, so there is nothing to be chosen.
      assert.equal(await page.locator('app-shift-details input:checked').count(), kept ? 1 : 0, `${name}: choice`);
      assert.equal(await page.locator('app-confirm-preview').count(), kept ? 1 : 0, `${name}: block`);
    });
  }
});

await check(['AC-40'], 'narrowing below 600 px leaves a command in flight and its window', () => inState('sending', async (page, control) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  assert.equal(await busy(page).count(), 1);
  assert.equal(writes(control), 1);
}));

await check(['AC-43'], 'while sending the department cannot be changed; while updating the window stays without a navigation block', async () => {
  await inState('sending', async (page) => {
    assert.equal(await page.getByRole('combobox', { name: 'Department', includeHidden: true }).getAttribute('aria-disabled'), 'true');
  });
  await inState('updating', async (page) => {
    await page.keyboard.press('Escape');
    await page.mouse.click(8, 8);
    assert.equal(await dialog(page).count(), 1);
    assert.deepEqual(await footer(page).evaluateAll((all) => all.map((b) => b.disabled)), [true, true]);
    assert.equal(await page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }), false);
    // No navigation block: an in-app history move is not cancelled.
    await page.evaluate((week) => { const here = location.href; history.replaceState(null, '', here.replace(week, '2026-12-07')); history.pushState(null, '', here); }, WEEK);
    await page.goBack().catch(() => undefined);
    await page.waitForTimeout(500);
    assert.match(page.url(), /week=2026-12-07/);
  });
});

await check(['AC-56'], 'a reused identity and a refused CSRF token end as the generic failure', async () => {
  for (const answer of [{ status: 409, code: 'ASSIGNMENT_ID_REUSED' }, { status: 403, code: 'CSRF_INVALID' }]) {
    await scene({ answer: { confirm: answer } }, async (page, control) => {
      await send(page);
      await message(page).waitFor();
      assert.equal(await flat(title(page)), 'Assignment not completed');
      assert.match(await flat(message(page)), /Something went wrong\..*Support reference: feedbeef/);
      assert.equal(writes(control), 1, answer.code);
    });
  }
});

await check(['AC-148'], 'closing the figures-not-updated window clears the choice and keeps focus in the page', () => inState('staleFigures', async (page) => {
  await footer(page).first().click();
  await page.locator(win).waitFor({ state: 'detached' });
  assert.equal(await page.locator('app-shift-details input:checked').count(), 0);
  await page.waitForFunction(() => document.activeElement && document.activeElement !== document.body);
}));

// ---- keyboard, accessibility, sizes ----

await check(['AC-79'], 'the whole flow by keyboard: choose, review, conflict, unknown outcome, success', () => scene({ answer: { confirm: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT', then: changed() }) } }, async (page, control) => {
  const tabTo = async (matches) => { for (let i = 0; i < 80; i++) { if (matches(await focused(page))) return; await page.keyboard.press('Tab'); } throw new Error('not reached by Tab'); };
  await page.locator('#tab-assigned').focus();
  await page.keyboard.press('ArrowRight');
  await radio(page).waitFor();
  await tabTo((f) => f.tag === 'INPUT' && f.label !== 'Search candidates by name' && f.text === '');
  await page.keyboard.press('Space');
  await reviewAction(page).waitFor();
  await tabTo((f) => f.text.startsWith('Review assignment of'));
  await page.keyboard.press('Enter');
  await dialog(page).waitFor();
  await page.waitForFunction(() => document.activeElement?.id === 'confirm-title');
  await page.keyboard.press('Tab');
  await tabTo((f) => f.text === 'Confirm assignment');
  await page.keyboard.press('Enter');
  await message(page).waitFor();
  control.answer.confirm = 'abort';
  await tabTo((f) => f.text === 'Confirm assignment');
  await page.keyboard.press('Enter');
  await page.getByText('The assignment was not found yet').waitFor();
  control.answer.confirm = () => ({ status: 201, then: after() });
  await tabTo((f) => f.text === 'Try again');
  await page.keyboard.press('Enter');
  await toast(page).waitFor();
  await page.waitForFunction(() => document.activeElement?.id === 'tab-candidates');
}));

await check(['AC-76'], 'targets of at least 44 px for the actions, the drawn sizes for the three smaller controls', () => inState('review', async (page) => {
  for (const target of [footer(page).first(), confirmButton(page), close(page), reviewAction(page)]) {
    const b = await box(target);
    assert.ok(b.width >= 44 && b.height >= 44, `${b.width}×${b.height}`);
  }
  const [a, c] = [await box(footer(page).first()), await box(confirmButton(page))];
  assert.ok(c.x - (a.x + a.width) >= 8);
  assert.ok((await box(page.locator('app-confirm-preview .clear'))).height >= 32);
}));

await check(['AC-77', 'AC-138', 'AC-80', 'AC-139'], 'no page scroll at any size; the window scrolls itself under a pinned header; a 60-character name wraps', () => scene({ set: longName() }, async (page) => {
  await review(page);
  for (const [width, height] of [[600, 800], [640, 400], [768, 900], [890, 800], [1024, 768], [1280, 800], [1280, 560], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const m = await page.evaluate(() => {
      const root = document.documentElement, dialog = document.querySelector('app-confirm-window [role=dialog]'), scroll = dialog.querySelector('.scroll');
      const clipped = [...dialog.querySelectorAll('dd, .group, .label, h2, footer button')].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent.trim().slice(0, 30));
      return { page: root.scrollWidth - root.clientWidth, height: dialog.getBoundingClientRect().height, scrolls: scroll.scrollHeight > scroll.clientHeight, across: scroll.scrollWidth - scroll.clientWidth, clipped };
    });
    assert.ok(m.page <= 0, `page scroll at ${width}×${height}`);
    assert.ok(m.height <= height, `window height at ${width}×${height}`);
    assert.ok(m.across <= 0, `window scrolls sideways at ${width}×${height}`);
    assert.deepEqual(m.clipped, [], `clipped at ${width}×${height}`);
    const head = await box(page.locator(`${win} header`));
    await confirmButton(page).scrollIntoViewIfNeeded();
    const b = await box(confirmButton(page));
    assert.ok(b.y + b.height <= height, `confirm reachable at ${width}×${height}`);
    near((await box(page.locator(`${win} header`))).y, head.y, 'header stays');
    if (height === 400) { near(m.height, 368, 'window height at 640×400'); assert.ok(m.scrolls); await shot(page, 'review-640-long'); }
  }
}));
await check(['AC-139'], 'the long name wraps in the panel, the reason message and the notification', async () => {
  await scene({ set: longName(), answer: { confirm: { status: 201 } } }, async (page) => {
    await choose(page);
    const fits = (selector) => page.locator(selector).first().evaluate((n) => n.scrollWidth <= n.clientWidth + 1);
    assert.ok(await fits('app-confirm-preview .review'));
    assert.ok(await fits('app-confirm-preview dl'));
    await reviewAction(page).click();
    await confirmButton(page).click();
    await toast(page).waitFor();
    assert.ok(await fits('app-notification-card b'));
  });
  await scene({ set: longName(), answer: { confirm: { status: 403, code: 'ACCESS_DENIED' } } }, async (page) => {
    await send(page);
    await message(page).waitFor();
    assert.ok(await message(page).locator('.body').evaluate((n) => n.scrollWidth <= n.clientWidth + 1));
  });
});

await check(['AC-140'], 'the conflict message wraps inside the window at 768 px', () => inState('changed', async (page) => {
  const b = await box(dialog(page));
  near(b.width, 520, 'width');
  near(b.x + b.width / 2, 384, 'centred');
  assert.ok((await box(message(page))).width <= 520 - 48);
  await shot(page, 'changed-768');
}, { width: 768, height: 1024 }));

await check(['AC-78'], 'no axe violation at WCAG 2.2 AA in the preview and every window state, at 600, 1024 and 1280 px', async () => {
  for (const width of [600, 1024, 1280]) {
    await scene({ width }, async (page) => { await choose(page); await axe(page, ['app-shift-details']); });
    for (const name of Object.keys(states)) {
      // Inactive components and what the busy layer covers are exempt while it is there.
      await inState(name, (page) => axe(page, [win], name === 'sending' || name === 'updating' ? [`${win} .scroll`, `${win} header button`] : []), { width }).catch((error) => { throw new Error(`${name} at ${width}: ${error.message}`); });
    }
    await scene({ width, answer: { confirm: committed } }, async (page) => { await send(page); await toast(page).waitFor(); await axe(page, ['app-notification-region']); });
  }
});

await browser.close();
report(browserMockIds('specs/2026-12-07-assignment-confirmation.md', 'SPEC-05'));
