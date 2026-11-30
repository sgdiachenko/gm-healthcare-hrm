import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
});

try {
  const page = await browser.newPage();
  const browserErrors = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  await page.goto(process.env.HRM_MOCK_URL ?? 'http://127.0.0.1:4200/');
  try {
    await page.getByText('Mock data', { exact: true }).waitFor();
    await page.getByRole('status').getByText('API ready').waitFor();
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
  console.log('Browser mock smoke passed: service worker returned X-HRM-Data-Source: mock.');
} finally {
  await browser.close();
}
