// SPEC-05-AC-57 and AC-71: confirming an assignment against the live API (evidence mode: browser-live).
// It WRITES, and an assignment cannot be removed, so it needs a demo stack of its own with a fresh database:
//   HRM_WEB_PORT=4210 HRM_DEMO_PG_PORT=5443 docker compose -p hrm-confirm --profile demo up --build -d web-demo
// A second run needs a new project name. Synthetic accounts.
import assert from 'node:assert/strict';
import { ICU, NIGHT, WEEK, check, coverageUrl, launch, report, shiftId } from './support.mjs';

const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4210/';
const PASSWORD = 'demo-pass-2026';
const FRIDAY_EARLY = shiftId('5');
const browser = await launch();
const flat = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();
const nightLink = coverageUrl(base, { shift: NIGHT });

async function signIn(page) {
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
/** Chooses the first eligible candidate (or the named one) and opens the review; returns the name. */
async function review(page, name) {
  await page.getByRole('tab', { name: /^Candidates/ }).click();
  const radio = name ? page.getByRole('radio', { name: new RegExp(name) }) : page.getByRole('radio').first();
  await radio.check();
  // The button carries no name; the chosen one's is its accessible description (SPEC-05-AC-91).
  const action = page.locator('app-confirm-card:not([inert]) button.review');
  const chosen = await action.evaluate((button) => document.getElementById(button.getAttribute('aria-describedby')).textContent);
  await action.click();
  await page.getByRole('dialog').waitFor();
  return chosen;
}
const confirm = (page) => page.getByRole('button', { name: 'Confirm assignment' }).click();
const figures = async (page) => (await page.locator('app-week-summary .val').allInnerTexts()).map((v) => v.replace(/\s+/g, ' ').trim());

const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
page.setDefaultTimeout(10000);
const writes = [];
const errors = [];
const watch = (tab) => {
  tab.on('pageerror', (error) => errors.push(error.message));
  tab.on('response', (r) => { if (r.request().method() === 'POST' && /\/assignments$/.test(new URL(r.url()).pathname)) writes.push(r.status()); });
};
watch(page);

await check(['SPEC-05-AC-71'], 'choose, review and confirm: the person is assigned and the week shows the new values', async () => {
  await page.goto(nightLink);
  await signIn(page);
  await page.locator('app-shift-details').getByText('2 / 3 · 1 free').waitFor();
  await page.locator('app-week-summary .val', { hasText: ' h' }).waitFor();
  const [coverBefore, gapsBefore, hoursBefore] = await figures(page);
  // A second tab reviews the same shift before the first confirmation, so that its own confirmation is stale.
  const second = await context.newPage();
  watch(second);
  second.setDefaultTimeout(10000);
  await second.goto(nightLink);
  await second.locator('app-shift-details').getByText('2 / 3 · 1 free').waitFor();
  assert.equal(await review(page, 'Anna Becker'), 'Anna Becker');
  await review(second, 'Anna Becker');

  await confirm(page);
  await page.getByText('Anna Becker is assigned').waitFor();
  await page.locator('app-shift-details').getByText('3 / 3 · covered').waitFor();
  await page.getByRole('tab', { name: 'Assigned (3)' }).click();
  await page.locator('app-shift-details ul.list').getByText('Anna Becker').waitFor();
  // 8 more planned hours, one more assigned place, one gap fewer: from the live reads after a reload.
  await page.reload();
  await page.locator('app-week-summary .val', { hasText: ' h' }).waitFor();
  const [cover, gaps, hours] = await figures(page);
  const number = (text, at = 0) => Number(text.replace(/,/g, '').match(/\d+/g)[at]);
  assert.equal(number(cover), number(coverBefore) + 1, `${coverBefore} → ${cover}`);
  assert.equal(number(gaps), number(gapsBefore) - 1, `${gapsBefore} → ${gaps}`);
  assert.equal(number(hours), number(hoursBefore) + 8, `${hoursBefore} → ${hours}`);
  await page.getByRole('tab', { name: 'Assigned (3)' }).click();
  await page.locator('app-shift-details ul.list').getByText('Anna Becker').waitFor();

  await confirm(second);
  await second.getByRole('heading', { name: 'Shift already fully staffed' }).waitFor();
  assert.match(await flat(second.getByRole('dialog')), /Anna Becker was not assigned.*3 \/ 3 · covered/);
  assert.deepEqual(writes, [201, 409]);
  await second.close();
});

await check(['SPEC-05-AC-57'], 'a session that ended before the confirmation: sign-in, and back to the same coverage URL', async () => {
  const target = coverageUrl(base, { department: ICU, week: WEEK, shift: FRIDAY_EARLY });
  await page.goto(target);
  await page.locator('app-shift-details .status', { hasText: '1 free' }).waitFor();
  const name = await review(page);
  // The session cookie is gone; the CSRF cookie stays, so the write itself is what the server refuses.
  await context.clearCookies({ name: /SESSION/i });
  const refused = page.waitForResponse((r) => r.request().method() === 'POST' && /\/assignments$/.test(new URL(r.url()).pathname));
  await confirm(page);
  assert.equal((await refused).status(), 401);
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  assert.doesNotMatch((await page.locator('body').textContent()) ?? '', new RegExp(name));
  await signIn(page);
  await page.locator('app-shift-details .status', { hasText: '1 free' }).waitFor();
  const url = new URL(page.url());
  assert.equal(url.pathname + url.search, new URL(target).pathname + new URL(target).search);
  assert.equal(await page.getByRole('dialog').count(), 0);
});

assert.deepEqual(errors, []);
await browser.close();
report();
