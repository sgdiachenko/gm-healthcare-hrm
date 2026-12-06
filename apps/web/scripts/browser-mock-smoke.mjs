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
    // The mock answers a selection without an example with a 404 (AC-116); the browser logs that resource error.
    if (message.type() === 'error' && !/status of 404/.test(message.text())) browserErrors.push(message.text());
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
  // SPEC-02-AC-55, AC-56: an empty form cannot be submitted; the button is disabled and looks it.
  assert.equal(await page.getByRole('button', { name: 'Sign in', exact: true }).isDisabled(), true, 'an empty form disables the button');
  assert.equal(await page.getByRole('button', { name: 'Sign in', exact: true }).evaluate((button) => getComputedStyle(button).backgroundColor), 'rgb(201, 209, 219)', 'and greys it');
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).press('Enter');
  assert.equal(new URL(page.url()).pathname, '/sign-in', 'Enter on an invalid form sends nothing');
  await page.getByLabel('Username').fill('');
  await page.getByLabel('Username').fill('x'.repeat(101));
  await page.getByLabel('Password', { exact: true }).fill('demo-password');
  assert.equal(await page.getByRole('button', { name: 'Sign in', exact: true }).isDisabled(), true);
  try { await page.getByText('Username must be 100 characters or fewer.').waitFor({ timeout: 5000 }); }
  catch (error) { console.error('Validation page:', await page.locator('body').innerText()); throw error; }
  await page.getByLabel('Username').fill('mara');
  await page.getByLabel('Password', { exact: true }).fill('x'.repeat(201));
  assert.equal(await page.getByRole('button', { name: 'Sign in', exact: true }).isDisabled(), true);
  await page.getByText('Password must be 200 characters or fewer.').waitFor();
  await page.getByRole('button', { name: 'Show password' }).click();
  await page.waitForFunction(() => document.querySelector('#password')?.type === 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await page.waitForFunction(() => document.querySelector('#password')?.type === 'password');
  // SPEC-02-AC-57, AC-59: values filled by the browser or a password manager arrive without an input event.
  await page.getByLabel('Username').fill('');
  await page.getByLabel('Password', { exact: true }).fill('');
  await page.waitForTimeout(150); // the cleared model must reach the fields first, or it would overwrite what is set next
  await page.evaluate(() => { document.querySelector('#username').value = 'mara'; document.querySelector('#password').value = 'demo-password'; });
  await page.getByLabel('Password', { exact: true }).press('Enter');
  await page.locator('header h1', { hasText: 'Shift coverage' }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/coverage', 'sign-in lands on shift coverage');
  await page.locator('header app-mock-pill .pill').waitFor();
  assert.equal((await page.locator('header h1').innerText()).trim(), 'Shift coverage');
  assert.equal(await page.title(), 'Shift coverage - GM HWM');
  // SPEC-03 shell acceptance (browser-mock, presentation only).
  assert.equal(await page.getByRole('banner').count(), 1, 'one banner');
  assert.equal(await page.locator('main').count(), 1, 'one main');
  assert.equal(await page.locator('nav').count(), 0, 'no navigation until a second destination exists');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'page-title', 'focus moves to the page heading after navigation');
  const header = await page.evaluate(() => {
    const element = document.querySelector('header');
    return { height: element.getBoundingClientRect().height, position: getComputedStyle(element).position, scrollPadding: getComputedStyle(document.documentElement).scrollPaddingTop };
  });
  assert.equal(Math.round(header.height), 48, 'header is 48 px from 600');
  assert.equal(header.position, 'sticky', 'header is sticky');
  assert.equal(header.scrollPadding, '48px', 'scroll padding equals the header height');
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
    assert.deepEqual(fit, { overflowX: 0, signOutInside: true, pillClearOfIdentity: true, identityClearOfSignOut: true, headerHeight: 48 }, `header at ${width} px`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.deepEqual(await headerFit(390), { overflowX: 0, signOutInside: true, pillClearOfIdentity: true, identityClearOfSignOut: true, headerHeight: 56 }, 'header at 390 px');
  assert.equal(await page.getByText(/1024 px/).count(), 0, 'no viewport advisory (SPEC-03-AC-51)');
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
  assert.equal(await page.getByText(/Sign-in works here|wider screen/).count(), 0, 'no screen-size recommendation (SPEC-02-AC-39)');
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
  console.log('Browser mock sign-in, disabled button, visibility, Enter, shift coverage landing, logout and portrait layouts passed; MSW returned X-HRM-Data-Source: mock.');
} finally {
  await browser.close();
}
