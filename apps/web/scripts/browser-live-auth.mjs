import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
});
const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4201';
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const postHeaders = [];
  const authResponses = [];
  const browserMessages = [];
  page.on('console', (message) => browserMessages.push(message.text()));
  page.on('response', async (response) => {
    if (/\/api\/v1\/auth\//.test(response.url())) authResponses.push([response.request().method(), response.url(), response.status()]);
  });
  page.on('request', (request) => {
    if (/\/api\/v1\/auth\/(login|logout)$/.test(request.url())) {
      postHeaders.push(request.headers());
      if (process.env.HRM_DEBUG_AUTH) console.log('POST field names:', [...new URLSearchParams(request.postData() ?? '').keys()], 'Content-Type:', request.headers()['content-type'], 'CSRF header:', Boolean(request.headers()['x-xsrf-token']));
    }
  });
  await page.goto(`${base}/coverage`);
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  assert.equal(await page.getByText(/Live API mode|API mode|Mock data|Mock demo mode/).count(), 0, 'live must show no mode indicator on sign-in');
  await page.getByLabel('Username').fill('ida');
  await page.getByLabel('Password', { exact: true }).fill('demo-pass-2026');
  await page.getByLabel('Password', { exact: true }).press('Enter');
  await page.locator('app-inline-message[role=alert]', { hasText: 'Check your username and password, then try again.' }).waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'password', 'credential feedback must not move keyboard focus');
  const firstLoginAt = authResponses.findIndex(([method, url]) => method === 'POST' && url.endsWith('/login'));
  assert.ok(authResponses.slice(0, firstLoginAt).some(([method, url, status]) => method === 'GET' && url.endsWith('/csrf') && status === 204), 'CSRF bootstrap must precede the first login POST');
  const browserState = await page.evaluate(() => ({
    url: location.href,
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }));
  assert.ok(!browserState.url.includes('demo-pass-2026'));
  assert.deepEqual(browserState.local, []);
  assert.deepEqual(browserState.session, []);
  assert.ok(browserMessages.every((message) => !message.includes('demo-pass-2026')), 'browser console must not include credentials');
  await page.route('**/api/v1/auth/login', (route) => route.continue({
    headers: { ...route.request().headers(), 'x-xsrf-token': 'invalid-demo-token' },
  }), { times: 1 });
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill('demo-pass-2026');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByText('Your security token expired', { exact: true }).waitFor();
  assert.equal(postHeaders.length, 2, 'CSRF failure must not resubmit automatically');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  try { await page.locator('header .who[aria-label^=\"Mara Klein (demo)\"]').waitFor({ timeout: 8000 }); }
  catch (error) { console.error('Auth responses:', authResponses, 'Page:', await page.locator('body').innerText()); throw error; }
  await page.reload();
  await page.locator('header .who[aria-label^=\"Mara Klein (demo)\"]').waitFor();
  // SPEC-03-AC-17/-48: Live shows no mode indicator anywhere; the shell shows identity, the route title and one Sign out.
  assert.equal(await page.getByText(/Mock data|Mock demo mode|Live API mode|API mode/).count(), 0, 'live shell must not show a mode indicator');
  assert.equal((await page.locator('header h1').innerText()).trim(), 'Shift coverage');
  assert.equal(await page.title(), 'Shift coverage - GM HWM');
  assert.equal(await page.getByRole('button', { name: 'Sign out' }).count(), 1);
  const successAt = authResponses.findLastIndex(([method, url, status]) => method === 'POST' && url.endsWith('/login') && status === 204);
  assert.equal(authResponses[successAt + 1]?.[1].endsWith('/csrf'), true, 'successful login must refresh CSRF before session read');
  assert.equal(authResponses[successAt + 2]?.[1].endsWith('/session'), true, 'successful login must read the server session');
  assert.equal(postHeaders.length, 3);
  assert.ok(postHeaders.every((headers) => headers['x-xsrf-token']), 'login POSTs must contain CSRF header');
  assert.ok(postHeaders.every((headers) => headers['content-type']?.startsWith('application/x-www-form-urlencoded')), 'login POSTs must use form content type');
  await page.route('**/api/v1/auth/logout', (route) => route.continue({
    headers: { ...route.request().headers(), 'x-xsrf-token': 'invalid-demo-token' },
  }), { times: 1 });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('heading', { name: 'Could not confirm sign-out' }).waitFor();
  assert.equal(await page.getByText('Mara Klein (demo)').count(), 0);
  await page.getByRole('button', { name: 'Retry sign-out' }).click();
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  const logoutAt = authResponses.findLastIndex(([method, url, status]) => method === 'POST' && url.endsWith('/logout') && status === 204);
  assert.equal(authResponses[logoutAt + 1]?.[1].endsWith('/csrf'), true, 'confirmed logout must refresh CSRF');
  assert.ok(postHeaders[3]?.['x-xsrf-token'] && postHeaders[4]?.['x-xsrf-token'], 'logout POSTs must contain CSRF header');
  await page.goto(`${base}/coverage`);
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  const sessionAfterLogout = await page.evaluate(() => fetch('/api/v1/auth/session', { credentials: 'same-origin' }).then((response) => response.status));
  assert.equal(sessionAfterLogout, 401, 'logout must invalidate the server session');
  for (const [username, name, role] of [
    ['sara', 'Sara Wolf (demo)', 'STAFFING_MANAGER'],
    ['lena', 'Lena Berg (demo)', 'STAFFING_MANAGER'],
    ['noah', 'Noah Hahn (demo)', 'STAFFING_MANAGER'],
    ['timo', 'Timo Jung (demo)', 'DEPARTMENT_MANAGER'],
  ]) {
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password', { exact: true }).fill('demo-pass-2026');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.locator(`header .who[aria-label^="${name}"]`).waitFor();
    await page.locator(`header .who[aria-label$="${role === 'STAFFING_MANAGER' ? 'Staffing manager' : 'Department manager'}"]`).waitFor();
    if (username === 'sara') {
      await page.route('**/api/v1/auth/logout', (route) => route.abort('failed'), { times: 1 });
      await page.getByRole('button', { name: 'Sign out' }).click();
      await page.getByRole('heading', { name: 'Could not confirm sign-out' }).waitFor();
      assert.equal(await page.getByText(name).count(), 0, 'uncertain sign-out must hide principal data');
      const stillSignedIn = await page.evaluate(() => fetch('/api/v1/auth/session', { credentials: 'same-origin' }).then((response) => response.status));
      assert.equal(stillSignedIn, 200, 'aborted logout leaves server session active');
      await page.goBack();
      await page.getByRole('heading', { name: 'Could not confirm sign-out' }).waitFor();
      assert.equal(new URL(page.url()).pathname, '/coverage', 'browser Back must keep the uncertain logout recovery visible');
      await page.getByRole('button', { name: 'Retry sign-out' }).click();
      await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
      continue;
    }
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  }
  // SPEC-02-AC-22: the cookie session changes in another tab without a logout in this one. Headless Chromium keeps
  // every page visible and focused, so the tab activation event is dispatched; the session read and cookies are real.
  const activate = (tab, type) => tab.evaluate((eventType) => (eventType === 'focus' ? window : document).dispatchEvent(new Event(eventType)), type);
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill('demo-pass-2026');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.locator('header .who[aria-label^=\"Mara Klein (demo)\"]').waitFor();
  const other = await context.newPage();
  await other.goto(`${base}/coverage`);
  await other.locator('header .who[aria-label^=\"Mara Klein (demo)\"]').waitFor();
  await other.getByRole('button', { name: 'Sign out' }).click();
  await other.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await other.getByLabel('Username').fill('timo');
  await other.getByLabel('Password', { exact: true }).fill('demo-pass-2026');
  await other.getByRole('button', { name: 'Sign in', exact: true }).click();
  await other.locator('header .who[aria-label^=\"Timo Jung (demo)\"]').waitFor();
  await activate(page, 'focus');
  await page.locator('header .who[aria-label^=\"Timo Jung (demo)\"]').waitFor();
  assert.equal(await page.getByText('Mara Klein (demo)').count(), 0, 'the previous principal must not stay visible after a session switch');
  await other.getByRole('button', { name: 'Sign out' }).click();
  await other.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await activate(page, 'visibilitychange');
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/sign-in', 'an ended session must request reauthentication');
  assert.equal(await page.getByText('Timo Jung (demo)').count(), 0);
  await other.close();
  console.log('Browser live auth passed: six synthetic identities, generic denial, CSRF retry, session restore, logout, route protection and cross-tab session switch/end on tab activation.');
} finally {
  await browser.close();
}
