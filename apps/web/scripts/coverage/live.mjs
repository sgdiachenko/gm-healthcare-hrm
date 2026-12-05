// SPEC-04 coverage flow against the live demo API (evidence mode: browser-live). Needs the demo stack:
// `docker compose --profile demo up --build -d web-demo`. Reads only; it changes no data. Synthetic accounts.
import assert from 'node:assert/strict';
import { CARDIOLOGY, ICU, NEXT_WEEK, NIGHT, WEEK, check, coverageUrl, data, launch, report } from './support.mjs';

const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4200/';
const PASSWORD = 'demo-pass-2026';
const browser = await launch();

async function visit(body) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const seen = { errors: [], reads: [] };
  context.on('page', (opened) => opened.on('pageerror', (error) => seen.errors.push(error.message)));
  page.on('pageerror', (error) => seen.errors.push(error.message));
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.pathname.startsWith('/api/v1/') && !url.pathname.startsWith('/api/v1/auth/')) seen.reads.push({ path: url.pathname.slice(7), status: response.status(), response });
  });
  try {
    await body(page, seen, context);
    assert.deepEqual(seen.errors, [], 'no page errors');
  } finally { await context.close(); }
}

const signInHeading = (page) => page.getByRole('heading', { name: 'Sign in', exact: true });
async function signIn(page, username) {
  await signInHeading(page).waitFor();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
const calendar = (page) => page.locator('app-shift-element').first().waitFor();
const params = (page) => Object.fromEntries(new URL(page.url()).searchParams);
const pathAndQuery = (page) => { const url = new URL(page.url()); return url.pathname + url.search; };
const wanted = (target) => { const url = new URL(target); return url.pathname + url.search; };
const mainText = async (page) => ((await page.locator('body').textContent()) ?? '').replace(/\s+/g, ' ');
const nightLink = coverageUrl(base, { shift: NIGHT });
/** Ends the server session from a second tab, so the first one learns of it only through a real 401. */
async function endSession(context) {
  const other = await context.newPage();
  await other.goto(new URL('home', base).href);
  await other.getByRole('button', { name: 'Sign out' }).click();
  await signInHeading(other).waitFor();
  await other.close();
}
/** The department options and the body of the `listDepartments` read that fed them. */
async function departments(page, seen) {
  const read = seen.reads.findLast((entry) => entry.path === '/departments' && entry.status === 200);
  const body = await read.response.json();
  // One permitted department is shown as text, not as a selector (AC-368).
  const only = page.locator('.cv-dept.one .name');
  if (await only.count()) return { body, options: [(await only.innerText()).trim()] };
  await page.locator('.cv-dept mat-select').click();
  const options = (await page.locator('.cv-dept-panel mat-option').allInnerTexts()).map((name) => name.trim());
  await page.keyboard.press('Escape');
  return { body, options };
}

await check(['SPEC-02-AC-42', 'SPEC-02-AC-40', 'SPEC-03-AC-3', 'AC-124', 'AC-117'], 'a deep link asks for sign-in without the shell, then opens that shift with the seeded night coverage', () => visit(async (page) => {
  await page.goto(nightLink);
  await signInHeading(page).waitFor();
  assert.equal(new URL(page.url()).pathname, '/sign-in');
  assert.equal(await page.locator('app-shell header, app-coverage-page').count(), 0, 'no shell header and no content while unauthenticated');
  await signIn(page, 'mara');
  await calendar(page);
  assert.equal(pathAndQuery(page), wanted(nightLink));
  const panel = page.locator('app-shift-details');
  await panel.getByText('2 / 3 · 1 free').waitFor();
  const element = ((await page.locator(`[data-shift-id="${NIGHT}"]`).textContent()) ?? '').replace(/\s+/g, ' ');
  assert.match(element, /2 \/ 3.*Gap 1/);
  await page.getByRole('tab', { name: 'Assigned (2)' }).click();
  await panel.getByText('David Wagner').waitFor();
  await panel.getByText('Greta Neumann').waitFor();
  assert.equal(await panel.locator('ul.list > li').count(), 2);
}));

await check(['AC-367', 'AC-368'], 'the department field shows exactly what listDepartments returns: a selector for two departments, text for one', async () => {
  for (const [username, ids] of [['mara', [ICU]], ['noah', [CARDIOLOGY, ICU]], ['lena', [CARDIOLOGY]]]) await visit(async (page, seen) => {
    await page.goto(new URL('coverage', base).href);
    await signIn(page, username);
    await page.locator('app-week-summary').first().waitFor();
    const { body, options } = await departments(page, seen);
    assert.equal(await page.locator('.cv-dept mat-select').count(), ids.length > 1 ? 1 : 0, username);
    assert.deepEqual(options, body.map((department) => department.name), username);
    assert.deepEqual(body.map((department) => department.id).sort(), [...ids].sort(), username);
  });
});

await check(['AC-42', 'AC-41', 'SPEC-02-AC-40'], 'the URL carries department, week and shift through reload, history and a shared link; the demo build opens the demo week', () => visit(async (page, seen, context) => {
  await page.clock.setFixedTime(new Date('2027-03-17T09:00:00Z'));
  await page.goto(new URL('coverage', base).href);
  await signIn(page, 'mara');
  await calendar(page);
  assert.deepEqual(params(page), { department: ICU, week: WEEK }, 'a date outside the demo week still opens it');
  await page.locator(`[data-shift-id="${NIGHT}"]`).click();
  await page.locator('app-shift-details').getByRole('tab', { name: 'Assigned (2)' }).waitFor();
  const selected = { department: ICU, week: WEEK, shift: NIGHT };
  assert.deepEqual(params(page), selected);
  await page.reload();
  await calendar(page);
  await page.locator('app-shift-details').getByRole('tab', { name: 'Assigned (2)' }).waitFor();
  assert.deepEqual(params(page), selected, 'reload');
  // Selection changes replace the history entry (AC-122), so history returns to the page from another route.
  await page.locator('header a[href="/home"]').first().click();
  await page.getByRole('heading', { name: 'Welcome, Mara Klein (demo)' }).waitFor();
  await page.goBack();
  await page.locator('app-shift-details').getByRole('tab', { name: 'Assigned (2)' }).waitFor();
  assert.deepEqual(params(page), selected, 'history back');
  await page.goForward();
  await page.getByRole('heading', { name: 'Welcome, Mara Klein (demo)' }).waitFor();
  await page.goBack();
  await page.locator('app-shift-details').getByRole('tab', { name: 'Assigned (2)' }).waitFor();
  assert.deepEqual(params(page), selected, 'history back after forward');
  const shared = await context.newPage();
  await shared.goto(nightLink);
  await shared.locator('app-shift-details').getByRole('tab', { name: 'Assigned (2)' }).waitFor();
  assert.equal(pathAndQuery(shared), wanted(nightLink), 'shared link');
}));

/** Answers the next session read with a 503; every other request, and the retry, reaches the live API. */
const failNextSessionRead = (page) => page.route('**/api/v1/auth/session', (route) => route.fulfill({ status: 503, contentType: 'application/problem+json', json: { type: 'about:blank', title: 'Unavailable', status: 503, code: 'SERVICE_TEMPORARILY_UNAVAILABLE', traceId: 'feedbeef0123456789abcdef01234567' } }), { times: 1 });

await check(['SPEC-02-AC-42'], 'a deep link whose session read fails keeps the route when the retry answers 401 (first read intercepted)', () => visit(async (page) => {
  await failNextSessionRead(page);
  await page.goto(nightLink);
  await page.getByRole('button', { name: 'Retry' }).first().click();
  await signInHeading(page).waitFor();
  await signIn(page, 'mara');
  await calendar(page);
  assert.equal(pathAndQuery(page), wanted(nightLink));
}));

await check(['SPEC-02-AC-40'], 'a session retry on sign-in that answers 200 opens the retained route (read after login intercepted)', () => visit(async (page) => {
  await page.goto(nightLink);
  await signInHeading(page).waitFor();
  await failNextSessionRead(page);
  await signIn(page, 'mara');
  await page.getByRole('button', { name: 'Retry' }).click();
  await calendar(page);
  assert.equal(pathAndQuery(page), wanted(nightLink));
}));

await check(['AC-110', 'AC-124', 'SPEC-02-AC-24', 'SPEC-02-AC-43'], 'a session that ended on /coverage: the next read is 401, nothing of the department stays, sign-in returns there', () => visit(async (page, seen, context) => {
  await page.goto(nightLink);
  await signIn(page, 'mara');
  await page.locator('app-shift-details').getByText('David Wagner').waitFor();
  await endSession(context);
  await page.getByRole('button', { name: 'Next week' }).click();
  await signInHeading(page).waitFor();
  assert.ok(seen.reads.some((entry) => entry.status === 401), 'the server answered a protected read with 401');
  assert.doesNotMatch(await mainText(page), /David Wagner|Intensive Care|Mara Klein/);
  await signIn(page, 'mara');
  await page.getByText('Week 50').first().waitFor();
  assert.deepEqual(params(page), { department: ICU, week: NEXT_WEEK });
}));

await check(['SPEC-02-AC-43', 'AC-124'], 'a session revalidation that finds no session retains the coverage URL (tab activation is dispatched)', () => visit(async (page, seen, context) => {
  await page.goto(nightLink);
  await signIn(page, 'mara');
  await page.locator('app-shift-details').getByText('David Wagner').waitFor();
  await endSession(context);
  // Headless Chromium keeps every page visible and focused, so the activation event is dispatched; the read is real.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await signInHeading(page).waitFor();
  await signIn(page, 'mara');
  await page.locator('app-shift-details').getByText('David Wagner').waitFor();
  assert.equal(pathAndQuery(page), wanted(nightLink));
}));

await check(['AC-125', 'AC-124'], 'a user without ICU scope who signs in on the return sees not-available and no ICU data, cached data included', () => visit(async (page, seen, context) => {
  await page.goto(nightLink);
  await signIn(page, 'mara');
  await page.locator('app-shift-details').getByText('David Wagner').waitFor();
  await endSession(context);
  await page.getByRole('button', { name: 'Next week' }).click();
  await signInHeading(page).waitFor();
  const before = seen.reads.length;
  await signIn(page, 'lena');
  await page.getByRole('alert').filter({ hasText: 'This department or shift is not available.' }).waitFor();
  assert.equal(params(page).department, ICU, 'the retained URL was opened');
  assert.equal(await page.locator('app-week-summary, app-calendar-region, app-shift-details, app-team-hours').count(), 0);
  assert.doesNotMatch(await mainText(page), /Intensive Care|David Wagner|Greta Neumann/);
  const names = data.employees.map((employee) => employee.displayName);
  const shown = await mainText(page);
  assert.deepEqual(names.filter((name) => shown.includes(name)), []);
  assert.deepEqual(seen.reads.slice(before).filter((entry) => entry.path.includes(ICU) || entry.path.includes(NIGHT)).map((entry) => entry.status).filter((status) => status === 200), [], 'no ICU read succeeded');
}));

await browser.close();
report();
