// SPEC-06-AC-104 (and AC-24, AC-27 in the browser): removing an assignment against the live API (evidence mode: browser-live).
// It WRITES. It needs a demo stack of its own with a fresh database, and an API whose clock is before the seeded night
// shift (the seed holds only 30 Nov and 7 Dec 2026, and BR-013 refuses a started shift), for example the stack of the
// header of `confirm-live.mjs` with a throwaway compose override that runs the API under libfaketime (not in the repository):
//   HRM_WEB_PORT=4210 HRM_DEMO_PG_PORT=5443 docker compose -p hrm-removal -f compose.yaml -f <override> --profile demo up --build -d web-demo
// The page's own clock is fixed before the shift as well. A second run needs a new project name. Synthetic accounts.
import assert from 'node:assert/strict';
import { NIGHT, check, coverageUrl, launch, report } from './support.mjs';

const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4210/';
const PASSWORD = 'demo-pass-2026';
const NOW = process.env.HRM_LIVE_NOW ?? '2026-11-29T09:30:00Z';
const browser = await launch();
const flat = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();
const nightLink = coverageUrl(base, { shift: NIGHT });
const number = (text, at = 0) => Number(text.replace(/,/g, '').match(/\d+/g)[at]);

async function signIn(page) {
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
const figures = async (page) => (await page.locator('app-week-summary .val').allInnerTexts()).map((v) => v.replace(/\s+/g, ' ').trim());
const panel = (page) => page.locator('app-shift-details');
const reviewRemoval = async (page, name) => {
  await page.getByRole('radio', { name: new RegExp(name) }).check();
  await page.locator('app-confirm-card:not([inert]) button.review').click();
  await page.getByRole('dialog').waitFor();
};
const pickReason = async (page, label) => {
  await page.getByRole('combobox', { name: 'Reason, required' }).click();
  await page.getByRole('option', { name: label }).click();
};

const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const open = async () => {
  const tab = await context.newPage();
  tab.setDefaultTimeout(10000);
  await tab.clock.setFixedTime(new Date(NOW));
  return tab;
};
const page = await open();
const removals = [];
const errors = [];
const watch = (tab) => {
  tab.on('pageerror', (error) => errors.push(error.message));
  tab.on('response', (r) => { if (r.request().method() === 'POST' && /\/removal$/.test(new URL(r.url()).pathname)) removals.push(r.status()); });
};
watch(page);

await check(['AC-104', 'AC-24', 'AC-27'], 'review and confirm a removal: the person leaves Assigned, the figures follow, they appear in Candidates; a second review of the removed assignment is answered "Shift not available"; re-assigning works', async () => {
  await page.goto(nightLink);
  await signIn(page);
  await panel(page).getByText('2 / 3 · 1 free').waitFor();
  await page.locator('app-week-summary .val', { hasText: ' h' }).waitFor();
  const [coverBefore, gapsBefore, hoursBefore] = await figures(page);
  // A second tab reviews the same removal before the first confirmation, so that its own confirmation is stale.
  const second = await open();
  watch(second);
  await second.goto(nightLink);
  await panel(second).getByText('2 / 3 · 1 free').waitFor();
  await reviewRemoval(page, 'David Wagner');
  await pickReason(page, 'Unavailable');
  await reviewRemoval(second, 'David Wagner');
  await pickReason(second, 'Mistaken assignment');

  await page.getByRole('button', { name: 'Confirm removal' }).click();
  await page.getByText('David Wagner is removed').waitFor();
  await panel(page).getByText('1 / 3 · 2 free').waitFor();
  assert.equal(await page.getByRole('radio', { name: /David Wagner/ }).count(), 0, 'gone from Assigned');
  // From the live reads after a reload: one place fewer assigned, one more open, eight planned hours fewer.
  await page.reload();
  await page.locator('app-week-summary .val', { hasText: ' h' }).waitFor();
  const [cover, gaps, hours] = await figures(page);
  assert.equal(number(cover), number(coverBefore) - 1, `${coverBefore} → ${cover}`);
  assert.equal(number(hours), number(hoursBefore) - 8, `${hoursBefore} → ${hours}`);
  assert.ok(number(gaps) >= number(gapsBefore), `${gapsBefore} → ${gaps}`);
  await page.getByRole('tab', { name: /^Candidates/ }).click();
  await page.getByRole('radio', { name: /David Wagner/ }).waitFor();

  // The assignment is removed: the server answers 404, the same as for an unknown one (SPEC-06-AC-7, AC-122).
  await second.getByRole('button', { name: 'Confirm removal' }).click();
  await second.getByText('Shift not available').waitFor();
  assert.equal(await second.getByRole('dialog').count(), 0);
  assert.deepEqual(removals, [201, 404]);
  await second.close();

  // Assigning the same person again after a removal is allowed (the partial unique index counts active assignments only).
  await page.getByRole('radio', { name: /David Wagner/ }).check();
  await page.locator('app-confirm-card:not([inert]) button.review').click();
  await page.getByRole('button', { name: 'Confirm assignment' }).click();
  await page.getByText('David Wagner is assigned').waitFor();
  await panel(page).getByText('2 / 3 · 1 free').waitFor();
});

await check(['AC-26'], 'a change of the shift between review and confirmation: version conflict, "Updated" figures, and the second confirmation removes', async () => {
  await page.getByRole('tab', { name: /^Assigned/ }).click();
  const second = await open();
  watch(second);
  await second.goto(nightLink);
  await panel(second).getByText('2 / 3 · 1 free').waitFor();
  await reviewRemoval(second, 'Greta Neumann');
  await pickReason(second, 'Unavailable');
  // The first tab changes the shift (one more person assigned), so the second tab's version is stale.
  await page.getByRole('tab', { name: /^Candidates/ }).click();
  await page.getByRole('radio').first().check();
  await page.locator('app-confirm-card:not([inert]) button.review').click();
  await page.getByRole('button', { name: 'Confirm assignment' }).click();
  await panel(page).getByText('3 / 3 · covered').waitFor();
  await second.getByRole('button', { name: 'Confirm removal' }).click();
  await second.getByText('The shift changed. Nothing was removed.').waitFor();
  assert.ok((await second.locator('app-remove-window app-confirm-table .tag').count()) > 0, 'changed figures are tagged');
  assert.equal(removals.at(-1), 409);
  await second.getByRole('button', { name: 'Confirm removal' }).click();
  await second.getByText('Greta Neumann is removed').waitFor();
  assert.equal(removals.at(-1), 201);
  await second.close();
});

assert.deepEqual(errors, []);
await browser.close();
report();
