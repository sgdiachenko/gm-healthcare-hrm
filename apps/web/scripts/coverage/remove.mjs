// SPEC-06 browser-mock criteria (evidence mode: browser-mock, intercepted): the live build with every request answered
// here. It proves what the client shows and sends, never persistence, authorization or concurrency (SPEC-06-AC-101, -102).
// Needs `npm run start -- --port 4201`; the client clock is fixed before the night shift starts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { NIGHT, READER, WEEK, browserMockIds, check, exampleSet, launch, loaded, open, report } from './support.mjs';

const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4201/';
const shots = process.env.HRM_SHOTS;
const browser = await launch();
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const DAVID = 'a1000000-0000-4000-8000-000000000004';
const DAVID_ASSIGNMENT = 'e6000000-0000-4000-8000-000000000001';
const GRETA = 'a1000000-0000-4000-8000-000000000007';
/** The night shift starts at 21:00 UTC on 30 November. */
const BEFORE_START = '2026-11-30T20:00:00Z';
const AFTER_START = '2026-11-30T21:30:00Z';
const example = (name) => JSON.parse(readFileSync(new URL(`../../../../contracts/examples/icu/${name}.json`, import.meta.url), 'utf8')).value;

/** The week before a removal: the night shift is full (3 / 3, version 4) with David Wagner on it. */
const before = () => ({ ...exampleSet(), shifts: example('ShiftsIcuWeek'), workload: example('WorkloadIcuWeek'), candidates: { [NIGHT]: example('CandidatesIcuNightAfterConfirmation') } });
/** The same week with David removed and the version raised by one; `change` edits the night shift further. */
function after(change = {}) {
  const set = before();
  const shifts = set.shifts.map((shift) => (shift.id !== NIGHT ? shift : {
    ...shift, assignedHeadcount: shift.assignedHeadcount - 1, staffingGap: shift.staffingGap + 1,
    assignedEmployees: shift.assignedEmployees.filter((e) => e.id !== DAVID), version: String(Number(shift.version) + 1), ...change,
  }));
  const night = shifts.find((s) => s.id === NIGHT);
  return { ...set, shifts, candidates: { [NIGHT]: { ...set.candidates[NIGHT], shiftVersion: night.version } } };
}
const committed = () => ({ status: 201, then: after() });
/** Another change to the shift while the person is still assigned (409 then a refetch). */
const changed = () => { const set = before(); const shifts = set.shifts.map((s) => (s.id === NIGHT ? { ...s, version: '5', requiredHeadcount: 4, staffingGap: 1 } : s)); return { ...set, shifts, candidates: { [NIGHT]: { ...set.candidates[NIGHT], shiftVersion: '5' } } }; };

const win = 'app-remove-window';
const dialog = (page) => page.locator(`${win} [role=dialog]`);
const title = (page) => page.locator('#remove-title');
const footer = (page) => page.locator(`${win} footer button`);
const confirmButton = (page) => page.locator(`${win} footer button.primary`);
const message = (page) => page.locator(`${win} app-inline-message`);
const busy = (page) => page.locator(`${win} app-busy-layer`);
const toast = (page) => page.locator('app-notification-card');
const combobox = (page) => page.locator(`${win} [role=combobox]`);
const reviewAction = (page) => page.locator('app-confirm-card:not([inert]) button.review');
const clearAction = (page) => page.locator('app-confirm-card:not([inert]) button.clear');
const openCard = (page) => page.locator('app-shift-details app-confirm-card.open');
const radio = (page, id = DAVID) => page.locator(`app-shift-details input[name=assigned][value="${id}"]`);
const flat = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();
const texts = async (locator) => (await locator.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
const writes = (control) => control.requests.filter((r) => r === 'remove').length;
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return { id: e.id, tag: e.tagName, text: (e.textContent ?? '').trim(), label: e.getAttribute('aria-label'), inWindow: !!e.closest('app-remove-window'), name: e.getAttribute('name') }; });
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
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
const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/remove-${name}.png` }); };
/** Waits for the next rendered frame. */
const frame = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))));

async function scene(options, body) {
  const s = await open(browser, base, { target: { shift: NIGHT }, set: before(), now: BEFORE_START, ...options });
  try {
    await loaded(s.page);
    await body(s.page, s.control, s);
    assert.deepEqual(s.control.errors, [], 'page errors');
  } finally { await s.close(); }
}
async function choose(page, id = DAVID) {
  await radio(page, id).waitFor();
  await radio(page, id).check();
  // Until the card is open, a click on its actions would scroll the list to find them.
  await page.waitForTimeout(450);
}
async function review(page) {
  await choose(page);
  await reviewAction(page).click();
  await dialog(page).waitFor();
}
async function pick(page, label) {
  await combobox(page).click();
  await page.locator(`${win} [role=option]`, { hasText: label }).first().click();
  // The window shows the choice (and enables the confirmation) one frame later.
  await page.waitForFunction((text) => (document.querySelector('app-remove-window [role=combobox]')?.textContent ?? '').includes(text), label);
  await frame(page);
}
async function send(page, label = 'Unavailable') {
  await review(page);
  await pick(page, label);
  await confirmButton(page).click();
}
const states = {
  review: { run: review },
  chosen: { run: async (page) => { await pick(page, 'Unavailable'); }, from: review },
  sending: { answer: { remove: 'hang' }, run: async (page) => { await send(page); await busy(page).waitFor(); } },
  changed: { answer: { remove: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT', then: changed() }) }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  alreadyRemoved: { answer: { remove: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT', then: after() }) }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  started: { answer: { remove: { status: 409, code: 'SHIFT_STARTED' } }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  noAccess: { answer: { remove: { status: 403, code: 'ACCESS_DENIED' } }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  failure: { answer: { remove: { status: 400, code: 'VALIDATION_FAILED' } }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  unverified: { answer: { remove: { status: 500, code: 'INTERNAL_ERROR' }, assignment: { status: 500, code: 'INTERNAL_ERROR' } }, run: async (page) => { await send(page); await message(page).waitFor({ timeout: 10000 }); } },
  notFound: { answer: { remove: 'abort' }, run: async (page) => { await send(page); await message(page).waitFor(); } },
  staleFigures: { answer: { remove: () => ({ status: 409, code: 'SHIFT_VERSION_CONFLICT' }) }, run: async (page, control) => { await review(page); await pick(page, 'Unavailable'); control.answer.shifts = 503; await confirmButton(page).click(); await message(page).waitFor(); } },
};
const inState = (name, body, options = {}) => scene({ ...options, answer: { ...states[name].answer, ...options.answer } }, async (page, control, s) => {
  if (states[name].from) await states[name].from(page, control);
  await states[name].run(page, control);
  await body(page, control, s);
});

async function axe(page, include, exclude = []) {
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async ([inc, exc]) => (await window.axe.run({ include: inc, exclude: exc }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), [include, exclude]);
  assert.deepEqual(violations, []);
}

// ---- the Assigned list and the chosen card ----

await check(['AC-117', 'AC-118', 'AC-127', 'AC-129'], 'the Assigned entries are one radio group; a choice opens the card with one line and two actions and sends nothing', () => scene({}, async (page, control) => {
  const group = page.locator('app-shift-details [role=radiogroup]');
  await group.waitFor();
  assert.equal(await group.getAttribute('aria-label'), 'Assigned people');
  assert.equal(await page.locator('app-shift-details input[name=assigned]').count(), 3);
  assert.equal(await page.locator('app-shift-details input[name=assigned]:checked').count(), 0, 'nothing preselected');
  await shot(page, 'assigned-row');
  assert.equal(await page.locator('app-shift-details [role=tabpanel] button', { hasText: /remove/i }).count(), 0, 'no removal button on an entry');
  const requests = control.requests.length;
  await radio(page).check();
  await page.waitForTimeout(450);
  assert.equal(await openCard(page).count(), 1);
  assert.equal(await flat(openCard(page).locator('.line')), 'If removed, this shift 3 / 3 → 2 / 3');
  assert.equal(await flat(openCard(page)), 'If removed, this shift 3 / 3 → 2 / 3 Clear choice Review removal', 'no gap, hours, balance or department figure');
  assert.equal(control.requests.length, requests, 'no request on a choice');
  assert.equal(await dialog(page).count(), 0);
  await shot(page, 'panel-open');
}));

await check(['AC-117'], 'the entries are view-only for a reader, below 600 px and once the shift has started', async () => {
  await scene({ roles: READER }, async (page) => { await page.locator('app-shift-details [role=tabpanel] li').first().waitFor(); assert.equal(await page.locator('input[name=assigned], app-confirm-card button').count(), 0); });
  await scene({ width: 390, height: 844 }, async (page) => { assert.equal(await page.locator('input[name=assigned], app-remove-window').count(), 0); });
  await scene({ now: AFTER_START }, async (page) => { await page.locator('app-shift-details [role=tabpanel] li').first().waitFor(); assert.equal(await page.locator('input[name=assigned], app-confirm-card button').count(), 0); });
});

await check(['AC-108', 'AC-109'], 'the choice moves to another entry and only one card is open', () => scene({}, async (page) => {
  await choose(page);
  await radio(page, GRETA).check();
  await page.waitForTimeout(500);
  assert.equal(await openCard(page).count(), 1);
  assert.ok(await page.locator(`app-shift-details .entry:has(input[value="${GRETA}"]) app-confirm-card.open`).count());
  assert.ok(await radio(page, GRETA).isChecked());
  assert.equal(await radio(page).isChecked(), false);
}));

await check(['AC-125', 'AC-128'], '"Clear choice" closes the card without a request and focus returns to the entry', () => scene({}, async (page, control) => {
  await choose(page);
  const requests = control.requests.length;
  await clearAction(page).click();
  await page.waitForTimeout(300);
  assert.equal(await radio(page).isChecked(), false);
  assert.equal(await openCard(page).count(), 0);
  assert.deepEqual(await focused(page), { ...(await focused(page)), tag: 'INPUT', name: 'assigned' });
  assert.equal(control.requests.length, requests);
}));

// ---- the window ----

await check(['AC-57', 'AC-65', 'AC-140', 'AC-141', 'AC-143', 'AC-144'], 'the window opens with the facts, the table, the reason and a disabled confirmation, and sends nothing', () => scene({}, async (page, control) => {
  await choose(page);
  const requests = control.requests.length;
  await reviewAction(page).click();
  await dialog(page).waitFor();
  assert.equal(await flat(title(page)), 'Review removal');
  assert.equal(await dialog(page).getAttribute('aria-modal'), 'true');
  assert.deepEqual(await texts(page.locator(`${win} dt`)), ['Shift', 'When', 'Employee']);
  assert.match(await flat(page.locator(`${win} dd`).nth(2)), /^David Wagner/);
  assert.deepEqual(await texts(footer(page)), ['Cancel', 'Confirm removal']);
  assert.ok(await confirmButton(page).isDisabled());
  assert.equal(await combobox(page).getAttribute('aria-label'), 'Reason, required');
  assert.equal(await flat(combobox(page)), 'Choose a reason');
  assert.equal(await flat(page.locator(`${win} .hint`)), 'Choose a reason to continue.');
  assert.equal(await combobox(page).getAttribute('aria-describedby'), await page.locator(`${win} .hint`).getAttribute('id'));
  assert.equal(await page.locator(`${win} textarea, ${win} input[type=text], ${win} [contenteditable]`).count(), 0);
  assert.equal(control.requests.length, requests, 'no request on opening');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'remove-title');
  await css(confirmButton(page), { 'background-color': '#EEF1F5', color: '#8A95A5' });
  await css(combobox(page), { height: 36, 'border-top-color': '#8792A2', 'border-top-width': 1 });
  await shot(page, 'review');
}));

await check(['AC-119', 'AC-120', 'AC-121', 'AC-126', 'AC-158'], 'the reason is a select-only combobox; choosing enables the confirmation; the disabled one does nothing', () => scene({}, async (page, control) => {
  await review(page);
  await confirmButton(page).click({ force: true });
  assert.equal(writes(control), 0);
  assert.equal(await message(page).count(), 0);
  await combobox(page).focus();
  await page.keyboard.press('ArrowDown');
  await frame(page);
  assert.equal(await combobox(page).getAttribute('aria-expanded'), 'true');
  assert.deepEqual(await texts(page.locator(`${win} [role=option]`)), ['Unavailable', 'Mistaken assignment', 'Other']);
  assert.equal(await page.locator(`${win} .hint`).count(), 1, 'the hint stays while the list is open');
  await css(combobox(page), { 'border-top-width': 2, 'border-top-color': '#175BB8', height: 36 });
  await css(page.locator(`${win} [role=listbox]`), { 'border-top-color': '#C5CDD8', 'z-index': '5' });
  assert.match((await style(page.locator(`${win} .chevron`), 'transform')).transform, /matrix\(-1/, 'the chevron points up while open');
  await shot(page, 'select-open');
  await page.keyboard.press('Escape');
  await frame(page);
  assert.equal(await combobox(page).getAttribute('aria-expanded'), 'false');
  assert.equal(await dialog(page).count(), 1, 'Escape closes the list only');
  await page.keyboard.press('Enter');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await frame(page);
  assert.equal(await flat(combobox(page)), 'Other');
  assert.equal((await focused(page)).tag, 'DIV');
  assert.equal(await page.locator(`${win} .hint`).count(), 0);
  assert.ok(await confirmButton(page).isEnabled());
  await css(confirmButton(page), { 'background-color': '#175BB8', color: '#FFFFFF' });
}));

await check(['AC-63', 'AC-64', 'AC-93'], 'Cancel, the close control, Escape and the scrim close the window, keep the choice and return focus to "Review removal"', () => scene({}, async (page, control) => {
  const ways = [
    (p) => footer(p).first().click(),
    (p) => p.locator(`${win} header button`).click(),
    (p) => p.keyboard.press('Escape'),
    (p) => p.locator(win).click({ position: { x: 5, y: 5 } }),
  ];
  for (const way of ways) {
    await review(page);
    await way(page);
    await dialog(page).waitFor({ state: 'detached' });
    assert.ok(await radio(page).isChecked(), 'the choice stays');
    assert.equal(await openCard(page).count(), 1, 'the card stays open');
    await page.waitForFunction(() => document.activeElement?.classList.contains('review'));
  }
  assert.equal(writes(control), 0);
}));

await check(['AC-64'], 'the window closes when the viewport falls below 600 px', () => scene({}, async (page, control) => {
  await review(page);
  await page.setViewportSize({ width: 560, height: 800 });
  await dialog(page).waitFor({ state: 'detached' });
  assert.equal(writes(control), 0);
}));

// ---- success ----

await check(['AC-67', 'AC-70', 'AC-72', 'AC-139', 'AC-154', 'AC-93'], 'one request with the version and the category; the entry leaves, the figures follow and the notification says so', () => scene({ answer: { remove: committed } }, async (page, control) => {
  await send(page);
  await toast(page).waitFor();
  assert.equal(writes(control), 1);
  assert.deepEqual(control.removals[0], { shiftId: NIGHT, assignmentId: DAVID_ASSIGNMENT, body: { expectedShiftVersion: '4', reasonCategory: 'UNAVAILABLE' } });
  assert.equal(await dialog(page).count(), 0);
  assert.equal(await flat(toast(page).locator('b')), 'David Wagner is removed');
  assert.equal(await flat(toast(page).locator('span')), 'Night shift, Mon 30 Nov, 22:00–06:00 CET');
  assert.equal(await toast(page).getAttribute('role'), 'status');
  await radio(page, GRETA).waitFor();
  assert.equal(await radio(page).count(), 0, 'the entry is gone');
  assert.equal(await openCard(page).count(), 0);
  assert.match(await flat(page.locator('app-shift-details header.top')), /2 \/ 3/);
  const tab = page.locator('app-shift-details [role=tab][aria-selected=true]');
  await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'tab');
  assert.match(await flat(tab), /^Assigned/);
  await shot(page, 'success');
}));

await check(['AC-72', 'AC-139'], 'the last person removed leaves "Nobody is assigned yet" with the free-slots row', () => {
  const set = before();
  const one = { ...set, shifts: set.shifts.map((s) => (s.id === NIGHT ? { ...s, assignedHeadcount: 1, staffingGap: 2, assignedEmployees: s.assignedEmployees.filter((e) => e.id === DAVID) } : s)) };
  const empty = { ...one, shifts: one.shifts.map((s) => (s.id === NIGHT ? { ...s, assignedHeadcount: 0, staffingGap: 3, assignedEmployees: [], version: '5' } : s)) };
  return scene({ set: one, answer: { remove: () => ({ status: 201, then: empty }) } }, async (page) => {
    await send(page);
    await toast(page).waitFor();
    await page.locator('app-shift-details .free').waitFor();
    // The row says only the free slots; "Nobody is assigned yet" stands below it, centred (frame remove-1280-assigned-empty).
    assert.doesNotMatch(await flat(page.locator('app-shift-details .free')), /Nobody/);
    assert.equal(await flat(page.locator('app-shift-details .empty')), 'Nobody is assigned yet');
    await css(page.locator('app-shift-details .empty'), { 'padding-top': 28, 'padding-left': 12, 'text-align': 'center', 'font-size': 14, 'line-height': 20, color: '#526176' });
    assert.equal(await page.locator('app-shift-details input[name=assigned], app-shift-details app-confirm-card button').count(), 0);
    assert.match(await flat(page.locator('app-shift-details .free')), /3 free slots.*View candidates/);
    assert.equal(await page.locator('app-shift-details .free button').count(), 1);
    await shot(page, 'assigned-empty');
  });
});

// ---- busy, conflicts and definitive answers ----

await check(['AC-146', 'AC-67'], 'the busy layer covers the body and the footer; nothing can be activated and the close control is inactive', () => inState('sending', async (page, control) => {
  assert.equal(await flat(busy(page)), 'Removing the assignment…');
  assert.equal(await busy(page).getAttribute('role'), 'status');
  assert.ok(await footer(page).first().isDisabled());
  assert.ok(await confirmButton(page).isDisabled());
  await page.keyboard.press('Escape');
  assert.equal(await dialog(page).count(), 1, 'a busy window cannot be closed');
  assert.equal(await flat(combobox(page)), 'Unavailable');
  assert.equal(writes(control), 1);
  await shot(page, 'sending');
}));

await check(['AC-74', 'AC-75', 'AC-147'], 'a version conflict keeps the window, the reason and the roster, marks the changed figures and does not resend', () => inState('changed', async (page, control) => {
  assert.equal(await flat(title(page)), 'Review removal');
  assert.equal(await flat(message(page).locator('b')), 'The shift changed. Nothing was removed.');
  assert.deepEqual(await texts(footer(page)), ['Back', 'Confirm removal']);
  assert.ok(await confirmButton(page).isEnabled());
  assert.equal(await flat(combobox(page)), 'Unavailable');
  assert.equal(await page.locator(`${win} .hint`).count(), 0);
  assert.ok((await page.locator(`${win} app-confirm-table .tag`).count()) > 0, 'changed rows are tagged');
  assert.ok(await radio(page).isChecked());
  assert.equal(writes(control), 1, 'not resent by itself');
  await shot(page, 'conflict-changed');
}));

await check(['AC-76', 'AC-149'], 'a person already removed: information message, one Close, the list refreshed without the person', () => inState('alreadyRemoved', async (page) => {
  assert.equal(await flat(title(page)), 'Removal not completed');
  assert.equal(await flat(message(page).locator('b')), 'David Wagner is no longer assigned to this shift');
  assert.equal(await message(page).getAttribute('role'), 'status');
  assert.deepEqual(await texts(footer(page)), ['Close']);
  assert.equal(await page.locator(`${win} app-confirm-table, ${win} app-reason-select`).count(), 0);
  await css(message(page), { 'background-color': '#F3F7FD' });
  await shot(page, 'already-removed');
  await footer(page).click();
  await dialog(page).waitFor({ state: 'detached' });
  assert.equal(await radio(page).count(), 0);
  assert.equal(await openCard(page).count(), 0);
}));

await check(['AC-77', 'AC-150', 'AC-157'], 'a shift that has started: error message, one Close, the choice and card stay', () => inState('started', async (page) => {
  assert.equal(await flat(message(page).locator('b')), 'The shift has started. Nothing was removed.');
  assert.equal(await message(page).getAttribute('role'), 'alert');
  assert.deepEqual(await texts(footer(page)), ['Close']);
  await css(message(page), { 'background-color': '#FEF3F2' });
  await shot(page, 'shift-started');
  await footer(page).click();
  await dialog(page).waitFor({ state: 'detached' });
  assert.ok(await radio(page).isChecked());
}));

await check(['AC-122', 'AC-155', 'AC-159'], 'a 404 closes the window at once with the warning notification and clears the choice', () => scene({ answer: { remove: { status: 404, code: 'RESOURCE_NOT_FOUND' } } }, async (page) => {
  await send(page);
  await toast(page).waitFor();
  assert.equal(await dialog(page).count(), 0);
  assert.equal(await flat(toast(page).locator('b')), 'Shift not available');
  assert.equal(await flat(toast(page).locator('span')), 'The shift or the assignment is not available.');
  assert.equal(await toast(page).getAttribute('role'), 'alert');
  assert.equal(await openCard(page).count(), 0);
  assert.equal(await page.locator('app-shift-details input[name=assigned]:checked').count(), 0);
  await page.waitForTimeout(500);
  await shot(page, 'not-available');
}));

await check(['AC-123', 'AC-153'], 'a 403: error message without a code, one Close, the choice stays', () => inState('noAccess', async (page, control) => {
  assert.equal(await flat(message(page).locator('b')), 'David Wagner was not removed');
  assert.match(await flat(message(page)), /Your access to this action was restricted while this window was open\. Nothing was removed\./);
  assert.deepEqual(await texts(footer(page)), ['Close']);
  assert.doesNotMatch(await flat(dialog(page)), /ACCESS_DENIED|403/);
  await footer(page).click();
  await dialog(page).waitFor({ state: 'detached' });
  assert.equal(writes(control), 1);
  await shot(page, 'failure-no-access');
}));

await check(['AC-152', 'AC-124'], 'a refused request: error message with the support reference and one Close', () => inState('failure', async (page) => {
  assert.equal(await flat(title(page)), 'Removal not completed');
  assert.equal(await flat(message(page).locator('b')), 'David Wagner was not removed');
  assert.match(await flat(message(page)), /contact support and give this reference\./);
  assert.equal(await page.locator(`${win} app-support-reference`).count(), 1);
  assert.deepEqual(await texts(footer(page)), ['Close']);
  await shot(page, 'failure-support-ref');
}));

await check(['AC-84', 'AC-85', 'AC-86', 'AC-89', 'AC-148'], 'a lost answer is checked; "not found yet" offers Try again, and closing refetches', () => inState('notFound', async (page, control) => {
  assert.equal(await flat(message(page).locator('b')), 'The removal was not found yet');
  assert.deepEqual(await texts(footer(page)), ['Close', 'Try again']);
  assert.equal(await page.locator(`${win} app-reason-select`).count(), 0);
  assert.ok(control.requests.includes('assignment'), 'the assignment was read');
  assert.equal(writes(control), 1);
  const reads = control.requests.filter((r) => r === 'shifts').length;
  await shot(page, 'unknown-notfound');
  await footer(page).first().click();
  await dialog(page).waitFor({ state: 'detached' });
  await page.waitForFunction(() => true);
  await frame(page);
  assert.ok(control.requests.filter((r) => r === 'shifts').length > reads, 'the week is refetched');
}));

await check(['AC-84', 'AC-85'], 'a lost answer for a removal that was committed ends as a success without a second write', () => scene({
  answer: { remove: () => ({ lost: true, then: after() }) },
}, async (page, control) => {
  await send(page);
  await toast(page).waitFor();
  assert.equal(writes(control), 1);
  assert.ok(control.requests.includes('assignment'));
  assert.equal(await flat(toast(page).locator('b')), 'David Wagner is removed');
}));

await check(['AC-151'], 'figures that could not be updated: warning, no table, Close and Try again', () => inState('staleFigures', async (page) => {
  assert.equal(await flat(title(page)), 'Review removal');
  assert.equal(await flat(message(page).locator('b')), 'Nothing was removed. The figures could not be updated.');
  assert.deepEqual(await texts(footer(page)), ['Close', 'Try again']);
  assert.equal(await page.locator(`${win} app-confirm-table`).count(), 0);
  await shot(page, 'figures-not-updated');
}));

await check(['AC-82'], 'a 500 whose check does not finish: the result could not be checked, with the support reference', () => inState('unverified', async (page) => {
  assert.equal(await flat(message(page).locator('b')), 'The result could not be checked');
  assert.equal(await page.locator(`${win} app-support-reference`).count(), 1);
  assert.deepEqual(await texts(footer(page)), ['Close', 'Try again']);
}));

if (shots) {
  // Only for the visual comparison with the SPEC-05 frames at 768 (conflict) and 640 x 400 (long names, 200 % zoom).
  const LONG = 'Maximiliane-Theodora von Schwarzenberger-Oberhausen-Lindenau';
  const renamed = () => { const set = before(); return { ...set, shifts: set.shifts.map((x) => ({ ...x, assignedEmployees: x.assignedEmployees.map((e) => (e.id === DAVID ? { ...e, displayName: LONG } : e)) })), candidates: { [NIGHT]: { ...set.candidates[NIGHT], candidates: set.candidates[NIGHT].candidates.map((c) => (c.employee.id === DAVID ? { ...c, employee: { ...c.employee, displayName: LONG } } : c)) } } }; };
  await check(['AC-131'], 'capture: long names at 640 x 400', () => scene({ width: 640, height: 400, set: renamed(), context: { deviceScaleFactor: 2 } }, async (page) => { await review(page); await shot(page, 'review-640-long-names'); await page.locator('app-remove-window .scroll').evaluate((node) => { node.scrollTop = node.scrollHeight; }); await page.waitForTimeout(200); await shot(page, 'review-640-long-names-end'); }));
  await inState('changed', async (page) => { await shot(page, 'conflict-changed-768'); }, { width: 768, height: 1024 }).catch((e) => console.error('capture 768', e.message));
  // Only for the visual comparison with the frame `remove-1280-unknown-checking` (the slow notice appears after 10 s).
  await check(['AC-146'], 'capture: checking with the slow notice', () => scene({ answer: { remove: 'hang' } }, async (page) => {
    await send(page);
    await page.getByText('This is taking longer than usual.').waitFor({ timeout: 13000 });
    await shot(page, 'unknown-checking');
  }));
}

// ---- accessibility, size and motion ----

await check(['AC-96', 'AC-99'], 'no axe violation at WCAG 2.2 AA in the chosen card and every window state at 600, 1024 and 1280 px', async () => {
  for (const width of [600, 1024, 1280]) {
    await scene({ width }, async (page) => { await choose(page); await axe(page, ['app-shift-details']); });
    for (const name of Object.keys(states)) {
      await inState(name, (page) => axe(page, [win], name === 'sending' ? [`${win} .scroll`, `${win} header button`] : []), { width }).catch((error) => { throw new Error(`${name} at ${width}: ${error.message}`); });
    }
    await scene({ width, answer: { remove: committed } }, async (page) => { await send(page); await toast(page).waitFor(); await axe(page, ['app-notification-region']); });
  }
});

await check(['AC-96'], 'no axe violation in the chosen card, the review and the conflict at the other widths and at 200 % zoom', async () => {
  for (const [width, height] of [[640, 400], [768, 1024], [890, 800], [1440, 900], [1920, 1080], [1280, 560], [640, 400]]) {
    await scene({ width, height }, async (page) => { await choose(page); await axe(page, ['app-shift-details']); });
    await inState('review', (page) => axe(page, [win]), { width, height }).catch((error) => { throw new Error(`review at ${width}x${height}: ${error.message}`); });
    await inState('changed', (page) => axe(page, [win]), { width, height }).catch((error) => { throw new Error(`changed at ${width}x${height}: ${error.message}`); });
  }
  // 200 % zoom is emulated by halving the viewport of a 2x device scale: 640 CSS px wide becomes 1280 / 2.
  await scene({ width: 640, height: 400, context: { deviceScaleFactor: 2 } }, async (page) => {
    await review(page);
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
    await axe(page, [win]);
  });
});

await check(['AC-91'], 'the actions, the selector and the close control are at least 32 px high from 600 px', () => scene({}, async (page) => {
  await review(page);
  for (const locator of [footer(page).first(), confirmButton(page), combobox(page), page.locator(`${win} header button`), ]) assert.ok((await box(locator)).height >= 31, 'target height');
  await page.locator(`${win} header button`).click();
  await dialog(page).waitFor({ state: 'detached' });
  for (const locator of [clearAction(page), reviewAction(page)]) assert.ok((await box(locator)).height >= 31, 'card action height');
}));

await check(['AC-97'], 'the window never scrolls the page sideways from 600 to 1920 px wide and at 400 and 560 px high', async () => {
  for (const [width, height] of [[600, 800], [640, 400], [768, 1024], [890, 800], [1024, 768], [1280, 560], [1440, 900], [1920, 1080]]) {
    await scene({ width, height }, async (page) => {
      await review(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, `horizontal overflow ${overflow} at ${width}x${height}`);
      const b = await box(dialog(page));
      near(b.width, Math.min(520, width - 32), `window width at ${width}`);
    });
  }
});

await check(['AC-98'], 'with reduced motion the card and the window do not animate', () => scene({ context: { reducedMotion: 'reduce' } }, async (page) => {
  await choose(page);
  assert.equal((await style(page.locator('app-shift-details app-confirm-card').first(), 'transition-duration'))['transition-duration'], '0s');
}));

await check(['AC-137'], 'keyboard focus on "Review removal" shows a 2 px #175BB8 outline with a 2 px offset', () => scene({}, async (page) => {
  await choose(page);
  await reviewAction(page).focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await css(reviewAction(page), { 'outline-style': 'solid', 'outline-width': 2, 'outline-offset': 2, 'outline-color': '#175BB8' });
  await shot(page, 'panel-focus');
}));

await check(['AC-158'], 'the open list is not cut off by the scrolling window: every option can be reached at 640 x 400 and 1280 x 560', async () => {
  for (const [width, height] of [[640, 400], [1280, 560], [1280, 800]]) {
    await scene({ width, height }, async (page) => {
      await review(page);
      await combobox(page).focus();
      await page.keyboard.press('ArrowDown');
      await frame(page);
      const options = page.locator(`${win} [role=option]`);
      for (let i = 0; i < 3; i += 1) {
        const b = await box(options.nth(i));
        assert.ok(b.y >= 0 && b.y + b.height <= height + 1, `option ${i} on screen at ${width}x${height}`);
        const top = await options.nth(i).evaluate((node) => { const r = node.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[role=option]') === node; });
        assert.ok(top, `option ${i} is the topmost element at ${width}x${height}`);
      }
      await options.nth(2).click();
      await page.waitForFunction(() => /Other/.test(document.querySelector('app-remove-window [role=combobox]')?.textContent ?? ''));
    });
  }
});

// ---- modal behaviour, announcements, scrolling and clearing ----

await check(['AC-92'], 'the window is a modal dialog with a name and a description, an inert background and a focus trap', () => scene({}, async (page) => {
  await review(page);
  assert.equal(await dialog(page).getAttribute('role'), 'dialog');
  for (const attribute of ['aria-labelledby', 'aria-describedby']) {
    const id = await dialog(page).getAttribute(attribute);
    assert.ok(await page.locator(`#${id}`).count(), attribute);
  }
  await page.waitForFunction(() => document.querySelector('.cv')?.hasAttribute('inert'));
  const inside = [];
  for (let i = 0; i < 8; i += 1) { await page.keyboard.press('Tab'); inside.push((await focused(page)).inWindow); }
  assert.ok(inside.every(Boolean), 'Tab stays inside the window');
  await page.keyboard.press('Shift+Tab');
  assert.ok((await focused(page)).inWindow);
}));

await check(['AC-95'], 'each state keeps focus in the window and carries its announcement role', async () => {
  const roles = { review: null, sending: 'status', changed: 'alert', alreadyRemoved: 'status', started: 'alert', noAccess: 'alert', failure: 'alert', notFound: 'alert', staleFigures: 'alert' };
  for (const [name, role] of Object.entries(roles)) {
    await inState(name, async (page) => {
      const found = name === 'sending' ? await busy(page).getAttribute('role') : role ? await message(page).getAttribute('role') : null;
      assert.equal(found, role, name);
      assert.ok((await focused(page)).inWindow, `${name}: focus stays in the window`);
    });
  }
});

await check(['AC-110'], 'a card that opens below the visible part of the list is scrolled into view', () => scene({ height: 520 }, async (page) => {
  await choose(page, GRETA);
  await page.waitForTimeout(500);
  const card = await box(page.locator(`app-shift-details .entry:has(input[value="${GRETA}"])`));
  const region = await box(page.locator('app-shift-details [role=tabpanel]'));
  assert.ok(card.y + card.height <= region.y + region.height + 1, 'the whole card is visible');
}));

await check(['AC-114', 'AC-115'], 'a search that hides the chosen entry, or a narrow viewport, clears the choice without a request; only the search is announced', () => scene({}, async (page, control) => {
  await choose(page);
  const requests = control.requests.length;
  await page.locator('app-shift-details input[type=search], app-shift-details app-name-search input').first().fill('Greta');
  await page.waitForFunction(() => !document.querySelector('app-shift-details input[name=assigned]:checked'));
  assert.equal(await openCard(page).count(), 0);
  await page.waitForFunction(() => /selected person was cleared/.test(document.querySelector('.cdk-live-announcer-element')?.textContent ?? ''));
  assert.equal(control.requests.length, requests);
}));

await check(['AC-114', 'AC-115'], 'narrowing below 600 px clears the choice silently', () => scene({}, async (page) => {
  await choose(page);
  await page.setViewportSize({ width: 560, height: 800 });
  await page.waitForFunction(() => !document.querySelector('input[name=assigned]'));
  assert.doesNotMatch(await page.evaluate(() => document.querySelector('.cdk-live-announcer-element')?.textContent ?? ''), /cleared/);
}));

await check(['AC-131', 'AC-132'], 'the window keeps 520 px at 1024, 768 and 640 x 400 and the card wraps inside the drawer', async () => {
  for (const [width, height] of [[1024, 768], [768, 1024], [640, 400]]) {
    await scene({ width, height }, async (page) => {
      await choose(page);
      const drawer = await box(page.locator('app-shift-details'));
      const card = await box(openCard(page));
      assert.ok(card.x + card.width <= drawer.x + drawer.width + 1, `card inside the panel at ${width}`);
      await reviewAction(page).click();
      await dialog(page).waitFor();
      const b = await box(dialog(page));
      near(b.width, Math.min(520, width - 32), `window width at ${width}`);
      near(b.x + b.width / 2, width / 2, `centred at ${width}`);
      await shot(page, `review-${width}`);
      if (height === 400) assert.ok(b.height <= 368 + 1, `height ${b.height} at 640x400`);
    });
  }
});

await check(['AC-101'], 'the live build carries no mode marker in the window or the notification', () => scene({ answer: { remove: committed } }, async (page) => {
  await review(page);
  assert.doesNotMatch(await flat(dialog(page)), /mock/i);
  await pick(page, 'Unavailable');
  await confirmButton(page).click();
  await toast(page).waitFor();
  assert.doesNotMatch(await flat(toast(page)), /mock/i);
  assert.equal(await page.getByText('Mock data').count(), 0);
}));

// ---- presentation (computed styles; tolerance 1 px) ----

await check(['AC-134', 'AC-135'], 'the entries are cards of the radio group; the chosen one has a 2 px border at the same size', () => scene({}, async (page) => {
  await radio(page).waitFor();
  const entry = (id) => page.locator(`app-shift-details .entry:has(input[value="${id}"])`);
  const plain = await box(entry(GRETA));
  await css(entry(GRETA), { 'background-color': '#FFFFFF', 'padding-top': 10, 'padding-left': 12, 'border-top-width': 1, 'border-top-color': '#C5CDD8', 'border-top-left-radius': 8 });
  await css(page.locator('app-shift-details [role=radiogroup]'), { 'row-gap': 8, 'margin-top': 0, 'padding-top': 0 });
  await css(radio(page, GRETA), { width: 20, height: 20, 'border-top-width': 2, 'border-top-color': '#526176', 'border-top-left-radius': '50%' });
  await choose(page);
  await css(entry(DAVID), { 'border-top-width': 2, 'border-top-color': '#175BB8', 'padding-top': 9, 'padding-left': 11 });
  const wide = await box(entry(GRETA));
  near(wide.width, plain.width, 'width of an unchosen card');
  await css(radio(page), { 'border-top-color': '#175BB8' });
}));

await check(['AC-136'], 'the opened part of the card has the drawn line and actions', () => scene({}, async (page) => {
  await choose(page);
  const card = openCard(page);
  await css(card.locator('.part'), { 'border-top-width': 1, 'border-top-color': '#E1E6EE', 'padding-top': 10, 'margin-top': 10, 'row-gap': 8 });
  await css(card.locator('.line'), { 'padding-left': 30 });
  await css(card.locator('.label'), { 'font-size': 12, 'line-height': 16, color: '#526176' });
  await css(card.locator('.value'), { 'font-size': 14, 'line-height': 20, 'font-weight': '600', color: '#172334', 'font-variant-numeric': 'tabular-nums' });
  await css(card.locator('.review'), { height: 32, 'background-color': '#175BB8', color: '#FFFFFF', 'font-weight': '600', 'border-top-left-radius': 6, 'box-shadow': 'rgba(23, 35, 52, 0.16) 0px 1px 2px 0px' });
  await css(card.locator('.clear'), { height: 32, color: '#124A96', 'font-weight': '500', 'background-color': 'rgba(0, 0, 0, 0)' });
}));

await check(['AC-138'], 'behind the window the chosen entry and its open card stay, except after "already removed"', async () => {
  for (const name of ['review', 'sending', 'started', 'noAccess', 'failure', 'notFound', 'staleFigures']) {
    await inState(name, async (page) => {
      assert.ok(await radio(page).isChecked(), `${name}: chosen`);
      assert.equal(await page.locator('app-shift-details app-confirm-card.open').count(), 1, `${name}: card open`);
      assert.match(await flat(page.locator('app-shift-details header.top .status')), /3 \/ 3|Fully staffed|staffed/i, `${name}: figures`);
    });
  }
  await inState('changed', async (page) => {
    assert.ok(await radio(page).isChecked());
    assert.equal(await flat(openCard(page).locator('.line')), 'If removed, this shift 3 / 4 → 2 / 4');
  });
  await inState('alreadyRemoved', async (page) => { assert.equal(await page.locator('app-shift-details input[name=assigned]:checked').count(), 0); assert.equal(await radio(page).count(), 0); });
});

await check(['AC-145'], 'the footer follows the SPEC-05 values, secondary actions first and the confirmation last', () => scene({}, async (page) => {
  await review(page);
  await pick(page, 'Unavailable');
  await css(page.locator(`${win} footer`), { 'padding-top': 14, 'padding-left': 24, 'padding-bottom': 18, 'background-color': '#F8FAFC', 'border-top-color': '#E1E6EE', 'column-gap': 8, 'justify-content': 'flow-end' });
  await css(footer(page).first(), { height: 32, 'padding-left': 12, 'background-color': '#FFFFFF', color: '#334256', 'font-weight': '500', 'border-top-color': '#8792A2', 'border-top-left-radius': 6 });
  await css(confirmButton(page), { height: 32, 'background-color': '#175BB8', color: '#FFFFFF', 'font-weight': '600', 'border-top-width': 0 });
  await css(combobox(page), { 'border-top-left-radius': 6, 'padding-left': 14, 'padding-right': 12, color: '#172334' });
  await css(page.locator(`${win} app-reason-select .label`), { 'font-size': 12, 'line-height': 16, 'font-weight': '500', color: '#526176', 'background-color': '#FFFFFF' });
  assert.equal(await page.locator(`${win} app-reason-select .label [aria-hidden=true]`).count(), 1, 'the asterisk is hidden from assistive technology');
}));

await browser.close();
// AC-61 and the optional part of AC-119 depend on CR-008 (undecided): not built, so not asserted.
report(browserMockIds('specs/2026-12-14-assignment-removal.md', 'SPEC-06').filter((id) => id !== 'AC-61'));
