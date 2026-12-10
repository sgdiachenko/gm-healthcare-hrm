import assert from 'node:assert/strict';
import { chromium } from 'playwright';

/** SPEC-02-AC-60: every refusal is the shared error message, with the title and text of the R4 table. */
async function refusal(page, title, text) {
  const message = page.locator('app-inline-message', { hasText: title });
  await message.waitFor();
  assert.deepEqual(await message.evaluate((host) => {
    const css = (element) => getComputedStyle(element);
    const heading = host.querySelector('b');
    const body = host.querySelector('.text');
    const icon = host.querySelector('svg').getBoundingClientRect();
    return {
      role: host.getAttribute('role'),
      title: heading.textContent,
      text: body.textContent,
      icon: [icon.width, icon.height],
      heading: [css(heading).fontSize, css(heading).lineHeight, css(heading).color],
      body: [css(body).fontSize, css(body).lineHeight, css(body).color],
      box: [css(host).borderTopWidth, css(host).borderTopColor, css(host).backgroundColor, css(host).borderTopLeftRadius],
    };
  }), {
    role: 'alert', title, text, icon: [18, 18],
    heading: ['14px', '20px', 'rgb(23, 35, 52)'],
    body: ['13px', '18px', 'rgb(51, 66, 86)'],
    box: ['1px', 'rgb(245, 194, 189)', 'rgb(254, 243, 242)', '8px'],
  });
}

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
});
try {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 320, height: 700 } });
  const page = await context.newPage();
  let csrfFails = true;
  let loginFails = true;
  let logoutFails = true;
  let authenticated = false;
  let releasePendingLogin;
  let pendingLoginStarted;
  const pendingLogin = new Promise((resolve) => { pendingLoginStarted = resolve; });
  let pendingLoginCount = 0;
  const principal = { userId: 'd5000000-0000-4000-8000-000000000001', displayName: 'Mara Klein (demo)', roles: ['STAFFING_MANAGER'] };
  await page.route('**/api/v1/auth/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (process.env.HRM_DEBUG_AUTH) console.log('Intercepted', path);
    if (path.endsWith('/csrf')) {
      if (csrfFails) { csrfFails = false; await route.fulfill({ status: 503, json: { code: 'SERVICE_TEMPORARILY_UNAVAILABLE' } }); }
      else await route.fulfill({ status: 204 });
    } else if (path.endsWith('/login')) {
      if (loginFails) { loginFails = false; await route.fulfill({ status: 403, json: { code: 'CSRF_INVALID' } }); }
      else {
        pendingLoginCount++;
        pendingLoginStarted();
        await new Promise((resolve) => { releasePendingLogin = resolve; });
        authenticated = true;
        await route.fulfill({ status: 204 });
      }
    } else if (path.endsWith('/session')) {
      if (authenticated) await route.fulfill({ status: 200, json: principal });
      else await route.fulfill({ status: 401, json: { code: 'AUTHENTICATION_REQUIRED' } });
    }
    else if (path.endsWith('/logout')) {
      if (logoutFails) { logoutFails = false; await route.fulfill({ status: 503, json: { code: 'SERVICE_TEMPORARILY_UNAVAILABLE' } }); }
      else { authenticated = false; await route.fulfill({ status: 204 }); }
    } else await route.abort();
  });
  await page.goto(process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4201/');
  try { await page.getByText('Your session status could not be confirmed.').waitFor({ timeout: 8000 }); }
  catch (error) { console.error('Page:', await page.locator('body').innerText()); throw error; }
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill('demo-pass-2026');
  await page.getByLabel('Password', { exact: true }).press('Enter');
  await refusal(page, 'Your security token expired', 'It has been refreshed. Select Sign in to retry.');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'password', 'server feedback must not move keyboard focus');
  assert.equal(await page.locator('app-coverage-page').count(), 0);
  const submitButton = page.locator('button.primary-button');
  const placed = await submitButton.boundingBox();
  const note = await page.locator('.demo-note').boundingBox();
  await submitButton.dblclick();
  await pendingLogin;
  assert.equal(await page.getByRole('button', { name: 'Signing in…' }).isDisabled(), true);
  await page.locator('form [role=status]').getByText('Signing in…').waitFor({ state: 'attached' });
  // Nothing moves: the pending state is only in the button, and the earlier failure stays until the answer.
  assert.deepEqual(await submitButton.boundingBox(), placed, 'the button must not move');
  assert.deepEqual(await page.locator('.demo-note').boundingBox(), note, 'nothing below it must move');
  assert.equal(await page.getByText('Your security token expired').count(), 1);
  await submitButton.click({ force: true });
  await page.getByLabel('Password', { exact: true }).press('Enter');
  assert.equal(pendingLoginCount, 1, 'pending sign-in must not send a second POST');
  releasePendingLogin();
  await page.locator('header .who[aria-label^="Mara Klein (demo)"]').waitFor();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('heading', { name: 'Could not confirm sign-out' }).waitFor();
  assert.equal(await page.getByText('Mara Klein (demo)').count(), 0);
  await page.goBack();
  await page.getByRole('heading', { name: 'Could not confirm sign-out' }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/coverage', 'unconfirmed sign-out must keep the retry route visible');
  await page.getByRole('button', { name: 'Retry sign-out' }).click();
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  assert.ok(width.scroll <= width.client, '320px form must not overflow horizontally');
  const faultContext = await browser.newContext({ serviceWorkers: 'block' });
  const faultPage = await faultContext.newPage();
  let sessionFails = true;
  const refusals = [
    { status: 401, json: { code: 'AUTHENTICATION_FAILED' } },
    { status: 403, json: { code: 'ACCESS_DENIED' } },
    { status: 503, json: { code: 'SERVICE_TEMPORARILY_UNAVAILABLE' } },
  ];
  await faultPage.route('**/api/v1/auth/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/csrf')) await route.fulfill({ status: 204 });
    else if (path.endsWith('/session')) {
      if (sessionFails) { sessionFails = false; await route.fulfill({ status: 503, json: { code: 'SERVICE_TEMPORARILY_UNAVAILABLE' } }); }
      else await route.fulfill({ status: 401, json: { code: 'AUTHENTICATION_REQUIRED' } });
    } else if (path.endsWith('/login')) await route.fulfill(refusals.shift());
    else await route.abort();
  });
  await faultPage.goto(process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4201/coverage');
  await faultPage.getByText('Connection unavailable').waitFor();
  await faultPage.getByRole('button', { name: 'Retry' }).click();
  await faultPage.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await faultPage.getByLabel('Username').fill('mara');
  await faultPage.getByLabel('Password', { exact: true }).fill('demo-pass-2026');
  const signIn = faultPage.getByRole('button', { name: 'Sign in', exact: true });
  await signIn.click();
  await refusal(faultPage, 'Sign-in failed', 'Check your username and password, then try again.');
  await signIn.click();
  await refusal(faultPage, 'Access denied', 'Sign-in is not allowed. Contact your administrator if you need access.');
  await signIn.click();
  await refusal(faultPage, 'The service is unavailable', 'Your sign-in status could not be confirmed.');
  await faultPage.getByRole('button', { name: 'Retry' }).click();
  await faultPage.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  assert.equal(await faultPage.getByLabel('Username').inputValue(), 'mara', 'AC-62: the username stays after Retry');
  assert.equal(await faultPage.getByLabel('Password', { exact: true }).inputValue(), 'demo-pass-2026', 'AC-62: the password stays after Retry');
  await faultContext.close();
  console.log('Browser mock errors passed: bootstrap, session and login faults; CSRF retry, pending guard, uncertain logout route protection, 320px reflow.');
} finally { await browser.close(); }
