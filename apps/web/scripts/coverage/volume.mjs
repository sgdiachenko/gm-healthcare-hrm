// SPEC-04-AC-316, AC-318–320 (generated large department) and AC-359–361 (German string set), intercepted browser-mock.
// Timings are recorded, not asserted: the criteria are non-blocking targets.
import assert from 'node:assert/strict';
import { NIGHT, browserMockIds, check, largeSet, launch, loaded, open, report } from './support.mjs';

const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4201/';
const browser = await launch();
const large = largeSet();
const timings = {};

await check(['AC-316'], 'Assigned, Candidates and team hours of 200 employees are fully reachable by scrolling, without pagination', async () => {
  const session = await open(browser, base, { set: large, target: { shift: large.first } });
  const { page } = session;
  await loaded(page);
  const panel = page.locator('.cv-panel');
  // `view` names the list that must be on screen: the candidates and the team both have 200 entries.
  const reach = async (view, expected) => {
    await page.waitForFunction(([selector, count]) => document.querySelectorAll(`.cv-panel ${selector} .entry`).length === count, [view, expected]);
    await panel.locator('.body').evaluate((node) => { node.scrollTop = node.scrollHeight; });
    const gap = await panel.evaluate((node) => node.querySelector('.body').getBoundingClientRect().bottom - [...node.querySelectorAll('.entry')].at(-1).getBoundingClientRect().bottom);
    assert.ok(gap >= -1, `last of ${expected} entries reachable`);
    assert.equal(await panel.getByRole('button', { name: /more|next page/i }).count(), 0);
  };
  assert.equal(await page.locator('app-shift-element').count(), 21);
  await reach('app-shift-details', large.shifts[0].assignedHeadcount);
  await panel.locator('#tab-candidates').click();
  await panel.locator('#g-eligible').waitFor();
  await reach('app-shift-details', 200);
  await panel.getByRole('button', { name: 'Close shift details' }).click();
  await reach('app-team-hours', 200);
  await session.close();
});

await check(['AC-318', 'AC-319', 'AC-320'], 'render timings on the large dataset are recorded', async () => {
  const session = await open(browser, base, { set: large, target: null });
  const { page, context } = session;
  let released = 0;
  await context.route('**/never', (route) => route.abort());
  // AC-320: from the shift and workload answers to the rendered calendar and summary.
  page.on('response', (response) => { if (/\/(shifts\?|workload)/.test(response.url())) released = performance.now(); });
  await page.goto(new URL(`coverage?department=0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d&week=2026-11-30`, base).href);
  await page.waitForFunction(() => document.querySelectorAll('app-shift-element').length === 21 && /\d h/.test(document.querySelector('app-week-summary')?.textContent ?? ''));
  timings.calendarAndSummaryMs = Math.round(performance.now() - released);
  // AC-319: from the candidate answer to a tab that renders and answers input.
  page.on('response', (response) => { if (response.url().includes('/candidates')) released = performance.now(); });
  await page.locator(`[data-shift-id="${large.first}"]`).click();
  await page.waitForFunction(() => /Candidates \(\d+\)/.test(document.querySelector('#tab-candidates')?.textContent ?? ''));
  await page.locator('#tab-candidates').click();
  await page.waitForFunction(() => document.querySelectorAll('.cv-panel .entry').length === 200);
  timings.candidatesMs = Math.round(performance.now() - released);
  // AC-318: one typed character to the filtered list.
  timings.searchKeystrokeMs = await page.evaluate(() => new Promise((resolve) => {
    const input = document.querySelector('.cv-panel input[type=search]');
    const list = document.querySelector('.cv-panel .body');
    let start = 0;
    new MutationObserver((_, observer) => { if (list.querySelectorAll('.entry').length < 200) { observer.disconnect(); requestAnimationFrame(() => resolve(Math.round(performance.now() - start))); } }).observe(list, { subtree: true, childList: true });
    start = performance.now();
    input.value = '7';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  await session.close();
});

/** The German string set of SPEC-04 (test data for AC-359–361 only), put over the rendered English labels. */
const GERMAN = [
  [/^Department$/, 'Abteilung'], [/^Current week$/, 'Aktuelle Woche'], [/^Today$/, 'Heute'], [/Week (\d+)/, 'Woche $1'],
  [/^Coverage$/, 'Besetzung'], [/^assigned \/ required$/, 'zugewiesen / benötigt'], [/^Staffing gaps$/, 'Offene Stellen'], [/^in (\d+) of (\d+) shifts$/, 'in $1 von $2 Schichten'],
  [/^Planned workload$/, 'Geplante Arbeitszeit'], [/^planned, not worked$/, 'geplant, nicht geleistet'], [/^Staff above the weekly limit$/, 'Über der 40-Std.-Grenze'], [/^over 40 h per week$/, 'pro Berliner Kalenderwoche'],
  [/^Weekly shift plan$/, 'Wöchentlicher Schichtplan'], [/^Early$/, 'Frühschicht'], [/^Late$/, 'Spätschicht'], [/^Night$/, 'Nachtschicht'], [/^Covered$/, 'Besetzt'], [/^Gap (\d+)$/, 'Unterbesetzt 12'], [/^No shift$/, 'Keine Schicht'],
  [/^Team hours$/, 'Teamstunden'], [/^This week \(\d+\) · most loaded first$/, 'Diese Woche (83) · höchste Auslastung zuerst'], [/^No hours this week \(\d+\) · A–Z$/, 'Keine Stunden diese Woche (13) · A–Z'],
  [/^Assigned \(\d+\)$/, 'Zugewiesen (24)'], [/^Candidates \(\d+\)$/, 'Verfügbare Personen (32)'], [/^Search .* by name$/, 'Nach Namen suchen'], [/^View candidates$/, 'Verfügbare Personen anzeigen'], [/^(\d+) free slots?$/, '24 freie Plätze'],
  [/^Berlin time \(CET\)$/, 'Berliner Zeit (MEZ)'], [/^Shift coverage$/, 'Schichtbesetzung'], [/^Night shift · Monday$/, 'Nachtschicht · Montag'], [/^30 Nov 22:00 – 1 Dec 06:00 CET · 8 h$/, '30. Nov. 22:00 – 1. Dez. 06:00 MEZ · 8 Std.'],
  [/^For schedule work, use a tablet or a computer\.$/, 'Für die Planung nutzen Sie ein Tablet oder einen Computer.'],
];
const germanise = (page) => page.evaluate((entries) => {
  const rules = entries.map(([source, target]) => [new RegExp(source), target]);
  const translate = (value) => { const trimmed = value.trim(); for (const [rule, target] of rules) if (rule.test(trimmed)) return value.replace(trimmed, trimmed.replace(rule, target)); return value; };
  let changed = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) { const next = translate(node.nodeValue); if (next !== node.nodeValue) { node.nodeValue = next; changed += 1; } }
  for (const input of document.querySelectorAll('input[placeholder]')) input.placeholder = translate(input.placeholder);
  return changed;
}, GERMAN.map(([rule, target]) => [rule.source, target]));

/** Text cut off by its own box, apart from the truncations that AC-308 and SPEC-03-AC-15 and -72 permit. */
const clipped = (page) => page.evaluate(() => [...document.querySelectorAll('body *')].filter((node) => {
  if (!node.getClientRects().length || node.closest('.sr, .skip, .cdk-visually-hidden, .cdk-live-announcer-element, .short, header .name, header h1, select, svg') || node.classList.contains('label') && node.closest('header')) return false;
  if (![...node.childNodes].some((child) => child.nodeType === 3 && child.nodeValue.trim())) return false;
  const style = getComputedStyle(node);
  const cutX = node.scrollWidth > node.clientWidth + 1 && style.overflowX !== 'visible' && !['auto', 'scroll'].includes(style.overflowX);
  const rect = node.getBoundingClientRect();
  let outside = false;
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    const s = getComputedStyle(parent);
    if (['auto', 'scroll'].includes(s.overflowX)) break;
    if (s.overflowX !== 'visible' && rect.right > parent.getBoundingClientRect().right + 1) { outside = true; break; }
  }
  return cutX || outside || rect.right > document.documentElement.clientWidth + 1 && !node.closest('.scroller');
}).map((node) => `${node.tagName.toLowerCase()}.${node.className}: ${node.textContent.trim().slice(0, 40)}`));
const overflowing = (page) => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('app-calendar-region, .scroller, .cv-panel, .cv-panel .body, app-drawer .sheet, app-phone-overview')]
  .filter((node) => node.getClientRects().length && node.scrollWidth > node.clientWidth + 1).map((node) => `${node.tagName.toLowerCase()}.${node.className} ${node.scrollWidth}>${node.clientWidth}`));

for (const [width, height] of [[1280, 800], [1024, 768], [360, 800]]) {
  await check(['AC-359', 'AC-360', ...(width >= 1024 ? ['AC-361'] : [])], `German strings at ${width}x${height}: nothing clipped, no horizontal overflow, interval on one line`, async () => {
    const problems = [];
    const views = width >= 1024
      ? [['team hours', async (page) => { if (width < 1280) await page.locator('.teamhours').click(); await page.locator('app-team-hours .entry').first().waitFor(); }],
         ['assigned', async (page) => { await page.locator(`[data-shift-id="${NIGHT}"]`).click(); await page.locator('app-shift-details .entry .bar').first().waitFor(); }],
         ['candidates', async (page) => { await page.locator(`[data-shift-id="${NIGHT}"]`).click(); await page.locator('#tab-candidates', { hasText: '(' }).click(); await page.locator('#g-eligible').waitFor(); }]]
      : [['phone', async (page) => { await page.locator('app-phone-overview .head').first().click(); await page.locator('app-phone-overview .detail').waitFor(); }]];
    for (const [name, prepare] of views) {
      const session = await open(browser, base, { width, height, target: {} });
      const { page } = session;
      await loaded(page);
      await prepare(page);
      assert.ok(await germanise(page) > 10, 'the string set replaced the labels');
      problems.push(...(await clipped(page)).map((text) => `${name} clipped ${text}`), ...(await overflowing(page)).map((text) => `${name} overflow ${text}`));
      if (width >= 1024 && name === 'assigned') {
        const lines = await page.locator('app-shift-details .when').evaluate((node) => Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight)));
        if (lines !== 1) problems.push(`interval takes ${lines} lines`);
      }
      await session.close();
    }
    assert.deepEqual(problems, []);
  });
}

await browser.close();
console.log(`Timings on 200 employees and 21 shifts (non-blocking targets 1000 / 500 / 200 ms): ${JSON.stringify(timings)}`);
report(browserMockIds('specs/2026-12-03-shift-coverage-read.md', 'SPEC-04').filter((id) => ['AC-316', 'AC-318', 'AC-319', 'AC-320', 'AC-359', 'AC-360', 'AC-361'].includes(id)));
