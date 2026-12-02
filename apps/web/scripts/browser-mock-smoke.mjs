import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const browserErrors = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  await page.goto(process.env.HRM_MOCK_URL ?? 'http://127.0.0.1:4200/');
  try {
    await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
    await page.locator('app-mock-pill .pill:visible').first().waitFor();
    assert.equal((await page.locator('app-mock-pill .pill:visible').first().textContent()).trim(), 'Mock data');
    await page.getByText('Session and responses are simulated. This demo does not prove persistence or authorization.').waitFor();
    assert.equal(await page.getByText('Mock demo mode').count(), 0, 'the old Mock demo mode label is gone');
    assert.equal(await page.title(), 'Sign in - GM HWM');
    assert.equal(await page.evaluate(async () => { await document.fonts.ready; return [document.fonts.check('400 16px Inter'), document.fonts.check('700 16px Inter'), [...document.fonts].some((face) => face.family.includes('Inter') && face.status === 'loaded')]; }).then((r) => r.every(Boolean)), true, 'self-hosted Inter is loaded');
    await page.getByText('Use your GM HWM username to plan and review shift coverage.', { exact: true }).waitFor();
    await page.getByText('Demo environment. All staff records are synthetic.').waitFor();
  } catch (error) {
    console.error('Browser errors:', browserErrors);
    console.error('Page text:', await page.locator('body').innerText());
    throw error;
  }
  const response = await page.evaluate(async () => {
    const result = await fetch('/api/v1/auth/csrf', { credentials: 'same-origin' });
    return {
      status: result.status,
      dataSource: result.headers.get('X-HRM-Data-Source'),
    };
  });
  assert.equal(response.status, 204);
  assert.equal(response.dataSource, 'mock');
  assert.equal(await page.getByLabel('Username').getAttribute('autocomplete'), 'username');
  assert.equal(await page.getByLabel('Password', { exact: true }).getAttribute('autocomplete'), 'current-password');
  assert.equal(await page.getByLabel('Username').getAttribute('placeholder'), 'Enter your username');
  assert.equal(await page.getByLabel('Password', { exact: true }).getAttribute('placeholder'), 'Enter your password');
  assert.equal(await page.locator('.brand-art img').getAttribute('alt'), '');
  assert.ok(await page.locator('.form-foot').evaluate((foot) => innerHeight - foot.getBoundingClientRect().bottom < 60), 'desktop copyright should sit at the bottom');
  await page.getByLabel('Username').focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'password');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Show password');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByText('Enter your username.').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('type')), 'submit', 'validation should not move focus');
  await page.getByLabel('Username').fill('x'.repeat(101));
  await page.getByLabel('Password', { exact: true }).fill('demo-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  try { await page.getByText('Username must be 100 characters or fewer.').waitFor({ timeout: 5000 }); }
  catch (error) { console.error('Validation page:', await page.locator('body').innerText()); throw error; }
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill('x'.repeat(201));
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByText('Password must be 200 characters or fewer.').waitFor();
  await page.getByRole('button', { name: 'Show password' }).click();
  await page.waitForFunction(() => document.querySelector('#password')?.type === 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await page.waitForFunction(() => document.querySelector('#password')?.type === 'password');
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill('demo-password');
  await page.getByLabel('Password', { exact: true }).press('Enter');
  await page.getByRole('heading', { name: /Welcome/ }).waitFor();
  await page.locator('header app-mock-pill .pill').waitFor();
  assert.equal((await page.locator('header h1').innerText()).trim(), 'Home');
  assert.equal(await page.title(), 'Home - GM HWM');
  // SPEC-03 shell acceptance (browser-mock, presentation only).
  assert.equal(await page.locator('header').count(), 1, 'one banner');
  assert.equal(await page.locator('main').count(), 1, 'one main');
  assert.equal(await page.locator('nav').count(), 0, 'no navigation until a second destination exists');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'page-title', 'focus moves to the page heading after navigation');
  const header = await page.evaluate(() => {
    const element = document.querySelector('header');
    return { height: element.getBoundingClientRect().height, position: getComputedStyle(element).position, scrollPadding: getComputedStyle(document.documentElement).scrollPaddingTop };
  });
  assert.equal(Math.round(header.height), 52, 'header is 52 px');
  assert.equal(header.position, 'sticky', 'header is sticky');
  assert.equal(header.scrollPadding, '52px', 'scroll padding equals the header height');
  assert.equal(await page.locator('.brand').getAttribute('aria-label'), 'GM HWM, home');
  assert.equal(await page.getByRole('button', { name: 'Sign out' }).count(), 1, 'exactly one Sign out button');
  assert.equal(await page.evaluate(() => document.querySelector('.sidebar').getBoundingClientRect().width), 0, 'empty sidebar takes no width');
  const pill = page.locator('header app-mock-pill .pill');
  await pill.focus();
  await page.locator('header .tip').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('header .tip').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('pill')), true, 'Escape keeps focus on the pill');
  const headerFit = (width) => page.evaluate((viewportWidth) => {
    const rect = (selector) => document.querySelector(selector)?.getBoundingClientRect();
    const hdr = rect('header'), pillBox = rect('header .pill'), who = rect('.who'), out = rect('.signout');
    return {
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      signOutInside: out.right <= viewportWidth && out.left >= 0,
      pillClearOfIdentity: !who || pillBox.right <= who.left + 0.5,
      identityClearOfSignOut: !who || who.right <= out.left + 0.5,
      headerHeight: Math.round(hdr.height),
    };
  }, width);
  for (const width of [1920, 1440, 1280, 1024, 890, 768, 640]) {
    await page.setViewportSize({ width, height: 800 });
    const fit = await headerFit(width);
    assert.deepEqual(fit, { overflowX: 0, signOutInside: true, pillClearOfIdentity: true, identityClearOfSignOut: true, headerHeight: 52 }, `header at ${width} px`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText('For the full scheduling workspace, use a screen at least 1024 px wide.').waitFor();
  assert.deepEqual(await headerFit(390), { overflowX: 0, signOutInside: true, pillClearOfIdentity: true, identityClearOfSignOut: true, headerHeight: 52 }, 'header at 390 px');
  assert.equal(await page.getByRole('region', { name: /1024 px/ }).count(), 1, 'advisory is a labelled region');
  assert.equal(await page.getByRole('alert').count(), 0, 'advisory is not an alert');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await page.getByRole('region', { name: /1024 px/ }).waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => localStorage.getItem('hrm.viewportAdvisoryDismissed')), 'true', 'dismissal is one stored boolean');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  assert.equal(await page.getByLabel('Password', { exact: true }).inputValue(), '');
  assert.ok(await page.locator('.brand-art').isVisible(), 'portrait layout should keep the heart below the card');
  assert.ok(await page.locator('.portrait-foot').isVisible(), 'portrait layout should include its final caption');
  assert.equal((await page.locator('.mock-row .pill').textContent()).trim(), 'Mock data');
  const portraitPlacement = async () => page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    const header = box('.portrait-header');
    const card = box('.form-content');
    const subtitle = box('.form-head p');
    const username = box('#username');
    const heart = box('.brand-art');
    const copy = box('.brand-copy');
    const footer = box('.portrait-foot');
    return { headerAboveCard: header.bottom <= card.top, fieldGap: username.top - subtitle.bottom, heartLeftOfCopy: heart.right < copy.left, footerBelowPromo: footer.top > Math.max(heart.bottom, copy.bottom) };
  });
  const mobilePlacement = await portraitPlacement();
  assert.ok(mobilePlacement.headerAboveCard && mobilePlacement.heartLeftOfCopy && mobilePlacement.footerBelowPromo, 'mobile header, promo and footer should follow the artboard order');
  assert.ok(mobilePlacement.fieldGap >= 15 && mobilePlacement.fieldGap <= 45, 'mobile subtitle-to-field spacing should match the artboard');
  const portraitCenterOffset = async (selectors) => page.evaluate((items) => {
    const boxes = items.map((selector) => document.querySelector(selector).getBoundingClientRect());
    const left = Math.min(...boxes.map((box) => box.left));
    const right = Math.max(...boxes.map((box) => box.right));
    return Math.abs((left + right) / 2 - innerWidth / 2);
  }, selectors);
  assert.ok(await portraitCenterOffset(['.brand-art', '.brand-copy', '.portrait-foot']) <= 2, 'mobile lower branding should be centered');
  await page.getByText('Sign-in works here.').waitFor();
  await page.getByRole('button', { name: 'Dismiss screen size recommendation' }).click();
  await page.getByText('Sign-in works here.').waitFor({ state: 'hidden' });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  await page.setViewportSize({ width: 768, height: 1024 });
  assert.equal((await page.locator('.mock-row .pill').textContent()).trim(), 'Mock data');
  assert.equal(await page.getByText('Mock demo mode').count(), 0, 'the old Mock demo mode label is gone');
  assert.ok(await page.locator('.brand-art').isVisible());
  assert.ok(await page.locator('.portrait-foot').isVisible());
  const tabletPlacement = await portraitPlacement();
  assert.ok(tabletPlacement.headerAboveCard && tabletPlacement.heartLeftOfCopy && tabletPlacement.footerBelowPromo, 'tablet header, promo and footer should follow the artboard order');
  assert.ok(tabletPlacement.fieldGap >= 15 && tabletPlacement.fieldGap <= 45, 'tablet subtitle-to-field spacing should match the artboard');
  assert.ok(await portraitCenterOffset(['.brand-art', '.brand-copy', '.portrait-foot']) <= 2, 'tablet lower branding should be centered');
  await page.setViewportSize({ width: 767, height: 1024 });
  assert.ok(await portraitCenterOffset(['.brand-art', '.brand-copy', '.portrait-foot']) <= 2, 'branding should stay centered across the portrait breakpoint');
  const reduced = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  await reduced.goto(process.env.HRM_MOCK_URL ?? 'http://127.0.0.1:4200/');
  await reduced.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  assert.equal(await reduced.locator('.brand-art').evaluate((element) => getComputedStyle(element).animationName), 'none');
  await reduced.close();
  assert.deepEqual(browserErrors, []);
  console.log('Browser mock sign-in, validation, visibility, Enter, landing, logout and mobile guidance passed; MSW returned X-HRM-Data-Source: mock.');
} finally {
  await browser.close();
}
