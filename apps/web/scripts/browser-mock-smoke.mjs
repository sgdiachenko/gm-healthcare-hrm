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
    await page.getByText('Mock demo mode', { exact: true }).waitFor();
    await page.getByText('Use your GM HWM username to plan and review shift coverage.', { exact: true }).waitFor();
    await page.getByText('Demo environment. All staff records are synthetic.', { exact: true }).waitFor();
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
  await page.getByText('This session is simulated demo behavior.').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText('For the full scheduling workspace, use a screen at least 1024 px wide.').waitFor();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  assert.equal(await page.getByLabel('Password', { exact: true }).inputValue(), '');
  assert.ok(await page.locator('.brand-art').isVisible(), 'portrait layout should keep the heart below the card');
  assert.ok(await page.locator('.portrait-foot').isVisible(), 'portrait layout should include its final caption');
  assert.match(await page.locator('.portrait-mode').innerText(), /API:\s*Mock/);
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
  assert.match(await page.locator('.portrait-mode').innerText(), /API mode:\s*Mock/);
  assert.equal(await page.getByText('Mock demo mode', { exact: true }).isVisible(), false, 'portrait mode pill should replace the duplicate form label');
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
